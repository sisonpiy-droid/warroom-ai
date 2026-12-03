// WarRoom AI — Project Ascension V3 CFO-Ready Business Case Laboratory
// Pure browser-safe TypeScript deterministic financial & 4-tier epistemic model.
//
// NON-NEGOTIABLE EPISTEMIC RULES:
// 1. Every single line item MUST carry one of 4 provenance tiers:
//    (a) customer_provided        — Confirmed directly by prospect / customer finance or ops
//    (b) independently_verified   — Corroborated by public filing, quote, or verifiable telemetry
//    (c) seller_assumption        — Seller benchmark or estimate awaiting customer confirmation
//    (d) ai_hypothesis            — AI-generated hypothesis requiring validation in discovery
// 2. Default blank business cases contain ZERO manufactured customer savings or fake baselines.
// 3. Employee capacity recovered (hours) is strictly separated from direct cash savings.
// 4. Meeting-prep time reduction (e.g. 2h -> 15m) is explicitly framed as a pilot hypothesis
//    to validate via real logged outcomes — NEVER a contractual or fabricated guarantee.

export type EpistemicTier =
  | 'customer_provided'
  | 'independently_verified'
  | 'seller_assumption'
  | 'ai_hypothesis';

export const EPISTEMIC_TIER_META: Record<
  EpistemicTier,
  {
    label: string;
    shortLabel: string;
    description: string;
    cfoTrusted: boolean;
  }
> = {
  customer_provided: {
    label: 'Customer-Provided',
    shortLabel: 'Customer',
    description: 'Supplied directly by prospect finance, operations, or executive sponsor.',
    cfoTrusted: true,
  },
  independently_verified: {
    label: 'Independently Verified',
    shortLabel: 'Verified',
    description: 'Backed by public filings, vendor quotes, contracts, or audited telemetry.',
    cfoTrusted: true,
  },
  seller_assumption: {
    label: 'Seller-Provided Assumption',
    shortLabel: 'Seller Assumption',
    description: 'Working seller estimate pending customer validation before CFO sign-off.',
    cfoTrusted: false,
  },
  ai_hypothesis: {
    label: 'AI-Generated Hypothesis',
    shortLabel: 'AI Hypothesis',
    description: 'Unvalidated AI hypothesis — must be tested in discovery before commercial reliance.',
    cfoTrusted: false,
  },
};

export type BusinessCaseLabFieldKey =
  | 'baselineEfficiencyPct'
  | 'monthlyProcessVolume'
  | 'currentAnnualOperatingCostUsd'
  | 'employeeHoursPerMonth'
  | 'fullyLoadedHourlyRateUsd'
  | 'productivityImprovementPct'
  | 'errorReductionValueAnnualUsd'
  | 'implementationCostUsd'
  | 'annualSoftwareLicenseUsd'
  | 'annualInternalOperatingCostUsd'
  | 'rampMonths';

export const PROSPECT_EDITABLE_BASELINE_KEYS: BusinessCaseLabFieldKey[] = [
  'baselineEfficiencyPct',
  'monthlyProcessVolume',
  'currentAnnualOperatingCostUsd',
  'employeeHoursPerMonth',
  'fullyLoadedHourlyRateUsd',
  'productivityImprovementPct',
  'errorReductionValueAnnualUsd',
  'rampMonths',
];

export interface FourTierLineItem {
  key: BusinessCaseLabFieldKey;
  label: string;
  unit: string;
  section: 'operating_baseline' | 'productivity_value' | 'implementation_operating_costs';
  value: number;
  epistemicTier: EpistemicTier;
  sourceNote: string;
  evidenceId?: string;
  lastEditedBy?: string;
  lastEditedAt?: string;
}

export type BusinessCaseLabInputs = Record<BusinessCaseLabFieldKey, FourTierLineItem>;

export type BusinessCaseLabInputPatch = Partial<{
  [K in BusinessCaseLabFieldKey]:
    | number
    | Partial<Pick<FourTierLineItem, 'value' | 'epistemicTier' | 'sourceNote' | 'evidenceId' | 'lastEditedBy' | 'lastEditedAt'>>;
}> & {
  discountRateWacc?: number;
};

