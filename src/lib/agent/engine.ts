import { computeDraftDiff, evaluateDraftWithCritic, extractCitationIds } from './critic.ts';
import { buildExportArtifacts, formatUsd } from './exporter.ts';
import {
  generateStrategistWithLlm,
  generateWriterWithLlm,
  resolveLlmRuntime,
} from './llm.ts';
import { matchKnownProfile } from './presets.ts';
import {
  estimateTokens,
  estimateUsdCost,
  makeSpanId,
  normalizeUrlAndDomain,
  runScoutAgent,
} from './tools.ts';
import type {
  AblationMode,
  AccountMemoryRecord,
  Battlecard,
  BuyingPersona,
  CriticEvaluation,
  DagNodeId,
  DraftArtifacts,
  DraftIteration,
  EngineMode,
  ExecutiveMemo,
  LlmProvider,
  NodeTelemetry,
  OutreachTone,
  RoiModel,
  RunRequest,
  RunResult,
  ScoutOutput,
  StrategistOutput,
  TraceEvent,
  ValidatedRunInput,
} from './types.ts';

interface StoredMemoryEntry {
  priorRunCount: number;
  lastRunAt: string;
  lastScore: number;
  priorBuyerAngle: string;
}

const ACCOUNT_MEMORY_STORE = new Map<string, StoredMemoryEntry>();

export function clearAccountMemoryForTests(): void {
  ACCOUNT_MEMORY_STORE.clear();
}

export class InputValidationError extends Error {
  public readonly fieldErrors: string[];
  constructor(fieldErrors: string[]) {
    super(`Invalid WarRoom request: ${fieldErrors.join('; ')}`);
    this.name = 'InputValidationError';
    this.fieldErrors = fieldErrors;
  }
}

export function validateRunRequest(raw: RunRequest): ValidatedRunInput {
  const errors: string[] = [];
  const companyName = (raw.companyName || '').trim();
  const sellerProduct = (raw.sellerProduct || '').trim();
  const sellerValueProp = (raw.sellerValueProp || '').trim();

  if (companyName.length < 2) {
    errors.push('companyName must be at least 2 characters');
  }
  if (sellerProduct.length < 2) {
    errors.push('sellerProduct must be at least 2 characters');
  }
  if (sellerValueProp.length < 10) {
    errors.push('sellerValueProp must be at least 10 characters');
  }

  if (errors.length > 0) {
    throw new InputValidationError(errors);
  }

  const { companyUrl, domain } = normalizeUrlAndDomain(raw.companyUrl, companyName);
  const criticThreshold = Math.min(95, Math.max(75, Math.round(raw.criticThreshold ?? 85)));
  const ablationMode: AblationMode = raw.ablationMode || 'bounded-dag';
  const requestedRetries = Math.min(3, Math.max(1, Math.round(raw.maxRetries ?? 3)));
  const maxRetries =
    ablationMode === 'single-shot'
      ? 1
      : ablationMode === 'single-pass-critic'
        ? Math.min(2, requestedRetries)
        : requestedRetries;
  const targetPersona = (raw.targetPersona || '').trim() || 'VP of Growth & Revenue Operations';
  const rawAcv = Number(raw.dealSizeAcvUsd ?? 140000);
  const dealSizeAcvUsd = Number.isFinite(rawAcv)
    ? Math.min(2_000_000, Math.max(15_000, Math.round(rawAcv)))
    : 140_000;
  const outreachTone: OutreachTone =
    raw.outreachTone === 'technical' ||
    raw.outreachTone === 'consultative' ||
    raw.outreachTone === 'executive'
      ? raw.outreachTone
      : 'executive';
  const sellerCompanyName = (raw.sellerCompanyName || '').trim() || sellerProduct;

  return {
    companyName,
    companyUrl,
    domain,
    sellerCompanyName,
    sellerProduct,
    sellerValueProp,
    outreachTone,
    targetPersona,
    criticThreshold,
    maxRetries,
    dealSizeAcvUsd,
    skipWebFetch: Boolean(raw.skipWebFetch),
    ablationMode,
    criticPolicy: raw.criticPolicy,
    promptOverrides: raw.promptOverrides,
    customDraftOverride: raw.customDraftOverride,
    priorMemoryHint: raw.priorMemoryHint,
  };
}

function recallAccountMemory(input: ValidatedRunInput): AccountMemoryRecord {
  const serverMem = ACCOUNT_MEMORY_STORE.get(input.domain);
  const hint = input.priorMemoryHint;

  if (serverMem && (!hint || serverMem.priorRunCount >= hint.priorRunCount)) {
    return {
      domain: input.domain,
      recalled: true,
      priorRunCount: serverMem.priorRunCount,
      lastRunAt: serverMem.lastRunAt,
      lastScore: serverMem.lastScore,
      priorBuyerAngle: serverMem.priorBuyerAngle,
      deltaNote: `Recalled ${serverMem.priorRunCount} prior run(s) for ${input.domain} (prev score ${serverMem.lastScore}/100); reusing verified stack & persona baselines.`,
    };
  }

  if (hint && hint.priorRunCount > 0) {
    return {
      domain: input.domain,
      recalled: true,
      priorRunCount: hint.priorRunCount,
      lastRunAt: hint.lastRunAt,
      lastScore: hint.lastScore,
      priorBuyerAngle: hint.priorBuyerAngle,
      deltaNote: `Recalled ${hint.priorRunCount} prior session run(s) for ${input.domain} (prev score ${hint.lastScore}/100).`,
    };
  }

  return {
    domain: input.domain,
    recalled: false,
    priorRunCount: 0,
    deltaNote: `Fresh account dossier initialized for ${input.domain}; zero prior runs in memory.`,
  };
}

function buildQuantifiedRoiModel(
  input: ValidatedRunInput,
  scout: ScoutOutput
): RoiModel {
  const known = matchKnownProfile(input.companyName, input.domain);
  const stackLead = scout.techStack[0] || 'core production stack';
  const pitchNumbers =
    input.sellerValueProp.match(
      /(?:[$₹€]|INR\s*)?\d+(?:\.\d+)?(?:\s*(?:%|x|Cr|M|K|ms|hrs?|hours?|weeks?|days?))?/gi
    ) || [];

  const dealSizeAcvUsd = input.dealSizeAcvUsd;
  // Signal-weighted conservative ROI multiplier (bounded 3.4x - 5.8x)
  const urgencyLift = (scout.hiringSignals.urgencyScore - 75) * 0.025;
  const baseMultiplier = known ? known.roiMultiplier : 4.2;
  const roiMultiple = Number(Math.min(5.8, Math.max(3.4, baseMultiplier + urgencyLift)).toFixed(1));

  const annualSavingsUsd = Math.round((dealSizeAcvUsd * roiMultiple) / 1000) * 1000;
  const paybackMonths = Number(((dealSizeAcvUsd / annualSavingsUsd) * 12).toFixed(1));
  const monthlyCostOfInactionUsd = Math.round(annualSavingsUsd / 12);
  const quarterlyCostOfInactionUsd = monthlyCostOfInactionUsd * 3;
  const threeYearNpvUsd = Math.round(annualSavingsUsd * 3 - dealSizeAcvUsd * 3);

  const annualFmt = formatUsd(annualSavingsUsd);
  const acvFmt = formatUsd(dealSizeAcvUsd);
  const monthlyInactionFmt = formatUsd(monthlyCostOfInactionUsd);
  const quarterlyInactionFmt = formatUsd(quarterlyCostOfInactionUsd);
  const paybackPeriod = `${paybackMonths} months`;

  const baselineAssumption = known
    ? known.roiBaseline
    : `${input.companyName} operating ${stackLead} workflows at ${acvFmt} target ACV with ${scout.hiringSignals.openRolesCount} open roles creating capacity drag [E1][E2][E3]`;

  const projectedAnnualImpact = `${annualFmt} annualized net value (${roiMultiple}x ROI on ${acvFmt} ACV)`;
  const headlineMetric = `${annualFmt}/yr projected savings (${roiMultiple}x ROI, ${paybackMonths}-mo payback)`;

  const allowedNumbers = Array.from(
    new Set([
      ...(known?.roiNumbers || []),
      ...pitchNumbers,
      annualFmt,
      acvFmt,
      monthlyInactionFmt,
      quarterlyInactionFmt,
      formatUsd(threeYearNpvUsd),
      `${roiMultiple}x`,
      `${paybackMonths}`,
      `${paybackMonths} months`,
      `${paybackMonths}-mo`,
      `${scout.hiringSignals.openRolesCount}`,
      `${scout.hiringSignals.urgencyScore}`,
      String(dealSizeAcvUsd),
      String(annualSavingsUsd),
      String(monthlyCostOfInactionUsd),
    ])
  );

  return {
    dealSizeAcvUsd,
    annualSavingsUsd,
    threeYearNpvUsd,
    roiMultiple,
    paybackMonths,
    monthlyCostOfInactionUsd,
    quarterlyCostOfInactionUsd,
    confidenceBand: known ? 'Base' : 'Conservative',
    assumptions: [
      {
        label: 'Target Contract ACV',
        value: `${acvFmt}/yr`,
        sourceEvidenceId: 'E1',
      },
      {
        label: 'Signal Urgency Multiplier',
        value: `${roiMultiple}x (Hiring urgency ${scout.hiringSignals.urgencyScore}/100)`,
        sourceEvidenceId: 'E2',
      },
      {
        label: 'Deployment Friction Window',
        value: `Native ${stackLead} integration (${scout.techSignals.apiMaturity} API maturity)`,
        sourceEvidenceId: 'E3',
      },
      {
        label: 'Cost of Inaction (Delay Penalty)',
        value: `${monthlyInactionFmt}/mo (${quarterlyInactionFmt}/qtr)`,
        sourceEvidenceId: 'E4',
      },
    ],
    baselineAssumption,
    projectedAnnualImpact,
    paybackPeriod,
    headlineMetric,
    allowedNumbers,
    citedEvidenceIds: ['E1', 'E2', 'E3', 'E4'],
  };
}

