// WarRoom AI — Project Ascension V3 Real Executable Control-Plane Handlers
// Registers 5 real domain handlers in src/lib/platform/controlPlane.ts:
//   - wr.research_account
//   - wr.map_stakeholders
//   - wr.build_business_case
//   - wr.generate_meeting_brief
//   - wr.record_winloss_learning
// Wires the full Add Account -> Collect Evidence -> Investigate Problems ->
// Verified-vs-Inferred Stakeholder Map -> Pre-Meeting Brief -> Discovery Findings ->
// Business Case -> Review -> Deal Outcomes loop with zero fabricated telemetry.

import type {
  ExecutableStepHandler,
  StepExecutionContext,
  StepExecutionResult,
} from '../platform/controlPlane';
import {
  extractCanonicalReadableText,
  safeFetchExternal,
  type SafeFetchResult,
} from '../platform/ssrf';
import type { RequestPrincipal } from '../platform/types';
import {
  addOrVerifyStakeholder,
  createOrUpsertAccountTwin,
  type RawBuyingSignal,
  type UpsertStakeholderInput,
} from './accountIntelligence';
import type { BusinessCaseLabInputPatch } from './businessCaseLab';
import { saveOrgCfoBusinessCase } from './businessCaseShare';
import {
  ingestCalendarEventAndBuildBrief,
  type CalendarAttendeeInput,
} from './crmCalendarConnectors';
import { extractHtmlSignals } from './tools';
import {
  generateRetrospectiveLearningBrief,
  recordWinLossLearning,
  type CreateWinLossLearningInput,
} from './winLossLearning';

export type ResearchHttpFetcher = (
  url: string,
  options?: { timeoutMs?: number }
) => Promise<SafeFetchResult>;

let testResearchFetcher: ResearchHttpFetcher | null = null;

export function setWarRoomResearchFetcherForTest(fetcher: ResearchHttpFetcher | null): void {
  testResearchFetcher = fetcher;
}

function buildRunPrincipal(ctx: StepExecutionContext): RequestPrincipal {
  return {
    authenticated: true,
    authMode: 'session-cookie',
    userId: ctx.run.createdBy || 'system_control_plane',
    email: ctx.run.createdBy.includes('@') ? ctx.run.createdBy : 'control-plane@warroom.local',
    displayName: 'WarRoom Control Plane Runtime',
    orgId: ctx.run.orgId,
    orgName: 'Active Organisation',
    orgSlug: ctx.run.orgId,
    role: 'partner',
    restrictedRoomIds: ctx.run.restrictedRoomId ? [ctx.run.restrictedRoomId] : [],
    availableOrgs: [],
  };
}

function pickFromInputs<T>(
  ctx: StepExecutionContext,
  key: string
): T | undefined {
  if (ctx.step.input && ctx.step.input[key] !== undefined) {
    return ctx.step.input[key] as T;
  }
  if (ctx.run.inputRefs && ctx.run.inputRefs[key] !== undefined) {
    return ctx.run.inputRefs[key] as T;
  }
  for (const dep of Object.values(ctx.dependencyOutputs)) {
    if (dep && dep[key] !== undefined) {
      return dep[key] as T;
    }
  }
  return undefined;
}

function normalizeTargetUrl(rawUrl?: string, domain?: string): { url: string; cleanDomain: string } {
  const candidate = (rawUrl || domain || '').trim();
  if (!candidate) return { url: '', cleanDomain: '' };
  const withProto = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
  try {
    const parsed = new URL(withProto);
    return {
      url: parsed.toString(),
      cleanDomain: parsed.hostname.toLowerCase().replace(/^www\./, ''),
    };
  } catch {
    return { url: withProto, cleanDomain: candidate.toLowerCase().replace(/^www\./, '') };
  }
}

// =============================================================================
// 1. wr.research_account — Real SSRF-Safe Public Web Retrieval + Evidence + Twin
// =============================================================================

