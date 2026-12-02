// Pure browser-safe types & deterministic Customer Business Case Calculator
// Re-exported by src/lib/agent/accountIntelligence.ts so server & UI execute identical math.

export const STALE_ACCOUNT_THRESHOLD_DAYS = 90;
export const MAX_BUYING_SIGNAL_AGE_DAYS = 180;
export const DISCOUNT_RATE_WACC = 0.1;

export type StakeholderRole =
  | 'champion'
  | 'economic_buyer'
  | 'technical_evaluator'
  | 'blocker';

export type StakeholderVerificationStatus = 'verified' | 'inferred';

export type StakeholderStance = 'advocate' | 'neutral' | 'skeptical' | 'unknown';

export interface StakeholderNode {
  id: string;
  name: string;
  title: string;
  role: StakeholderRole;
  verificationStatus: StakeholderVerificationStatus;
  stance: StakeholderStance;
  influenceScore: number; // 1-100
  sourceRef?: string;
  evidenceIds: string[];
  notes: string;
  addedAt: string;
  verifiedAt?: string;
  verifiedBy?: string;
}

export type BuyingSignalCategory =
  | 'hiring'
  | 'funding'
  | 'tech_change'
  | 'exec_change'
  | 'security_compliance'
  | 'expansion'
  | 'meeting_mention';

export interface BuyingSignal {
  id: string;
  category: BuyingSignalCategory;
  signalText: string;
  sourceRef: string;
  sourceUrl?: string;
  observedAt: string;
  confidence: number; // 0-100
  verified: boolean;
  evidenceId?: string;
}

export interface RawBuyingSignal {
  category?: BuyingSignalCategory;
  signalText: string;
  sourceRef?: string;
  sourceUrl?: string;
  observedAt?: string;
  confidence?: number;
  verified?: boolean;
  evidenceId?: string;
}

export interface FilteredBuyingSignalsResult {
  acceptedSignals: BuyingSignal[];
  rejectedSignals: Array<{
    signalText: string;
    sourceRef: string;
    reason: string;
  }>;
}

export interface PainHypothesis {
  id: string;
  hypothesis: string;
  status: 'verified_by_customer' | 'evidence_backed' | 'unverified_hypothesis';
  evidenceIds: string[];
  flaggedUnsupported: boolean;
  flagReason?: string;
  discoveryValidationQuestion: string;
}

export interface AccountClaimAuditResult {
  accepted: boolean;
  classification: 'verified_fact' | 'supported_hypothesis' | 'rejected_fabricated_claim';
  reasons: string[];
  citedValidIds: string[];
  invalidCitations: string[];
}

export interface ScrapingRunSnapshot {
  id: string;
  runAt: string;
  source: string;
  domain: string;
  signalsAdded: number;
  summary: string;
  criticScore?: number;
  traceId?: string;
}

export interface MeetingNoteRecord {
  id: string;
  meetingDate: string;
  attendees: string[];
  summary: string;
  rawNotes: string;
  extractedMeasuredInputs: string[];
  extractedObjections: string[];
  extractedNextSteps: string[];
  recordedBy: string;
  recordedAt: string;
}

export interface CompetitiveBattlecard {
  id: string;
  competitor: string;
  differentiationPoints: Array<{
    point: string;
    evidenceIds: string[];
    status: 'verified' | 'hypothesis';
  }>;
  landmines: string[];
  honestTradeoffs: string[];
}

export interface ObjectionIntel {
  id: string;
  objection: string;
  stakeholderRole: StakeholderRole;
  rebuttal: string;
  evidenceIds: string[];
  provenanceTag: 'evidence_backed' | 'discovery_probe';
  status: 'open' | 'addressed';
}

export type DealOutcomeStatus = 'won' | 'lost' | 'stalled';

export interface DealOutcomeHistoryItem {
  id: string;
  status: DealOutcomeStatus;
  recordedAt: string;
  recordedBy: string;
  actualAcvUsd?: number;
  expectedOutcome: string;
  actualOutcome: string;
  winLossLesson?: string;
  outcomeRecordId: string;
  memoryRecordId?: string;
}

export type BusinessCaseInputBasis = 'measured' | 'hypothesis';