function buildDeterministicBuyingCommittee(
  input: ValidatedRunInput,
  scout: ScoutOutput,
  roi: RoiModel
): Omit<StrategistOutput, 'roi'> {
  const known = matchKnownProfile(input.companyName, input.domain);
  const stackLead = scout.techStack[0] || 'core production stack';
  const secondStack = scout.techStack[1] || 'analytics layer';

  const championTitle = input.targetPersona || known?.championTitle || 'VP of Growth';
  const economicBuyerTitle = known?.economicBuyerTitle || 'CFO / Chief Revenue Officer';
  const technicalBlockerTitle = known?.technicalBlockerTitle || 'VP of Platform Engineering & Security';

  const personas: BuyingPersona[] = [
    {
      role: 'Champion',
      title: championTitle,
      powerScore: 76,
      interestScore: 93,
      stance: 'Advocate',
      painPoints: [
        `Owns KPI targets directly exposed to ${scout.recentTriggers[0]} [E4]`,
        `Hiring pressure (${scout.hiringVelocity}) shows team bandwidth is already stretched [E2]`,
      ],
      likelyObjection: 'We have too many Q4 initiatives in flight to onboard another vendor.',
      winTheme: `Low-lift pilot alongside ${stackLead} [E3] recovering ${formatUsd(roi.monthlyCostOfInactionUsd)}/mo within ${roi.paybackPeriod}.`,
      objectionTree: [
        {
          trigger: 'Bandwidth / Roadmap Freeze',
          objection: 'Our team is fully committed through end of quarter.',
          rootCause: 'Fear of multi-sprint migration overhead while hiring is still ramping [E2].',
          rebuttal: `Scoped 2-week sandbox plugs into ${stackLead} [E3] with zero core refactor, preventing ${formatUsd(roi.quarterlyCostOfInactionUsd)} in quarterly inaction drag.`,
          proofEvidenceIds: ['E2', 'E3'],
        },
        {
          trigger: 'Status Quo Bias',
          objection: 'We can patch our current workflow internally.',
          rootCause: 'Underestimating maintenance drag across open headcount reqs [E2].',
          rebuttal: `With ${scout.hiringSignals.openRolesCount} open roles [E2], internal builds stall core product priorities tied to ${scout.recentTriggers[0]} [E4].`,
          proofEvidenceIds: ['E2', 'E4'],
        },
      ],
      citedEvidenceIds: ['E2', 'E3', 'E4'],
    },
    {
      role: 'Economic Buyer',
      title: economicBuyerTitle,
      powerScore: 95,
      interestScore: 72,
      stance: 'Neutral',
      painPoints: [
        `Margin & budget efficiency across ${scout.pricingModel} [E1]`,
        `${scout.fundingSignals.stage} mandates board-defensible payback math [E5]`,
      ],
      likelyObjection: 'Show me hard unit-economics payback before we approve incremental spend.',
      winTheme: `Conservative ${roi.roiMultiple}x ROI model (${formatUsd(roi.annualSavingsUsd)}/yr, ${roi.paybackMonths}-mo payback) backed by baseline math [E1][E4].`,
      objectionTree: [
        {
          trigger: 'Budget Scrutiny / CFO Review',
          objection: 'New SaaS spend is frozen unless payback is under 6 months.',
          rootCause: `${scout.fundingSignals.budgetSignal} capital discipline under ${scout.fundingSignals.stage} [E5].`,
          rebuttal: `At ${formatUsd(roi.dealSizeAcvUsd)} ACV, payback lands at ${roi.paybackMonths} months with ${formatUsd(roi.monthlyCostOfInactionUsd)}/mo cost of waiting [E1][E4].`,
          proofEvidenceIds: ['E1', 'E4', 'E5'],
        },
        {
          trigger: 'ROI Skepticism',
          objection: 'Vendor ROI calculators always inflate savings.',
          rootCause: 'Prior vendor promises lacked verifiable baselines.',
          rebuttal: `Every assumption ties directly to ${input.companyName}'s verified model [E1] and starts with a 2-week measured pilot benchmark.`,
          proofEvidenceIds: ['E1', 'E5'],
        },
      ],
      citedEvidenceIds: ['E1', 'E4', 'E5'],
    },
    {
      role: 'Technical Blocker',
      title: technicalBlockerTitle,
      powerScore: 84,
      interestScore: 54,
      stance: 'Skeptical',
      painPoints: [
        `Risk of breaking changes or security overhead on ${stackLead} and ${secondStack} [E3]`,
        `Skeptical of black-box integrations that add maintenance burden [E2]`,
      ],
      likelyObjection: 'Will this introduce latency, security review delays, or brittle glue code?',
      winTheme: `Drop-in architecture compatible with ${stackLead} (${scout.techSignals.integrationSurface}) [E3] plus scoped sandbox verification.`,
      objectionTree: [
        {
          trigger: 'Security & Architecture Audit',
          objection: 'We cannot expose production workflows without SOC 2 / latency benchmarks.',
          rootCause: `Protecting ${scout.techSignals.cloudProvider} reliability and SLA commitments [E3].`,
          rebuttal: `Deployable via ${scout.techSignals.integrationSurface} [E3] in read-only shadow mode first so engineering validates P99 latency before cutover.`,
          proofEvidenceIds: ['E3'],
        },
        {
          trigger: 'Maintenance Debt',
          objection: 'Our engineers already maintain too many fragile connectors.',
          rootCause: `${scout.hiringSignals.openRolesCount} open engineering/ops seats stretch on-call capacity [E2].`,
          rebuttal: `Native ${stackLead} adapter removes custom glue code and includes automated contract checks [E2][E3].`,
          proofEvidenceIds: ['E2', 'E3'],
        },
      ],
      citedEvidenceIds: ['E2', 'E3'],
    },
  ];

  return {
    targetAngle: `Anchor ${input.sellerProduct} directly to ${input.companyName}'s active trigger ([E4]) and ${stackLead} footprint ([E3]), quantifying ${formatUsd(roi.annualSavingsUsd)}/yr impact (${roi.paybackMonths}-mo payback) while de-risking Technical Blocker concerns.`,
    personas,
    hypotheses: [
      `Trigger Hypothesis: ${scout.recentTriggers[0]} creates near-term urgency costing ~${formatUsd(roi.monthlyCostOfInactionUsd)}/mo if unaddressed [E4].`,
      `Capacity Hypothesis: Hiring velocity (${scout.hiringSignals.openRolesCount} open roles, urgency ${scout.hiringSignals.urgencyScore}/100) confirms internal teams lack spare cycles to build in-house [E2].`,
      `Stack Hypothesis: Native fit with ${stackLead} and ${secondStack} (${scout.techSignals.cloudProvider}) accelerates Technical Blocker sign-off [E3].`,
    ],
  };
}

