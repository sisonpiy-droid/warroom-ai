// WarRoom AI — Persistent Account Digital Twin, Stakeholder Graph,
// Deterministic Customer Business Case Modeller, Meeting Prep & Deal Risk Engine.
// Strictly tenant-isolated via RequestPrincipal + Project Ascension store.
// Epistemic rules:
//   - Stakeholders are explicitly tagged 'verified' vs 'inferred' (never fabricated).
//   - Business case inputs are explicitly tagged 'measured' vs 'hypothesis' (never guaranteed ROI).
//   - Buying signals pass deterministic noise/rumor filtering.
//   - Account intelligence older than 90 days is flagged as stale requiring refresh.

import crypto from 'node:crypto';
import {
  appendAuditLog,
  canPrincipalAccessRecord,
  hasRoleAtLeast,
  loadPlatformState,
  mutatePlatformState,
} from '../platform/store';
import { canonicalizeEntityKey } from '../platform/memory';
import { computeEvidenceHash } from '../platform/evidence';
import {
  isExaConfigured,
  isFirecrawlConfigured,
  runLiveAccountIntelligence,
} from './liveAccountEnrichment';
import type {
  EvidenceRecord,
  MemoryRecord,
  OutcomeRecord,
  RequestPrincipal,
} from '../platform/types';
import {
  calculateDeterministicBusinessCase,
  DEFAULT_BUSINESS_CASE_INPUTS,
  MAX_BUYING_SIGNAL_AGE_DAYS,
  normalizeBusinessCaseInputs,
  STALE_ACCOUNT_THRESHOLD_DAYS,
  type AccountClaimAuditResult,
  type AccountDigitalTwin,
  type AccountDigitalTwinView,
  type AccountsPortfolioSummary,
  type AccountStalenessReport,
  type BusinessCaseInputPatch,
  type BusinessCaseOutput,
  type BuyingSignal,
  type CompetitiveBattlecard,
  type DealOutcomeHistoryItem,
  type DealOutcomeStatus,
  type DealRiskAssessment,
  type DealRiskFlag,
  type FilteredBuyingSignalsResult,
  type MeetingNoteRecord,
  type MeetingPrepBrief,
  type ObjectionIntel,
  type PainHypothesis,
  type RawBuyingSignal,
  type ScrapingRunSnapshot,
  type StakeholderNode,
  type StakeholderRole,
  type StakeholderStance,
  type StakeholderVerificationStatus,
} from './businessCaseModel';

export * from './businessCaseModel';

export interface CreateAccountInput {
  companyName: string;
  domain: string;
  industry?: string;
  stage?: string;
  annualContractTargetUsd?: number;
  restrictedRoomId?: string;
  lastRefreshedAt?: string;
  scrapingSummary?: string;
  criticScore?: number;
  traceId?: string;
  buyingSignals?: RawBuyingSignal[];
  stakeholders?: UpsertStakeholderInput[];
  painHypotheses?: Array<{
    hypothesis: string;
    evidenceIds?: string[];
    verifiedByCustomer?: boolean;
  }>;
  battlecards?: Array<{
    competitor: string;
    differentiationPoints: Array<{
      point: string;
      evidenceIds?: string[];
      status?: 'verified' | 'hypothesis';
    }>;
    landmines?: string[];
    honestTradeoffs?: string[];
  }>;
  objections?: Array<{
    objection: string;
    stakeholderRole?: StakeholderRole;
    rebuttal: string;
    evidenceIds?: string[];
  }>;
  businessCase?: BusinessCaseInputPatch;
}

export interface UpsertStakeholderInput {
  id?: string;
  name?: string;
  title: string;
  role: StakeholderRole;
  verificationStatus?: StakeholderVerificationStatus;
  stance?: StakeholderStance;
  influenceScore?: number;
  sourceRef?: string;
  evidenceIds?: string[];
  notes?: string;
}

export interface IngestMeetingNotesInput {
  meetingDate?: string;
  attendees?: string[];
  summary?: string;
  rawNotes: string;
}

export interface DealOutcomeInput {
  status: DealOutcomeStatus;
  actualAcvUsd?: number;
  expectedOutcome: string;
  actualOutcome: string;
  winLossLesson?: string;
  baselineMinutes?: number;
  actualMinutes?: number;
}

export interface RefreshSignalsInput {
  source?: string;
  summary?: string;
  buyingSignals?: RawBuyingSignal[];
  criticScore?: number;
  traceId?: string;
}

const VALID_ROLES = new Set<StakeholderRole>([
  'champion',
  'economic_buyer',
  'technical_evaluator',
  'blocker',
]);

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function normalizeDomain(raw: string, fallbackName: string): string {
  const trimmed = (raw || '').trim().toLowerCase();
  if (trimmed) {
    try {
      const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
      return parsed.hostname.replace(/^www\./, '');
    } catch {
      const cleaned = trimmed.replace(/^www\./, '').replace(/\/.*$/, '');
      if (cleaned.includes('.')) return cleaned;
    }
  }
  const slug = fallbackName.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'account';
  return `${slug}.com`;
}

// =============================================================================
// 1. STALENESS DETECTOR (>90 DAYS), SIGNAL FILTER, CLAIM & HYPOTHESIS AUDITORS
// =============================================================================

export function assessAccountStaleness(
  account: Pick<AccountDigitalTwin, 'lastRefreshedAt' | 'buyingSignals'>,
  nowMs: number = Date.now()
): AccountStalenessReport {
  const refreshedMs = Date.parse(account.lastRefreshedAt);
  const ageDays = Number.isFinite(refreshedMs)
    ? Math.max(0, (nowMs - refreshedMs) / 86_400_000)
    : STALE_ACCOUNT_THRESHOLD_DAYS + 1;
  const roundedAge = Number(ageDays.toFixed(1));
  const isStale = ageDays > STALE_ACCOUNT_THRESHOLD_DAYS;
  const freshnessStatus: AccountStalenessReport['freshnessStatus'] =
    ageDays <= 30 ? 'fresh' : ageDays <= STALE_ACCOUNT_THRESHOLD_DAYS ? 'aging' : 'stale';

  const staleSignalIds = account.buyingSignals
    .filter((s) => {
      const obs = Date.parse(s.observedAt);
      if (!Number.isFinite(obs)) return true;
      return (nowMs - obs) / 86_400_000 > STALE_ACCOUNT_THRESHOLD_DAYS;
    })
    .map((s) => s.id);

  const allSignalsStale =
    account.buyingSignals.length > 0 && staleSignalIds.length === account.buyingSignals.length;
  const refreshRequired = isStale || allSignalsStale;

  const reason = isStale
    ? `Account intelligence is ${roundedAge} days old (exceeds ${STALE_ACCOUNT_THRESHOLD_DAYS}-day freshness policy). Refresh live signals before executive outreach.`
    : allSignalsStale
      ? `All ${staleSignalIds.length} recorded buying signal(s) are >${STALE_ACCOUNT_THRESHOLD_DAYS} days old and require re-verification.`
      : freshnessStatus === 'aging'
        ? `Account intelligence is aging (${roundedAge} days old). Schedule refresh within ${Math.max(1, Math.round(STALE_ACCOUNT_THRESHOLD_DAYS - ageDays))} day(s).`
        : `Account intelligence is fresh (${roundedAge} days old).`;

  return {
    isStale,
    freshnessStatus,
    ageDays: roundedAge,
    thresholdDays: STALE_ACCOUNT_THRESHOLD_DAYS,
    staleSignalIds,
    refreshRequired,
    reason,
  };
}

const FABRICATED_CLAIM_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bguaranteed?\b/i, reason: 'Unverified guarantee claim ("guaranteed") prohibited.' },
  { pattern: /\binstant\s+roi\b/i, reason: 'Unverified "instant ROI" claim rejected.' },
  { pattern: /\b100%\s*(?:roi|savings|uptime|success|certainty|accuracy)\b/i, reason: 'Absolute 100% performance claim rejected.' },
  { pattern: /\bzero\s+(?:risk|churn|downtime|effort)\b/i, reason: 'Absolute zero-risk/zero-churn claim rejected.' },
  { pattern: /#1\s+(?:in\s+the\s+world|globally|platform|vendor|leader)\b/i, reason: 'Unverified #1 market superlative rejected.' },
  { pattern: /\bgartner\s+magic\s+quadrant\b/i, reason: 'Uncited Gartner analyst claim rejected.' },
  { pattern: /\bproven\s+to\s+(?:triple|quadruple|10x|double\s+overnight)\b/i, reason: 'Unverified multiplier guarantee rejected.' },
];