export interface TaggedNumberInput {
  value: number;
  basis: BusinessCaseInputBasis;
  note?: string;
}

export type BusinessCaseFieldKey =
  | 'baselinePerformance'
  | 'currentOperatingCostUsd'
  | 'monthlyProcessVolume'
  | 'productivityImprovementPct'
  | 'implementationCostUsd'
  | 'rampMonths';

export interface BusinessCaseInputs {
  baselinePerformance: TaggedNumberInput;
  currentOperatingCostUsd: TaggedNumberInput;
  monthlyProcessVolume: TaggedNumberInput;
  productivityImprovementPct: TaggedNumberInput;
  implementationCostUsd: TaggedNumberInput;
  rampMonths: TaggedNumberInput;
}

export type BusinessCaseInputPatch = Partial<{
  [K in BusinessCaseFieldKey]: Partial<TaggedNumberInput> | number;
}> & {
  bases?: Partial<Record<BusinessCaseFieldKey, BusinessCaseInputBasis>>;
};

export interface BusinessCaseScenarioResult {
  scenario: 'conservative' | 'base' | 'upside';
  label: string;
  realizationMultiplier: number;
  effectiveImprovementPct: number;
  effectiveRampMonths: number;
  effectiveImplementationCostUsd: number;
  steadyStateAnnualBenefitUsd: number;
  year1GrossBenefitUsd: number;
  year1NetValueUsd: number;
  threeYearGrossValueUsd: number;
  threeYearNetValueUsd: number;
  threeYearNpvUsd: number;
  paybackMonths: number | null;
  roiMultiple3Yr: number | null;
  costPerUnitAfterUsd: number;
}

export interface BusinessCaseOutput {
  inputs: BusinessCaseInputs;
  scenarios: {
    conservative: BusinessCaseScenarioResult;
    base: BusinessCaseScenarioResult;
    upside: BusinessCaseScenarioResult;
  };
  unitEconomics: {
    annualVolume: number;
    costPerUnitBeforeUsd: number;
    costPerUnitAfterBaseUsd: number;
    savingsPerUnitBaseUsd: number;
  };
  epistemicAudit: {
    measuredCount: number;
    hypothesisCount: number;
    totalInputs: 6;
    measuredSharePct: number;
    measuredFields: BusinessCaseFieldKey[];
    hypothesisFields: BusinessCaseFieldKey[];
    confidenceGrade: 'customer_measured' | 'hybrid_partial' | 'hypothesis_preliminary';
    guaranteedRoiClaimed: false;
    disclaimer: string;
  };
  formulaDisclosure: string;
}

export interface AccountStalenessReport {
  isStale: boolean;
  freshnessStatus: 'fresh' | 'aging' | 'stale';
  ageDays: number;
  thresholdDays: number;
  staleSignalIds: string[];
  refreshRequired: boolean;
  reason: string;
}

export interface DealRiskFlag {
  id: string;
  code: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  mitigation: string;
}

export interface DealRiskAssessment {
  score: number;
  band: 'low' | 'moderate' | 'elevated' | 'critical';
  verifiedStakeholderCount: number;
  inferredStakeholderCount: number;
  flags: DealRiskFlag[];
}

export interface MeetingPrepBrief {
  headline: string;
  verifiedFacts: Array<{ text: string; evidenceIds: string[] }>;
  openHypothesesToValidate: string[];
  discoveryQuestions: string[];
  topObjections: Array<{
    objection: string;
    rebuttal: string;
    evidenceIds: string[];
    provenanceTag: 'evidence_backed' | 'discovery_probe';
  }>;
  competitiveTalkTrack: Array<{
    competitor: string;
    keyPoint: string;
    landmine: string;
  }>;
  recommendedNextStep: string;
}

export interface AccountDigitalTwin {
  id: string;
  orgId: string;
  entityId?: string;
  canonicalKey: string;
  companyName: string;
  domain: string;
  industry: string;
  stage: string;
  annualContractTargetUsd: number;
  restrictedRoomId?: string;
  lastRefreshedAt: string;
  createdAt: string;
  updatedAt: string;
  scrapingRuns: ScrapingRunSnapshot[];
  buyingSignals: BuyingSignal[];
  stakeholders: StakeholderNode[];
  painHypotheses: PainHypothesis[];
  meetingNotes: MeetingNoteRecord[];
  battlecards: CompetitiveBattlecard[];
  objections: ObjectionIntel[];
  businessCase: BusinessCaseInputs;
  dealOutcomes: DealOutcomeHistoryItem[];
}