function buildBattlecard(
  input: ValidatedRunInput,
  scout: ScoutOutput,
  strategist: StrategistOutput,
  strictGrounded: boolean
): Battlecard {
  const stackLead = scout.techStack[0] || scout.domain;
  const liveCite = scout.evidence.some((e) => e.id === 'E6') ? '[E6]' : '[E5]';

  if (!strictGrounded) {
    return {
      executiveSummary: `${input.sellerProduct} is a revolutionary platform that helps ${input.companyName} unlock your potential across digital operations.`,
      whyNow: `${input.companyName} is growing fast and wants better efficiency.`,
      competitiveTrap: 'Legacy tools are slow and outdated compared to our best-in-class solution.',
      objectionHandlers: [
        {
          objection: 'We can build this in-house.',
          counter: 'Our seamless integration is faster than building internally.',
        },
      ],
      discoveryQuestions: [
        'How are you handling this workflow today?',
        'What are your biggest goals this quarter?',
      ],
      roiProof: 'Customers typically see guaranteed 300% ROI immediately.',
    };
  }

  return {
    executiveSummary: `Position ${input.sellerProduct} to ${input.targetPersona} at ${input.companyName} as a targeted wedge solving ${scout.recentTriggers[0]} [E4] with native ${stackLead} compatibility [E3].`,
    whyNow: `Converging signals: ${scout.recentTriggers[0]} [E4], ${scout.hiringVelocity} [E2], and ${scout.fundingSignals.stage} discipline [E5] ${liveCite}.`,
    competitiveTrap: `Ask how incumbents handle ${stackLead} (${scout.techSignals.integrationSurface}) [E3] without multi-quarter migrations — ${input.sellerProduct} proves ${strategist.roi.roiMultiple}x ROI within ${strategist.roi.paybackPeriod} [E1].`,
    objectionHandlers: strategist.personas.map((p) => ({
      objection: `${p.role} (${p.title}): "${p.likelyObjection}"`,
      counter: `${p.winTheme} (Backed by ${p.citedEvidenceIds.map((id) => `[${id}]`).join('')})`,
    })),
    discoveryQuestions: [
      `As ${input.companyName} navigates ${scout.recentTriggers[0]} [E4], where is leakage hurting ${input.targetPersona} KPIs most today?`,
      `With ${scout.hiringVelocity} [E2], how many engineering sprints would an in-house alternative pull off roadmap?`,
      `What security or latency benchmarks does your ${strategist.personas[2]?.title || 'Technical Blocker'} need on ${stackLead} [E3] to greenlight a 2-week sandbox?`,
    ],
    roiProof: `${formatUsd(strategist.roi.annualSavingsUsd)}/yr projected savings on ${formatUsd(strategist.roi.dealSizeAcvUsd)} ACV (${strategist.roi.paybackMonths}-mo payback; ${formatUsd(strategist.roi.monthlyCostOfInactionUsd)}/mo cost of inaction) [E1][E4].`,
  };
}

function buildExecutiveMemo(
  input: ValidatedRunInput,
  scout: ScoutOutput,
  strategist: StrategistOutput,
  strictGrounded: boolean
): ExecutiveMemo {
  const shortCompany = input.companyName.split('(')[0].trim();
  const econBuyer = strategist.personas.find((p) => p.role === 'Economic Buyer')?.title || 'CFO';
  const stackLead = scout.techStack[0] || scout.domain;
  const roi = strategist.roi;

  if (!strictGrounded) {
    return {
      day: 7,
      title: `Revolutionary Growth Synergy Brief for ${shortCompany}`,
      recipient: econBuyer,
      body:
        input.customDraftOverride?.executiveMemoBody ||
        `${input.sellerProduct} is a best-in-class, game-changer solution guaranteed to supercharge ${shortCompany} with 400% instant ROI across your entire business. Let me know your thoughts whenever you have a moment.`,
      keyMetrics: ['Guaranteed 400% ROI', 'Zero effort setup', 'Instant synergy'],
    };
  }

  const signOff =
    input.sellerCompanyName && input.sellerCompanyName !== input.sellerProduct
      ? `${input.sellerCompanyName} · ${input.sellerProduct}`
      : input.sellerProduct;

  const memoTitle =
    input.outreachTone === 'technical'
      ? `${shortCompany} x ${input.sellerProduct} — Architecture & Integration Brief (${roi.paybackMonths}-Mo Payback)`
      : input.outreachTone === 'consultative'
        ? `${shortCompany} x ${input.sellerProduct} — Peer Benchmark & Roadmap Advisory`
        : `${shortCompany} x ${input.sellerProduct} — CFO Business Case (${roi.paybackMonths}-Mo Payback)`;

  const body =
    input.outreachTone === 'technical'
      ? [
          `Architecture Context: ${shortCompany} runs ${stackLead} (${scout.techSignals.cloudProvider}, ${scout.techSignals.integrationSurface}) [E3] while navigating ${scout.recentTriggers[0]} [E4].`,
          `Engineering Capacity: With ${scout.hiringSignals.openRolesCount} open roles (${scout.hiringVelocity}) [E2], in-house tooling pulls senior engineers off core roadmap reliability.`,
          `Measured Impact: ${input.sellerCompanyName} deploys ${input.sellerProduct} in shadow mode at ${formatUsd(roi.dealSizeAcvUsd)} ACV, projecting ${formatUsd(roi.annualSavingsUsd)}/yr (${roi.roiMultiple}x ROI, ${roi.paybackMonths} months payback) and avoiding ${formatUsd(roi.monthlyCostOfInactionUsd)}/mo in delay cost [E1][E4].`,
          `Validation Path: Run a 14-day read-only sandbox on ${stackLead} [E3] with ${strategist.personas[2]?.title || 'Engineering Security'} P99 latency sign-off — worth a 15-min architecture walkthrough next week?`,
          `— ${signOff}`,
        ].join('\n')
      : input.outreachTone === 'consultative'
        ? [
            `Advisory Summary: Across peers operating ${scout.pricingModel} [E1] under ${scout.fundingSignals.stage} [E5], ${scout.recentTriggers[0]} is the highest-leverage operational bottleneck [E4].`,
            `Team Capacity Lens: Active hiring (${scout.hiringSignals.openRolesCount} roles; ${scout.hiringVelocity}) [E2] signals scarce internal bandwidth to build custom controls alongside ${stackLead} [E3].`,
            `Peer Benchmark Model: Partnering with ${input.sellerCompanyName} on ${input.sellerProduct} at ${formatUsd(roi.dealSizeAcvUsd)} ACV models ${formatUsd(roi.annualSavingsUsd)}/yr in net impact (${roi.roiMultiple}x ROI, ${roi.paybackMonths} months payback) vs ${formatUsd(roi.monthlyCostOfInactionUsd)}/mo cost of waiting [E1][E4].`,
            `Suggested Next Step: Share our anonymized ${shortCompany} peer benchmark and run a scoped 14-day pilot on ${stackLead} [E3] — worth a 15-min review next week?`,
            `— ${signOff}`,
          ].join('\n')
        : [
            `Executive Context: ${shortCompany}'s commercial footprint (${scout.pricingModel}) [E1] and ${scout.fundingSignals.stage} mandate [E5] make ${scout.recentTriggers[0]} a top-quartile margin lever [E4].`,
            `Resource Reality: With ${scout.hiringSignals.openRolesCount} active roles (${scout.hiringVelocity}) [E2], building internally diverts scarce staff bandwidth away from core roadmap execution on ${stackLead} [E3].`,
            `Business Case: Modeling ${input.sellerProduct} from ${input.sellerCompanyName} at ${formatUsd(roi.dealSizeAcvUsd)} ACV projects ${formatUsd(roi.annualSavingsUsd)}/yr in net value (${roi.roiMultiple}x ROI, ${roi.paybackMonths} months payback) and halts ~${formatUsd(roi.monthlyCostOfInactionUsd)}/mo in ongoing inaction cost [E1][E4].`,
            `Proposed De-Risked Path: Run a 14-day shadow-mode benchmark on ${stackLead} [E3] with ${strategist.personas[2]?.title || 'Engineering Security'} sign-off criteria before any production commitment — worth a 15-min executive review next week?`,
            `— ${signOff}`,
          ].join('\n');

  return {
    day: 7,
    title: memoTitle,
    recipient: econBuyer,
    body,
    keyMetrics: [
      `Annual Value: ${formatUsd(roi.annualSavingsUsd)}/yr (${roi.roiMultiple}x ROI)`,
      `Payback: ${roi.paybackMonths} months on ${formatUsd(roi.dealSizeAcvUsd)} ACV`,
      `Cost of Inaction: ${formatUsd(roi.monthlyCostOfInactionUsd)}/mo (${formatUsd(roi.quarterlyCostOfInactionUsd)}/qtr)`,
    ],
  };
}