export function auditAccountClaim(
  claimText: string,
  validEvidenceIds: Iterable<string>
): AccountClaimAuditResult {
  const trimmed = (claimText || '').trim();
  const validSet = new Set(Array.from(validEvidenceIds).map((id) => id.trim().toUpperCase()));
  const reasons: string[] = [];

  if (trimmed.length < 8) {
    return {
      accepted: false,
      classification: 'rejected_fabricated_claim',
      reasons: ['Claim text is empty or too short to verify.'],
      citedValidIds: [],
      invalidCitations: [],
    };
  }

  // Extract inline citations like [E1], [EV-WR-001], [EV-1A2B3C]
  const citeMatches = Array.from(trimmed.matchAll(/\[((?:EV-[A-Z0-9-]+)|(?:E\d+))\]/gi));
  const citedValidIds: string[] = [];
  const invalidCitations: string[] = [];

  for (const m of citeMatches) {
    const id = m[1].toUpperCase();
    if (validSet.has(id)) {
      if (!citedValidIds.includes(id)) citedValidIds.push(id);
    } else {
      if (!invalidCitations.includes(id)) invalidCitations.push(id);
    }
  }

  if (invalidCitations.length > 0) {
    reasons.push(`Fabricated or out-of-scope citation ID(s): ${invalidCitations.join(', ')}.`);
  }

  for (const rule of FABRICATED_CLAIM_PATTERNS) {
    if (rule.pattern.test(trimmed)) {
      reasons.push(rule.reason);
    }
  }

  // Quantitative currency/percentage claims MUST cite at least one valid in-scope evidence ID
  const hasQuantStat =
    /\$[\d,.]+\s*(?:k|m|b|million|billion)?\b/i.test(trimmed) ||
    /\b\d{2,3}(?:\.\d+)?%\b/.test(trimmed);
  if (hasQuantStat && citedValidIds.length === 0) {
    reasons.push('Uncited quantitative financial/percentage claim lacks verifiable account evidence.');
  }

  if (reasons.length > 0) {
    return {
      accepted: false,
      classification: 'rejected_fabricated_claim',
      reasons,
      citedValidIds,
      invalidCitations,
    };
  }

  if (citedValidIds.length > 0) {
    return {
      accepted: true,
      classification: 'verified_fact',
      reasons: [`Grounded in ${citedValidIds.length} verified account evidence ID(s).`],
      citedValidIds,
      invalidCitations: [],
    };
  }

  return {
    accepted: true,
    classification: 'supported_hypothesis',
    reasons: ['Qualitative hypothesis without fabricated metrics; validate during customer discovery.'],
    citedValidIds: [],
    invalidCitations: [],
  };
}

export function flagUnsupportedPainHypotheses(
  hypotheses: Array<{
    id?: string;
    hypothesis: string;
    evidenceIds?: string[];
    verifiedByCustomer?: boolean;
  }>,
  validEvidenceIds: Iterable<string>
): PainHypothesis[] {
  const validSet = new Set(Array.from(validEvidenceIds).map((id) => id.trim().toUpperCase()));

  return hypotheses
    .filter((h) => h.hypothesis?.trim().length >= 6)
    .map((h) => {
      const cleanText = h.hypothesis.trim();
      const matchedIds = (h.evidenceIds ?? [])
        .map((id) => id.trim().toUpperCase())
        .filter((id) => validSet.has(id));

      if (h.verifiedByCustomer) {
        return {
          id: h.id || `pain_${crypto.randomBytes(4).toString('hex')}`,
          hypothesis: cleanText,
          status: 'verified_by_customer',
          evidenceIds: matchedIds,
          flaggedUnsupported: false,
          discoveryValidationQuestion: `How are you currently quantifying the impact of "${cleanText.slice(0, 75)}" this quarter?`,
        };
      }

      if (matchedIds.length > 0) {
        return {
          id: h.id || `pain_${crypto.randomBytes(4).toString('hex')}`,
          hypothesis: cleanText,
          status: 'evidence_backed',
          evidenceIds: matchedIds,
          flaggedUnsupported: false,
          discoveryValidationQuestion: `Based on [${matchedIds[0]}], how severely does "${cleanText.slice(0, 70)}" affect your quarterly roadmap?`,
        };
      }

      return {
        id: h.id || `pain_${crypto.randomBytes(4).toString('hex')}`,
        hypothesis: cleanText,
        status: 'unverified_hypothesis',
        evidenceIds: [],
        flaggedUnsupported: true,
        flagReason:
          'Unsupported pain hypothesis: no verified account evidence or customer confirmation linked yet.',
        discoveryValidationQuestion: `We hypothesize "${cleanText.slice(0, 75)}" may be a bottleneck — is this an active priority for your team or a false assumption?`,
      };
    });
}

const NOISE_SIGNAL_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(rumor|rumour|unconfirmed|anonymous\s+forum|blind\s+post|hearsay|unverified\s+gossip|heard\s+from\s+a\s+friend|speculat(?:ion|ed))\b/i,
    reason: 'Filtered unverified rumor/hearsay signal.',
  },
  {
    pattern: /\b(office\s+picnic|holiday\s+hours|intern\s+mixer|best\s+places?\s+to\s+work|charity\s+5k|happy\s+new\s+year|swag\s+giveaway|pizza\s+friday)\b/i,
    reason: 'Filtered non-buying PR/culture noise.',
  },
];

export function filterBuyingSignals(
  rawSignals: RawBuyingSignal[],
  existingSignals: BuyingSignal[] = [],
  nowMs: number = Date.now()
): FilteredBuyingSignalsResult {
  const acceptedSignals: BuyingSignal[] = [];
  const rejectedSignals: FilteredBuyingSignalsResult['rejectedSignals'] = [];

  const seenFingerprints = new Set<string>(
    existingSignals.map((s) => s.signalText.trim().toLowerCase().replace(/\s+/g, ' '))
  );

  for (const raw of rawSignals) {
    const text = (raw.signalText || '').trim();
    const sourceRef = (raw.sourceRef || '').trim();

    if (text.length < 12) {
      rejectedSignals.push({
        signalText: text,
        sourceRef,
        reason: 'Signal description too brief (<12 chars) to be actionable.',
      });
      continue;
    }

    if (!sourceRef) {
      rejectedSignals.push({
        signalText: text,
        sourceRef: '(missing)',
        reason: 'Filtered signal without verifiable sourceRef provenance.',
      });
      continue;
    }

    const noiseMatch = NOISE_SIGNAL_PATTERNS.find((rule) => rule.pattern.test(`${text} ${sourceRef}`));
    if (noiseMatch) {
      rejectedSignals.push({ signalText: text, sourceRef, reason: noiseMatch.reason });
      continue;
    }

    const confidence = typeof raw.confidence === 'number' ? clamp(Math.round(raw.confidence), 0, 100) : 75;
    if (confidence < 55) {
      rejectedSignals.push({
        signalText: text,
        sourceRef,
        reason: `Filtered low-confidence signal (${confidence}/100 < 55 minimum threshold).`,
      });
      continue;
    }

    const observedAt = raw.observedAt && Number.isFinite(Date.parse(raw.observedAt))
      ? new Date(raw.observedAt).toISOString()
      : new Date(nowMs).toISOString();
    const ageDays = (nowMs - Date.parse(observedAt)) / 86_400_000;
    if (ageDays > MAX_BUYING_SIGNAL_AGE_DAYS) {
      rejectedSignals.push({
        signalText: text,
        sourceRef,
        reason: `Filtered expired signal (${Math.round(ageDays)} days old > ${MAX_BUYING_SIGNAL_AGE_DAYS}-day noise cutoff).`,
      });
      continue;
    }

    const fp = text.toLowerCase().replace(/\s+/g, ' ');
    if (seenFingerprints.has(fp)) {
      rejectedSignals.push({
        signalText: text,
        sourceRef,
        reason: 'Filtered duplicate buying signal.',
      });
      continue;
    }
    seenFingerprints.add(fp);

    acceptedSignals.push({
      id: `sig_${crypto.randomBytes(4).toString('hex')}`,
      category: raw.category ?? 'expansion',
      signalText: text,
      sourceRef,
      sourceUrl: raw.sourceUrl?.trim() || undefined,
      observedAt,
      confidence,
      verified: Boolean(raw.verified ?? (confidence >= 75 && Boolean(sourceRef))),
      evidenceId: raw.evidenceId,
    });
  }

  return { acceptedSignals, rejectedSignals };
}