export interface AccountDigitalTwinView extends AccountDigitalTwin {
  staleness: AccountStalenessReport;
  businessCaseModel: BusinessCaseOutput;
  dealRisk: DealRiskAssessment;
  meetingPrep: MeetingPrepBrief;
}

export interface AccountsPortfolioSummary {
  totalAccounts: number;
  staleAccountsCount: number;
  verifiedStakeholdersCount: number;
  inferredStakeholdersCount: number;
  avgDealRiskScore: number;
  totalTargetAcvUsd: number;
  totalBaseThreeYearNpvUsd: number;
}

export const BUSINESS_CASE_FIELDS: BusinessCaseFieldKey[] = [
  'baselinePerformance',
  'currentOperatingCostUsd',
  'monthlyProcessVolume',
  'productivityImprovementPct',
  'implementationCostUsd',
  'rampMonths',
];

export const DEFAULT_BUSINESS_CASE_INPUTS: BusinessCaseInputs = {
  baselinePerformance: {
    value: 58,
    basis: 'hypothesis',
    note: 'Seller benchmark hypothesis; validate baseline cycle efficiency in discovery.',
  },
  currentOperatingCostUsd: {
    value: 540000,
    basis: 'hypothesis',
    note: 'Estimated annual workflow labor & tooling spend pending CFO confirmation.',
  },
  monthlyProcessVolume: {
    value: 8500,
    basis: 'hypothesis',
    note: 'Estimated monthly workflow runs; replace with customer telemetry.',
  },
  productivityImprovementPct: {
    value: 24,
    basis: 'hypothesis',
    note: 'Target reduction modeled conservatively; not a contractual guarantee.',
  },
  implementationCostUsd: {
    value: 145000,
    basis: 'measured',
    note: 'Seller Year-1 enterprise license & onboarding quote.',
  },
  rampMonths: {
    value: 3,
    basis: 'hypothesis',
    note: 'Estimated deployment ramp pending IT security & integration scope.',
  },
};

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function normalizeBusinessCaseInputs(
  patch?: BusinessCaseInputPatch,
  base: BusinessCaseInputs = DEFAULT_BUSINESS_CASE_INPUTS
): BusinessCaseInputs {
  const ranges: Record<BusinessCaseFieldKey, [number, number]> = {
    baselinePerformance: [1, 95],
    currentOperatingCostUsd: [0, 500_000_000],
    monthlyProcessVolume: [0, 500_000_000],
    productivityImprovementPct: [0, 85],
    implementationCostUsd: [0, 100_000_000],
    rampMonths: [0, 12],
  };

  const result = {} as BusinessCaseInputs;
  for (const key of BUSINESS_CASE_FIELDS) {
    const existing = base[key];
    const incoming = patch?.[key];
    const basisOverride = patch?.bases?.[key];
    const [minVal, maxVal] = ranges[key];

    if (typeof incoming === 'number') {
      result[key] = {
        value: clamp(incoming, minVal, maxVal),
        basis:
          basisOverride === 'measured' || basisOverride === 'hypothesis'
            ? basisOverride
            : existing.basis,
        note: existing.note,
      };
    } else if (incoming && typeof incoming === 'object') {
      const rawVal = typeof incoming.value === 'number' ? incoming.value : existing.value;
      const rawBasis =
        incoming.basis === 'measured' || incoming.basis === 'hypothesis'
          ? incoming.basis
          : basisOverride === 'measured' || basisOverride === 'hypothesis'
            ? basisOverride
            : existing.basis;
      result[key] = {
        value: clamp(rawVal, minVal, maxVal),
        basis: rawBasis,
        note: typeof incoming.note === 'string' ? incoming.note.trim() : existing.note,
      };
    } else {
      result[key] = {
        value: clamp(existing.value, minVal, maxVal),
        basis:
          basisOverride === 'measured' || basisOverride === 'hypothesis'
            ? basisOverride
            : existing.basis,
        note: existing.note,
      };
    }
  }
  return result;
}