async function researchAccountHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const companyName = (pickFromInputs<string>(ctx, 'companyName') || '').trim();
  const rawUrl = pickFromInputs<string>(ctx, 'companyUrl') || pickFromInputs<string>(ctx, 'targetUrl');
  const rawDomain = pickFromInputs<string>(ctx, 'domain');
  const industry = pickFromInputs<string>(ctx, 'industry');
  const annualContractTargetUsd = pickFromInputs<number>(ctx, 'annualContractTargetUsd');
  const customPains = pickFromInputs<Array<{ hypothesis: string; evidenceIds?: string[] }>>(
    ctx,
    'painHypotheses'
  );

  const { url, cleanDomain } = normalizeTargetUrl(rawUrl, rawDomain);
  if (!companyName && !cleanDomain) {
    return {
      status: 'failed',
      summary: 'Missing companyName or companyUrl/domain input for wr.research_account.',
      output: {},
      error: 'MISSING_ACCOUNT_TARGET',
      claimsProduced: 0,
      claimsSupported: 0,
      toolCallsExecuted: 0,
    };
  }

  const effectiveCompany = companyName || cleanDomain;
  const harvestedEvidenceIds: string[] = [];
  const observedSignals: RawBuyingSignal[] = [];
  let fetchStatus: 'fetched' | 'blocked_ssrf' | 'unreachable' | 'skipped' = 'skipped';
  let httpStatus: number | null = null;
  let pageTitle = '';

  if (url) {
    const fetcher = testResearchFetcher ?? safeFetchExternal;
    const res = await fetcher(url, { timeoutMs: 8000 });
    httpStatus = res.status;

    if (res.blockedReason || (res.error && res.error.includes('SSRF_BLOCKED'))) {
      fetchStatus = 'blocked_ssrf';
      return {
        status: 'failed',
        summary: `Blocked unsafe target URL "${url}": ${res.blockedReason || res.error}`,
        output: {
          companyName: effectiveCompany,
          domain: cleanDomain,
          fetchStatus,
          error: res.blockedReason || res.error,
        },
        error: res.blockedReason || res.error || 'SSRF_BLOCKED',
        claimsProduced: 0,
        claimsSupported: 0,
        toolCallsExecuted: 1,
      };
    }

    if (res.ok && res.body) {
      fetchStatus = 'fetched';
      const htmlIntel = extractHtmlSignals(res.body);
      const canonical = extractCanonicalReadableText(res.body);
      pageTitle = htmlIntel.title || canonical.title || cleanDomain;

      const summaryExcerpt =
        htmlIntel.metaDescription ||
        htmlIntel.headings[0] ||
        canonical.text.slice(0, 320);

      const primaryEv = await ctx.recordEvidence({
        claim: `${effectiveCompany} public homepage (${res.finalUrl}): "${pageTitle}" — ${summaryExcerpt.slice(0, 220)}`,
        classification: 'verified_fact',
        sourceUrl: res.finalUrl,
        documentRef: res.finalUrl,
        excerpt: canonical.text.slice(0, 500) || summaryExcerpt,
        sourceType: 'live_web',
        sourceReliability: 85,
        extractionMethod: 'warroom-ssrf-public-html-extractor',
      });
      harvestedEvidenceIds.push(primaryEv.id);

      if (htmlIntel.pricingSignals.length > 0 || htmlIntel.enterpriseSignals.length > 0) {
        const commercialList = [...htmlIntel.pricingSignals, ...htmlIntel.enterpriseSignals].slice(0, 5);
        const commEv = await ctx.recordEvidence({
          claim: `${effectiveCompany} public commercial signals detected: ${commercialList.join(', ')}`,
          classification: 'verified_fact',
          sourceUrl: res.finalUrl,
          documentRef: `${res.finalUrl} (HTML Commercial Signals)`,
          excerpt: `Extracted signals: ${commercialList.join('; ')}`,
          sourceType: 'live_web',
          sourceReliability: 82,
          extractionMethod: 'warroom-html-signal-extractor',
        });
        harvestedEvidenceIds.push(commEv.id);
        observedSignals.push({
          category: 'expansion',
          signalText: `Public site confirms commercial signals: ${commercialList.join(', ')}.`,
          sourceRef: res.finalUrl,
          sourceUrl: res.finalUrl,
          confidence: 84,
          verified: true,
          evidenceId: commEv.id,
        });
      }

      if (htmlIntel.securitySignals.length > 0) {
        const secEv = await ctx.recordEvidence({
          claim: `${effectiveCompany} public security & compliance signals: ${htmlIntel.securitySignals.join(', ')}`,
          classification: 'verified_fact',
          sourceUrl: res.finalUrl,
          documentRef: `${res.finalUrl} (Security Posture)`,
          excerpt: `Detected trust markers: ${htmlIntel.securitySignals.join('; ')}`,
          sourceType: 'live_web',
          sourceReliability: 86,
          extractionMethod: 'warroom-html-signal-extractor',
        });
        harvestedEvidenceIds.push(secEv.id);
        observedSignals.push({
          category: 'security_compliance',
          signalText: `Public site cites security posture: ${htmlIntel.securitySignals.join(', ')}.`,
          sourceRef: res.finalUrl,
          sourceUrl: res.finalUrl,
          confidence: 86,
          verified: true,
          evidenceId: secEv.id,
        });
      }

      if (htmlIntel.techHints.length > 0) {
        const techEv = await ctx.recordEvidence({
          claim: `${effectiveCompany} public frontend/stack markers observed: ${htmlIntel.techHints.join(', ')}`,
          classification: 'verified_fact',
          sourceUrl: res.finalUrl,
          documentRef: `${res.finalUrl} (HTML Tech Hints)`,
          excerpt: `Observed markup hints: ${htmlIntel.techHints.join('; ')}`,
          sourceType: 'live_web',
          sourceReliability: 80,
          extractionMethod: 'warroom-html-signal-extractor',
        });
        harvestedEvidenceIds.push(techEv.id);
        observedSignals.push({
          category: 'tech_change',
          signalText: `Observed public stack markers on ${cleanDomain}: ${htmlIntel.techHints.join(', ')}.`,
          sourceRef: res.finalUrl,
          sourceUrl: res.finalUrl,
          confidence: 80,
          verified: true,
          evidenceId: techEv.id,
        });
      }
    } else {
      fetchStatus = 'unreachable';
    }
  }

  const principal = buildRunPrincipal(ctx);
  const derivedPainHypotheses =
    customPains && customPains.length > 0
      ? customPains
      : harvestedEvidenceIds.length > 0
        ? [
            {
              hypothesis: `Operational alignment around ${effectiveCompany}'s public priorities observed on ${cleanDomain} requires discovery validation.`,
              evidenceIds: [harvestedEvidenceIds[0]],
            },
          ]
        : [
            {
              hypothesis: `No live public evidence retrieved for ${effectiveCompany}; operational pain hypotheses remain unverified.`,
              evidenceIds: [],
            },
          ];

  const created = await createOrUpsertAccountTwin(principal, {
    companyName: effectiveCompany,
    domain: cleanDomain || `${effectiveCompany.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
    industry: industry || 'Enterprise Account (Pending Classification)',
    annualContractTargetUsd: annualContractTargetUsd || 0,
    scrapingSummary:
      fetchStatus === 'fetched'
        ? `Fetched live public page (${url}, HTTP ${httpStatus}) and recorded ${harvestedEvidenceIds.length} verified evidence item(s).`
        : `Public fetch returned ${fetchStatus} (HTTP ${httpStatus ?? 0}); zero fabricated claims inserted.`,
    buyingSignals: observedSignals,
    painHypotheses: derivedPainHypotheses,
  });

  return {
    status: 'completed',
    summary:
      fetchStatus === 'fetched'
        ? `Researched ${effectiveCompany} (${cleanDomain}): fetched HTTP ${httpStatus}, recorded ${harvestedEvidenceIds.length} verified evidence item(s), persisted account twin ${created.account.id}.`
        : `Created account twin ${created.account.id} for ${effectiveCompany} (${fetchStatus}); 0 fabricated claims generated.`,
    output: {
      accountId: created.account.id,
      entityId: created.account.entityId,
      companyName: created.account.companyName,
      domain: created.account.domain,
      pageTitle,
      fetchStatus,
      httpStatus,
      harvestedEvidenceIds,
      allEvidenceIds: harvestedEvidenceIds,
      observedSignalsCount: observedSignals.length,
      painHypothesesCount: created.account.painHypotheses.length,
    },
    evidenceIds: harvestedEvidenceIds,
    claimsProduced: Math.max(1, harvestedEvidenceIds.length),
    claimsSupported: harvestedEvidenceIds.length,
    toolCallsExecuted: url ? 2 : 1,
    telemetry: { source: 'deterministic_local', tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

// =============================================================================
// 2. wr.map_stakeholders — Verified-vs-Inferred Stakeholder Classification Gate
// =============================================================================

async function mapStakeholdersHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const accountId = pickFromInputs<string>(ctx, 'accountId');
  if (!accountId) {
    return {
      status: 'failed',
      summary: 'Missing accountId for wr.map_stakeholders.',
      output: {},
      error: 'MISSING_ACCOUNT_ID',
      claimsProduced: 0,
      claimsSupported: 0,
      toolCallsExecuted: 0,
    };
  }

  const rawStakeholders =
    pickFromInputs<UpsertStakeholderInput[]>(ctx, 'stakeholders') ?? [];
  const principal = buildRunPrincipal(ctx);

  const warnings: string[] = [];
  const processedIds: string[] = [];
  const evidenceIds: string[] = [];
  let latestAccount = null;

  for (const stk of rawStakeholders) {
    const res = await addOrVerifyStakeholder(principal, accountId, stk);
    latestAccount = res.account;
    processedIds.push(res.stakeholder.id);
    warnings.push(...res.warnings);
    evidenceIds.push(...res.stakeholder.evidenceIds);
  }

  const verifiedStakeholders = (latestAccount?.stakeholders ?? []).filter(
    (s) => s.verificationStatus === 'verified'
  );
  const inferredStakeholders = (latestAccount?.stakeholders ?? []).filter(
    (s) => s.verificationStatus === 'inferred'
  );

  return {
    status: 'completed',
    summary: `Mapped ${processedIds.length} stakeholder(s) on ${accountId}: ${verifiedStakeholders.length} VERIFIED, ${inferredStakeholders.length} INFERRED (${warnings.length} provenance warning(s)).`,
    output: {
      accountId,
      processedStakeholderIds: processedIds,
      verifiedStakeholders: verifiedStakeholders.map((s) => ({
        id: s.id,
        name: s.name,
        title: s.title,
        role: s.role,
        sourceRef: s.sourceRef,
      })),
      inferredStakeholders: inferredStakeholders.map((s) => ({
        id: s.id,
        name: s.name,
        title: s.title,
        role: s.role,
      })),
      verifiedCount: verifiedStakeholders.length,
      inferredCount: inferredStakeholders.length,
      warnings,
      allEvidenceIds: evidenceIds,
    },
    evidenceIds,
    claimsProduced: Math.max(1, processedIds.length),
    claimsSupported: verifiedStakeholders.length,
    toolCallsExecuted: Math.max(1, rawStakeholders.length),
    telemetry: { source: 'deterministic_local', tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

// =============================================================================
// 3. wr.build_business_case — Deterministic 4-Tier CFO Business Case Lab
// =============================================================================

async function buildBusinessCaseHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const accountId = pickFromInputs<string>(ctx, 'accountId');
  const companyName = pickFromInputs<string>(ctx, 'companyName') || 'Target Account';
  const companyDomain = pickFromInputs<string>(ctx, 'domain') || '';
  const inputsPatch = pickFromInputs<BusinessCaseLabInputPatch>(ctx, 'businessCaseInputs');
  const discountRateWacc = pickFromInputs<number>(ctx, 'discountRateWacc');

  if (!accountId) {
    return {
      status: 'failed',
      summary: 'Missing accountId for wr.build_business_case.',
      output: {},
      error: 'MISSING_ACCOUNT_ID',
      claimsProduced: 0,
      claimsSupported: 0,
      toolCallsExecuted: 0,
    };
  }

  const principal = buildRunPrincipal(ctx);
  const { report } = await saveOrgCfoBusinessCase(principal, {
    accountId,
    accountName: companyName,
    companyDomain,
    inputsPatch,
    discountRateWacc,
  });

  const ev = await ctx.recordEvidence({
    claim: `CFO Business Case (${report.epistemicAudit.cfoReadinessGrade}) for ${companyName}: Base 3Y Net $${report.scenarios.base.threeYearNetValueUsd.toLocaleString('en-US')}, ROI ${report.scenarios.base.roiPct ?? 'N/A'}%, Payback ${report.scenarios.base.paybackMonths ?? 'N/A'}mo (${report.epistemicAudit.cfoTrustedCount}/${report.epistemicAudit.totalLineItems} customer/verified inputs).`,
    classification:
      report.epistemicAudit.cfoReadinessGrade === 'cfo_ready' ? 'verified_fact' : 'hypothesis',
    documentRef: `cfo_business_case:${accountId}`,
    excerpt: report.epistemicAudit.disclaimer,
    sourceType: 'financial_model',
    sourceReliability: report.epistemicAudit.cfoTrustedSharePct,
    extractionMethod: 'deterministic-4-tier-cfo-calculator',
  });

  return {
    status: 'completed',
    summary: `Built 4-tier CFO Business Case for ${companyName}: ${report.epistemicAudit.cfoReadinessGrade} (Base 3Y Net $${report.scenarios.base.threeYearNetValueUsd.toLocaleString('en-US')}, Payback ${report.scenarios.base.paybackMonths ?? 'N/A'}mo).`,
    output: {
      accountId,
      companyName,
      cfoReadinessGrade: report.epistemicAudit.cfoReadinessGrade,
      scenarios: report.scenarios,
      epistemicAudit: report.epistemicAudit,
      sensitivityMatrix: report.sensitivityMatrix,
      riskAssumptions: report.riskAssumptions,
      allEvidenceIds: [ev.id],
    },
    evidenceIds: [ev.id],
    claimsProduced: 1,
    claimsSupported: report.epistemicAudit.missingCustomerBaseline ? 0 : 1,
    toolCallsExecuted: 1,
    telemetry: { source: 'deterministic_local', tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

// =============================================================================
// 4. wr.generate_meeting_brief — Evidence-Backed Pre-Meeting Brief from Calendar
// =============================================================================

async function generateMeetingBriefHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const accountId = pickFromInputs<string>(ctx, 'accountId');
  const companyName = pickFromInputs<string>(ctx, 'companyName');
  const companyDomain = pickFromInputs<string>(ctx, 'domain');
  const provider =
    pickFromInputs<'google_calendar' | 'outlook_calendar'>(ctx, 'calendarProvider') ||
    'google_calendar';
  const eventId =
    pickFromInputs<string>(ctx, 'calendarEventId') || `evt_${ctx.run.id}`;
  const meetingTitle =
    pickFromInputs<string>(ctx, 'meetingTitle') ||
    `Executive Discovery & Business Case Review — ${companyName || 'Account'}`;
  const scheduledStart =
    pickFromInputs<string>(ctx, 'scheduledStart') || new Date().toISOString();
  const attendees =
    pickFromInputs<CalendarAttendeeInput[]>(ctx, 'attendees') ?? [];
  const agendaNotes = pickFromInputs<string>(ctx, 'agendaNotes');

  const principal = buildRunPrincipal(ctx);
  const { brief } = await ingestCalendarEventAndBuildBrief(principal, {
    provider,
    eventId,
    title: meetingTitle,
    startTime: scheduledStart,
    attendees,
    accountId,
    companyName,
    companyDomain,
    agendaNotes,
    disableLiveLlm: ctx.run.inputRefs.disableLiveLlm === true,
  });

  const linkedEvIds = brief.verifiedEvidenceSummary.map((e) => e.evidenceId);

  return {
    status: 'completed',
    summary: `Generated evidence-backed Pre-Meeting Brief ${brief.id} (${brief.headline}).`,
    output: {
      briefId: brief.id,
      accountId: brief.accountId,
      companyName: brief.companyName,
      headline: brief.headline,
      verifiedFactsCount: brief.verifiedEvidenceSummary.length,
      openHypothesesCount: brief.openHypothesesToValidate.length,
      discoveryQuestions: brief.tailoredDiscoveryQuestions,
      attendeeCount: brief.attendeeMapping.length,
      approvalStatus: brief.approvalStatus,
      allEvidenceIds: linkedEvIds,
    },
    evidenceIds: linkedEvIds,
    claimsProduced: Math.max(1, brief.executiveTalkingPoints.length),
    claimsSupported: Math.min(brief.executiveTalkingPoints.length, linkedEvIds.length),
    toolCallsExecuted: 1,
    telemetry: { source: 'deterministic_local', tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

// =============================================================================
// 5. wr.record_winloss_learning — Human-Review-Gated Win-Loss Learning Loop
// =============================================================================

async function recordWinLossLearningHandler(ctx: StepExecutionContext): Promise<StepExecutionResult> {
  const accountId = pickFromInputs<string>(ctx, 'accountId');
  const companyName = pickFromInputs<string>(ctx, 'companyName') || 'Account';
  const winLossPayload = pickFromInputs<Partial<CreateWinLossLearningInput>>(ctx, 'winLossOutcome');

  if (!winLossPayload?.dealStatus) {
    return {
      status: 'failed',
      summary: 'Missing winLossOutcome.dealStatus for wr.record_winloss_learning.',
      output: {},
      error: 'MISSING_WINLOSS_OUTCOME',
      claimsProduced: 0,
      claimsSupported: 0,
      toolCallsExecuted: 0,
    };
  }

  const principal = buildRunPrincipal(ctx);
  const record = await recordWinLossLearning(principal, {
    accountId,
    companyName: winLossPayload.companyName || companyName,
    dealStatus: winLossPayload.dealStatus,
    actualAcvUsd: winLossPayload.actualAcvUsd,
    competitorInvolved: winLossPayload.competitorInvolved,
    incorrectInitialHypotheses: winLossPayload.incorrectInitialHypotheses,
    missingStakeholders: winLossPayload.missingStakeholders,
    recurringObjections: winLossPayload.recurringObjections,
    effectiveDiscoveryQuestions: winLossPayload.effectiveDiscoveryQuestions,
    unsupportedBusinessCaseAssumptions: winLossPayload.unsupportedBusinessCaseAssumptions,
    prepBaselineMinutes: winLossPayload.prepBaselineMinutes,
    prepActualMinutes: winLossPayload.prepActualMinutes,
  });

  const retrospective = await generateRetrospectiveLearningBrief(principal, {
    disableLiveLlm: ctx.run.inputRefs.disableLiveLlm === true,
  });

  const ev = await ctx.recordEvidence({
    claim: `Documented Win-Loss Learning (${record.dealStatus.toUpperCase()}) for ${record.companyName}: ${record.incorrectInitialHypotheses.length} incorrect hypothesis(es), ${record.missingStakeholders.length} missing stakeholder(s), ${record.unsupportedBusinessCaseAssumptions.length} unsupported business-case assumption(s).`,
    classification: 'verified_fact',
    documentRef: `win_loss_learning:${record.id}`,
    excerpt: retrospective.executiveSummary,
    sourceType: 'crm_record',
    sourceReliability: 95,
    extractionMethod: 'win-loss-learning-loop-e',
  });

  return {
    status: 'completed',
    summary: `Recorded Win-Loss Learning ${record.id} (${record.dealStatus.toUpperCase()}) for human review; autoMutatedScoringModels=false.`,
    output: {
      learningId: record.id,
      accountId: record.accountId ?? accountId ?? null,
      dealStatus: record.dealStatus,
      reviewStatus: record.reviewStatus,
      autoMutatedScoringModels: false,
      proposalsCount: retrospective.proposalsForHumanReview.length,
      retrospectiveBriefSummary: retrospective.executiveSummary,
      allEvidenceIds: [ev.id],
    },
    evidenceIds: [ev.id],
    claimsProduced: 1,
    claimsSupported: 1,
    toolCallsExecuted: 1,
    telemetry: { source: 'deterministic_local', tokensInput: null, tokensOutput: null, costUsd: null },
  };
}

export const WARROOM_V3_HANDLERS: Record<string, ExecutableStepHandler> = {
  'wr.research_account': researchAccountHandler,
  'wr.map_stakeholders': mapStakeholdersHandler,
  'wr.build_business_case': buildBusinessCaseHandler,
  'wr.generate_meeting_brief': generateMeetingBriefHandler,
  'wr.record_winloss_learning': recordWinLossLearningHandler,
};