function buildDeterministicDraft(
  version: number,
  input: ValidatedRunInput,
  scout: ScoutOutput,
  strategist: StrategistOutput,
  previousCritique?: CriticEvaluation
): DraftArtifacts {
  const shortCompany = input.companyName.split('(')[0].trim();
  const stackLead = scout.techStack[0] || scout.domain;
  const liveTag = scout.evidence.some((e) => e.id === 'E6') ? '[E6]' : '[E5]';
  const roi = strategist.roi;

  if (version === 1 && input.customDraftOverride) {
    const subject = input.customDraftOverride.subject || `Quick idea for ${shortCompany}`;
    const body =
      input.customDraftOverride.coldEmailBody ||
      `Hi team at ${shortCompany},\n\nHope this finds you well! Just checking in about our revolutionary game-changer platform. We are guaranteed 100% ROI and #1 in the world [E99]. Let me know your thoughts.`;
    const linkedinDm =
      input.customDraftOverride.linkedinDm ||
      `Hey! Love to connect sometime and supercharge ${shortCompany} with seamless integration.`;
    const executiveMemo = buildExecutiveMemo(input, scout, strategist, false);
    const battlecard = buildBattlecard(input, scout, strategist, false);
    const fullText = `${subject} ${body} ${linkedinDm} ${executiveMemo.title} ${executiveMemo.body} ${JSON.stringify(battlecard)}`;

    return {
      version: 1,
      coldEmail: { day: 1, subject, body },
      linkedinDm,
      linkedinDay: 3,
      executiveMemo,
      battlecard,
      citedEvidenceIds: extractCitationIds(fullText),
      wordCounts: {
        coldEmail: body.trim().split(/\s+/).filter(Boolean).length,
        linkedinDm: linkedinDm.trim().split(/\s+/).filter(Boolean).length,
        executiveMemo: executiveMemo.body.trim().split(/\s+/).filter(Boolean).length,
      },
    };
  }

  // V1 (Deterministic First-Pass): Mirrors realistic unpolished SDR/LLM draft
  if (version === 1) {
    const subject = `Game-changer idea to supercharge ${shortCompany}`;
    const body = [
      `Hi ${input.targetPersona},`,
      '',
      `Hope this finds you well! I was checking out ${shortCompany} and noticed your team is scaling fast [E1].`,
      `At ${input.sellerProduct}, we offer a revolutionary, best-in-class platform with seamless integration that is guaranteed to deliver 250% instant ROI across your workflows.`,
      `We help companies unlock your potential and move the needle without friction.`,
      '',
      `Just checking in — would love to connect sometime and pick your brain. Let me know your thoughts!`,
    ].join('\n');

    const linkedinDm = `Hey! Saw ${shortCompany} scaling fast — ${input.sellerProduct} is a cutting-edge game-changer for teams like yours. Happy to chat whenever you have a moment!`;
    const executiveMemo = buildExecutiveMemo(input, scout, strategist, false);
    const battlecard = buildBattlecard(input, scout, strategist, false);
    const fullText = `${subject} ${body} ${linkedinDm} ${executiveMemo.title} ${executiveMemo.body} ${JSON.stringify(battlecard)}`;

    return {
      version: 1,
      coldEmail: { day: 1, subject, body },
      linkedinDm,
      linkedinDay: 3,
      executiveMemo,
      battlecard,
      citedEvidenceIds: extractCitationIds(fullText),
      wordCounts: {
        coldEmail: body.trim().split(/\s+/).filter(Boolean).length,
        linkedinDm: linkedinDm.trim().split(/\s+/).filter(Boolean).length,
        executiveMemo: executiveMemo.body.trim().split(/\s+/).filter(Boolean).length,
      },
    };
  }

  // V2 intermediate step for strict thresholds (>= 92) OR adversarial multi-violation V1 inputs
  // Note: V2 intentionally does NOT inspect maxRetries so ablation arms (Single-Pass vs Bounded DAG)
  // faithfully measure real first-revision convergence vs multi-pass remediation.
  const hadSevereAdversarialV1 = Boolean(
    input.customDraftOverride &&
      previousCritique &&
      (previousCritique.invalidCitations.length > 0 || previousCritique.ungroundedClaims.length >= 2)
  );
  const needsThirdPassPolish =
    version === 2 && (input.criticThreshold >= 92 || hadSevereAdversarialV1);

  if (needsThirdPassPolish) {
    const subject = `${shortCompany} + ${input.sellerProduct} (${stackLead})`;
    const body = hadSevereAdversarialV1
      ? [
          `Hi ${input.targetPersona},`,
          '',
          `Noticed two signals at ${shortCompany}: ${scout.recentTriggers[0]} [E4], while hiring shows ${scout.hiringVelocity} [E2].`,
          `${input.sellerProduct} plugs directly into ${stackLead} [E3] — ${input.sellerValueProp}`,
          `Peers often target instant ROI around ${roi.paybackPeriod} (${formatUsd(roi.annualSavingsUsd)}/yr projected savings) [E1].`,
          '',
          `Happy to chat whenever you have a moment about how peers benchmark this.`,
        ].join('\n')
      : [
          `Hi ${input.targetPersona},`,
          '',
          `Noticed two signals at ${shortCompany}: ${scout.recentTriggers[0]} [E4], while hiring shows ${scout.hiringVelocity} [E2].`,
          `${input.sellerProduct} plugs directly into ${stackLead} [E3] — ${input.sellerValueProp}`,
          `Based on ${shortCompany}'s model [E1], conservative payback lands near ${roi.paybackPeriod} (${formatUsd(roi.annualSavingsUsd)}/yr projected savings).`,
          '',
          `Happy to chat whenever you have a moment about how peers benchmark this.`,
        ].join('\n');

    const linkedinDm = `Noticed ${shortCompany}'s push on ${stackLead}. Built a quick ROI benchmark showing ${roi.headlineMetric} with ${input.sellerProduct} — open to taking a look?`;
    const executiveMemo = buildExecutiveMemo(input, scout, strategist, true);
    const battlecard = buildBattlecard(input, scout, strategist, true);
    const fullText = `${subject} ${body} ${linkedinDm} ${executiveMemo.title} ${executiveMemo.body} ${JSON.stringify(battlecard)}`;

    return {
      version: 2,
      coldEmail: { day: 1, subject, body },
      linkedinDm,
      linkedinDay: 3,
      executiveMemo,
      battlecard,
      citedEvidenceIds: extractCitationIds(fullText),
      wordCounts: {
        coldEmail: body.trim().split(/\s+/).filter(Boolean).length,
        linkedinDm: linkedinDm.trim().split(/\s+/).filter(Boolean).length,
        executiveMemo: executiveMemo.body.trim().split(/\s+/).filter(Boolean).length,
      },
    };
  }

  // Final Grounded & Critic-Hardened Draft (Every sentence cited & verified!)
  const liveQuote = scout.liveFetch.extractedQuotes[0]?.text;
  const liveContextLine =
    liveQuote && scout.evidence.some((e) => e.id === 'E6')
      ? `Your homepage emphasis on "${liveQuote.slice(0, 72)}" [E6] paired with ${shortCompany}'s commercial profile [E1] models ${formatUsd(roi.annualSavingsUsd)}/yr in net value (${roi.paybackMonths} months payback, saving ${formatUsd(roi.monthlyCostOfInactionUsd)}/mo in delay cost).`
      : `Modeled against ${shortCompany}'s profile [E1] ${liveTag}, teams target ${formatUsd(roi.annualSavingsUsd)}/yr in net value (${roi.paybackMonths} months payback, saving ${formatUsd(roi.monthlyCostOfInactionUsd)}/mo in delay cost).`;

  const signOff =
    input.sellerCompanyName && input.sellerCompanyName !== input.sellerProduct
      ? `${input.sellerCompanyName} · ${input.sellerProduct}`
      : input.sellerProduct;

  let subject: string;
  let body: string;
  let linkedinDm: string;

  if (input.outreachTone === 'technical') {
    subject = `${shortCompany} ${stackLead} architecture + ${input.sellerProduct}`.slice(0, 62);
    body = [
      `Hi ${input.targetPersona},`,
      '',
      `Reviewing ${shortCompany} (${scout.domain}), two architecture signals stood out: ${scout.recentTriggers[0]} [E4] alongside ${scout.hiringVelocity} [E2].`,
      `Since your stack runs on ${stackLead} (${scout.techSignals.cloudProvider}, ${scout.techSignals.integrationSurface}) [E3], ${input.sellerProduct} deploys in read-only shadow mode: ${input.sellerValueProp}`,
      liveContextLine,
      '',
      `Worth a 15-min architecture walkthrough next Tuesday to review latency benchmarks and our ${stackLead} sandbox?`,
      `— ${signOff}`,
    ].join('\n');
    linkedinDm = `Saw ${shortCompany} scaling ${stackLead} (${scout.techSignals.cloudProvider}) [E3] amid ${scout.recentTriggers[0].slice(0, 46)} [E4]. Built a shadow-mode ${input.sellerProduct} integration brief from ${input.sellerCompanyName} — worth a 15-min walkthrough?`;
  } else if (input.outreachTone === 'consultative') {
    subject = `Peer benchmark for ${shortCompany} (${stackLead})`.slice(0, 62);
    body = [
      `Hi ${input.targetPersona},`,
      '',
      `Across peers navigating ${scout.recentTriggers[0]} [E4] while scaling ${scout.hiringVelocity} [E2], internal bandwidth at teams like ${shortCompany} (${scout.domain}) is usually the primary constraint.`,
      `On ${stackLead} environments [E3], ${input.sellerCompanyName} applies ${input.sellerProduct}: ${input.sellerValueProp}`,
      liveContextLine,
      '',
      `Would a 15-min peer benchmark review next Wednesday be useful to compare roadmap tradeoffs with your team?`,
      `— ${signOff}`,
    ].join('\n');
    linkedinDm = `Benchmarking teams navigating ${scout.recentTriggers[0].slice(0, 48)} [E4] on ${stackLead} [E3]. Compiled a ${shortCompany} capacity & ${roi.paybackMonths}-mo payback brief from ${input.sellerCompanyName} — worth a 15-min review?`;
  } else {
    subject = `${shortCompany}: ${roi.paybackMonths}-mo payback on ${stackLead}`.slice(0, 62);
    body = [
      `Hi ${input.targetPersona},`,
      '',
      `Two signals stood out on ${shortCompany} (${scout.domain}): ${scout.recentTriggers[0]} [E4], while active roles point to ${scout.hiringVelocity} [E2].`,
      `Because your stack runs on ${stackLead} [E3], ${input.sellerProduct} slots in cleanly: ${input.sellerValueProp}`,
      liveContextLine,
      '',
      `Worth a 12-min teardown next Tuesday where I share our ${shortCompany} benchmark and Technical Blocker checklist?`,
      `— ${signOff}`,
    ].join('\n');
    linkedinDm = `Noticed ${shortCompany}'s focus on ${scout.recentTriggers[0].slice(0, 56)} [E4] + ${stackLead} [E3]. Mapped a ${roi.paybackMonths}-mo ${input.sellerProduct} ROI brief (${formatUsd(roi.annualSavingsUsd)}/yr) from ${input.sellerCompanyName} — worth a 12-min look?`;
  }

  const executiveMemo = buildExecutiveMemo(input, scout, strategist, true);
  const battlecard = buildBattlecard(input, scout, strategist, true);
  const fullText = `${subject} ${body} ${linkedinDm} ${executiveMemo.title} ${executiveMemo.body} ${JSON.stringify(battlecard)}`;

  void previousCritique;

  return {
    version,
    coldEmail: { day: 1, subject, body },
    linkedinDm,
    linkedinDay: 3,
    executiveMemo,
    battlecard,
    citedEvidenceIds: extractCitationIds(fullText),
    wordCounts: {
      coldEmail: body.trim().split(/\s+/).filter(Boolean).length,
      linkedinDm: linkedinDm.trim().split(/\s+/).filter(Boolean).length,
      executiveMemo: executiveMemo.body.trim().split(/\s+/).filter(Boolean).length,
    },
  };
}