function computePaybackMonthsExact(
  implementationCostUsd: number,
  steadyStateAnnualBenefitUsd: number,
  rampMonths: number
): number | null {
  if (implementationCostUsd <= 0) return 0;
  if (steadyStateAnnualBenefitUsd <= 0) return null;

  const monthlySteady = steadyStateAnnualBenefitUsd / 12;
  let cumulative = 0;

  for (let month = 1; month <= 60; month += 1) {
    // Midpoint linear ramp over m = 1..R sums to EXACTLY 0.5 * R * monthlySteady
    const rampWeight = rampMonths > 0 && month <= rampMonths ? (month - 0.5) / rampMonths : 1;
    const monthBenefit = monthlySteady * rampWeight;
    if (monthBenefit > 0 && cumulative + monthBenefit >= implementationCostUsd) {
      const remaining = implementationCostUsd - cumulative;
      const fraction = remaining / monthBenefit;
      return Number((month - 1 + fraction).toFixed(1));
    }
    cumulative += monthBenefit;
  }

  return null;
}

function buildScenario(
  scenario: 'conservative' | 'base' | 'upside',
  label: string,
  realizationMultiplier: number,
  effectiveImprovementPct: number,
  effectiveRampMonths: number,
  effectiveImplementationCostUsd: number,
  currentOperatingCostUsd: number,
  annualVolume: number
): BusinessCaseScenarioResult {
  const cleanImprPct = Number(Math.max(0, Math.min(85, effectiveImprovementPct)).toFixed(2));
  const cleanRamp = clamp(Math.round(effectiveRampMonths), 0, 12);
  const cleanImplCost = Math.round(Math.max(0, effectiveImplementationCostUsd));

  const steadyStateAnnualBenefitUsd = Math.round(
    currentOperatingCostUsd * (cleanImprPct / 100)
  );
  const year1RealizationFactor = (12 - 0.5 * cleanRamp) / 12;
  const year1GrossBenefitUsd = Math.round(steadyStateAnnualBenefitUsd * year1RealizationFactor);
  const year1NetValueUsd = year1GrossBenefitUsd - cleanImplCost;
  const threeYearGrossValueUsd = year1GrossBenefitUsd + steadyStateAnnualBenefitUsd * 2;
  const threeYearNetValueUsd = threeYearGrossValueUsd - cleanImplCost;

  const pvYear1 = year1GrossBenefitUsd / (1 + DISCOUNT_RATE_WACC);
  const pvYear2 = steadyStateAnnualBenefitUsd / Math.pow(1 + DISCOUNT_RATE_WACC, 2);
  const pvYear3 = steadyStateAnnualBenefitUsd / Math.pow(1 + DISCOUNT_RATE_WACC, 3);
  const threeYearNpvUsd = Math.round(pvYear1 + pvYear2 + pvYear3 - cleanImplCost);

  const paybackMonths = computePaybackMonthsExact(
    cleanImplCost,
    steadyStateAnnualBenefitUsd,
    cleanRamp
  );

  const roiMultiple3Yr =
    cleanImplCost > 0
      ? Number((threeYearGrossValueUsd / cleanImplCost).toFixed(2))
      : null;

  const costPerUnitAfterUsd =
    annualVolume > 0
      ? Number(
          Math.max(0, (currentOperatingCostUsd - steadyStateAnnualBenefitUsd) / annualVolume).toFixed(4)
        )
      : 0;

  return {
    scenario,
    label,
    realizationMultiplier,
    effectiveImprovementPct: cleanImprPct,
    effectiveRampMonths: cleanRamp,
    effectiveImplementationCostUsd: cleanImplCost,
    steadyStateAnnualBenefitUsd,
    year1GrossBenefitUsd,
    year1NetValueUsd,
    threeYearGrossValueUsd,
    threeYearNetValueUsd,
    threeYearNpvUsd,
    paybackMonths,
    roiMultiple3Yr,
    costPerUnitAfterUsd,
  };
}