export function sanitizeStakeholderInput(
  input: UpsertStakeholderInput,
  verifiedByEmail?: string
): { stakeholder: StakeholderNode; warnings: string[] } {
  const warnings: string[] = [];
  const role: StakeholderRole = VALID_ROLES.has(input.role)
    ? input.role
    : 'technical_evaluator';
  const title = (input.title || '').trim() || 'Stakeholder Role Unspecified';
  const rawName = (input.name || '').trim();
  const hasRealName = rawName.length >= 2 && !/^unidentified/i.test(rawName);
  const name = hasRealName ? rawName : `Unidentified (${title})`;

  const sourceRef = input.sourceRef?.trim() || undefined;
  const evidenceIds = (input.evidenceIds ?? []).map((id) => id.trim()).filter(Boolean);
  const hasProvenance = Boolean((sourceRef && sourceRef.length >= 4) || evidenceIds.length > 0);

  let verificationStatus: StakeholderVerificationStatus =
    input.verificationStatus === 'verified' ? 'verified' : 'inferred';

  if (verificationStatus === 'verified' && (!hasProvenance || !hasRealName)) {
    verificationStatus = 'inferred';
    warnings.push(
      'Demoted stakeholder to inferred: verified status requires both a real identified name and a verifiable sourceRef or evidenceId.'
    );
  }

  const now = new Date().toISOString();
  const stakeholder: StakeholderNode = {
    id: input.id || `stk_${crypto.randomBytes(4).toString('hex')}`,
    name,
    title,
    role,
    verificationStatus,
    stance: input.stance ?? (role === 'blocker' ? 'skeptical' : role === 'champion' ? 'advocate' : 'unknown'),
    influenceScore: clamp(
      Math.round(
        input.influenceScore ??
          (role === 'economic_buyer' ? 92 : role === 'champion' ? 78 : role === 'blocker' ? 74 : 68)
      ),
      1,
      100
    ),
    sourceRef,
    evidenceIds,
    notes: (input.notes || '').trim() || (
      verificationStatus === 'inferred'
        ? 'Inferred buyer committee seat — confirm identity & stance in discovery.'
        : 'Verified from documented customer or public provenance.'
    ),
    addedAt: now,
    verifiedAt: verificationStatus === 'verified' ? now : undefined,
    verifiedBy: verificationStatus === 'verified' ? verifiedByEmail : undefined,
  };

  return { stakeholder, warnings };
}

// =============================================================================
// 3. DEAL RISK ENGINE & MEETING PREP BRIEF BUILDER
// =============================================================================

export function computeDealRiskAssessment(
  account: AccountDigitalTwin,
  businessCase: BusinessCaseOutput,
  staleness: AccountStalenessReport
): DealRiskAssessment {
  const flags: DealRiskFlag[] = [];
  let riskScore = 10; // Baseline enterprise execution uncertainty

  const verifiedStakeholders = account.stakeholders.filter((s) => s.verificationStatus === 'verified');
  const inferredStakeholders = account.stakeholders.filter((s) => s.verificationStatus === 'inferred');

  const hasVerifiedEB = verifiedStakeholders.some((s) => s.role === 'economic_buyer');
  const hasVerifiedChampion = verifiedStakeholders.some((s) => s.role === 'champion');
  const activeBlockers = account.stakeholders.filter(
    (s) => s.role === 'blocker' && s.stance !== 'advocate'
  );

  if (!hasVerifiedEB) {
    riskScore += 22;
    flags.push({
      id: 'risk_no_verified_eb',
      code: 'NO_VERIFIED_ECONOMIC_BUYER',
      severity: 'high',
      title: 'No Verified Economic Buyer Mapped',
      detail: 'Budget holder is either unmapped or still marked inferred without confirmed authority.',
      mitigation: 'Ask champion to introduce CFO / VP Finance sponsor and validate budget sign-off criteria.',
    });
  }

  if (!hasVerifiedChampion) {
    riskScore += 20;
    flags.push({
      id: 'risk_no_verified_champion',
      code: 'NO_VERIFIED_CHAMPION',
      severity: 'high',
      title: 'No Verified Internal Champion',
      detail: 'No confirmed internal advocate with verified pain ownership.',
      mitigation: 'Confirm mutual success criteria with operational lead and verify internal urgency.',
    });
  }

  if (account.stakeholders.length > 0 && verifiedStakeholders.length === 0) {
    riskScore += 14;
    flags.push({
      id: 'risk_all_inferred',
      code: 'ALL_STAKEHOLDERS_INFERRED',
      severity: 'high',
      title: '100% Inferred Buying Committee',
      detail: `All ${inferredStakeholders.length} mapped stakeholder(s) are inferred hypotheses — zero verified contacts.`,
      mitigation: 'Verify stakeholder names, titles, and roles from direct discovery or verified company filings.',
    });
  }

  if (activeBlockers.length > 0) {
    const openBlockerObjections = account.objections.filter(
      (o) => o.stakeholderRole === 'blocker' && o.status === 'open'
    );
    riskScore += openBlockerObjections.length > 0 ? 14 : 8;
    flags.push({
      id: 'risk_blocker_active',
      code: 'ACTIVE_BLOCKER_PRESENT',
      severity: openBlockerObjections.length > 0 ? 'high' : 'medium',
      title: `${activeBlockers.length} Active Blocker Stakeholder(s)`,
      detail: `${activeBlockers.map((b) => b.title).join(', ')} flagged with skeptical/neutral posture.`,
      mitigation: 'Schedule early security/architecture review and deliver evidence-backed rebuttal brief.',
    });
  }

  if (staleness.isStale) {
    riskScore += 18;
    flags.push({
      id: 'risk_stale_intel',
      code: 'STALE_ACCOUNT_INTELLIGENCE',
      severity: 'high',
      title: `Account Intelligence Stale (${staleness.ageDays}d > 90d)`,
      detail: staleness.reason,
      mitigation: 'Run fresh signal scrape or ingest recent discovery call notes before customer engagement.',
    });
  }

  if (businessCase.epistemicAudit.hypothesisCount >= 4) {
    riskScore += 12;
    flags.push({
      id: 'risk_hypothesis_roi',
      code: 'UNVALIDATED_BUSINESS_CASE',
      severity: 'medium',
      title: `Business Case Driven by ${businessCase.epistemicAudit.hypothesisCount}/6 Hypotheses`,
      detail: 'CFO review is vulnerable when baseline costs and volumes are seller assumptions.',
      mitigation: `Validate ${businessCase.epistemicAudit.hypothesisFields.slice(0, 3).join(', ')} with customer finance team.`,
    });
  }

  const consPayback = businessCase.scenarios.conservative.paybackMonths;
  if (consPayback === null || consPayback > 18) {
    riskScore += 10;
    flags.push({
      id: 'risk_long_payback',
      code: 'CONSERVATIVE_PAYBACK_EXTENDED',
      severity: 'medium',
      title: 'Conservative Payback Exceeds 18 Months',
      detail:
        consPayback === null
          ? 'Conservative scenario does not recover implementation cost within 60 months.'
          : `Conservative payback is ${consPayback} months; CFO approval typically favors <= 12-15 months.`,
      mitigation: 'Explore phased pilot scope to compress rampMonths and Year-1 implementation outlay.',
    });
  }

  const unsupportedPains = account.painHypotheses.filter((p) => p.flaggedUnsupported);
  if (unsupportedPains.length > 0) {
    riskScore += 8;
    flags.push({
      id: 'risk_unsupported_pain',
      code: 'UNSUPPORTED_PAIN_HYPOTHESES',
      severity: 'low',
      title: `${unsupportedPains.length} Unverified Pain Hypothesis(es)`,
      detail: 'Messaging relies on pain hypotheses lacking linked evidence or customer validation.',
      mitigation: 'Use discovery validation questions before anchoring executive proposals on these pain points.',
    });
  }

  const finalScore = clamp(Math.round(riskScore), 0, 100);
  const band: DealRiskAssessment['band'] =
    finalScore >= 70
      ? 'critical'
      : finalScore >= 48
        ? 'elevated'
        : finalScore >= 28
          ? 'moderate'
          : 'low';

  return {
    score: finalScore,
    band,
    verifiedStakeholderCount: verifiedStakeholders.length,
    inferredStakeholderCount: inferredStakeholders.length,
    flags,
  };
}