export interface CfoScenarioResult {
  scenario: 'conservative' | 'base' | 'aggressive';
  label: string;
  realizationMultiplier: number;
  effectiveImprovementPct: number;
  effectiveRampMonths: number;
  effectiveImplementationCostUsd: number;
  effectiveAnnualOperatingCostUsd: number;
  steadyStateAnnualGrossValueUsd: number;
  annualEmployeeHoursRecovered: number;
  annualCapacityEquivalentUsd: number;
  year1GrossValueUsd: number;
  year1TotalCostUsd: number;
  year1NetValueUsd: number;
  year2GrossValueUsd: number;
  year2TotalCostUsd: number;
  year2NetValueUsd: number;
  year3GrossValueUsd: number;
  year3TotalCostUsd: number;
  year3NetValueUsd: number;
  threeYearGrossValueUsd: number;
  threeYearTotalCostUsd: number;
  threeYearNetValueUsd: number;
  threeYearNpvUsd: number;
  roiPct: number | null;
  roiMultiple: number | null;
  paybackMonths: number | null;
  costPerUnitBeforeUsd: number;
  costPerUnitAfterUsd: number;
}

export interface SensitivityCell {
  improvementMultiplier: number;
  effectiveImprovementPct: number;
  rampMonths: number;
  threeYearNetValueUsd: number;
  roiPct: number | null;
  paybackMonths: number | null;
}

export interface SensitivityMatrix2D {
  rowLabel: string;
  colLabel: string;
  rampColumns: number[];
  improvementMultipliers: number[];
  rows: Array<{
    multiplierLabel: string;
    effectiveImprovementPct: number;
    cells: SensitivityCell[];
  }>;
}

export interface RiskAssumptionItem {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: 'baseline_provenance' | 'adoption_ramp' | 'capacity_vs_cash' | 'pilot_hypothesis' | 'cost_overrun';
  title: string;
  assumptionDetail: string;
  mitigation: string;
}

export interface FourTierEpistemicAudit {
  counts: Record<EpistemicTier, number>;
  fieldsByTier: Record<EpistemicTier, BusinessCaseLabFieldKey[]>;
  totalLineItems: number;
  cfoTrustedCount: number;
  unvalidatedCount: number;
  cfoTrustedSharePct: number;
  missingCustomerBaseline: boolean;
  cfoReadinessGrade:
    | 'cfo_ready'
    | 'needs_customer_validation'
    | 'hypothesis_preliminary'
    | 'incomplete_zero_baseline';
  guaranteedRoiClaimed: false;
  disclaimer: string;
  pilotHypothesisDisclosure: string;
}

export interface CfoBusinessCaseReport {
  inputs: BusinessCaseLabInputs;
  discountRateWacc: number;
  baselineSummary: {
    annualProcessVolume: number;
    directAnnualOperatingCostUsd: number;
    annualEmployeeHours: number;
    annualLaborCapacityCostUsd: number;
    addressableCostBaseUsd: number;
    costBaseMethod: 'direct_operating_cost' | 'employee_hours_x_rate' | 'unpopulated_zero';
    costPerUnitBeforeUsd: number;
  };
  scenarios: {
    conservative: CfoScenarioResult;
    base: CfoScenarioResult;
    aggressive: CfoScenarioResult;
  };
  sensitivityMatrix: SensitivityMatrix2D;
  riskAssumptions: RiskAssumptionItem[];
  epistemicAudit: FourTierEpistemicAudit;
  formulaDisclosure: string;
}

export const LAB_FIELD_ORDER: BusinessCaseLabFieldKey[] = [
  'baselineEfficiencyPct',
  'monthlyProcessVolume',
  'currentAnnualOperatingCostUsd',
  'employeeHoursPerMonth',
  'fullyLoadedHourlyRateUsd',
  'productivityImprovementPct',
  'errorReductionValueAnnualUsd',
  'implementationCostUsd',
  'annualSoftwareLicenseUsd',
  'annualInternalOperatingCostUsd',
  'rampMonths',
];

const FIELD_BOUNDS: Record<BusinessCaseLabFieldKey, [number, number]> = {
  baselineEfficiencyPct: [1, 95],
  monthlyProcessVolume: [0, 500_000_000],
  currentAnnualOperatingCostUsd: [0, 500_000_000],
  employeeHoursPerMonth: [0, 1_000_000],
  fullyLoadedHourlyRateUsd: [0, 1_000],
  productivityImprovementPct: [0, 85],
  errorReductionValueAnnualUsd: [0, 100_000_000],
  implementationCostUsd: [0, 100_000_000],
  annualSoftwareLicenseUsd: [0, 100_000_000],
  annualInternalOperatingCostUsd: [0, 100_000_000],
  rampMonths: [0, 12],
};