export function calculateDeterministicBusinessCase(
  rawInputs: BusinessCaseInputs | BusinessCaseInputPatch
): BusinessCaseOutput {
  const inputs = normalizeBusinessCaseInputs(rawInputs, DEFAULT_BUSINESS_CASE_INPUTS);

  const baselinePerf = inputs.baselinePerformance.value;
  const opCost = inputs.currentOperatingCostUsd.value;
  const monthlyVol = inputs.monthlyProcessVolume.value;
  const targetImpr = inputs.productivityImprovementPct.value;
  const implCost = inputs.implementationCostUsd.value;
  const ramp = inputs.rampMonths.value;

  const annualVolume = Math.round(monthlyVol * 12);
  const addressableHeadroomPct = Math.max(5, Math.min(95, 100 - baselinePerf));
  const baseEffectiveImprPct = Math.min(targetImpr, addressableHeadroomPct);
  const conservativeEffectiveImprPct = baseEffectiveImprPct * 0.65;
  const upsideEffectiveImprPct = Math.min(addressableHeadroomPct, 85, baseEffectiveImprPct * 1.25);

  const conservative = buildScenario(
    'conservative',
    'Conservative (0.65x realization · +1mo ramp · +10% cost buffer)',
    0.65,
    conservativeEffectiveImprPct,
    Math.min(12, ramp + 1),
    implCost * 1.1,
    opCost,
    annualVolume
  );

  const base = buildScenario(
    'base',
    'Base Case (1.00x modeled inputs)',
    1.0,
    baseEffectiveImprPct,
    ramp,
    implCost,
    opCost,
    annualVolume
  );

  const upside = buildScenario(
    'upside',
    'Upside (1.25x realization capped by headroom · -1mo ramp)',
    1.25,
    upsideEffectiveImprPct,
    Math.max(0, ramp - 1),
    implCost,
    opCost,
    annualVolume
  );

  const costPerUnitBeforeUsd =
    annualVolume > 0 ? Number((opCost / annualVolume).toFixed(4)) : 0;
  const savingsPerUnitBaseUsd = Number(
    Math.max(0, costPerUnitBeforeUsd - base.costPerUnitAfterUsd).toFixed(4)
  );

  const measuredFields = BUSINESS_CASE_FIELDS.filter((k) => inputs[k].basis === 'measured');
  const hypothesisFields = BUSINESS_CASE_FIELDS.filter((k) => inputs[k].basis === 'hypothesis');
  const measuredCount = measuredFields.length;
  const hypothesisCount = hypothesisFields.length;
  const measuredSharePct = Math.round((measuredCount / 6) * 100);

  const confidenceGrade: BusinessCaseOutput['epistemicAudit']['confidenceGrade'] =
    measuredCount === 6
      ? 'customer_measured'
      : measuredCount >= 3
        ? 'hybrid_partial'
        : 'hypothesis_preliminary';

  const disclaimer =
    hypothesisCount > 0
      ? `Deterministic scenario model — NOT guaranteed ROI. ${hypothesisCount}/6 inputs (${hypothesisFields.join(', ')}) are seller hypotheses requiring customer validation before CFO sign-off.`
      : 'Deterministic scenario model using customer-measured inputs. Outcomes remain conditional on operational adoption and are NOT contractually guaranteed ROI.';

  return {
    inputs,
    scenarios: { conservative, base, upside },
    unitEconomics: {
      annualVolume,
      costPerUnitBeforeUsd,
      costPerUnitAfterBaseUsd: base.costPerUnitAfterUsd,
      savingsPerUnitBaseUsd,
    },
    epistemicAudit: {
      measuredCount,
      hypothesisCount,
      totalInputs: 6,
      measuredSharePct,
      measuredFields,
      hypothesisFields,
      confidenceGrade,
      guaranteedRoiClaimed: false,
      disclaimer,
    },
    formulaDisclosure:
      'Effective improvement = min(productivityImprovementPct, max(5, 100 - baselinePerformance)). Year-1 realization = (12 - 0.5 * rampMonths) / 12. 3-Year NPV discounted at 10% WACC. Payback integrates monthly midpoint ramp until cumulative value >= implementationCostUsd.',
  };
}