export function buildMeetingPrepBrief(
  account: AccountDigitalTwin,
  businessCase: BusinessCaseOutput,
  staleness: AccountStalenessReport,
  dealRisk: DealRiskAssessment
): MeetingPrepBrief {
  const verifiedFacts: MeetingPrepBrief['verifiedFacts'] = [];

  for (const sig of account.buyingSignals.filter((s) => s.verified).slice(0, 4)) {
    verifiedFacts.push({
      text: `[${sig.category.toUpperCase()}] ${sig.signalText} (Source: ${sig.sourceRef})`,
      evidenceIds: sig.evidenceId ? [sig.evidenceId] : [],
    });
  }

  for (const stk of account.stakeholders.filter((s) => s.verificationStatus === 'verified').slice(0, 3)) {
    verifiedFacts.push({
      text: `Verified ${stk.role.replace(/_/g, ' ')}: ${stk.name} (${stk.title}) — stance: ${stk.stance}.`,
      evidenceIds: stk.evidenceIds,
    });
  }

  if (businessCase.epistemicAudit.measuredCount > 0) {
    verifiedFacts.push({
      text: `${businessCase.epistemicAudit.measuredCount}/6 business case inputs customer/quote-measured (${businessCase.epistemicAudit.measuredFields.join(', ')}).`,
      evidenceIds: [],
    });
  }

  const openHypothesesToValidate: string[] = [];
  for (const p of account.painHypotheses.filter((h) => h.status !== 'verified_by_customer')) {
    openHypothesesToValidate.push(
      `Pain (${p.flaggedUnsupported ? 'UNSUPPORTED' : 'evidence-inferred'}): ${p.hypothesis}`
    );
  }
  for (const stk of account.stakeholders.filter((s) => s.verificationStatus === 'inferred')) {
    openHypothesesToValidate.push(
      `Inferred stakeholder seat (${stk.role.replace(/_/g, ' ')}): ${stk.name} — verify real owner & decision power.`
    );
  }
  if (businessCase.epistemicAudit.hypothesisFields.length > 0) {
    openHypothesesToValidate.push(
      `Unvalidated ROI model inputs: ${businessCase.epistemicAudit.hypothesisFields.join(', ')}.`
    );
  }

  const discoveryQuestions: string[] = [];
  for (const p of account.painHypotheses.slice(0, 3)) {
    discoveryQuestions.push(p.discoveryValidationQuestion);
  }
  if (businessCase.epistemicAudit.hypothesisFields.includes('currentOperatingCostUsd')) {
    discoveryQuestions.push(
      'What is your current fully-loaded annual cost (team hours + tooling) for this workflow so we can replace our estimate with your measured baseline?'
    );
  }
  if (businessCase.epistemicAudit.hypothesisFields.includes('monthlyProcessVolume')) {
    discoveryQuestions.push(
      'Roughly how many workflow runs or transactions does the team process per month today?'
    );
  }
  if (!account.stakeholders.some((s) => s.role === 'economic_buyer' && s.verificationStatus === 'verified')) {
    discoveryQuestions.push(
      'Who signs off on the final commercial business case and what payback threshold do they require?'
    );
  }

  const topObjections = account.objections.slice(0, 4).map((o) => ({
    objection: o.objection,
    rebuttal: o.rebuttal,
    evidenceIds: o.evidenceIds,
    provenanceTag: o.provenanceTag,
  }));

  const competitiveTalkTrack = account.battlecards.slice(0, 3).map((b) => ({
    competitor: b.competitor,
    keyPoint: b.differentiationPoints[0]?.point ?? 'Differentiate on evidence grounding and faster deployment ramp.',
    landmine: b.landmines[0] ?? 'Ask how the incumbent audits output accuracy and isolates tenant data.',
  }));

  const recommendedNextStep = staleness.isStale
    ? `Refresh ${account.companyName}'s stale intelligence (${staleness.ageDays}d old) and validate the top ${Math.min(3, openHypothesesToValidate.length)} open hypotheses on the next call.`
    : dealRisk.flags[0]
      ? `Address top deal risk (${dealRisk.flags[0].title}): ${dealRisk.flags[0].mitigation}`
      : `Co-author final CFO business case with verified measured inputs (Base 3Y NPV: $${businessCase.scenarios.base.threeYearNpvUsd.toLocaleString('en-US')}).`;

  return {
    headline: `${account.companyName} (${account.stage}) — Risk ${dealRisk.score}/100 (${dealRisk.band.toUpperCase()}) · ${verifiedFacts.length} verified fact(s), ${openHypothesesToValidate.length} hypothesis(es) to validate`,
    verifiedFacts,
    openHypothesesToValidate,
    discoveryQuestions: discoveryQuestions.slice(0, 6),
    topObjections,
    competitiveTalkTrack,
    recommendedNextStep,
  };
}

export function extractMeetingNoteSignals(rawNotes: string): {
  extractedMeasuredInputs: string[];
  extractedObjections: string[];
  extractedNextSteps: string[];
} {
  const lines = rawNotes
    .split(/[\r\n]+|(?<=[.!?])\s+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 8);

  const extractedMeasuredInputs: string[] = [];
  const extractedObjections: string[] = [];
  const extractedNextSteps: string[] = [];

  for (const line of lines) {
    if (/(?:\$[\d,.]+|\b\d[\d,.]*\s*(?:hours?|hrs?|mins?|minutes?|per\s+month|monthly|annual|tickets?|transactions?|fte|engineers?|analysts?|months?|%))/i.test(line)) {
      extractedMeasuredInputs.push(line);
    }
    if (/\b(concern|objection|worried|blocker|security|soc\s*2|gdpr|budget\s+freeze|too\s+expensive|ramp\s+time|incumbent|competitor|pushback|skeptical|legal\s+review)\b/i.test(line)) {
      extractedObjections.push(line);
    }
    if (/\b(next\s+step|action\s+item|follow[\s-]up|send\s+|schedule\s+|intro(?:duce)?\s+to|pilot\s+scope|by\s+(?:friday|monday|tuesday|wednesday|thursday|next\s+week))\b/i.test(line)) {
      extractedNextSteps.push(line);
    }
  }

  return {
    extractedMeasuredInputs: extractedMeasuredInputs.slice(0, 6),
    extractedObjections: extractedObjections.slice(0, 6),
    extractedNextSteps: extractedNextSteps.slice(0, 6),
  };
}

export function enrichAccountDigitalTwin(
  account: AccountDigitalTwin,
  nowMs: number = Date.now()
): AccountDigitalTwinView {
  const cloned = structuredClone(account);
  const staleness = assessAccountStaleness(cloned, nowMs);
  const businessCaseModel = calculateDeterministicBusinessCase(cloned.businessCase);
  const dealRisk = computeDealRiskAssessment(cloned, businessCaseModel, staleness);
  const meetingPrep = buildMeetingPrepBrief(cloned, businessCaseModel, staleness, dealRisk);

  return {
    ...cloned,
    staleness,
    businessCaseModel,
    dealRisk,
    meetingPrep,
  };
}

// =============================================================================
// 4. PERSISTENT TENANT-SCOPED STORE OPERATIONS
// =============================================================================

function getOrgAccountsArray(
  domainData: Record<string, Record<string, unknown>>,
  orgId: string
): AccountDigitalTwin[] {
  if (!domainData[orgId]) {
    domainData[orgId] = { accounts: [] };
  }
  const existing = domainData[orgId].accounts;
  if (!Array.isArray(existing)) {
    domainData[orgId].accounts = [];
  }
  return domainData[orgId].accounts as AccountDigitalTwin[];
}

function assertWriteRole(principal: RequestPrincipal): void {
  if (principal.authenticated && !hasRoleAtLeast(principal.role, 'analyst')) {
    throw new Error('FORBIDDEN: Viewer role has read-only access to Account Digital Twins.');
  }
}

export async function listAccountsForOrg(
  principal: RequestPrincipal,
  nowMs: number = Date.now()
): Promise<{
  accounts: AccountDigitalTwinView[];
  summary: AccountsPortfolioSummary;
}> {
  const state = await loadPlatformState();
  const orgRaw = getOrgAccountsArray(state.domainData, principal.orgId);

  const scoped = orgRaw
    .filter((a) => a.orgId === principal.orgId && canPrincipalAccessRecord(principal, a))
    .map((a) => enrichAccountDigitalTwin(a, nowMs));

  const staleAccountsCount = scoped.filter((a) => a.staleness.isStale).length;
  const verifiedStakeholdersCount = scoped.reduce(
    (acc, a) => acc + a.dealRisk.verifiedStakeholderCount,
    0
  );
  const inferredStakeholdersCount = scoped.reduce(
    (acc, a) => acc + a.dealRisk.inferredStakeholderCount,
    0
  );
  const avgDealRiskScore =
    scoped.length > 0
      ? Math.round(scoped.reduce((acc, a) => acc + a.dealRisk.score, 0) / scoped.length)
      : 0;
  const totalTargetAcvUsd = scoped.reduce((acc, a) => acc + a.annualContractTargetUsd, 0);
  const totalBaseThreeYearNpvUsd = scoped.reduce(
    (acc, a) => acc + a.businessCaseModel.scenarios.base.threeYearNpvUsd,
    0
  );

  return {
    accounts: scoped,
    summary: {
      totalAccounts: scoped.length,
      staleAccountsCount,
      verifiedStakeholdersCount,
      inferredStakeholdersCount,
      avgDealRiskScore,
      totalTargetAcvUsd,
      totalBaseThreeYearNpvUsd,
    },
  };
}