const VALID_TIERS = new Set<EpistemicTier>([
  'customer_provided',
  'independently_verified',
  'seller_assumption',
  'ai_hypothesis',
]);

/**
 * Strict Section 3 empty baseline: ZERO fabricated customer costs, volumes, or savings.
 * A blank business case starts at $0 customer savings until real operating data is entered.
 */
export function createEmptyBusinessCaseLabInputs(): BusinessCaseLabInputs {
  return {
    baselineEfficiencyPct: {
      key: 'baselineEfficiencyPct',
      label: 'Current Process Efficiency Baseline',
      unit: '%',
      section: 'operating_baseline',
      value: 50,
      epistemicTier: 'ai_hypothesis',
      sourceNote: 'Unvalidated starting benchmark; enter customer measured efficiency baseline.',
    },
    monthlyProcessVolume: {
      key: 'monthlyProcessVolume',
      label: 'Monthly Process Volume',
      unit: 'units/mo',
      section: 'operating_baseline',
      value: 0,
      epistemicTier: 'customer_provided',
      sourceNote: 'Awaiting customer volume data (0 = not yet provided).',
    },
    currentAnnualOperatingCostUsd: {
      key: 'currentAnnualOperatingCostUsd',
      label: 'Current Annual Process Operating Cost',
      unit: 'USD/yr',
      section: 'operating_baseline',
      value: 0,
      epistemicTier: 'customer_provided',
      sourceNote: 'Awaiting customer-provided annual process spend (0 = no fabricated savings).',
    },
    employeeHoursPerMonth: {
      key: 'employeeHoursPerMonth',
      label: 'Employee Time Spent on Workflow',
      unit: 'hrs/mo',
      section: 'operating_baseline',
      value: 0,
      epistemicTier: 'customer_provided',
      sourceNote: 'Awaiting customer-provided monthly employee hours.',
    },
    fullyLoadedHourlyRateUsd: {
      key: 'fullyLoadedHourlyRateUsd',
      label: 'Fully-Loaded Employee Hourly Rate',
      unit: 'USD/hr',
      section: 'operating_baseline',
      value: 0,
      epistemicTier: 'customer_provided',
      sourceNote: 'Awaiting customer finance fully-loaded hourly rate.',
    },
    productivityImprovementPct: {
      key: 'productivityImprovementPct',
      label: 'Target Productivity Improvement',
      unit: '%',
      section: 'productivity_value',
      value: 0,
      epistemicTier: 'seller_assumption',
      sourceNote: 'Set conservative target to test in pilot; capped by headroom (100 - baseline).',
    },
    errorReductionValueAnnualUsd: {
      key: 'errorReductionValueAnnualUsd',
      label: 'Annual Error / Rework Avoidance',
      unit: 'USD/yr',
      section: 'productivity_value',
      value: 0,
      epistemicTier: 'ai_hypothesis',
      sourceNote: 'Optional defect avoidance value (leave $0 unless backed by customer audit data).',
    },
    implementationCostUsd: {
      key: 'implementationCostUsd',
      label: 'One-Time Implementation & Onboarding Cost',
      unit: 'USD',
      section: 'implementation_operating_costs',
      value: 0,
      epistemicTier: 'seller_assumption',
      sourceNote: 'Enter quoted onboarding, security review, and integration services cost.',
    },
    annualSoftwareLicenseUsd: {
      key: 'annualSoftwareLicenseUsd',
      label: 'Annual Platform Subscription Cost',
      unit: 'USD/yr',
      section: 'implementation_operating_costs',
      value: 0,
      epistemicTier: 'independently_verified',
      sourceNote: 'Enter documented annual commercial license quote.',
    },
    annualInternalOperatingCostUsd: {
      key: 'annualInternalOperatingCostUsd',
      label: 'Annual Internal Admin & Operating Cost',
      unit: 'USD/yr',
      section: 'implementation_operating_costs',
      value: 0,
      epistemicTier: 'seller_assumption',
      sourceNote: 'Ongoing internal admin, governance, and maintenance cost per year.',
    },
    rampMonths: {
      key: 'rampMonths',
      label: 'Deployment & Adoption Ramp Duration',
      unit: 'months',
      section: 'implementation_operating_costs',
      value: 3,
      epistemicTier: 'seller_assumption',
      sourceNote: 'Linear midpoint ramp before steady-state value realization.',
    },
  };
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function normalizeBusinessCaseLabInputs(
  patch?: BusinessCaseLabInputPatch,
  base: BusinessCaseLabInputs = createEmptyBusinessCaseLabInputs()
): BusinessCaseLabInputs {
  const out = {} as BusinessCaseLabInputs;
  for (const key of LAB_FIELD_ORDER) {
    const prev = base[key];
    const incoming = patch?.[key];
    const [minV, maxV] = FIELD_BOUNDS[key];

    if (typeof incoming === 'number') {
      out[key] = {
        ...prev,
        value: clamp(incoming, minV, maxV),
      };
    } else if (incoming && typeof incoming === 'object') {
      const nextVal = typeof incoming.value === 'number' ? clamp(incoming.value, minV, maxV) : prev.value;
      const nextTier =
        incoming.epistemicTier && VALID_TIERS.has(incoming.epistemicTier)
          ? incoming.epistemicTier
          : prev.epistemicTier;
      out[key] = {
        ...prev,
        value: nextVal,
        epistemicTier: nextTier,
        sourceNote: typeof incoming.sourceNote === 'string' ? incoming.sourceNote.trim() : prev.sourceNote,
        evidenceId: incoming.evidenceId !== undefined ? incoming.evidenceId : prev.evidenceId,
        lastEditedBy: incoming.lastEditedBy !== undefined ? incoming.lastEditedBy : prev.lastEditedBy,
        lastEditedAt: incoming.lastEditedAt !== undefined ? incoming.lastEditedAt : prev.lastEditedAt,
      };
    } else {
      out[key] = {
        ...prev,
        value: clamp(prev.value, minV, maxV),
      };
    }
  }
  return out;
}

function computeExactPaybackMonths(
  upfrontImplementationUsd: number,
  steadyStateAnnualGrossValueUsd: number,
  annualOperatingCostUsd: number,
  rampMonths: number
): number | null {
  if (steadyStateAnnualGrossValueUsd <= 0) return null;
  const monthlySteadyGross = steadyStateAnnualGrossValueUsd / 12;
  const monthlyOpCost = annualOperatingCostUsd / 12;

  // If steady-state monthly net benefit is <= 0, investment never pays back
  if (monthlySteadyGross - monthlyOpCost <= 0) return null;

  if (upfrontImplementationUsd <= 0 && monthlySteadyGross > monthlyOpCost && rampMonths === 0) {
    return 0;
  }

  let cumulative = -upfrontImplementationUsd;
  for (let month = 1; month <= 60; month += 1) {
    const rampWeight = rampMonths > 0 && month <= rampMonths ? (month - 0.5) / rampMonths : 1;
    const monthNet = monthlySteadyGross * rampWeight - monthlyOpCost;
    if (monthNet > 0 && cumulative + monthNet >= 0) {
      const needed = Math.max(0, -cumulative);
      const frac = needed / monthNet;
      return Number((month - 1 + frac).toFixed(1));
    }
    cumulative += monthNet;
  }
  return null;
}

function buildScenarioOutcome(params: {
  scenario: 'conservative' | 'base' | 'aggressive';
  label: string;
  realizationMultiplier: number;
  effectiveImprovementPct: number;
  effectiveRampMonths: number;
  effectiveImplementationCostUsd: number;
  effectiveAnnualOperatingCostUsd: number;
  addressableCostBaseUsd: number;
  annualEmployeeHours: number;
  fullyLoadedHourlyRateUsd: number;
  errorReductionValueAnnualUsd: number;
  annualProcessVolume: number;
  discountRateWacc: number;
}): CfoScenarioResult {
  const cleanImpr = Number(clamp(params.effectiveImprovementPct, 0, 85).toFixed(2));
  const cleanRamp = Math.round(clamp(params.effectiveRampMonths, 0, 12));
  const implCost = Math.round(Math.max(0, params.effectiveImplementationCostUsd));
  const annualOpCost = Math.round(Math.max(0, params.effectiveAnnualOperatingCostUsd));

  const efficiencyValueUsd = params.addressableCostBaseUsd * (cleanImpr / 100);
  const errorValueUsd = params.errorReductionValueAnnualUsd * params.realizationMultiplier;
  const steadyStateAnnualGrossValueUsd = Math.round(efficiencyValueUsd + errorValueUsd);

  const annualEmployeeHoursRecovered = Math.round(params.annualEmployeeHours * (cleanImpr / 100));
  const annualCapacityEquivalentUsd = Math.round(
    annualEmployeeHoursRecovered * params.fullyLoadedHourlyRateUsd
  );

  const year1RealizationFactor = (12 - 0.5 * cleanRamp) / 12;
  const year1GrossValueUsd = Math.round(steadyStateAnnualGrossValueUsd * year1RealizationFactor);
  const year2GrossValueUsd = steadyStateAnnualGrossValueUsd;
  const year3GrossValueUsd = steadyStateAnnualGrossValueUsd;

  const year1TotalCostUsd = implCost + annualOpCost;
  const year2TotalCostUsd = annualOpCost;
  const year3TotalCostUsd = annualOpCost;

  const year1NetValueUsd = year1GrossValueUsd - year1TotalCostUsd;
  const year2NetValueUsd = year2GrossValueUsd - year2TotalCostUsd;
  const year3NetValueUsd = year3GrossValueUsd - year3TotalCostUsd;

  const threeYearGrossValueUsd = year1GrossValueUsd + year2GrossValueUsd + year3GrossValueUsd;
  const threeYearTotalCostUsd = year1TotalCostUsd + year2TotalCostUsd + year3TotalCostUsd;
  const threeYearNetValueUsd = threeYearGrossValueUsd - threeYearTotalCostUsd;

  const wacc = clamp(params.discountRateWacc, 0, 0.35);
  const pvY1 = (year1GrossValueUsd - annualOpCost) / (1 + wacc);
  const pvY2 = (year2GrossValueUsd - annualOpCost) / Math.pow(1 + wacc, 2);
  const pvY3 = (year3GrossValueUsd - annualOpCost) / Math.pow(1 + wacc, 3);
  const threeYearNpvUsd = Math.round(pvY1 + pvY2 + pvY3 - implCost);

  const roiPct =
    threeYearTotalCostUsd > 0
      ? Number(((threeYearNetValueUsd / threeYearTotalCostUsd) * 100).toFixed(1))
      : null;

  const roiMultiple =
    threeYearTotalCostUsd > 0
      ? Number((threeYearGrossValueUsd / threeYearTotalCostUsd).toFixed(2))
      : null;

  const paybackMonths = computeExactPaybackMonths(
    implCost,
    steadyStateAnnualGrossValueUsd,
    annualOpCost,
    cleanRamp
  );

  const costPerUnitBeforeUsd =
    params.annualProcessVolume > 0
      ? Number((params.addressableCostBaseUsd / params.annualProcessVolume).toFixed(4))
      : 0;
  const costPerUnitAfterUsd =
    params.annualProcessVolume > 0
      ? Number(
          Math.max(
            0,
            (params.addressableCostBaseUsd - efficiencyValueUsd + annualOpCost) /
              params.annualProcessVolume
          ).toFixed(4)
        )
      : 0;

  return {
    scenario: params.scenario,
    label: params.label,
    realizationMultiplier: params.realizationMultiplier,
    effectiveImprovementPct: cleanImpr,
    effectiveRampMonths: cleanRamp,
    effectiveImplementationCostUsd: implCost,
    effectiveAnnualOperatingCostUsd: annualOpCost,
    steadyStateAnnualGrossValueUsd,
    annualEmployeeHoursRecovered,
    annualCapacityEquivalentUsd,
    year1GrossValueUsd,
    year1TotalCostUsd,
    year1NetValueUsd,
    year2GrossValueUsd,
    year2TotalCostUsd,
    year2NetValueUsd,
    year3GrossValueUsd,
    year3TotalCostUsd,
    year3NetValueUsd,
    threeYearGrossValueUsd,
    threeYearTotalCostUsd,
    threeYearNetValueUsd,
    threeYearNpvUsd,
    roiPct,
    roiMultiple,
    paybackMonths,
    costPerUnitBeforeUsd,
    costPerUnitAfterUsd,
  };
}

export function calculateCfoBusinessCase(
  rawInputs?: BusinessCaseLabInputs | BusinessCaseLabInputPatch
): CfoBusinessCaseReport {
  const inputs = normalizeBusinessCaseLabInputs(rawInputs, createEmptyBusinessCaseLabInputs());
  const discountRateWacc =
    rawInputs && 'discountRateWacc' in rawInputs && typeof rawInputs.discountRateWacc === 'number'
      ? clamp(rawInputs.discountRateWacc, 0, 0.35)
      : 0.1;

  const baselineEff = inputs.baselineEfficiencyPct.value;
  const monthlyVol = inputs.monthlyProcessVolume.value;
  const annualProcessVolume = Math.round(monthlyVol * 12);
  const directAnnualOperatingCostUsd = Math.round(inputs.currentAnnualOperatingCostUsd.value);
  const annualEmployeeHours = Math.round(inputs.employeeHoursPerMonth.value * 12);
  const hourlyRate = inputs.fullyLoadedHourlyRateUsd.value;
  const annualLaborCapacityCostUsd = Math.round(annualEmployeeHours * hourlyRate);

  // Never double-count direct operating spend and employee hours:
  const costBaseMethod: CfoBusinessCaseReport['baselineSummary']['costBaseMethod'] =
    directAnnualOperatingCostUsd > 0
      ? 'direct_operating_cost'
      : annualLaborCapacityCostUsd > 0
        ? 'employee_hours_x_rate'
        : 'unpopulated_zero';

  const addressableCostBaseUsd =
    costBaseMethod === 'direct_operating_cost'
      ? directAnnualOperatingCostUsd
      : costBaseMethod === 'employee_hours_x_rate'
        ? annualLaborCapacityCostUsd
        : 0;

  const costPerUnitBeforeUsd =
    annualProcessVolume > 0
      ? Number((addressableCostBaseUsd / annualProcessVolume).toFixed(4))
      : 0;

  const targetImpr = inputs.productivityImprovementPct.value;
  const errorReduction = inputs.errorReductionValueAnnualUsd.value;
  const implCost = inputs.implementationCostUsd.value;
  const annualOpCost =
    inputs.annualSoftwareLicenseUsd.value + inputs.annualInternalOperatingCostUsd.value;
  const ramp = inputs.rampMonths.value;

  const addressableHeadroomPct = Math.max(5, Math.min(95, 100 - baselineEff));
  const baseImprPct = Math.min(targetImpr, addressableHeadroomPct);
  const conservativeImprPct = baseImprPct * 0.65;
  const aggressiveImprPct = Math.min(addressableHeadroomPct, 85, baseImprPct * 1.25);

  const conservative = buildScenarioOutcome({
    scenario: 'conservative',
    label: 'Conservative (0.65x realization · +1mo ramp · +10% impl / +5% op cost buffer)',
    realizationMultiplier: 0.65,
    effectiveImprovementPct: conservativeImprPct,
    effectiveRampMonths: Math.min(12, ramp + 1),
    effectiveImplementationCostUsd: implCost * 1.1,
    effectiveAnnualOperatingCostUsd: annualOpCost * 1.05,
    addressableCostBaseUsd,
    annualEmployeeHours,
    fullyLoadedHourlyRateUsd: hourlyRate,
    errorReductionValueAnnualUsd: errorReduction,
    annualProcessVolume,
    discountRateWacc,
  });

  const base = buildScenarioOutcome({
    scenario: 'base',
    label: 'Base Case (1.00x modeled inputs)',
    realizationMultiplier: 1.0,
    effectiveImprovementPct: baseImprPct,
    effectiveRampMonths: ramp,
    effectiveImplementationCostUsd: implCost,
    effectiveAnnualOperatingCostUsd: annualOpCost,
    addressableCostBaseUsd,
    annualEmployeeHours,
    fullyLoadedHourlyRateUsd: hourlyRate,
    errorReductionValueAnnualUsd: errorReduction,
    annualProcessVolume,
    discountRateWacc,
  });

  const aggressive = buildScenarioOutcome({
    scenario: 'aggressive',
    label: 'Aggressive (1.25x realization capped by headroom · -1mo ramp)',
    realizationMultiplier: 1.25,
    effectiveImprovementPct: aggressiveImprPct,
    effectiveRampMonths: Math.max(0, ramp - 1),
    effectiveImplementationCostUsd: implCost,
    effectiveAnnualOperatingCostUsd: annualOpCost,
    addressableCostBaseUsd,
    annualEmployeeHours,
    fullyLoadedHourlyRateUsd: hourlyRate,
    errorReductionValueAnnualUsd: errorReduction,
    annualProcessVolume,
    discountRateWacc,
  });

  // 2D Sensitivity Matrix: Improvement Multipliers x Ramp Duration Variations
  const rampColumns = Array.from(
    new Set([Math.max(0, ramp - 1), ramp, Math.min(12, ramp + 2), Math.min(12, ramp + 4)])
  ).sort((a, b) => a - b);
  const improvementMultipliers = [0.5, 0.75, 1.0, 1.25];

  const sensitivityRows = improvementMultipliers.map((mult) => {
    const effImpr = Number(
      Math.min(addressableHeadroomPct, 85, baseImprPct * mult).toFixed(1)
    );
    const cells: SensitivityCell[] = rampColumns.map((rampCol) => {
      const sim = buildScenarioOutcome({
        scenario: 'base',
        label: `Sensitivity ${mult}x / ${rampCol}m`,
        realizationMultiplier: mult,
        effectiveImprovementPct: effImpr,
        effectiveRampMonths: rampCol,
        effectiveImplementationCostUsd: implCost,
        effectiveAnnualOperatingCostUsd: annualOpCost,
        addressableCostBaseUsd,
        annualEmployeeHours,
        fullyLoadedHourlyRateUsd: hourlyRate,
        errorReductionValueAnnualUsd: errorReduction,
        annualProcessVolume,
        discountRateWacc,
      });
      return {
        improvementMultiplier: mult,
        effectiveImprovementPct: effImpr,
        rampMonths: rampCol,
        threeYearNetValueUsd: sim.threeYearNetValueUsd,
        roiPct: sim.roiPct,
        paybackMonths: sim.paybackMonths,
      };
    });
    return {
      multiplierLabel: `${Math.round(mult * 100)}% (${effImpr}%)`,
      effectiveImprovementPct: effImpr,
      cells,
    };
  });

  const sensitivityMatrix: SensitivityMatrix2D = {
    rowLabel: 'Realized Productivity Improvement',
    colLabel: 'Deployment Ramp (Months)',
    rampColumns,
    improvementMultipliers,
    rows: sensitivityRows,
  };

  // Four-tier Epistemic Provenance Audit
  const counts: Record<EpistemicTier, number> = {
    customer_provided: 0,
    independently_verified: 0,
    seller_assumption: 0,
    ai_hypothesis: 0,
  };
  const fieldsByTier: Record<EpistemicTier, BusinessCaseLabFieldKey[]> = {
    customer_provided: [],
    independently_verified: [],
    seller_assumption: [],
    ai_hypothesis: [],
  };

  for (const key of LAB_FIELD_ORDER) {
    const tier = inputs[key].epistemicTier;
    counts[tier] += 1;
    fieldsByTier[tier].push(key);
  }

  const totalLineItems = LAB_FIELD_ORDER.length;
  const cfoTrustedCount = counts.customer_provided + counts.independently_verified;
  const unvalidatedCount = counts.seller_assumption + counts.ai_hypothesis;
  const cfoTrustedSharePct = Math.round((cfoTrustedCount / totalLineItems) * 100);
  const missingCustomerBaseline = addressableCostBaseUsd <= 0 && errorReduction <= 0;

  const cfoReadinessGrade: FourTierEpistemicAudit['cfoReadinessGrade'] = missingCustomerBaseline
    ? 'incomplete_zero_baseline'
    : counts.ai_hypothesis === 0 && cfoTrustedSharePct >= 70
      ? 'cfo_ready'
      : cfoTrustedCount >= 4
        ? 'needs_customer_validation'
        : 'hypothesis_preliminary';

  const pilotHypothesisDisclosure =
    'Operational time-savings targets (such as reducing account meeting prep from 2 hours to 15 minutes) are strictly pilot hypotheses to be validated via measured post-deployment outcome logs — NEVER guaranteed outcomes.';

  const disclaimer = missingCustomerBaseline
    ? 'Zero customer operating baseline entered yet. WarRoom AI never manufactures customer savings — supply verified customer baseline costs or workflow hours to model scenarios.'
    : unvalidatedCount > 0
      ? `Deterministic scenario model — NOT guaranteed ROI. ${cfoTrustedCount}/${totalLineItems} inputs are Customer-Provided or Independently Verified; ${unvalidatedCount}/${totalLineItems} remain Seller Assumptions (${counts.seller_assumption}) or AI Hypotheses (${counts.ai_hypothesis}) requiring validation prior to CFO sign-off.`
      : 'Deterministic scenario model backed by Customer-Provided and Independently Verified figures. Realized value remains contingent on operational adoption and is NOT a contractual guarantee.';

  // Deterministic Risk Assumptions Register
  const riskAssumptions: RiskAssumptionItem[] = [];

  if (missingCustomerBaseline) {
    riskAssumptions.push({
      id: 'risk_zero_baseline',
      severity: 'high',
      category: 'baseline_provenance',
      title: 'Customer Operating Baseline Not Yet Supplied',
      assumptionDetail:
        'Annual process cost and monthly employee hours are $0/0 hrs; savings cannot be modeled honestly without prospect baseline data.',
      mitigation:
        'Share this workspace via an expiring prospect link so customer finance/ops can enter verified baseline operating figures directly.',
    });
  }

  if (counts.ai_hypothesis > 0 || counts.seller_assumption > 0) {
    riskAssumptions.push({
      id: 'risk_unvalidated_tiers',
      severity: unvalidatedCount >= 5 ? 'high' : 'medium',
      category: 'baseline_provenance',
      title: `${unvalidatedCount}/${totalLineItems} Inputs Remain Seller Assumptions or AI Hypotheses`,
      assumptionDetail: `Unvalidated fields: ${[...fieldsByTier.seller_assumption, ...fieldsByTier.ai_hypothesis].join(', ')}.`,
      mitigation:
        'Convert Seller Assumptions and AI Hypotheses to Customer-Provided or Independently Verified inputs during technical & finance discovery.',
    });
  }

  if (costBaseMethod === 'employee_hours_x_rate' || annualEmployeeHours > 0) {
    riskAssumptions.push({
      id: 'risk_capacity_vs_cash',
      severity: 'medium',
      category: 'capacity_vs_cash',
      title: 'Recovered Employee Capacity != Direct Cash Headcount Savings',
      assumptionDetail: `Base case recovers ~${base.annualEmployeeHoursRecovered.toLocaleString('en-US')} hrs/yr (~$${base.annualCapacityEquivalentUsd.toLocaleString('en-US')}/yr capacity equivalent). CFOs distinguish capacity redeployment from hard P&L cost reduction.`,
      mitigation:
        'Specify whether recovered capacity avoids planned contractor/headcount expansion or increases revenue throughput rather than claiming immediate cash payroll cuts.',
    });
  }

  if (conservative.paybackMonths === null || conservative.paybackMonths > 18) {
    riskAssumptions.push({
      id: 'risk_conservative_payback',
      severity: missingCustomerBaseline ? 'low' : 'medium',
      category: 'adoption_ramp',
      title: 'Conservative Payback Exceeds 18-Month CFO Hurdle',
      assumptionDetail:
        conservative.paybackMonths === null
          ? 'Conservative scenario does not reach break-even within 60 months under current assumptions.'
          : `Conservative payback is ${conservative.paybackMonths} months (sensitivity to +1mo ramp and 0.65x realization).`,
      mitigation:
        'Structure a phased 30-60 day pilot to validate adoption velocity and reduce upfront implementation outlay before full enterprise rollout.',
    });
  }

  riskAssumptions.push({
    id: 'risk_pilot_hypothesis',
    severity: 'low',
    category: 'pilot_hypothesis',
    title: 'Pilot Hypothesis Validation Required (No Guaranteed Savings)',
    assumptionDetail: pilotHypothesisDisclosure,
    mitigation:
      'Log baseline and actual workflow minutes in the Outcome Ledger during pilot evaluation to replace hypotheses with measured empirical evidence.',
  });

  return {
    inputs,
    discountRateWacc,
    baselineSummary: {
      annualProcessVolume,
      directAnnualOperatingCostUsd,
      annualEmployeeHours,
      annualLaborCapacityCostUsd,
      addressableCostBaseUsd,
      costBaseMethod,
      costPerUnitBeforeUsd,
    },
    scenarios: {
      conservative,
      base,
      aggressive,
    },
    sensitivityMatrix,
    riskAssumptions,
    epistemicAudit: {
      counts,
      fieldsByTier,
      totalLineItems,
      cfoTrustedCount,
      unvalidatedCount,
      cfoTrustedSharePct,
      missingCustomerBaseline,
      cfoReadinessGrade,
      guaranteedRoiClaimed: false,
      disclaimer,
      pilotHypothesisDisclosure,
    },
    formulaDisclosure:
      'Addressable cost base = directAnnualOperatingCostUsd (or employeeHoursPerMonth * 12 * hourlyRate if direct spend is $0; never double-counted). Effective improvement = min(targetPct, max(5, 100 - baselineEfficiencyPct)). Year-1 realization = (12 - 0.5 * rampMonths) / 12. 3-Year Net Value = 3Y Gross Value - (Implementation + 3 * Annual Operating Cost). 3-Year ROI % = (3Y Net Value / 3Y Total Cost) * 100. 3-Year NPV discounted at WACC (default 10%). Payback simulates monthly midpoint linear ramp net of recurring operating cost over 60 months.',
  };
}