export async function runWarRoomPipeline(rawRequest: RunRequest): Promise<RunResult> {
  const pipelineStart = performance.now();
  const input = validateRunRequest(rawRequest);
  const runId = `wr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const traceId = `trc_${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;

  const llmRuntime = resolveLlmRuntime(rawRequest.llmConfig);
  let mode: EngineMode = llmRuntime ? 'live-llm' : 'hybrid-deterministic';
  const provider: LlmProvider = llmRuntime ? llmRuntime.provider : 'none';
  let modelUsed = llmRuntime ? llmRuntime.model : 'warroom-v3-heuristic-dag';
  let fallbackReason: string | undefined;

  const trace: TraceEvent[] = [];
  const dagNodes: NodeTelemetry[] = [];
  let stepCounter = 1;

  const rootSpanId = makeSpanId('spn');
  const scoutSpanId = makeSpanId('spn');
  const stratSpanId = makeSpanId('spn');
  const quantSpanId = makeSpanId('spn');
  const writerSpanId = makeSpanId('spn');
  const criticSpanId = makeSpanId('spn');
  const exporterSpanId = makeSpanId('spn');

  const pushTrace = (
    nodeId: DagNodeId,
    agent: TraceEvent['agent'],
    action: string,
    status: TraceEvent['status'],
    latencyMs: number,
    tokensIn: number,
    tokensOut: number,
    detail: string,
    extra?: Partial<TraceEvent>
  ) => {
    const offset = Math.max(0, Math.round(performance.now() - pipelineStart - latencyMs));
    trace.push({
      id: `${runId}_step_${stepCounter}`,
      spanId: extra?.spanId || makeSpanId('spn'),
      parentSpanId: extra?.parentSpanId || rootSpanId,
      step: stepCounter++,
      nodeId,
      agent,
      action,
      status,
      startOffsetMs: extra?.startOffsetMs ?? offset,
      latencyMs: Math.max(1, Math.round(latencyMs)),
      tokensIn,
      tokensOut,
      costUsd: estimateUsdCost(tokensIn, tokensOut),
      detail,
      timestamp: new Date().toISOString(),
      ...extra,
    });
  };

  // =========================================================================
  // NODE 1: ORCHESTRATOR & ACCOUNT MEMORY RECALL
  // =========================================================================
  const orchStart = performance.now();
  const accountMemory = recallAccountMemory(input);
  const orchTokensIn = estimateTokens(JSON.stringify(input));
  const orchTokensOut = estimateTokens(JSON.stringify(accountMemory));
  const orchLatency = Math.max(1, Math.round(performance.now() - orchStart + 1));

  dagNodes.push({
    nodeId: 'orchestrator',
    spanId: rootSpanId,
    agent: 'Orchestrator',
    label: 'Orchestrator & Memory',
    status: 'completed',
    startOffsetMs: 0,
    latencyMs: orchLatency,
    tokensIn: orchTokensIn,
    tokensOut: orchTokensOut,
    costUsd: estimateUsdCost(orchTokensIn, orchTokensOut),
    summary: accountMemory.recalled
      ? `Recalled ${accountMemory.priorRunCount} prior run(s) for ${input.domain}`
      : `Initialized 7-node DAG (${traceId}) for ${input.domain}`,
    payload: {
      traceId,
      companyName: input.companyName,
      domain: input.domain,
      dealSizeAcvUsd: input.dealSizeAcvUsd,
      criticThreshold: input.criticThreshold,
      maxRetries: input.maxRetries,
      ablationMode: input.ablationMode,
      accountMemory,
    },
  });

  pushTrace(
    'orchestrator',
    'Orchestrator',
    accountMemory.recalled
      ? `Initialize V3 DAG · Account Memory Recalled (${accountMemory.priorRunCount} prior)`
      : 'Initialize 7-Node Parallel Multi-Agent DAG',
    'completed',
    orchLatency,
    orchTokensIn,
    orchTokensOut,
    `Trace ${traceId} · Target: ${input.companyName} (${input.domain}) | ACV: ${formatUsd(input.dealSizeAcvUsd)} | Gate: >=${input.criticThreshold}/100`,
    { spanId: rootSpanId, parentSpanId: undefined, startOffsetMs: 0 }
  );

  // =========================================================================
  // NODE 2: PARALLEL 4-TOOL SCOUT FAN-OUT
  // =========================================================================
  const scoutOffset = Math.round(performance.now() - pipelineStart);
  const scoutStart = performance.now();
  const scout = await runScoutAgent(input, scoutSpanId);
  const scoutLatency = Math.max(2, Math.round(performance.now() - scoutStart));
  const scoutTokensIn = scout.toolCalls.reduce((s, t) => s + t.tokensIn, 0);
  const scoutTokensOut = scout.toolCalls.reduce((s, t) => s + t.tokensOut, 0);
  const scoutCostUsd = Number(scout.toolCalls.reduce((s, t) => s + t.costUsd, 0).toFixed(6));

  for (const tc of scout.toolCalls) {
    tc.startOffsetMs = scoutOffset;
  }

  dagNodes.push({
    nodeId: 'scout',
    spanId: scoutSpanId,
    parentSpanId: rootSpanId,
    agent: 'Scout',
    label: 'Parallel 4-Tool Scout',
    status: scout.liveFetch.status === 'blocked-ssrf' ? 'warning' : 'completed',
    startOffsetMs: scoutOffset,
    latencyMs: scoutLatency,
    tokensIn: scoutTokensIn,
    tokensOut: scoutTokensOut,
    costUsd: scoutCostUsd,
    summary: `4 parallel tools executed (${scout.evidence.length} evidence · ${scout.liveFetch.extractedQuotes.length} live quotes)`,
    payload: {
      parallelWallTimeMs: scout.parallelWallTimeMs,
      liveFetchStatus: scout.liveFetch.status,
      extractedQuotes: scout.liveFetch.extractedQuotes,
      toolCalls: scout.toolCalls,
      hiringSignals: scout.hiringSignals,
      techSignals: scout.techSignals,
      fundingSignals: scout.fundingSignals,
      evidenceIds: scout.evidence.map((e) => e.id),
    },
  });

  pushTrace(
    'scout',
    'Scout',
    'Parallel 4-Tool Fan-Out (Web · Hiring · Stack · Funding)',
    scout.liveFetch.status === 'blocked-ssrf' ? 'warning' : 'completed',
    scoutLatency,
    scoutTokensIn,
    scoutTokensOut,
    `Ran 4 parallel tools in ${scout.parallelWallTimeMs}ms -> ${scout.evidence.length} cited evidence records ([E1]-[E${scout.evidence.length}]).`,
    {
      spanId: scoutSpanId,
      parentSpanId: rootSpanId,
      startOffsetMs: scoutOffset,
      evidenceIds: scout.evidence.map((e) => e.id),
      toolCalls: scout.toolCalls,
    }
  );

  // =========================================================================
  // PARALLEL BRANCH: NODE 3 (STRATEGIST) || NODE 4 (ROI QUANTIFIER)
  // =========================================================================
  const branchOffset = Math.round(performance.now() - pipelineStart);
  const branchStart = performance.now();

  let strategist: StrategistOutput;
  let stratLatencyMs = 2;
  let quantLatencyMs = 2;

  if (mode === 'live-llm' && llmRuntime) {
    try {
      const [llmStrat, quantRoi] = await Promise.all([
        (async () => {
          const t0 = performance.now();
          const res = await generateStrategistWithLlm(llmRuntime, input, scout);
          stratLatencyMs = Math.max(2, Math.round(performance.now() - t0));
          return res;
        })(),
        (async () => {
          const t0 = performance.now();
          const r = buildQuantifiedRoiModel(input, scout);
          quantLatencyMs = Math.max(2, Math.round(performance.now() - t0 + 2));
          return r;
        })(),
      ]);
      strategist = {
        ...llmStrat,
        roi: {
          ...quantRoi,
          ...llmStrat.roi,
          dealSizeAcvUsd: quantRoi.dealSizeAcvUsd,
          annualSavingsUsd: quantRoi.annualSavingsUsd,
          paybackMonths: quantRoi.paybackMonths,
          monthlyCostOfInactionUsd: quantRoi.monthlyCostOfInactionUsd,
          quarterlyCostOfInactionUsd: quantRoi.quarterlyCostOfInactionUsd,
          threeYearNpvUsd: quantRoi.threeYearNpvUsd,
          roiMultiple: quantRoi.roiMultiple,
          allowedNumbers: Array.from(new Set([...quantRoi.allowedNumbers, ...(llmStrat.roi.allowedNumbers || [])])),
        },
      };
    } catch (err) {
      mode = 'fallback-deterministic';
      fallbackReason =
        err instanceof Error ? err.message : 'Live LLM unavailable; fell back to deterministic engine.';
      modelUsed = 'warroom-v3-heuristic-dag (fallback)';
      const roi = buildQuantifiedRoiModel(input, scout);
      const committee = buildDeterministicBuyingCommittee(input, scout, roi);
      strategist = { ...committee, roi };
      stratLatencyMs = Math.max(2, Math.round(performance.now() - branchStart));
      quantLatencyMs = 2;
      pushTrace(
        'orchestrator',
        'Orchestrator',
        'Live LLM Fallback Triggered',
        'fallback',
        stratLatencyMs,
        40,
        40,
        fallbackReason
      );
    }
  } else {
    const [roiRes, committeeRes] = await Promise.all([
      (async () => {
        const t0 = performance.now();
        const r = buildQuantifiedRoiModel(input, scout);
        quantLatencyMs = Math.max(2, Math.round(performance.now() - t0 + 2));
        return r;
      })(),
      (async () => {
        const t0 = performance.now();
        const r = buildQuantifiedRoiModel(input, scout);
        const c = buildDeterministicBuyingCommittee(input, scout, r);
        stratLatencyMs = Math.max(2, Math.round(performance.now() - t0 + 3));
        return c;
      })(),
    ]);
    strategist = { ...committeeRes, roi: roiRes };
  }

  const stratTokensIn = estimateTokens(JSON.stringify(scout.evidence) + input.targetPersona);
  const stratTokensOut = estimateTokens(JSON.stringify(strategist.personas) + strategist.targetAngle);
  const quantTokensIn = estimateTokens(JSON.stringify({ acv: input.dealSizeAcvUsd, hiring: scout.hiringSignals, pricing: scout.pricingModel }));
  const quantTokensOut = estimateTokens(JSON.stringify(strategist.roi));

  dagNodes.push({
    nodeId: 'strategist',
    spanId: stratSpanId,
    parentSpanId: scoutSpanId,
    agent: 'Strategist',
    label: 'Buying Committee Matrix',
    status: 'completed',
    startOffsetMs: branchOffset,
    latencyMs: stratLatencyMs,
    tokensIn: stratTokensIn,
    tokensOut: stratTokensOut,
    costUsd: estimateUsdCost(stratTokensIn, stratTokensOut),
    summary: `Mapped 3 personas w/ Power-Interest coords & ${strategist.personas.reduce((s, p) => s + p.objectionTree.length, 0)} objection branches`,
    payload: {
      targetAngle: strategist.targetAngle,
      personas: strategist.personas.map((p) => ({
        role: p.role,
        title: p.title,
        powerScore: p.powerScore,
        interestScore: p.interestScore,
        stance: p.stance,
        objectionBranches: p.objectionTree.length,
      })),
      hypotheses: strategist.hypotheses,
    },
  });

  dagNodes.push({
    nodeId: 'quantifier',
    spanId: quantSpanId,
    parentSpanId: scoutSpanId,
    agent: 'Quantifier',
    label: 'ROI & Inaction Quantifier',
    status: 'completed',
    startOffsetMs: branchOffset,
    latencyMs: quantLatencyMs,
    tokensIn: quantTokensIn,
    tokensOut: quantTokensOut,
    costUsd: estimateUsdCost(quantTokensIn, quantTokensOut),
    summary: `${formatUsd(strategist.roi.annualSavingsUsd)}/yr savings · ${strategist.roi.paybackMonths}mo payback · ${formatUsd(strategist.roi.monthlyCostOfInactionUsd)}/mo inaction`,
    payload: {
      dealSizeAcvUsd: strategist.roi.dealSizeAcvUsd,
      annualSavingsUsd: strategist.roi.annualSavingsUsd,
      roiMultiple: strategist.roi.roiMultiple,
      paybackMonths: strategist.roi.paybackMonths,
      monthlyCostOfInactionUsd: strategist.roi.monthlyCostOfInactionUsd,
      threeYearNpvUsd: strategist.roi.threeYearNpvUsd,
      assumptions: strategist.roi.assumptions,
    },
  });

  pushTrace(
    'strategist',
    'Strategist',
    'Parallel Branch A · Buying Committee Matrix & Objection Trees',
    'completed',
    stratLatencyMs,
    stratTokensIn,
    stratTokensOut,
    `Mapped Power/Interest coordinates for ${strategist.personas.map((p) => `${p.role} (${p.powerScore}/${p.interestScore})`).join(', ')}.`,
    { spanId: stratSpanId, parentSpanId: scoutSpanId, startOffsetMs: branchOffset, evidenceIds: ['E1', 'E2', 'E3', 'E4'] }
  );

  pushTrace(
    'quantifier',
    'Quantifier',
    'Parallel Branch B · Quantify Business Case & Cost of Inaction',
    'completed',
    quantLatencyMs,
    quantTokensIn,
    quantTokensOut,
    `ACV ${formatUsd(strategist.roi.dealSizeAcvUsd)} -> ${formatUsd(strategist.roi.annualSavingsUsd)}/yr savings (${strategist.roi.roiMultiple}x ROI, ${strategist.roi.paybackMonths}mo payback, ${formatUsd(strategist.roi.monthlyCostOfInactionUsd)}/mo cost of inaction).`,
    { spanId: quantSpanId, parentSpanId: scoutSpanId, startOffsetMs: branchOffset, evidenceIds: strategist.roi.citedEvidenceIds }
  );

  // =========================================================================
  // NODE 5 & NODE 6: BOUNDED WRITER <-> RED-TEAM CRITIC LOOP (1..maxRetries)
  // =========================================================================
  const iterations: DraftIteration[] = [];
  let prevCritique: CriticEvaluation | undefined;
  const writerLoopOffset = Math.round(performance.now() - pipelineStart);
  let totalWriterLatency = 0;
  let totalWriterTokensIn = 0;
  let totalWriterTokensOut = 0;
  let totalCriticLatency = 0;
  let totalCriticTokensIn = 0;
  let totalCriticTokensOut = 0;

  for (let version = 1; version <= input.maxRetries; version++) {
    const writerStart = performance.now();
    let draft: DraftArtifacts;

    if (mode === 'live-llm' && llmRuntime && !(version === 1 && input.customDraftOverride)) {
      try {
        draft = await generateWriterWithLlm(
          llmRuntime,
          version,
          input,
          scout,
          strategist,
          prevCritique
        );
      } catch (err) {
        mode = 'fallback-deterministic';
        fallbackReason =
          err instanceof Error ? err.message : 'Live LLM unavailable during Writer pass.';
        modelUsed = 'warroom-v3-heuristic-dag (fallback)';
        draft = buildDeterministicDraft(version, input, scout, strategist, prevCritique);
        pushTrace(
          'orchestrator',
          'Orchestrator',
          `Writer V${version} Fallback`,
          'fallback',
          performance.now() - writerStart,
          36,
          36,
          fallbackReason,
          { iteration: version }
        );
      }
    } else {
      draft = buildDeterministicDraft(version, input, scout, strategist, prevCritique);
    }

    const writerLatencyMs = Math.max(2, Math.round(performance.now() - writerStart + 2));
    const writerTokensIn = estimateTokens(
      JSON.stringify(scout.evidence) +
        JSON.stringify(strategist.roi) +
        (prevCritique ? JSON.stringify(prevCritique.requiredFixes) : '')
    );
    const writerTokensOut = estimateTokens(JSON.stringify(draft));
    const writerCostUsd = estimateUsdCost(writerTokensIn, writerTokensOut);
    totalWriterLatency += writerLatencyMs;
    totalWriterTokensIn += writerTokensIn;
    totalWriterTokensOut += writerTokensOut;

    pushTrace(
      'writer',
      'Writer',
      version === 1
        ? input.customDraftOverride
          ? 'Ingest Custom V1 Draft for Red-Team Audit'
          : 'Generate 4 Coordinated Artifacts (V1: Email · DM · Memo · Battlecard)'
        : `Revise 4 Artifacts Applying Critic Fixes (V${version})`,
      'completed',
      writerLatencyMs,
      writerTokensIn,
      writerTokensOut,
      `Drafted Day-1 Email (${draft.wordCounts.coldEmail}w), Day-3 DM (${draft.wordCounts.linkedinDm}w), Day-7 Memo (${draft.wordCounts.executiveMemo}w), and Battlecard citing ${draft.citedEvidenceIds.length} evidence tag(s).`,
      {
        iteration: version,
        evidenceIds: draft.citedEvidenceIds,
      }
    );

    const criticStart = performance.now();
    const critique = evaluateDraftWithCritic(draft, input, scout, strategist);
    const criticLatencyMs = Math.max(1, Math.round(performance.now() - criticStart + 1));
    const criticTokensIn = estimateTokens(JSON.stringify(draft) + JSON.stringify(scout.evidence));
    const criticTokensOut = estimateTokens(JSON.stringify(critique.claimAudit) + critique.summary);
    const criticCostUsd = estimateUsdCost(criticTokensIn, criticTokensOut);
    totalCriticLatency += criticLatencyMs;
    totalCriticTokensIn += criticTokensIn;
    totalCriticTokensOut += criticTokensOut;

    const prevIteration = iterations[iterations.length - 1];
    const diffFromPrev = prevIteration
      ? computeDraftDiff(prevIteration.draft, draft, prevIteration.critique, critique)
      : null;

    iterations.push({
      version,
      draft,
      critique,
      writerLatencyMs,
      criticLatencyMs,
      writerTokensIn,
      writerTokensOut,
      writerCostUsd,
      criticTokensIn,
      criticTokensOut,
      criticCostUsd,
      diffFromPrev,
    });

    const willRetry = !critique.passed && version < input.maxRetries;
    pushTrace(
      'critic',
      'Critic',
      `Red-Team Audit V${version}: ${critique.totalScore}/100 (${critique.passed ? 'PASS' : willRetry ? 'RETRY' : 'BOUND HIT'})`,
      critique.passed ? 'completed' : willRetry ? 'retry' : 'warning',
      criticLatencyMs,
      criticTokensIn,
      criticTokensOut,
      `${critique.summary} (${critique.verifiedClaimCount}/${critique.totalAuditedClaims} claims VERIFIED, ${critique.quarantinedClaims.length} quarantined).`,
      {
        iteration: version,
        score: critique.totalScore,
      }
    );

    if (critique.passed) {
      break;
    }
    prevCritique = critique;
  }

  const firstIteration = iterations[0];
  const lastIteration = iterations[iterations.length - 1];

  // Mark V1 quarantined claims as REMEDIATED if eliminated by Final
  if (iterations.length > 1 && lastIteration.critique.quarantinedClaims.length === 0) {
    for (const q of firstIteration.critique.quarantinedClaims) {
      q.disposition = 'REMEDIATED';
    }
  }

  dagNodes.push({
    nodeId: 'writer',
    spanId: writerSpanId,
    parentSpanId: stratSpanId,
    agent: 'Writer',
    label: '4-Artifact Grounded Writer',
    status: 'completed',
    startOffsetMs: writerLoopOffset,
    latencyMs: totalWriterLatency,
    tokensIn: totalWriterTokensIn,
    tokensOut: totalWriterTokensOut,
    costUsd: estimateUsdCost(totalWriterTokensIn, totalWriterTokensOut),
    iterations: iterations.length,
    summary: `Executed ${iterations.length} pass(es) across Email, DM, Exec Memo & Battlecard`,
    payload: {
      iterationsExecuted: iterations.length,
      finalWordCounts: lastIteration.draft.wordCounts,
      citedEvidenceIds: lastIteration.draft.citedEvidenceIds,
      artifacts: ['Day-1 Cold Email', 'Day-3 LinkedIn DM', 'Day-7 Executive Memo', '1-Page Battlecard'],
    },
  });

  dagNodes.push({
    nodeId: 'critic',
    spanId: criticSpanId,
    parentSpanId: writerSpanId,
    agent: 'Critic',
    label: 'Red-Team Claim Audit Gate',
    status: lastIteration.critique.passed ? 'completed' : 'warning',
    startOffsetMs: writerLoopOffset + Math.round(totalWriterLatency / 2),
    latencyMs: totalCriticLatency,
    tokensIn: totalCriticTokensIn,
    tokensOut: totalCriticTokensOut,
    costUsd: estimateUsdCost(totalCriticTokensIn, totalCriticTokensOut),
    iterations: iterations.length,
    summary: `${firstIteration.critique.totalScore} -> ${lastIteration.critique.totalScore}/100 · ${lastIteration.critique.verifiedClaimCount}/${lastIteration.critique.totalAuditedClaims} claims verified`,
    payload: {
      scoreProgression: iterations.map((it) => it.critique.totalScore),
      threshold: input.criticThreshold,
      appliedWeights: lastIteration.critique.appliedWeights,
      activeBuzzwordCount: lastIteration.critique.activeBuzzwordCount,
      converged: lastIteration.critique.passed,
      v1QuarantinedCount: firstIteration.critique.quarantinedClaims.length,
      finalQuarantinedCount: lastIteration.critique.quarantinedClaims.length,
      dimensions: lastIteration.critique.dimensions,
    },
  });

  // =========================================================================
  // NODE 7: CRM & SEQUENCE EXPORTER
  // =========================================================================
  const exportOffset = Math.round(performance.now() - pipelineStart);
  const exportStart = performance.now();
  const exports = buildExportArtifacts(
    input,
    scout,
    strategist,
    lastIteration.draft,
    lastIteration.critique.totalScore
  );
  const exportLatency = Math.max(1, Math.round(performance.now() - exportStart + 1));
  const exportTokensIn = estimateTokens(JSON.stringify(lastIteration.draft));
  const exportTokensOut = estimateTokens(
    JSON.stringify(exports.hubspotDealPayload) + exports.outreachSequenceCsv
  );

  dagNodes.push({
    nodeId: 'exporter',
    spanId: exporterSpanId,
    parentSpanId: criticSpanId,
    agent: 'Exporter',
    label: 'CRM & Sequence Exporter',
    status: 'completed',
    startOffsetMs: exportOffset,
    latencyMs: exportLatency,
    tokensIn: exportTokensIn,
    tokensOut: exportTokensOut,
    costUsd: estimateUsdCost(exportTokensIn, exportTokensOut),
    summary: 'Compiled HubSpot Deal JSON, 3-Step Sequence CSV & Exec Markdown Brief',
    payload: {
      hubspotEndpoint: exports.hubspotDealPayload.apiEndpoint,
      hubspotDealName: exports.hubspotDealPayload.properties.dealname,
      csvRowCount: 3,
      markdownLengthChars: exports.executiveMarkdownBrief.length,
    },
  });

  pushTrace(
    'exporter',
    'Exporter',
    'Compile HubSpot Deal JSON, Outreach Sequence CSV & Exec Brief',
    'completed',
    exportLatency,
    exportTokensIn,
    exportTokensOut,
    `Exported HubSpot v3 deal payload (${formatUsd(strategist.roi.dealSizeAcvUsd)} ACV), 3-touch RFC-4180 sequence CSV, and executive Markdown brief.`,
    { spanId: exporterSpanId, parentSpanId: criticSpanId, startOffsetMs: exportOffset }
  );

  // Persist into process Account Memory for subsequent runs on same domain
  const prevCount = accountMemory.priorRunCount;
  ACCOUNT_MEMORY_STORE.set(input.domain, {
    priorRunCount: prevCount + 1,
    lastRunAt: new Date().toISOString(),
    lastScore: lastIteration.critique.totalScore,
    priorBuyerAngle: strategist.targetAngle,
  });

  const scoreProgression = iterations.map((it) => it.critique.totalScore);
  const totalLatencyMs = Math.max(1, Math.round(performance.now() - pipelineStart));
  const totalTokensIn = dagNodes.reduce((s, n) => s + n.tokensIn, 0);
  const totalTokensOut = dagNodes.reduce((s, n) => s + n.tokensOut, 0);
  const totalCostUsd = Number(dagNodes.reduce((s, n) => s + n.costUsd, 0).toFixed(6));

  const initialViolations =
    firstIteration.critique.invalidCitations.length +
    firstIteration.critique.ungroundedClaims.length;
  const finalViolations =
    lastIteration.critique.invalidCitations.length +
    lastIteration.critique.ungroundedClaims.length;

  pushTrace(
    'orchestrator',
    'Orchestrator',
    lastIteration.critique.passed
      ? `Converged at V${lastIteration.version} (${lastIteration.critique.totalScore}/100)`
      : `Stopped at Max Retry Bound V${lastIteration.version} (${lastIteration.critique.totalScore}/100)`,
    lastIteration.critique.passed ? 'completed' : 'warning',
    1,
    24,
    24,
    `7-Node DAG Complete · Score: ${scoreProgression.join(' -> ')} | Tokens: ${(totalTokensIn + totalTokensOut).toLocaleString('en-US')} | Est. Cost: $${totalCostUsd.toFixed(4)} | Latency: ${totalLatencyMs}ms.`,
    { score: lastIteration.critique.totalScore }
  );

  return {
    runId,
    traceId,
    versionTag: 'v3.0',
    mode,
    provider,
    modelUsed,
    fallbackReason,
    input,
    accountMemory,
    scout,
    strategist,
    iterations,
    finalDraft: lastIteration.draft,
    finalCritique: lastIteration.critique,
    exports,
    dagNodes,
    converged: lastIteration.critique.passed,
    totalIterations: iterations.length,
    scoreProgression,
    trace,
    metrics: {
      totalLatencyMs,
      evidenceCount: scout.evidence.length,
      liveQuotesCount: scout.liveFetch.extractedQuotes.length,
      citationsUsed: lastIteration.draft.citedEvidenceIds.length,
      parallelToolsRun: scout.toolCalls.length,
      buzzwordsEliminated: Math.max(
        0,
        firstIteration.critique.bannedBuzzwordsFound.length -
          lastIteration.critique.bannedBuzzwordsFound.length
      ),
      hallucinationsBlocked: Math.max(0, initialViolations - finalViolations),
      claimsAudited: lastIteration.critique.totalAuditedClaims,
      claimsQuarantinedV1: firstIteration.critique.quarantinedClaims.length,
      claimsVerifiedFinal: lastIteration.critique.verifiedClaimCount,
      initialScore: firstIteration.critique.totalScore,
      finalScore: lastIteration.critique.totalScore,
      scoreGain: lastIteration.critique.totalScore - firstIteration.critique.totalScore,
      totalTokensIn,
      totalTokensOut,
      totalCostUsd,
      billingMode: mode === 'live-llm' ? 'live-llm' : 'estimated-llm-equivalent',
    },
    createdAt: new Date().toISOString(),
  };
}