export async function getAccountById(
  principal: RequestPrincipal,
  accountId: string,
  nowMs: number = Date.now()
): Promise<AccountDigitalTwinView | null> {
  const state = await loadPlatformState();
  const orgRaw = getOrgAccountsArray(state.domainData, principal.orgId);
  const found = orgRaw.find(
    (a) => a.id === accountId && a.orgId === principal.orgId && canPrincipalAccessRecord(principal, a)
  );
  return found ? enrichAccountDigitalTwin(found, nowMs) : null;
}

export async function createOrUpsertAccountTwin(
  principal: RequestPrincipal,
  input: CreateAccountInput
): Promise<{
  account: AccountDigitalTwinView;
  deduplicated: boolean;
  rejectedSignals: FilteredBuyingSignalsResult['rejectedSignals'];
  stakeholderWarnings: string[];
}> {
  assertWriteRole(principal);
  const companyName = (input.companyName || '').trim();
  if (companyName.length < 2) {
    throw new Error('Company name must be at least 2 characters.');
  }

  const domain = normalizeDomain(input.domain, companyName);
  const canonicalKey = canonicalizeEntityKey(domain || companyName);

  return mutatePlatformState((state) => {
    const now = new Date().toISOString();
    const accounts = getOrgAccountsArray(state.domainData, principal.orgId);

    const existing = accounts.find(
      (a) =>
        a.orgId === principal.orgId &&
        (a.canonicalKey === canonicalKey || a.domain.toLowerCase() === domain.toLowerCase())
    );

    const orgEvidenceIds = state.evidence
      .filter((e) => e.orgId === principal.orgId)
      .map((e) => e.id);

    const filteredSignals = filterBuyingSignals(
      input.buyingSignals ?? [],
      existing?.buyingSignals ?? []
    );

    // Record accepted signals as traceable EvidenceRecords
    const newEvidenceIds: string[] = [];
    for (const sig of filteredSignals.acceptedSignals) {
      if (!sig.evidenceId) {
        const evId = `EV-WR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const evRecord: EvidenceRecord = {
          id: evId,
          orgId: principal.orgId,
          entityId: existing?.entityId,
          restrictedRoomId: input.restrictedRoomId ?? existing?.restrictedRoomId,
          claim: `${companyName}: ${sig.signalText}`,
          classification: sig.verified ? 'verified_fact' : 'reported_claim',
          sourceUrl: sig.sourceUrl,
          documentRef: sig.sourceRef,
          excerpt: sig.signalText,
          sourceType: sig.sourceUrl ? 'live_web' : 'crm_record',
          sourceReliability: sig.confidence,
          extractionMethod: 'warroom-account-twin-ingest',
          evidenceVersion: 1,
          publishedAt: sig.observedAt,
          retrievedAt: now,
          citedEvidenceIds: [],
          contradictsEvidenceIds: [],
          contentHash: computeEvidenceHash({
            sourceUrl: sig.sourceUrl,
            documentRef: sig.sourceRef,
            excerpt: sig.signalText,
          }),
        };
        state.evidence.unshift(evRecord);
        sig.evidenceId = evId;
        newEvidenceIds.push(evId);
      }
    }

    const allValidEvidenceIds = [...orgEvidenceIds, ...newEvidenceIds];
    const stakeholderWarnings: string[] = [];
    const parsedStakeholders: StakeholderNode[] = [];
    for (const sIn of input.stakeholders ?? []) {
      const { stakeholder, warnings } = sanitizeStakeholderInput(sIn, principal.email);
      parsedStakeholders.push(stakeholder);
      stakeholderWarnings.push(...warnings);
    }

    const parsedPainHypotheses = flagUnsupportedPainHypotheses(
      input.painHypotheses ?? [],
      allValidEvidenceIds
    );

    const parsedBattlecards: CompetitiveBattlecard[] = (input.battlecards ?? []).map((b) => ({
      id: `bc_${crypto.randomBytes(4).toString('hex')}`,
      competitor: b.competitor.trim(),
      differentiationPoints: b.differentiationPoints.map((dp) => ({
        point: dp.point.trim(),
        evidenceIds: dp.evidenceIds ?? [],
        status: dp.status === 'verified' && (dp.evidenceIds?.length ?? 0) > 0 ? 'verified' : 'hypothesis',
      })),
      landmines: (b.landmines ?? []).map((l) => l.trim()).filter(Boolean),
      honestTradeoffs: (b.honestTradeoffs ?? []).map((t) => t.trim()).filter(Boolean),
    }));

    const parsedObjections: ObjectionIntel[] = (input.objections ?? []).map((o) => {
      const validIds = (o.evidenceIds ?? []).filter((id) =>
        allValidEvidenceIds.includes(id)
      );
      return {
        id: `obj_${crypto.randomBytes(4).toString('hex')}`,
        objection: o.objection.trim(),
        stakeholderRole: o.stakeholderRole && VALID_ROLES.has(o.stakeholderRole)
          ? o.stakeholderRole
          : 'blocker',
        rebuttal: o.rebuttal.trim(),
        evidenceIds: validIds,
        provenanceTag: validIds.length > 0 ? 'evidence_backed' : 'discovery_probe',
        status: 'open',
      };
    });

    const refreshedTimestamp =
      input.lastRefreshedAt && Number.isFinite(Date.parse(input.lastRefreshedAt))
        ? new Date(input.lastRefreshedAt).toISOString()
        : now;

    const runSnap: ScrapingRunSnapshot = {
      id: `scr_${crypto.randomBytes(4).toString('hex')}`,
      runAt: refreshedTimestamp,
      source: input.traceId ? 'warroom-pipeline-sync' : 'account-twin-intake',
      domain,
      signalsAdded: filteredSignals.acceptedSignals.length,
      summary:
        input.scrapingSummary?.trim() ||
        `Ingested ${filteredSignals.acceptedSignals.length} verified/filtered buying signal(s) for ${companyName}.`,
      criticScore: input.criticScore,
      traceId: input.traceId,
    };

    if (existing) {
      if (!canPrincipalAccessRecord(principal, existing)) {
        throw new Error('FORBIDDEN: You do not have access to this restricted account.');
      }
      existing.companyName = companyName;
      if (input.industry?.trim()) existing.industry = input.industry.trim();
      if (input.stage?.trim()) existing.stage = input.stage.trim();
      if (typeof input.annualContractTargetUsd === 'number' && input.annualContractTargetUsd > 0) {
        existing.annualContractTargetUsd = Math.round(input.annualContractTargetUsd);
      }
      existing.lastRefreshedAt = refreshedTimestamp;
      existing.updatedAt = now;
      existing.scrapingRuns.unshift(runSnap);
      existing.buyingSignals.unshift(...filteredSignals.acceptedSignals);
      if (parsedStakeholders.length > 0) existing.stakeholders.push(...parsedStakeholders);
      if (parsedPainHypotheses.length > 0) existing.painHypotheses.push(...parsedPainHypotheses);
      if (parsedBattlecards.length > 0) existing.battlecards.push(...parsedBattlecards);
      if (parsedObjections.length > 0) existing.objections.push(...parsedObjections);
      if (input.businessCase) {
        existing.businessCase = normalizeBusinessCaseInputs(input.businessCase, existing.businessCase);
      }

      // Sync EntityNode snapshot
      const ent = state.entities.find((e) => e.id === existing.entityId && e.orgId === principal.orgId);
      if (ent) {
        ent.updatedAt = now;
        ent.snapshots.push({
          timestamp: now,
          sourceRef: runSnap.source,
          summary: runSnap.summary,
          attributes: {
            stage: existing.stage,
            annualContractTargetUsd: existing.annualContractTargetUsd,
            stakeholderCount: existing.stakeholders.length,
          },
        });
      }

      appendAuditLog(state, {
        orgId: principal.orgId,
        actorId: principal.userId,
        actorRole: principal.role,
        action: 'account_twin.updated',
        resourceType: 'account_twin',
        resourceId: existing.id,
        details: {
          domain,
          signalsAdded: filteredSignals.acceptedSignals.length,
          signalsRejected: filteredSignals.rejectedSignals.length,
        },
      });

      return {
        account: enrichAccountDigitalTwin(existing),
        deduplicated: true,
        rejectedSignals: filteredSignals.rejectedSignals,
        stakeholderWarnings,
      };
    }

    // Create EntityNode in shared org graph
    const entityId = `ent_acct_${crypto.randomBytes(4).toString('hex')}`;
    state.entities.unshift({
      id: entityId,
      orgId: principal.orgId,
      canonicalKey,
      entityType: 'enterprise_account',
      name: companyName,
      aliases: [domain],
      restrictedRoomId: input.restrictedRoomId,
      attributes: {
        domain,
        industry: input.industry?.trim() || 'Enterprise B2B SaaS',
        stage: input.stage?.trim() || 'Discovery',
        annualContractTargetUsd: Math.round(input.annualContractTargetUsd || 150000),
      },
      snapshots: [
        {
          timestamp: refreshedTimestamp,
          sourceRef: runSnap.source,
          summary: runSnap.summary,
          attributes: { signalsAdded: filteredSignals.acceptedSignals.length },
        },
      ],
      createdAt: now,
      updatedAt: now,
    });

    // Attach newly created entityId to evidence records just created
    for (const evId of newEvidenceIds) {
      const ev = state.evidence.find((e) => e.id === evId);
      if (ev) ev.entityId = entityId;
    }

    const twin: AccountDigitalTwin = {
      id: `acct_${crypto.randomBytes(5).toString('hex')}`,
      orgId: principal.orgId,
      entityId,
      canonicalKey,
      companyName,
      domain,
      industry: input.industry?.trim() || 'Enterprise B2B SaaS',
      stage: input.stage?.trim() || 'Discovery',
      annualContractTargetUsd: Math.round(input.annualContractTargetUsd || 150000),
      restrictedRoomId: input.restrictedRoomId,
      lastRefreshedAt: refreshedTimestamp,
      createdAt: now,
      updatedAt: now,
      scrapingRuns: [runSnap],
      buyingSignals: filteredSignals.acceptedSignals,
      stakeholders: parsedStakeholders,
      painHypotheses: parsedPainHypotheses,
      meetingNotes: [],
      battlecards: parsedBattlecards,
      objections: parsedObjections,
      businessCase: normalizeBusinessCaseInputs(input.businessCase, DEFAULT_BUSINESS_CASE_INPUTS),
      dealOutcomes: [],
    };

    accounts.unshift(twin);

    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: 'account_twin.created',
      resourceType: 'account_twin',
      resourceId: twin.id,
      details: {
        companyName,
        domain,
        signalsAccepted: filteredSignals.acceptedSignals.length,
        signalsRejected: filteredSignals.rejectedSignals.length,
      },
    });

    return {
      account: enrichAccountDigitalTwin(twin),
      deduplicated: false,
      rejectedSignals: filteredSignals.rejectedSignals,
      stakeholderWarnings,
    };
  });
}

export async function addOrVerifyStakeholder(
  principal: RequestPrincipal,
  accountId: string,
  input: UpsertStakeholderInput
): Promise<{
  account: AccountDigitalTwinView;
  stakeholder: StakeholderNode;
  warnings: string[];
}> {
  assertWriteRole(principal);
  if (!input.title?.trim() && !input.id) {
    throw new Error('Stakeholder title or existing stakeholder id is required.');
  }

  return mutatePlatformState((state) => {
    const accounts = getOrgAccountsArray(state.domainData, principal.orgId);
    const account = accounts.find(
      (a) => a.id === accountId && a.orgId === principal.orgId && canPrincipalAccessRecord(principal, a)
    );
    if (!account) {
      throw new Error('Account digital twin not found or access denied.');
    }

    const now = new Date().toISOString();
    const existing = input.id
      ? account.stakeholders.find((s) => s.id === input.id)
      : undefined;

    const mergedInput: UpsertStakeholderInput = existing
      ? {
          id: existing.id,
          name: input.name ?? existing.name,
          title: input.title ?? existing.title,
          role: input.role ?? existing.role,
          verificationStatus: input.verificationStatus ?? existing.verificationStatus,
          stance: input.stance ?? existing.stance,
          influenceScore: input.influenceScore ?? existing.influenceScore,
          sourceRef: input.sourceRef ?? existing.sourceRef,
          evidenceIds: input.evidenceIds ?? existing.evidenceIds,
          notes: input.notes ?? existing.notes,
        }
      : input;

    const { stakeholder, warnings } = sanitizeStakeholderInput(mergedInput, principal.email);

    // If verified with a concrete sourceRef and no linked evidence yet, record provenance evidence
    if (stakeholder.verificationStatus === 'verified' && stakeholder.sourceRef && stakeholder.evidenceIds.length === 0) {
      const evId = `EV-STK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      state.evidence.unshift({
        id: evId,
        orgId: principal.orgId,
        entityId: account.entityId,
        restrictedRoomId: account.restrictedRoomId,
        claim: `Verified ${stakeholder.role.replace(/_/g, ' ')} at ${account.companyName}: ${stakeholder.name} (${stakeholder.title})`,
        classification: 'verified_fact',
        documentRef: stakeholder.sourceRef,
        excerpt: stakeholder.notes,
        sourceType: 'crm_record',
        sourceReliability: 88,
        extractionMethod: 'stakeholder-verification-gate',
        evidenceVersion: 1,
        retrievedAt: now,
        citedEvidenceIds: [],
        contradictsEvidenceIds: [],
        contentHash: computeEvidenceHash({
          documentRef: stakeholder.sourceRef,
          excerpt: `${account.companyName}|${stakeholder.name}|${stakeholder.title}|${stakeholder.role}`,
        }),
      });
      stakeholder.evidenceIds = [evId];
    }

    if (existing) {
      Object.assign(existing, stakeholder, { addedAt: existing.addedAt });
    } else {
      account.stakeholders.push(stakeholder);
    }

    account.updatedAt = now;

    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: existing ? 'account_twin.stakeholder_updated' : 'account_twin.stakeholder_added',
      resourceType: 'stakeholder',
      resourceId: stakeholder.id,
      details: {
        accountId: account.id,
        role: stakeholder.role,
        verificationStatus: stakeholder.verificationStatus,
        warnings,
      },
    });

    return {
      account: enrichAccountDigitalTwin(account),
      stakeholder: structuredClone(existing ?? stakeholder),
      warnings,
    };
  });
}

export async function ingestMeetingNotes(
  principal: RequestPrincipal,
  accountId: string,
  input: IngestMeetingNotesInput
): Promise<{
  account: AccountDigitalTwinView;
  note: MeetingNoteRecord;
  memoryRecord: MemoryRecord;
}> {
  assertWriteRole(principal);
  const rawNotes = (input.rawNotes || '').trim();
  if (rawNotes.length < 10) {
    throw new Error('Meeting notes must be at least 10 characters.');
  }

  return mutatePlatformState((state) => {
    const accounts = getOrgAccountsArray(state.domainData, principal.orgId);
    const account = accounts.find(
      (a) => a.id === accountId && a.orgId === principal.orgId && canPrincipalAccessRecord(principal, a)
    );
    if (!account) {
      throw new Error('Account digital twin not found or access denied.');
    }

    const now = new Date().toISOString();
    const meetingDate =
      input.meetingDate && Number.isFinite(Date.parse(input.meetingDate))
        ? new Date(input.meetingDate).toISOString().slice(0, 10)
        : now.slice(0, 10);
    const attendees = (input.attendees ?? []).map((a) => a.trim()).filter(Boolean);
    const extracted = extractMeetingNoteSignals(rawNotes);

    const summary =
      input.summary?.trim() ||
      `${account.companyName} call (${meetingDate}): ${extracted.extractedMeasuredInputs.length} measured cue(s), ${extracted.extractedObjections.length} objection(s), ${extracted.extractedNextSteps.length} next step(s).`;

    const note: MeetingNoteRecord = {
      id: `mtg_${crypto.randomBytes(4).toString('hex')}`,
      meetingDate,
      attendees,
      summary,
      rawNotes,
      extractedMeasuredInputs: extracted.extractedMeasuredInputs,
      extractedObjections: extracted.extractedObjections,
      extractedNextSteps: extracted.extractedNextSteps,
      recordedBy: principal.email,
      recordedAt: now,
    };

    account.meetingNotes.unshift(note);
    account.lastRefreshedAt = now;
    account.updatedAt = now;

    // Commit user-provided evidence record from call notes
    const evId = `EV-MTG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    state.evidence.unshift({
      id: evId,
      orgId: principal.orgId,
      entityId: account.entityId,
      restrictedRoomId: account.restrictedRoomId,
      claim: `Meeting notes (${meetingDate}) for ${account.companyName}: ${summary}`,
      classification: 'user_provided',
      documentRef: `Meeting Notes ${meetingDate} (${principal.email})`,
      excerpt: rawNotes.slice(0, 320),
      sourceType: 'crm_record',
      sourceReliability: 85,
      extractionMethod: 'meeting-notes-ingestor',
      evidenceVersion: 1,
      publishedAt: now,
      retrievedAt: now,
      citedEvidenceIds: [],
      contradictsEvidenceIds: [],
      contentHash: computeEvidenceHash({
        documentRef: `meeting:${account.id}:${meetingDate}`,
        excerpt: rawNotes,
      }),
    });

    // Promote newly surfaced objections into Objection Intelligence register
    for (const objLine of extracted.extractedObjections.slice(0, 2)) {
      const alreadyExists = account.objections.some(
        (o) => o.objection.toLowerCase() === objLine.toLowerCase()
      );
      if (!alreadyExists) {
        account.objections.unshift({
          id: `obj_${crypto.randomBytes(4).toString('hex')}`,
          objection: objLine,
          stakeholderRole: /\b(security|soc\s*2|gdpr|legal|it)\b/i.test(objLine)
            ? 'blocker'
            : /\b(budget|cost|expensive|cfo|roi)\b/i.test(objLine)
              ? 'economic_buyer'
              : 'technical_evaluator',
          rebuttal: `Address directly with evidence [${evId}] and validate measurable pilot exit criteria before commercial commitment.`,
          evidenceIds: [evId],
          provenanceTag: 'evidence_backed',
          status: 'open',
        });
      }
    }

    // Write immutable episodic memory record for longitudinal recall
    const memoryRecord: MemoryRecord = {
      id: `mem_mtg_${crypto.randomBytes(4).toString('hex')}`,
      orgId: principal.orgId,
      layer: 'episodic',
      entityId: account.entityId,
      restrictedRoomId: account.restrictedRoomId,
      title: `Discovery Call Notes: ${account.companyName} (${meetingDate})`,
      content: `${summary}${extracted.extractedNextSteps.length > 0 ? ` | Next steps: ${extracted.extractedNextSteps.join('; ')}` : ''}`,
      tags: ['meeting-notes', account.canonicalKey, 'account-twin'],
      sourceRef: `meeting:${note.id}`,
      immutableOriginal: true,
      createdBy: principal.userId,
      createdAt: now,
    };
    state.memories.unshift(memoryRecord);

    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: 'account_twin.meeting_notes_ingested',
      resourceType: 'meeting_note',
      resourceId: note.id,
      details: {
        accountId: account.id,
        measuredCues: extracted.extractedMeasuredInputs.length,
        objectionsExtracted: extracted.extractedObjections.length,
      },
    });

    return {
      account: enrichAccountDigitalTwin(account),
      note,
      memoryRecord,
    };
  });
}

export async function updateAccountBusinessCase(
  principal: RequestPrincipal,
  accountId: string,
  patch: BusinessCaseInputPatch
): Promise<AccountDigitalTwinView> {
  assertWriteRole(principal);

  return mutatePlatformState((state) => {
    const accounts = getOrgAccountsArray(state.domainData, principal.orgId);
    const account = accounts.find(
      (a) => a.id === accountId && a.orgId === principal.orgId && canPrincipalAccessRecord(principal, a)
    );
    if (!account) {
      throw new Error('Account digital twin not found or access denied.');
    }

    account.businessCase = normalizeBusinessCaseInputs(patch, account.businessCase);
    account.updatedAt = new Date().toISOString();

    const model = calculateDeterministicBusinessCase(account.businessCase);

    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: 'account_twin.business_case_updated',
      resourceType: 'business_case',
      resourceId: account.id,
      details: {
        measuredCount: model.epistemicAudit.measuredCount,
        hypothesisCount: model.epistemicAudit.hypothesisCount,
        baseThreeYearNpvUsd: model.scenarios.base.threeYearNpvUsd,
        basePaybackMonths: model.scenarios.base.paybackMonths,
      },
    });

    return enrichAccountDigitalTwin(account);
  });
}

export async function recordAccountDealOutcome(
  principal: RequestPrincipal,
  accountId: string,
  input: DealOutcomeInput
): Promise<{
  account: AccountDigitalTwinView;
  outcome: OutcomeRecord;
  memory: MemoryRecord;
}> {
  assertWriteRole(principal);
  if (!['won', 'lost', 'stalled'].includes(input.status)) {
    throw new Error('Deal outcome status must be won, lost, or stalled.');
  }
  if (!input.expectedOutcome?.trim() || !input.actualOutcome?.trim()) {
    throw new Error('Both expectedOutcome and actualOutcome are required.');
  }

  return mutatePlatformState((state) => {
    const accounts = getOrgAccountsArray(state.domainData, principal.orgId);
    const account = accounts.find(
      (a) => a.id === accountId && a.orgId === principal.orgId && canPrincipalAccessRecord(principal, a)
    );
    if (!account) {
      throw new Error('Account digital twin not found or access denied.');
    }

    const now = new Date().toISOString();
    const outcomeRecord: OutcomeRecord = {
      id: `out_deal_${crypto.randomBytes(4).toString('hex')}`,
      orgId: principal.orgId,
      entityId: account.entityId,
      category: `deal-outcome-${input.status}`,
      metricBasis: 'measured',
      recommendationAccepted: input.status === 'won',
      reworkRequired: input.status !== 'won',
      baselineMinutes: input.baselineMinutes,
      actualMinutes: input.actualMinutes,
      expectedOutcome: input.expectedOutcome.trim(),
      actualOutcome: input.actualOutcome.trim(),
      userCorrection: input.winLossLesson?.trim() || undefined,
      recordedBy: principal.email,
      createdAt: now,
    };
    state.outcomes.unshift(outcomeRecord);

    // Loop E: Preserve immutable episodic win/loss memory for future review (never auto-mutates core policies)
    const memory: MemoryRecord = {
      id: `mem_deal_${crypto.randomBytes(4).toString('hex')}`,
      orgId: principal.orgId,
      layer: 'episodic',
      entityId: account.entityId,
      restrictedRoomId: account.restrictedRoomId,
      title: `Deal Outcome [${input.status.toUpperCase()}]: ${account.companyName}`,
      content: `Expected: ${outcomeRecord.expectedOutcome} | Actual: ${outcomeRecord.actualOutcome}${
        outcomeRecord.userCorrection ? ` | Win/Loss Lesson: ${outcomeRecord.userCorrection}` : ''
      }${typeof input.actualAcvUsd === 'number' ? ` | Actual ACV: $${Math.round(input.actualAcvUsd).toLocaleString('en-US')}` : ''}`,
      tags: ['deal-outcome', input.status, account.canonicalKey, 'loop-e-learning'],
      sourceRef: `outcome:${outcomeRecord.id}`,
      immutableOriginal: true,
      createdBy: principal.userId,
      createdAt: now,
    };
    state.memories.unshift(memory);

    const historyItem: DealOutcomeHistoryItem = {
      id: `dh_${crypto.randomBytes(4).toString('hex')}`,
      status: input.status,
      recordedAt: now,
      recordedBy: principal.email,
      actualAcvUsd: typeof input.actualAcvUsd === 'number' ? Math.round(input.actualAcvUsd) : undefined,
      expectedOutcome: outcomeRecord.expectedOutcome,
      actualOutcome: outcomeRecord.actualOutcome,
      winLossLesson: outcomeRecord.userCorrection,
      outcomeRecordId: outcomeRecord.id,
      memoryRecordId: memory.id,
    };

    account.dealOutcomes.unshift(historyItem);
    account.stage =
      input.status === 'won'
        ? 'Closed Won'
        : input.status === 'lost'
          ? 'Closed Lost'
          : 'Stalled — Re-engagement';
    account.updatedAt = now;

    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: 'account_twin.deal_outcome_recorded',
      resourceType: 'outcome',
      resourceId: outcomeRecord.id,
      details: {
        accountId: account.id,
        status: input.status,
        actualAcvUsd: historyItem.actualAcvUsd,
        memoryId: memory.id,
      },
    });

    return {
      account: enrichAccountDigitalTwin(account),
      outcome: outcomeRecord,
      memory,
    };
  });
}

export async function refreshAccountSignals(
  principal: RequestPrincipal,
  accountId: string,
  input: RefreshSignalsInput
): Promise<{
  account: AccountDigitalTwinView;
  rejectedSignals: FilteredBuyingSignalsResult['rejectedSignals'];
}> {
  assertWriteRole(principal);

  return mutatePlatformState((state) => {
    const accounts = getOrgAccountsArray(state.domainData, principal.orgId);
    const account = accounts.find(
      (a) => a.id === accountId && a.orgId === principal.orgId && canPrincipalAccessRecord(principal, a)
    );
    if (!account) {
      throw new Error('Account digital twin not found or access denied.');
    }

    const now = new Date().toISOString();
    const filtered = filterBuyingSignals(input.buyingSignals ?? [], account.buyingSignals);

    for (const sig of filtered.acceptedSignals) {
      const evId = `EV-WR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      state.evidence.unshift({
        id: evId,
        orgId: principal.orgId,
        entityId: account.entityId,
        restrictedRoomId: account.restrictedRoomId,
        claim: `${account.companyName}: ${sig.signalText}`,
        classification: sig.verified ? 'verified_fact' : 'reported_claim',
        sourceUrl: sig.sourceUrl,
        documentRef: sig.sourceRef,
        excerpt: sig.signalText,
        sourceType: sig.sourceUrl ? 'live_web' : 'crm_record',
        sourceReliability: sig.confidence,
        extractionMethod: 'account-signal-refresh',
        evidenceVersion: 1,
        publishedAt: sig.observedAt,
        retrievedAt: now,
        citedEvidenceIds: [],
        contradictsEvidenceIds: [],
        contentHash: computeEvidenceHash({
          sourceUrl: sig.sourceUrl,
          documentRef: sig.sourceRef,
          excerpt: sig.signalText,
        }),
      });
      sig.evidenceId = evId;
    }

    account.buyingSignals.unshift(...filtered.acceptedSignals);
    account.lastRefreshedAt = now;
    account.updatedAt = now;
    account.scrapingRuns.unshift({
      id: `scr_${crypto.randomBytes(4).toString('hex')}`,
      runAt: now,
      source: input.source?.trim() || 'manual-signal-refresh',
      domain: account.domain,
      signalsAdded: filtered.acceptedSignals.length,
      summary:
        input.summary?.trim() ||
        `Refreshed ${account.companyName} account intelligence (+${filtered.acceptedSignals.length} verified signal(s)).`,
      criticScore: input.criticScore,
      traceId: input.traceId,
    });

    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: 'account_twin.signals_refreshed',
      resourceType: 'account_twin',
      resourceId: account.id,
      details: {
        signalsAdded: filtered.acceptedSignals.length,
        signalsRejected: filtered.rejectedSignals.length,
      },
    });

    return {
      account: enrichAccountDigitalTwin(account),
      rejectedSignals: filtered.rejectedSignals,
    };
  });
}

export interface LiveEnrichmentSummary {
  scrapeSource: 'firecrawl' | 'direct_ssrf_html' | 'none';
  firecrawlUsed: boolean;
  exaResultsCount: number;
  llmSynthesized: boolean;
  modelUsed: string;
  signalsAdded: number;
  painHypothesesAdded: number;
  citedUrls: string[];
  executivePriorities: string[];
  tailoredMeetingQuestions: string[];
  notice?: string;
}

export async function enrichAccountWithLiveIntel(
  principal: RequestPrincipal,
  accountId: string,
  options?: { disableLiveNetwork?: boolean; disableLiveLlm?: boolean }
): Promise<{
  account: AccountDigitalTwinView;
  liveEnrichment: LiveEnrichmentSummary;
}> {
  assertWriteRole(principal);
  const existing = await getAccountById(principal, accountId);
  if (!existing) {
    throw new Error('Account digital twin not found or access denied.');
  }

  const intel = await runLiveAccountIntelligence({
    companyName: existing.companyName,
    domain: existing.domain,
    disableLiveNetwork: options?.disableLiveNetwork,
    disableLiveLlm: options?.disableLiveLlm,
  });

  return mutatePlatformState((state) => {
    const accounts = getOrgAccountsArray(state.domainData, principal.orgId);
    const account = accounts.find(
      (a) => a.id === accountId && a.orgId === principal.orgId && canPrincipalAccessRecord(principal, a)
    );
    if (!account) {
      throw new Error('Account digital twin not found or access denied.');
    }

    const now = new Date().toISOString();
    const filtered = filterBuyingSignals(intel.buyingSignals, account.buyingSignals);
    const urlToEvidenceId = new Map<string, string>();
    const createdEvidenceIds: string[] = [];

    for (const sig of filtered.acceptedSignals) {
      const evId = `EV-LIVE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      state.evidence.unshift({
        id: evId,
        orgId: principal.orgId,
        entityId: account.entityId,
        restrictedRoomId: account.restrictedRoomId,
        claim: `${account.companyName}: ${sig.signalText}`,
        classification: 'reported_claim',
        sourceUrl: sig.sourceUrl,
        documentRef: sig.sourceRef,
        excerpt: sig.signalText,
        sourceType: 'live_web',
        sourceReliability: sig.confidence,
        extractionMethod: 'firecrawl-exa-gemini-live',
        evidenceVersion: 1,
        publishedAt: sig.observedAt,
        retrievedAt: now,
        citedEvidenceIds: [],
        contradictsEvidenceIds: [],
        contentHash: computeEvidenceHash({
          sourceUrl: sig.sourceUrl,
          documentRef: sig.sourceRef,
          excerpt: sig.signalText,
        }),
      });
      sig.evidenceId = evId;
      createdEvidenceIds.push(evId);
      if (sig.sourceUrl && !urlToEvidenceId.has(sig.sourceUrl)) {
        urlToEvidenceId.set(sig.sourceUrl, evId);
      }
    }

    account.buyingSignals.unshift(...filtered.acceptedSignals);

    // Attach grounded pain hypotheses linked to retrieved web evidence
    const existingPainSet = new Set(
      account.painHypotheses.map((p) => p.hypothesis.trim().toLowerCase())
    );
    const newPainInputs: Array<{ hypothesis: string; evidenceIds: string[] }> = [];
    for (const pain of intel.buyerPainPoints) {
      const norm = pain.hypothesis.trim().toLowerCase();
      if (existingPainSet.has(norm)) continue;
      existingPainSet.add(norm);
      const linkedEvId = urlToEvidenceId.get(pain.sourceUrl) || createdEvidenceIds[0];
      newPainInputs.push({
        hypothesis: pain.hypothesis,
        evidenceIds: linkedEvId ? [linkedEvId] : [],
      });
    }

    const validEvidenceIds = state.evidence
      .filter((e) => e.orgId === principal.orgId)
      .map((e) => e.id);
    const parsedPains = flagUnsupportedPainHypotheses(newPainInputs, validEvidenceIds);
    if (parsedPains.length > 0) {
      account.painHypotheses.unshift(...parsedPains);
    }

    if (
      intel.industrySuggestion &&
      (!account.industry || account.industry === 'Enterprise B2B SaaS')
    ) {
      account.industry = intel.industrySuggestion;
    }

    account.lastRefreshedAt = now;
    account.updatedAt = now;

    const summaryText = `Live deep-dive (${intel.firecrawlUsed ? 'Firecrawl' : intel.scrapeSource} + Exa ${intel.exaResultsCount} src + ${intel.llmSynthesized ? intel.modelUsed : 'deterministic'}): +${filtered.acceptedSignals.length} signal(s), +${parsedPains.length} pain hypothesis(es).`;
    account.scrapingRuns.unshift({
      id: `scr_${crypto.randomBytes(4).toString('hex')}`,
      runAt: now,
      source: 'firecrawl-exa-gemini-live',
      domain: account.domain,
      signalsAdded: filtered.acceptedSignals.length,
      summary: summaryText,
    });

    appendAuditLog(state, {
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: 'account_twin.live_enriched',
      resourceType: 'account_twin',
      resourceId: account.id,
      details: {
        firecrawlUsed: intel.firecrawlUsed,
        exaResultsCount: intel.exaResultsCount,
        llmSynthesized: intel.llmSynthesized,
        modelUsed: intel.modelUsed,
        signalsAdded: filtered.acceptedSignals.length,
        painHypothesesAdded: parsedPains.length,
        citedUrlsCount: intel.citedUrls.length,
      },
    });

    return {
      account: enrichAccountDigitalTwin(account),
      liveEnrichment: {
        scrapeSource: intel.scrapeSource,
        firecrawlUsed: intel.firecrawlUsed,
        exaResultsCount: intel.exaResultsCount,
        llmSynthesized: intel.llmSynthesized,
        modelUsed: intel.modelUsed,
        signalsAdded: filtered.acceptedSignals.length,
        painHypothesesAdded: parsedPains.length,
        citedUrls: intel.citedUrls,
        executivePriorities: intel.executivePriorities,
        tailoredMeetingQuestions: intel.tailoredMeetingQuestions,
        notice: intel.notice,
      },
    };
  });
}

export { isExaConfigured, isFirecrawlConfigured };
