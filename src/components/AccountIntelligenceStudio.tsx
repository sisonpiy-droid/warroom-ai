'use client';

import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { openEvidenceInspector } from '@/components/platform/AscensionPlatformDock';
import {
  calculateDeterministicBusinessCase,
  DEFAULT_BUSINESS_CASE_INPUTS,
  type AccountClaimAuditResult,
  type AccountDigitalTwinView,
  type AccountsPortfolioSummary,
  type BusinessCaseFieldKey,
  type BusinessCaseInputBasis,
  type BusinessCaseInputs,
  type BusinessCaseOutput,
  type BusinessCaseScenarioResult,
  type DealOutcomeStatus,
  type StakeholderRole,
  type StakeholderStance,
} from '@/lib/agent/businessCaseModel';
import type { RunResult } from '@/lib/agent/types';
import type { UxLayer } from '@/lib/platform/types';

interface AccountIntelligenceStudioProps {
  uxLayer: UxLayer;
  activeDossier: RunResult | null;
  onActiveAccountChange?: (ctx: { id?: string; name?: string; summary?: string }) => void;
}

type StudioTab = 'twin' | 'business_case' | 'prep' | 'notes_outcomes';

const ROLE_LABELS: Record<StakeholderRole, string> = {
  champion: 'Champion',
  economic_buyer: 'Economic Buyer',
  technical_evaluator: 'Technical Evaluator',
  blocker: 'Blocker',
};

const BUSINESS_CASE_META: Array<{
  key: BusinessCaseFieldKey;
  label: string;
  unit: string;
  step: number;
  min: number;
  max: number;
  helper: string;
}> = [
  {
    key: 'baselinePerformance',
    label: 'Baseline Performance Index',
    unit: '%',
    step: 1,
    min: 1,
    max: 95,
    helper: 'Current workflow efficiency (1-95%). Headroom = 100 - baseline.',
  },
  {
    key: 'currentOperatingCostUsd',
    label: 'Current Annual Operating Cost',
    unit: 'USD/yr',
    step: 10000,
    min: 0,
    max: 500000000,
    helper: 'Fully-loaded annual labor + legacy tooling spend for this workflow.',
  },
  {
    key: 'monthlyProcessVolume',
    label: 'Monthly Process Volume',
    unit: 'runs/mo',
    step: 500,
    min: 0,
    max: 500000000,
    helper: 'Monthly transactions, accounts, or tickets processed.',
  },
  {
    key: 'productivityImprovementPct',
    label: 'Productivity Improvement Target',
    unit: '%',
    step: 1,
    min: 0,
    max: 85,
    helper: 'Capped deterministically at available headroom. Never guaranteed.',
  },
  {
    key: 'implementationCostUsd',
    label: 'Year-1 Implementation & License Cost',
    unit: 'USD',
    step: 5000,
    min: 0,
    max: 100000000,
    helper: 'Annual subscription + onboarding & security review outlay.',
  },
  {
    key: 'rampMonths',
    label: 'Deployment Ramp Duration',
    unit: 'months',
    step: 1,
    min: 0,
    max: 12,
    helper: 'Linear ramp-up months before reaching steady-state realization.',
  },
];

function formatUsd(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
  return `${sign}$${abs.toFixed(2)}`;
}

function formatAxisUsd(amount: number): string {
  if (Math.abs(amount) < 1) return '$0';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000).toLocaleString('en-US')}K`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

function EvidenceBadgeButton({
  evId,
  tone = 'cobalt',
  className = '',
}: {
  evId: string;
  tone?: 'cobalt' | 'emerald';
  className?: string;
}) {
  const palette =
    tone === 'emerald'
      ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F] hover:border-[#2F6B4F] hover:bg-[#2F6B4F] hover:text-[#FCFBF8]'
      : 'border-[#B84A27]/30 bg-[#FAF0EC] text-[#B84A27] hover:border-[#B84A27] hover:bg-[#B84A27] hover:text-[#FCFBF8]';
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openEvidenceInspector(evId);
      }}
      title={`Open Evidence Provenance Inspector for ${evId}`}
      className={`inline-flex cursor-pointer items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium transition ${palette} ${className}`}
    >
      [{evId}]
    </button>
  );
}

function buildMonthlyCumulativeCashflows(sc: BusinessCaseScenarioResult): number[] {
  const points: number[] = [-sc.effectiveImplementationCostUsd];
  const monthlySteady = sc.steadyStateAnnualBenefitUsd / 12;
  let cumulative = -sc.effectiveImplementationCostUsd;
  for (let month = 1; month <= 36; month += 1) {
    const rampWeight =
      sc.effectiveRampMonths > 0 && month <= sc.effectiveRampMonths
        ? (month - 0.5) / sc.effectiveRampMonths
        : 1;
    cumulative += monthlySteady * rampWeight;
    points.push(Math.round(cumulative));
  }
  return points;
}

function CumulativeCashflowPaybackChart({ model }: { model: BusinessCaseOutput }) {
  const gradId = useId().replace(/:/g, '');
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const series = useMemo(() => {
    const conservative = buildMonthlyCumulativeCashflows(model.scenarios.conservative);
    const base = buildMonthlyCumulativeCashflows(model.scenarios.base);
    const upside = buildMonthlyCumulativeCashflows(model.scenarios.upside);
    return { conservative, base, upside };
  }, [model]);

  const w = 640;
  const h = 268;
  const padL = 66;
  const padR = 26;
  const padT = 26;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const allValues = [...series.conservative, ...series.base, ...series.upside, 0];
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = rawMax - rawMin;
  const yMin = span < 1 ? -10000 : rawMin - span * 0.14;
  const yMax = span < 1 ? 10000 : rawMax + span * 0.16;

  const xForMonth = (m: number) => padL + (Math.max(0, Math.min(36, m)) / 36) * innerW;
  const yForValue = (val: number) => padT + ((yMax - val) / (yMax - yMin)) * innerH;
  const yZero = yForValue(0);

  const toPath = (values: number[]) =>
    values
      .map((v, m) => `${m === 0 ? 'M' : 'L'} ${xForMonth(m).toFixed(1)} ${yForValue(v).toFixed(1)}`)
      .join(' ');

  const conservativePath = toPath(series.conservative);
  const basePath = toPath(series.base);
  const upsidePath = toPath(series.upside);

  const baseAreaPath = `${basePath} L ${xForMonth(36).toFixed(1)} ${yZero.toFixed(1)} L ${xForMonth(0).toFixed(1)} ${yZero.toFixed(1)} Z`;

  // 4 evenly spaced Y-axis ticks (always clean around 0)
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => yMin + frac * (yMax - yMin));
  const xTicks = [0, 6, 12, 18, 24, 30, 36];

  // Payback crossover markers along the $0 line with collision-aware pill placement
  const rawMarkers = [
    {
      key: 'upside' as const,
      short: 'Upside',
      color: '#2F6B4F',
      bg: '#EEF5F1',
      month: model.scenarios.upside.paybackMonths,
    },
    {
      key: 'base' as const,
      short: 'Base',
      color: '#B84A27',
      bg: '#FAF0EC',
      month: model.scenarios.base.paybackMonths,
    },
    {
      key: 'conservative' as const,
      short: 'Cons.',
      color: '#6E695E',
      bg: '#EAE6DC',
      month: model.scenarios.conservative.paybackMonths,
    },
  ]
    .filter((m): m is typeof m & { month: number } => m.month !== null && m.month >= 0 && m.month <= 36)
    .sort((a, b) => a.month - b.month);

  const pillW = 72;
  const pillH = 18;
  const positionedMarkers = rawMarkers.map((marker, idx) => {
    const cx = xForMonth(marker.month);
    const placeAbove = idx % 2 === 0;
    const baseOffsetY = placeAbove ? yZero - pillH - 12 : yZero + 12;
    const sameSidePrev = idx >= 2 ? rawMarkers[idx - 2] : null;
    const needsExtraLift =
      sameSidePrev !== null && Math.abs(cx - xForMonth(sameSidePrev.month)) < pillW + 8;
    const rawPillY = needsExtraLift
      ? placeAbove
        ? baseOffsetY - (pillH + 4)
        : baseOffsetY + (pillH + 4)
      : baseOffsetY;
    const pillY = Math.max(padT + 2, Math.min(h - padB - pillH - 2, rawPillY));
    const pillX = Math.max(padL + 2, Math.min(w - padR - pillW - 2, cx - pillW / 2));
    return {
      ...marker,
      cx,
      pillX,
      pillY,
      pillW,
      pillH,
      label: `${marker.short} ${marker.month.toFixed(1)}m`,
    };
  });

  // Place $0 Break-Even tag near Month 36 without clashing with curves
  const terminalMin = Math.min(
    series.conservative[36],
    series.base[36],
    series.upside[36]
  );
  const breakEvenTagAbove = terminalMin < 0 && yZero > padT + 24;
  const breakEvenTagY = Math.max(
    padT + 2,
    Math.min(h - padB - 16, breakEvenTagAbove ? yZero - 18 : yZero + 5)
  );

  const activeMonth = hoveredMonth;

  return (
    <div className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
            Cashflow Trajectory · Live Deterministic Model
          </div>
          <h3 className="mt-1 font-serif text-[22px] font-normal leading-[1.12] text-[#171614]">
            36-Month Cumulative Net Cashflow &amp; Payback Curve
          </h3>
          <p className="mt-0.5 text-[12px] text-[#5A5852]">
            Linear deployment ramp with exact $0 break-even crossovers. Hover any month to inspect figures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded border border-[#E5E0D5] bg-[#F5F3EC] px-2 py-0.5 text-[#5A5852] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#6E695E]" />
            Cons:{' '}
            <strong className="text-[#171614]">
              {model.scenarios.conservative.paybackMonths !== null
                ? `${model.scenarios.conservative.paybackMonths}m`
                : '>60m'}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-2 py-0.5 text-[#B84A27] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#B84A27]" />
            Base:{' '}
            <strong>
              {model.scenarios.base.paybackMonths !== null
                ? `${model.scenarios.base.paybackMonths}m`
                : '>60m'}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-2 py-0.5 text-[#2F6B4F] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#2F6B4F]" />
            Upside:{' '}
            <strong>
              {model.scenarios.upside.paybackMonths !== null
                ? `${model.scenarios.upside.paybackMonths}m`
                : '>60m'}
            </strong>
          </span>
        </div>
      </div>

      <div className="overflow-x-auto bg-[#FCFBF8]/60 px-4 py-3">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="block w-full min-w-[480px] select-none"
          role="img"
          aria-label="36-Month Cumulative Net Cashflow and Payback Curve"
          onMouseLeave={() => setHoveredMonth(null)}
        >
          <defs>
            <linearGradient id={`cf-base-area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B84A27" stopOpacity="0.11" />
              <stop offset="100%" stopColor="#B84A27" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {yTicks.map((val, idx) => {
            const y = yForValue(val);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="#E5E0D5"
                  strokeDasharray="2,3"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  fill="#85827A"
                  fontSize="9.5"
                  fontFamily="var(--font-ibm-plex-mono), monospace"
                  textAnchor="end"
                >
                  {formatAxisUsd(val)}
                </text>
              </g>
            );
          })}

          {/* Vertical Month / Year Gridlines & X-Axis Labels */}
          {xTicks.map((m) => {
            const x = xForMonth(m);
            const isYear = m === 12 || m === 24 || m === 36;
            return (
              <g key={m}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={h - padB}
                  stroke={isYear ? '#DDD8CC' : '#EDE9DF'}
                  strokeDasharray={isYear ? undefined : '2,3'}
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={h - 14}
                  fill={isYear ? '#171614' : '#85827A'}
                  fontSize="9.5"
                  fontWeight={isYear ? '600' : '400'}
                  fontFamily="var(--font-ibm-plex-mono), monospace"
                  textAnchor="middle"
                >
                  {m === 0 ? 'M0' : isYear ? `M${m} (Y${m / 12})` : `M${m}`}
                </text>
              </g>
            );
          })}

          {/* Subtle Base Scenario Area Tint */}
          <path d={baseAreaPath} fill={`url(#cf-base-area-${gradId})`} />

          {/* Dashed $0 Break-Even Line */}
          <line
            x1={padL}
            y1={yZero}
            x2={w - padR}
            y2={yZero}
            stroke="#9A6700"
            strokeWidth="1.25"
            strokeDasharray="5,4"
          />
          <rect
            x={w - padR - 86}
            y={breakEvenTagY}
            width="84"
            height="15"
            rx="3"
            fill="#FDF8E8"
            stroke="#9A6700"
            strokeOpacity="0.4"
          />
          <text
            x={w - padR - 44}
            y={breakEvenTagY + 10.5}
            fill="#9A6700"
            fontSize="8.5"
            fontWeight="600"
            fontFamily="var(--font-ibm-plex-mono), monospace"
            textAnchor="middle"
          >
            $0 Break-Even
          </text>

          {/* Cumulative Cashflow Curves */}
          <path
            d={conservativePath}
            fill="none"
            stroke="#6E695E"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={upsidePath}
            fill="none"
            stroke="#2F6B4F"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={basePath}
            fill="none"
            stroke="#B84A27"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Month 36 Terminal Dots */}
          <circle cx={xForMonth(36)} cy={yForValue(series.conservative[36])} r="3.2" fill="#6E695E" />
          <circle cx={xForMonth(36)} cy={yForValue(series.upside[36])} r="3.2" fill="#2F6B4F" />
          <circle cx={xForMonth(36)} cy={yForValue(series.base[36])} r="4" fill="#B84A27" />

          {/* Payback Crossover Markers & Labeled Tags */}
          {positionedMarkers.map((mk) => (
            <g key={mk.key}>
              <line
                x1={mk.cx}
                y1={yZero}
                x2={mk.cx}
                y2={mk.pillY < yZero ? mk.pillY + mk.pillH : mk.pillY}
                stroke={mk.color}
                strokeWidth="1"
                strokeOpacity="0.6"
              />
              <circle
                cx={mk.cx}
                cy={yZero}
                r="4"
                fill="#FFFFFF"
                stroke={mk.color}
                strokeWidth="2.2"
              />
              <rect
                x={mk.pillX}
                y={mk.pillY}
                width={mk.pillW}
                height={mk.pillH}
                rx="3"
                fill={mk.bg}
                stroke={mk.color}
                strokeOpacity="0.4"
              />
              <text
                x={mk.pillX + mk.pillW / 2}
                y={mk.pillY + 12}
                fill={mk.color}
                fontSize="8.5"
                fontWeight="600"
                fontFamily="var(--font-ibm-plex-mono), monospace"
                textAnchor="middle"
              >
                {mk.label}
              </text>
            </g>
          ))}

          {/* Interactive Hover Scrubber Crosshair */}
          {activeMonth !== null && (
            <g pointerEvents="none">
              <line
                x1={xForMonth(activeMonth)}
                y1={padT}
                x2={xForMonth(activeMonth)}
                y2={h - padB}
                stroke="#B84A27"
                strokeWidth="1.2"
                strokeDasharray="3,3"
                strokeOpacity="0.7"
              />
              <circle
                cx={xForMonth(activeMonth)}
                cy={yForValue(series.conservative[activeMonth])}
                r="4"
                fill="#FFFFFF"
                stroke="#6E695E"
                strokeWidth="2"
              />
              <circle
                cx={xForMonth(activeMonth)}
                cy={yForValue(series.base[activeMonth])}
                r="4.8"
                fill="#FFFFFF"
                stroke="#B84A27"
                strokeWidth="2.4"
              />
              <circle
                cx={xForMonth(activeMonth)}
                cy={yForValue(series.upside[activeMonth])}
                r="4"
                fill="#FFFFFF"
                stroke="#2F6B4F"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Invisible Interactive Month Columns (0..36) */}
          {Array.from({ length: 37 }, (_, m) => {
            const colW = innerW / 36;
            const x = m === 0 ? padL : xForMonth(m) - colW / 2;
            const rectW = m === 0 || m === 36 ? colW / 2 : colW;
            return (
              <rect
                key={m}
                x={x}
                y={padT}
                width={rectW}
                height={innerH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredMonth(m)}
              />
            );
          })}
        </svg>
      </div>

      {/* Live Cashflow Telemetry Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D5] bg-[#FCFBF8] px-5 py-2.5 font-mono text-[11px] tabular-nums">
        <span className="font-medium text-[#171614]">
          {activeMonth !== null
            ? activeMonth === 0
              ? 'Month 0 (Initial Outlay)'
              : `Month ${activeMonth} Cumulative Net`
            : 'Month 36 Terminal Cumulative Net'}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-[#5A5852]">
            Cons:{' '}
            <strong className="text-[#171614]">
              {formatUsd(series.conservative[activeMonth ?? 36])}
            </strong>
          </span>
          <span className="text-[#B84A27]">
            Base:{' '}
            <strong>{formatUsd(series.base[activeMonth ?? 36])}</strong>
          </span>
          <span className="text-[#2F6B4F]">
            Upside:{' '}
            <strong>{formatUsd(series.upside[activeMonth ?? 36])}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}

export function AccountIntelligenceStudio({
  uxLayer,
  activeDossier,
  onActiveAccountChange,
}: AccountIntelligenceStudioProps) {
  const [accounts, setAccounts] = useState<AccountDigitalTwinView[]>([]);
  const [summary, setSummary] = useState<AccountsPortfolioSummary | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<StudioTab>('twin');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ text: string; tone: 'ok' | 'warn' | 'err' } | null>(null);

  // Create new account modal/panel
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCompany, setNewCompany] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newIndustry, setNewIndustry] = useState('Enterprise B2B SaaS');
  const [newAcv, setNewAcv] = useState('165000');
  const [newSignalText, setNewSignalText] = useState('');
  const [newSignalSource, setNewSignalSource] = useState('');

  // Editable business case draft
  const [bcDraft, setBcDraft] = useState<BusinessCaseInputs>(DEFAULT_BUSINESS_CASE_INPUTS);
  const [bcDirty, setBcDirty] = useState(false);

  // Add stakeholder form
  const [stkName, setStkName] = useState('');
  const [stkTitle, setStkTitle] = useState('');
  const [stkRole, setStkRole] = useState<StakeholderRole>('technical_evaluator');
  const [stkStance, setStkStance] = useState<StakeholderStance>('unknown');
  const [stkStatus, setStkStatus] = useState<'inferred' | 'verified'>('inferred');
  const [stkSourceRef, setStkSourceRef] = useState('');
  const [stkNotes, setStkNotes] = useState('');

  // Inline verify stakeholder panel
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyName, setVerifyName] = useState('');
  const [verifySource, setVerifySource] = useState('');

  // Meeting notes form
  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [meetingAttendees, setMeetingAttendees] = useState('');
  const [meetingRawNotes, setMeetingRawNotes] = useState('');

  // Deal outcome form (Loop E)
  const [outcomeStatus, setOutcomeStatus] = useState<DealOutcomeStatus>('won');
  const [outcomeAcv, setOutcomeAcv] = useState('');
  const [outcomeExpected, setOutcomeExpected] = useState('');
  const [outcomeActual, setOutcomeActual] = useState('');
  const [outcomeLesson, setOutcomeLesson] = useState('');

  // Refresh signals input
  const [refreshSignalText, setRefreshSignalText] = useState('');
  const [refreshSignalSource, setRefreshSignalSource] = useState('');

  // Claim audit sandbox (Advanced layer)
  const [auditClaimText, setAuditClaimText] = useState('');
  const [auditClaimResult, setAuditClaimResult] = useState<AccountClaimAuditResult | null>(null);

  const flash = useCallback((text: string, tone: 'ok' | 'warn' | 'err' = 'ok') => {
    setBanner({ text, tone });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const loadAccounts = useCallback(async (preferredId?: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/accounts');
      if (!res.ok) throw new Error('Unable to load persistent account twins.');
      const data = (await res.json()) as {
        accounts: AccountDigitalTwinView[];
        summary: AccountsPortfolioSummary;
      };
      setAccounts(data.accounts);
      setSummary(data.summary);
      setSelectedId((prev) => {
        const target = preferredId || prev;
        if (target && data.accounts.some((a) => a.id === target)) return target;
        return data.accounts[0]?.id ?? '';
      });
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to load accounts.', 'err');
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedId) ?? accounts[0] ?? null,
    [accounts, selectedId]
  );

  // Sync draft business case and AscensionPlatformDock context when selected account changes
  useEffect(() => {
    if (selectedAccount) {
      setBcDraft(selectedAccount.businessCase);
      setBcDirty(false);
      setOutcomeAcv(String(selectedAccount.annualContractTargetUsd));
      onActiveAccountChange?.({
        id: selectedAccount.entityId || selectedAccount.id,
        name: selectedAccount.companyName,
        summary: `${selectedAccount.companyName} (${selectedAccount.domain}) · Stage: ${selectedAccount.stage} · Deal Risk ${selectedAccount.dealRisk.score}/100 · Base 3Y NPV ${formatUsd(selectedAccount.businessCaseModel.scenarios.base.threeYearNpvUsd)} (${selectedAccount.businessCaseModel.epistemicAudit.measuredCount}/6 inputs measured)`,
      });
    } else {
      onActiveAccountChange?.({});
    }
  }, [selectedAccount, onActiveAccountChange]);

  // Live instant deterministic preview matching server math 1:1
  const liveBusinessCase = useMemo(
    () => calculateDeterministicBusinessCase(bcDraft),
    [bcDraft]
  );

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: newCompany.trim(),
          domain: newDomain.trim() || `${newCompany.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
          industry: newIndustry.trim() || 'Enterprise B2B SaaS',
          annualContractTargetUsd: Number(newAcv) || 150000,
          buyingSignals: newSignalText.trim()
            ? [
                {
                  category: 'expansion',
                  signalText: newSignalText.trim(),
                  sourceRef: newSignalSource.trim() || 'Account Research Intake',
                  confidence: 82,
                },
              ]
            : [],
          painHypotheses: [
            {
              hypothesis: `Manual cross-team workflow bottlenecks slow ${newCompany.trim()}'s quarterly execution.`,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create account twin.');
      setNewCompany('');
      setNewDomain('');
      setNewSignalText('');
      setNewSignalSource('');
      setShowCreateForm(false);
      await loadAccounts(data.account.id);
      if (data.rejectedSignals?.length > 0) {
        flash(
          `Saved ${data.account.companyName}; filtered ${data.rejectedSignals.length} noise signal(s): ${data.rejectedSignals[0].reason}`,
          'warn'
        );
      } else {
        flash(`Persisted Account Digital Twin for ${data.account.companyName}.`);
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Account creation failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handlePromoteActiveDossier = async () => {
    if (!activeDossier) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: activeDossier.input.companyName,
          domain: activeDossier.scout.domain,
          industry: activeDossier.scout.industry,
          stage: 'Discovery — Synced from WarRoom DAG',
          annualContractTargetUsd: activeDossier.input.dealSizeAcvUsd,
          scrapingSummary: `Synced from WarRoom V3 run ${activeDossier.traceId} (Critic score ${activeDossier.finalCritique.totalScore}/100).`,
          criticScore: activeDossier.finalCritique.totalScore,
          traceId: activeDossier.traceId,
          buyingSignals: activeDossier.scout.evidence.slice(0, 4).map((ev) => ({
            category:
              ev.category === 'hiring'
                ? 'hiring'
                : ev.category === 'tech-stack'
                  ? 'tech_change'
                  : ev.category === 'funding-news'
                    ? 'funding'
                    : 'expansion',
            signalText: ev.claim,
            sourceRef: ev.source,
            confidence: Math.round(ev.confidence * 100),
            verified: ev.verified,
          })),
          stakeholders: activeDossier.strategist.personas.map((p) => ({
            title: p.title,
            role:
              p.role === 'Economic Buyer'
                ? 'economic_buyer'
                : p.role === 'Champion'
                  ? 'champion'
                  : 'blocker',
            verificationStatus: 'inferred',
            stance:
              p.stance === 'Advocate'
                ? 'advocate'
                : p.stance === 'Skeptical'
                  ? 'skeptical'
                  : 'neutral',
            influenceScore: p.powerScore,
            notes: `Inferred from WarRoom persona analysis (${p.winTheme}). Confirm identity in discovery.`,
          })),
          painHypotheses: activeDossier.strategist.hypotheses.slice(0, 3).map((h) => ({
            hypothesis: h,
          })),
          businessCase: {
            implementationCostUsd: {
              value: activeDossier.input.dealSizeAcvUsd,
              basis: 'measured',
              note: 'Target ACV from WarRoom Workspace run.',
            },
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Dossier promotion failed.');
      await loadAccounts(data.account.id);
      flash(
        `Synced "${data.account.companyName}" into persistent Account Digital Twin (all inferred personas tagged explicitly).`
      );
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to sync dossier.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBusinessCase = async () => {
    if (!selectedAccount) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_business_case',
          accountId: selectedAccount.id,
          payload: bcDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save business case.');
      setBcDirty(false);
      await loadAccounts(selectedAccount.id);
      flash(
        `Saved deterministic business case (${data.account.businessCaseModel.epistemicAudit.measuredCount}/6 measured · Base 3Y NPV ${formatUsd(data.account.businessCaseModel.scenarios.base.threeYearNpvUsd)}).`
      );
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Save failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleAddStakeholder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !stkTitle.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upsert_stakeholder',
          accountId: selectedAccount.id,
          payload: {
            name: stkName.trim() || undefined,
            title: stkTitle.trim(),
            role: stkRole,
            stance: stkStance,
            verificationStatus: stkStatus,
            sourceRef: stkSourceRef.trim() || undefined,
            notes: stkNotes.trim() || undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add stakeholder.');
      setStkName('');
      setStkTitle('');
      setStkSourceRef('');
      setStkNotes('');
      await loadAccounts(selectedAccount.id);
      if (data.warnings?.length > 0) {
        flash(data.warnings[0], 'warn');
      } else {
        flash(
          `Added ${data.stakeholder.name} (${data.stakeholder.verificationStatus.toUpperCase()}).`
        );
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Stakeholder update failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyStakeholder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !verifyingId) return;
    setBusy(true);
    try {
      const target = selectedAccount.stakeholders.find((s) => s.id === verifyingId);
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_stakeholder',
          accountId: selectedAccount.id,
          payload: {
            id: verifyingId,
            name: verifyName.trim(),
            title: target?.title || 'Stakeholder',
            role: target?.role || 'technical_evaluator',
            verificationStatus: 'verified',
            sourceRef: verifySource.trim(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed.');
      setVerifyingId(null);
      setVerifyName('');
      setVerifySource('');
      await loadAccounts(selectedAccount.id);
      if (data.warnings?.length > 0) {
        flash(data.warnings[0], 'warn');
      } else {
        flash(`Verified ${data.stakeholder.name} and committed provenance evidence.`);
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Verification error.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleIngestMeetingNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !meetingRawNotes.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ingest_meeting_notes',
          accountId: selectedAccount.id,
          payload: {
            meetingDate,
            attendees: meetingAttendees
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean),
            rawNotes: meetingRawNotes.trim(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to ingest meeting notes.');
      setMeetingAttendees('');
      setMeetingRawNotes('');
      await loadAccounts(selectedAccount.id);
      flash(
        `Ingested meeting notes (${data.note.extractedMeasuredInputs.length} measured cue(s), ${data.note.extractedObjections.length} objection(s)) -> saved to Episodic Memory.`
      );
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Meeting notes ingestion failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !outcomeExpected.trim() || !outcomeActual.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'record_deal_outcome',
          accountId: selectedAccount.id,
          payload: {
            status: outcomeStatus,
            actualAcvUsd: outcomeAcv ? Number(outcomeAcv) : undefined,
            expectedOutcome: outcomeExpected.trim(),
            actualOutcome: outcomeActual.trim(),
            winLossLesson: outcomeLesson.trim() || undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record deal outcome.');
      setOutcomeExpected('');
      setOutcomeActual('');
      setOutcomeLesson('');
      await loadAccounts(selectedAccount.id);
      flash(
        `Recorded ${outcomeStatus.toUpperCase()} outcome (${data.outcome.id}) into Loop E Outcome Ledger & Org Memory.`
      );
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Outcome log failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshSignals = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedAccount) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'refresh_signals',
          accountId: selectedAccount.id,
          payload: {
            source: 'account-studio-refresh',
            summary: refreshSignalText.trim()
              ? `Refreshed with new verified buying signal.`
              : `Re-verified active account telemetry and reset staleness timer.`,
            buyingSignals: refreshSignalText.trim()
              ? [
                  {
                    category: 'expansion',
                    signalText: refreshSignalText.trim(),
                    sourceRef: refreshSignalSource.trim() || 'Live Account Refresh',
                    confidence: 84,
                  },
                ]
              : [],
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Refresh failed.');
      setRefreshSignalText('');
      setRefreshSignalSource('');
      await loadAccounts(selectedAccount.id);
      if (data.rejectedSignals?.length > 0) {
        flash(
          `Refreshed freshness timestamp, but filtered ${data.rejectedSignals.length} noise signal(s): ${data.rejectedSignals[0].reason}`,
          'warn'
        );
      } else {
        flash(`Refreshed ${selectedAccount.companyName} account intelligence (Fresh).`);
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Signal refresh failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleLiveDeepDive = async () => {
    if (!selectedAccount) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enrich_live',
          accountId: selectedAccount.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Live account deep-dive failed.');
      await loadAccounts(selectedAccount.id);
      const live = data.liveEnrichment as
        | {
            firecrawlUsed?: boolean;
            scrapeSource?: string;
            exaResultsCount?: number;
            llmSynthesized?: boolean;
            modelUsed?: string;
            signalsAdded?: number;
            painHypothesesAdded?: number;
            citedUrls?: string[];
            notice?: string;
          }
        | undefined;
      if (live) {
        flash(
          `Deep-Dive completed (${live.firecrawlUsed ? 'Firecrawl' : live.scrapeSource || 'direct'} + Exa ${live.exaResultsCount ?? 0} src + ${live.llmSynthesized ? live.modelUsed : 'deterministic'}): +${live.signalsAdded ?? 0} signal(s), +${live.painHypothesesAdded ?? 0} pain hypothesis(es), ${live.citedUrls?.length ?? 0} cited URL(s).${live.notice ? ` ${live.notice}` : ''}`
        );
      } else {
        flash(`Deep-Dive completed for ${selectedAccount.companyName}.`);
      }
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Live account deep-dive failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleAuditClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount || !auditClaimText.trim()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'audit_claim',
          accountId: selectedAccount.id,
          claimText: auditClaimText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Claim audit failed.');
      setAuditClaimResult(data.audit as AccountClaimAuditResult);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Claim audit failed.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const updateBcField = (
    key: BusinessCaseFieldKey,
    patch: Partial<{ value: number; basis: BusinessCaseInputBasis; note: string }>
  ) => {
    setBcDraft((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        ...patch,
      },
    }));
    setBcDirty(true);
  };

  return (
    <div className="space-y-7 pb-10">
      {/* Editorial Dossier Masthead — Directly on Warm Parchment */}
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              <span>Executive Account Dossiers</span>
              <span>·</span>
              <span>Depth: {uxLayer}</span>
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[40px]">
              Account Dossiers &amp; Stakeholder Verification
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-[1.55] text-[#5A5852]">
              Longitudinal B2B account memory with strict epistemic guardrails: every stakeholder is
              tagged <span className="font-medium text-[#171614]">Verified</span> vs{' '}
              <span className="font-medium text-[#171614]">Inferred</span>, every business case input is
              tagged <span className="font-medium text-[#171614]">Measured</span> vs{' '}
              <span className="font-medium text-[#171614]">Hypothesis</span>, and intelligence older
              than 90 days requires refresh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedAccount && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleLiveDeepDive()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#B84A27]/35 bg-[#FAF0EC] px-3.5 py-2 text-[13px] font-medium text-[#B84A27] transition hover:bg-[#B84A27] hover:text-[#FCFBF8] disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Globe className="h-3.5 w-3.5" />
                )}
                Deep-Dive Account (Firecrawl + Exa + Gemini)
              </button>
            )}
            {activeDossier && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePromoteActiveDossier()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[13px] font-medium text-[#171614] transition hover:bg-[#E1DCCF] disabled:opacity-50"
              >
                <FileText className="h-3.5 w-3.5 text-[#B84A27]" />
                Sync &ldquo;{activeDossier.input.companyName}&rdquo; Dossier
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Account Dossier
            </button>
          </div>
        </div>

        {/* Horizontal Typographic Portfolio Register (Replaces 4 Boxy KPI Cards) */}
        {summary && (
          <div className="mt-6 grid grid-cols-2 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FCFBF8] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                Persisted Dossiers
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono text-[20px] font-semibold text-[#171614] tabular-nums">
                <span>{summary.totalAccounts}</span>
                {summary.staleAccountsCount > 0 && (
                  <span className="rounded border border-[#9A6700]/30 bg-[#FDF8E8] px-1.5 py-0.5 text-[10px] font-medium text-[#9A6700]">
                    {summary.staleAccountsCount} stale &gt;90d
                  </span>
                )}
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                Stakeholders Mapped
              </div>
              <div className="mt-1 font-mono text-[20px] font-semibold text-[#171614] tabular-nums">
                <span className="text-[#2F6B4F]">{summary.verifiedStakeholdersCount}V</span>
                <span className="mx-1.5 text-[#85827A]">/</span>
                <span className="text-[#9A6700]">{summary.inferredStakeholdersCount}I</span>
              </div>
              <div className="text-[11px] text-[#85827A]">Verified vs Inferred</div>
            </div>

            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                Avg Deal Risk
              </div>
              <div
                className={`mt-1 font-mono text-[20px] font-semibold tabular-nums ${
                  summary.avgDealRiskScore >= 60
                    ? 'text-[#A62B2B]'
                    : summary.avgDealRiskScore >= 38
                      ? 'text-[#9A6700]'
                      : 'text-[#2F6B4F]'
                }`}
              >
                {summary.avgDealRiskScore}/100
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                Modeled Base 3Y NPV
              </div>
              <div className="mt-1 font-mono text-[20px] font-semibold text-[#171614] tabular-nums">
                {formatUsd(summary.totalBaseThreeYearNpvUsd)}
              </div>
            </div>
          </div>
        )}

        {/* New Account Dossier Collapsible Intake Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateAccount}
            className="mt-5 space-y-3.5 rounded-md border border-[#B84A27]/35 bg-[#FCFBF8] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#B84A27]">
                Create Persistent Org-Scoped Account Dossier (Live Firecrawl + Exa + Gemini)
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#85827A]">
                  Quick-fill real company:
                </span>
                {[
                  { name: 'Stripe', domain: 'stripe.com', industry: 'Fintech & Payments Infrastructure', acv: '140000' },
                  { name: 'Linear', domain: 'linear.app', industry: 'B2B Developer & Product Workflows', acv: '85000' },
                  { name: 'Razorpay', domain: 'razorpay.com', industry: 'Enterprise Payments & Banking', acv: '110000' },
                ].map((preset) => (
                  <button
                    key={preset.domain}
                    type="button"
                    onClick={() => {
                      setNewCompany(preset.name);
                      setNewDomain(preset.domain);
                      setNewIndustry(preset.industry);
                      setNewAcv(preset.acv);
                    }}
                    className="rounded border border-[#DDD8CC] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10.5px] text-[#5A5852] transition hover:border-[#B84A27] hover:text-[#B84A27]"
                  >
                    {preset.name} ({preset.domain})
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Company Name (e.g. Stripe)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
              <input
                type="text"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="Domain (e.g. stripe.com)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
              <input
                type="text"
                value={newIndustry}
                onChange={(e) => setNewIndustry(e.target.value)}
                placeholder="Industry"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
              <input
                type="number"
                value={newAcv}
                onChange={(e) => setNewAcv(e.target.value)}
                placeholder="Target ACV ($)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] tabular-nums placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={newSignalText}
                onChange={(e) => setNewSignalText(e.target.value)}
                placeholder="Optional verified buying signal (rumors/fluff are filtered automatically)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] sm:col-span-2 focus:border-[#B84A27] focus:outline-none"
              />
              <input
                type="text"
                value={newSignalSource}
                onChange={(e) => setNewSignalSource(e.target.value)}
                placeholder="Signal Source Ref (e.g. Q4 Earnings)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-1.5 text-[12.5px] font-medium text-[#171614] hover:bg-[#E1DCCF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-[#B84A27] px-4 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-50"
              >
                Persist Account Dossier
              </button>
            </div>
          </form>
        )}

        {/* Account Selector Ribbon */}
        {accounts.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#85827A]">
              Dossier Index
            </span>
            {accounts.map((acc) => {
              const active = selectedAccount?.id === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setSelectedId(acc.id)}
                  className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-left text-[12.5px] transition ${
                    active
                      ? 'border-[#B84A27] bg-[#FAF0EC] font-medium text-[#B84A27]'
                      : 'border-[#E5E0D5] bg-[#FCFBF8] text-[#5A5852] hover:border-[#CFC8B8] hover:text-[#171614]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      acc.staleness.isStale
                        ? 'bg-[#9A6700]'
                        : active
                          ? 'bg-[#B84A27]'
                          : 'bg-[#2F6B4F]'
                    }`}
                  />
                  <span>{acc.companyName}</span>
                  <span className="font-mono text-[10.5px] opacity-80 tabular-nums">
                    Risk {acc.dealRisk.score}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Crisp Skeleton Loading State (eliminates blank canvas flash on cold load) */}
      {loading && accounts.length === 0 && (
        <section aria-label="Loading account dossiers" className="grid grid-cols-1 gap-6 lg:grid-cols-12 animate-pulse">
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-7 lg:col-span-8 space-y-4">
            <div className="h-3 w-44 rounded bg-[#E5E0D5]" />
            <div className="h-7 w-72 rounded bg-[#E5E0D5]" />
            <div className="h-4 w-full max-w-lg rounded bg-[#EDE9DF]" />
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="h-20 rounded bg-[#EDE9DF]" />
              <div className="h-20 rounded bg-[#EDE9DF]" />
              <div className="h-20 rounded bg-[#EDE9DF]" />
            </div>
          </div>
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-6 lg:col-span-4 space-y-3">
            <div className="h-3 w-32 rounded bg-[#E5E0D5]" />
            <div className="h-14 rounded bg-[#EDE9DF]" />
            <div className="h-14 rounded bg-[#EDE9DF]" />
          </div>
        </section>
      )}

      {/* Honest Strict Empty-Workspace State */}
      {!loading && accounts.length === 0 && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-7 lg:col-span-8">
            <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#85827A]">
              Strict Empty-Workspace Policy · Zero Fabricated Accounts
            </div>
            <h2 className="mt-2 font-serif text-[28px] font-normal leading-[1.12] text-[#171614]">
              Start your first real Account Dossier
            </h2>
            <p className="mt-2 max-w-xl text-[14px] leading-[1.55] text-[#5A5852]">
              WarRoom AI never pre-populates fake prospect accounts, synthetic deals, or invented
              savings. Add a real target company domain to scrape live signals via Firecrawl + Exa,
              map verified stakeholders, and build an audit-ready CFO business case.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Create First Account Dossier
              </button>
              {[
                { name: 'Stripe', domain: 'stripe.com', industry: 'Fintech & Payments Infrastructure', acv: '140000' },
                { name: 'Linear', domain: 'linear.app', industry: 'B2B Developer & Product Workflows', acv: '85000' },
                { name: 'Razorpay', domain: 'razorpay.com', industry: 'Enterprise Payments & Banking', acv: '110000' },
              ].map((preset) => (
                <button
                  key={preset.domain}
                  type="button"
                  onClick={() => {
                    setNewCompany(preset.name);
                    setNewDomain(preset.domain);
                    setNewIndustry(preset.industry);
                    setNewAcv(preset.acv);
                    setShowCreateForm(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#5A5852] transition hover:border-[#B84A27] hover:text-[#B84A27]"
                >
                  <span>Research {preset.name}</span>
                  <span className="font-mono text-[10.5px] text-[#85827A]">({preset.domain})</span>
                </button>
              ))}
            </div>
          </div>

          <aside className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-6 lg:col-span-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
              Workspace Guardrails
            </div>
            <dl className="mt-3 divide-y divide-[#EDE9DF] text-[13px]">
              <div className="py-2.5 first:pt-0">
                <dt className="font-medium text-[#171614]">Stakeholder Provenance</dt>
                <dd className="mt-0.5 text-[12px] text-[#5A5852]">
                  Every committee seat stays tagged Inferred until verified with a real name and source reference.
                </dd>
              </div>
              <div className="py-2.5">
                <dt className="font-medium text-[#171614]">4-Tier CFO Math</dt>
                <dd className="mt-0.5 text-[12px] text-[#5A5852]">
                  Conservative, Base, and Upside scenarios compute deterministically from tagged customer inputs.
                </dd>
              </div>
              <div className="py-2.5 last:pb-0">
                <dt className="font-medium text-[#171614]">90-Day Freshness Rule</dt>
                <dd className="mt-0.5 text-[12px] text-[#5A5852]">
                  Stale intelligence automatically raises deal risk and prompts verified re-check.
                </dd>
              </div>
            </dl>
          </aside>
        </section>
      )}

      {banner && (
        <div
          className={`rounded-md border px-4 py-3 text-[13px] font-medium ${
            banner.tone === 'ok'
              ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
              : banner.tone === 'warn'
                ? 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {selectedAccount && (
        <>
          {/* Stale Intelligence Banner (>90d) */}
          {selectedAccount.staleness.refreshRequired && (
            <div className="rounded-md border border-[#9A6700]/35 bg-[#FDF8E8] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6700]" />
                  <div>
                    <div className="text-[13px] font-semibold text-[#9A6700]">
                      Stale Account Intelligence Detected ({selectedAccount.staleness.ageDays} days old &gt; 90-day policy)
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-[#5A5852]">
                      {selectedAccount.staleness.reason}
                    </p>
                  </div>
                </div>
                <form onSubmit={handleRefreshSignals} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={refreshSignalText}
                    onChange={(e) => setRefreshSignalText(e.target.value)}
                    placeholder="Optional fresh signal observed..."
                    className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614]"
                  />
                  <input
                    type="text"
                    value={refreshSignalSource}
                    onChange={(e) => setRefreshSignalSource(e.target.value)}
                    placeholder="Source ref"
                    className="w-32 rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-3 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] hover:bg-[#9B3B1D] disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh Account Intel
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Hairline Dossier Sub-Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5]">
            <div className="flex flex-wrap items-center gap-1">
              {([
                { id: 'twin', label: 'Account Twin & Stakeholders', icon: Users },
                { id: 'business_case', label: 'Editable Business Case', icon: Calculator },
                { id: 'prep', label: 'Meeting Prep & Battlecards', icon: Swords },
                { id: 'notes_outcomes', label: 'Meeting Notes & Deal Outcomes', icon: Trophy },
              ] as const).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`-mb-px border-b-2 px-3 py-2.5 text-[13px] transition ${
                      active
                        ? 'border-[#B84A27] font-medium text-[#171614]'
                        : 'border-transparent text-[#5A5852] hover:border-[#DDD8CC] hover:text-[#171614]'
                    }`}
                  >
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pb-2 font-mono text-[11px] text-[#85827A] tabular-nums">
              <span>{selectedAccount.domain}</span>
              <span>·</span>
              <span>Target ACV {formatUsd(selectedAccount.annualContractTargetUsd)}</span>
              <span>·</span>
              <span
                className={
                  selectedAccount.staleness.isStale
                    ? 'font-semibold text-[#9A6700]'
                    : 'font-medium text-[#2F6B4F]'
                }
              >
                {selectedAccount.staleness.freshnessStatus.toUpperCase()} ({selectedAccount.staleness.ageDays}d)
              </span>
            </div>
          </div>

          {/* ================================================================= */}
          {/* TAB 1: ACCOUNT DIGITAL TWIN, STAKEHOLDER MAP & DEAL RISK          */}
          {/* ================================================================= */}
          {activeTab === 'twin' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left 8 cols: Stakeholder Graph + Add/Verify */}
              <div className="min-w-0 space-y-6 lg:col-span-8">
                <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E0D5] px-5 py-4">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                        Stakeholder Provenance Ledger
                      </div>
                      <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
                        Buying Committee ({selectedAccount.stakeholders.length})
                      </h2>
                      <p className="mt-0.5 text-[12.5px] text-[#5A5852]">
                        Unverified seats remain tagged <strong className="font-medium text-[#171614]">Inferred</strong> until verified with a real name and source provenance.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-2 py-0.5 font-medium text-[#2F6B4F]">
                        {selectedAccount.dealRisk.verifiedStakeholderCount} Verified
                      </span>
                      <span className="rounded border border-[#9A6700]/30 bg-[#FDF8E8] px-2 py-0.5 font-medium text-[#9A6700]">
                        {selectedAccount.dealRisk.inferredStakeholderCount} Inferred
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-[#EDE9DF] bg-[#FFFFFF]">
                    {selectedAccount.stakeholders.map((stk) => {
                      const isVerified = stk.verificationStatus === 'verified';
                      return (
                        <div key={stk.id} className="px-5 py-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[14px] font-semibold text-[#171614]">
                                  {stk.name}
                                </span>
                                <span className="rounded border border-[#E5E0D5] bg-[#EAE6DC]/70 px-2 py-0.5 font-mono text-[10px] font-medium text-[#5A5852]">
                                  {ROLE_LABELS[stk.role]}
                                </span>
                                {isVerified ? (
                                  <span className="inline-flex items-center gap-1 rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2F6B4F]">
                                    <ShieldCheck className="h-3 w-3" />
                                    VERIFIED
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded border border-[#9A6700]/30 bg-[#FDF8E8] px-2 py-0.5 font-mono text-[10px] font-medium text-[#9A6700]">
                                    <HelpCircle className="h-3 w-3" />
                                    INFERRED
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-[12.5px] text-[#5A5852]">
                                {stk.title} · Stance:{' '}
                                <span className="font-medium capitalize text-[#171614]">{stk.stance}</span> · Influence{' '}
                                <span className="font-mono text-[#171614] tabular-nums">{stk.influenceScore}/100</span>
                              </div>
                            </div>

                            {!isVerified && (
                              <button
                                type="button"
                                onClick={() => {
                                  setVerifyingId(stk.id);
                                  setVerifyName(
                                    stk.name.startsWith('Unidentified') ? '' : stk.name
                                  );
                                  setVerifySource(stk.sourceRef || '');
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-[#B84A27]/35 bg-[#FAF0EC] px-2.5 py-1 text-[11.5px] font-medium text-[#B84A27] transition hover:bg-[#B84A27] hover:text-[#FCFBF8]"
                              >
                                <UserCheck className="h-3 w-3" />
                                Verify with Source
                              </button>
                            )}
                          </div>

                          <p className="mt-2 text-[13px] leading-[1.5] text-[#5A5852]">{stk.notes}</p>

                          {(stk.sourceRef || stk.evidenceIds.length > 0) && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] text-[#85827A]">
                              {stk.sourceRef && <span>Source: {stk.sourceRef}</span>}
                              {stk.evidenceIds.map((evId) => (
                                <EvidenceBadgeButton key={evId} evId={evId} tone="cobalt" />
                              ))}
                            </div>
                          )}

                          {verifyingId === stk.id && (
                            <form
                              onSubmit={handleVerifyStakeholder}
                              className="mt-3 space-y-2.5 rounded-md border border-[#B84A27]/30 bg-[#FCFBF8] p-3.5"
                            >
                              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#B84A27]">
                                Promote to Verified (Requires Real Name &amp; Source Provenance)
                              </div>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input
                                  type="text"
                                  required
                                  value={verifyName}
                                  onChange={(e) => setVerifyName(e.target.value)}
                                  placeholder="Confirmed Full Name"
                                  className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                                />
                                <input
                                  type="text"
                                  required
                                  value={verifySource}
                                  onChange={(e) => setVerifySource(e.target.value)}
                                  placeholder="Source Ref (e.g. Call #2, SEC Filing)"
                                  className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setVerifyingId(null)}
                                  className="rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-2.5 py-1 text-[11.5px] text-[#171614]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={busy}
                                  className="rounded-md bg-[#2F6B4F] px-3 py-1 text-[11.5px] font-medium text-[#FCFBF8] hover:bg-[#24553E]"
                                >
                                  Commit Verified Provenance
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Stakeholder Form */}
                  <form
                    onSubmit={handleAddStakeholder}
                    className="space-y-2.5 border-t border-[#E5E0D5] bg-[#FCFBF8] p-5"
                  >
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#85827A]">
                      + Map Buying Committee Stakeholder
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={stkName}
                        onChange={(e) => setStkName(e.target.value)}
                        placeholder="Full name (blank if inferred)"
                        className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        value={stkTitle}
                        onChange={(e) => setStkTitle(e.target.value)}
                        placeholder="Job Title (e.g. VP Security)"
                        className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                      />
                      <select
                        value={stkRole}
                        onChange={(e) => setStkRole(e.target.value as StakeholderRole)}
                        className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                      >
                        <option value="champion">Champion</option>
                        <option value="economic_buyer">Economic Buyer</option>
                        <option value="technical_evaluator">Technical Evaluator</option>
                        <option value="blocker">Blocker</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select
                        value={stkStatus}
                        onChange={(e) => setStkStatus(e.target.value as 'inferred' | 'verified')}
                        className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                      >
                        <option value="inferred">Inferred (Unverified)</option>
                        <option value="verified">Verified (Requires SourceRef)</option>
                      </select>
                      <select
                        value={stkStance}
                        onChange={(e) => setStkStance(e.target.value as StakeholderStance)}
                        className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                      >
                        <option value="advocate">Stance: Advocate</option>
                        <option value="neutral">Stance: Neutral</option>
                        <option value="skeptical">Stance: Skeptical</option>
                        <option value="unknown">Stance: Unknown</option>
                      </select>
                      <input
                        type="text"
                        value={stkSourceRef}
                        onChange={(e) => setStkSourceRef(e.target.value)}
                        placeholder="SourceRef (required if verified)"
                        className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={stkNotes}
                        onChange={(e) => setStkNotes(e.target.value)}
                        placeholder="Decision priorities or discovery notes..."
                        className="flex-1 rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex items-center gap-1 rounded-md bg-[#B84A27] px-3.5 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add to Graph
                      </button>
                    </div>
                  </form>
                </section>

                {/* Longitudinal Scraping History & Claim Audit (Operator / Advanced) */}
                {uxLayer !== 'executive' && (
                  <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 space-y-4">
                    <div>
                      <h3 className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#85827A]">
                        Longitudinal Signal Runs ({selectedAccount.scrapingRuns.length})
                      </h3>
                      <div className="mt-2 divide-y divide-[#EDE9DF] border-t border-[#E5E0D5]">
                        {selectedAccount.scrapingRuns.slice(0, 5).map((run) => (
                          <div
                            key={run.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-medium text-[#171614]">{run.summary}</span>
                              <div className="font-mono text-[10.5px] text-[#85827A]">
                                {run.source} · +{run.signalsAdded} signal(s)
                                {run.criticScore ? ` · Critic ${run.criticScore}/100` : ''}
                              </div>
                            </div>
                            <span className="font-mono text-[10.5px] text-[#85827A]">
                              {run.runAt.slice(0, 10)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {uxLayer === 'advanced' && (
                      <form onSubmit={handleAuditClaim} className="space-y-2 border-t border-[#E5E0D5] pt-4">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#B84A27]">
                          Adversarial Account Claim Gate (Test Grounding Against Scoped Evidence)
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={auditClaimText}
                            onChange={(e) => setAuditClaimText(e.target.value)}
                            placeholder="Paste an outbound claim (e.g. 'Guaranteed 400% instant ROI [EV-FAKE-99]')..."
                            className="flex-1 rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded-md bg-[#171614] px-3.5 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] hover:bg-[#33302B]"
                          >
                            Audit Claim
                          </button>
                        </div>
                        {auditClaimResult && (
                          <div
                            className={`rounded-md border p-3 text-xs ${
                              auditClaimResult.accepted
                                ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                                : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                            }`}
                          >
                            <div className="font-mono text-[10px] font-semibold uppercase">
                              {auditClaimResult.classification.replace(/_/g, ' ')}
                            </div>
                            <ul className="mt-1 list-disc pl-4 text-[11.5px]">
                              {auditClaimResult.reasons.map((r, i) => (
                                <li key={i}>{r}</li>
                              ))}
                            </ul>
                            {auditClaimResult.citedValidIds.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                <span className="font-mono text-[10px]">Verified citations:</span>
                                {auditClaimResult.citedValidIds.map((evId) => (
                                  <EvidenceBadgeButton key={evId} evId={evId} tone="emerald" />
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </form>
                    )}
                  </section>
                )}
              </div>

              {/* Right 4 cols: Deal Risk Engine + Buying Signals + Pain Hypotheses Rail */}
              <aside className="min-w-0 space-y-6 lg:col-span-4">
                <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                  <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-3">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                        Risk Diagnostics
                      </div>
                      <h2 className="mt-0.5 font-serif text-[22px] font-normal text-[#171614]">
                        Deal Risk Engine
                      </h2>
                    </div>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tabular-nums ${
                        selectedAccount.dealRisk.band === 'critical'
                          ? 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                          : selectedAccount.dealRisk.band === 'elevated'
                            ? 'border-[#B84A27]/30 bg-[#FAF0EC] text-[#B84A27]'
                            : selectedAccount.dealRisk.band === 'moderate'
                              ? 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                              : 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                      }`}
                    >
                      {selectedAccount.dealRisk.score}/100 · {selectedAccount.dealRisk.band}
                    </span>
                  </div>

                  {/* Risk bar */}
                  <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-sm bg-[#EAE6DC]">
                    <div
                      className={`h-full transition-all ${
                        selectedAccount.dealRisk.score >= 70
                          ? 'bg-[#A62B2B]'
                          : selectedAccount.dealRisk.score >= 48
                            ? 'bg-[#B84A27]'
                            : selectedAccount.dealRisk.score >= 28
                              ? 'bg-[#9A6700]'
                              : 'bg-[#2F6B4F]'
                      }`}
                      style={{ width: `${selectedAccount.dealRisk.score}%` }}
                    />
                  </div>

                  <div className="mt-4 divide-y divide-[#EDE9DF]">
                    {selectedAccount.dealRisk.flags.length === 0 ? (
                      <div className="rounded-md border border-[#2F6B4F]/30 bg-[#EEF5F1] p-3 text-[12.5px] text-[#2F6B4F]">
                        Zero critical deal risk flags detected across stakeholders, freshness, and ROI validation.
                      </div>
                    ) : (
                      selectedAccount.dealRisk.flags.map((flag) => (
                        <div key={flag.id} className="py-3 first:pt-0 last:pb-0 text-[12.5px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#171614]">{flag.title}</span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] uppercase font-medium ${
                                flag.severity === 'high'
                                  ? 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                                  : flag.severity === 'medium'
                                    ? 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                                    : 'border-[#E5E0D5] bg-[#EAE6DC] text-[#5A5852]'
                              }`}
                            >
                              {flag.severity}
                            </span>
                          </div>
                          <p className="mt-1 text-[12px] leading-[1.5] text-[#5A5852]">{flag.detail}</p>
                          <div className="mt-1 text-[11.5px] font-medium text-[#2F6B4F]">
                            Mitigation: {flag.mitigation}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Verified Buying Signals */}
                <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                  <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-3">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                        Signal Register
                      </div>
                      <h3 className="mt-0.5 font-serif text-[21px] font-normal text-[#171614]">
                        Buying Signals ({selectedAccount.buyingSignals.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRefreshSignals()}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-2.5 py-1 text-[11.5px] font-medium text-[#171614] hover:bg-[#E1DCCF]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Re-verify
                    </button>
                  </div>
                  <div className="divide-y divide-[#EDE9DF]">
                    {selectedAccount.buyingSignals.map((sig) => (
                      <div key={sig.id} className="py-3 last:pb-0 text-[12.5px]">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-1.5 py-0.5 font-medium uppercase text-[#B84A27]">
                            {sig.category.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[#85827A] tabular-nums">
                            {sig.observedAt.slice(0, 10)} · {sig.confidence}% conf
                          </span>
                        </div>
                        <p className="mt-1.5 leading-[1.5] text-[#171614]">{sig.signalText}</p>
                        <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-[#85827A]">
                          <span>Source: {sig.sourceRef}</span>
                          {sig.evidenceId && (
                            <EvidenceBadgeButton evId={sig.evidenceId} tone="emerald" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Pain Hypotheses with Unsupported Flagging */}
                <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                  <div className="border-b border-[#E5E0D5] pb-3">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                      Hypothesis Audit
                    </div>
                    <h3 className="mt-0.5 font-serif text-[21px] font-normal text-[#171614]">
                      Pain Hypotheses ({selectedAccount.painHypotheses.length})
                    </h3>
                  </div>
                  <div className="divide-y divide-[#EDE9DF]">
                    {selectedAccount.painHypotheses.map((p) => (
                      <div key={p.id} className="py-3 last:pb-0 text-[12.5px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em]">
                            {p.flaggedUnsupported ? (
                              <span className="rounded border border-[#9A6700]/30 bg-[#FDF8E8] px-1.5 py-0.5 text-[#9A6700]">
                                UNSUPPORTED HYPOTHESIS
                              </span>
                            ) : (
                              <span className="rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-1.5 py-0.5 text-[#2F6B4F]">
                                {p.status.replace(/_/g, ' ')}
                              </span>
                            )}
                          </span>
                          {p.evidenceIds.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              {p.evidenceIds.map((id) => (
                                <EvidenceBadgeButton key={id} evId={id} tone="cobalt" />
                              ))}
                            </div>
                          )}
                        </div>
                        <p className="mt-1.5 font-medium leading-[1.5] text-[#171614]">{p.hypothesis}</p>
                        {p.flagReason && (
                          <p className="mt-1 text-[11.5px] text-[#9A6700]">{p.flagReason}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              </aside>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: INTERACTIVE EDITABLE CUSTOMER BUSINESS CASE MODELLER       */}
          {/* ================================================================= */}
          {activeTab === 'business_case' && (
            <div className="space-y-6">
              {/* Epistemic Guardrail Disclosure Banner */}
              <div
                className={`rounded-md border p-4 ${
                  liveBusinessCase.epistemicAudit.measuredCount === 6
                    ? 'border-[#2F6B4F]/30 bg-[#EEF5F1]'
                    : 'border-[#9A6700]/30 bg-[#FDF8E8]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        liveBusinessCase.epistemicAudit.measuredCount === 6
                          ? 'text-[#2F6B4F]'
                          : 'text-[#9A6700]'
                      }`}
                    />
                    <div>
                      <div className="text-[13px] font-semibold text-[#171614]">
                        Epistemic Model Integrity:{' '}
                        <span className="font-mono">
                          {liveBusinessCase.epistemicAudit.measuredCount}/6 Measured
                        </span>{' '}
                        ·{' '}
                        <span className="font-mono">
                          {liveBusinessCase.epistemicAudit.hypothesisCount}/6 Hypotheses
                        </span>{' '}
                        ({liveBusinessCase.epistemicAudit.measuredSharePct}% customer-grounded)
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-[#5A5852]">
                        {liveBusinessCase.epistemicAudit.disclaimer}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !bcDirty}
                    onClick={() => void handleSaveBusinessCase()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-45"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {bcDirty ? 'Save Business Case to Twin' : 'Saved to Twin'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left 7 cols: Financial Statement Exhibit + 36-Month Cashflow Curve + Unit Economics */}
                <div className="min-w-0 space-y-6 lg:col-span-7">
                  {/* Conservative / Base / Upside Financial Statement Table */}
                  <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
                    <div className="border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
                      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                        Deterministic Multi-Scenario Valuation · 10% WACC
                      </div>
                      <h2 className="mt-1 font-serif text-[23px] font-normal text-[#171614]">
                        Conservative, Base &amp; Upside Scenarios
                      </h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[480px] border-collapse text-left">
                        <thead>
                          <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#85827A]">
                            <th className="px-5 py-3 font-medium">Financial Metric</th>
                            <th className="px-4 py-3 text-right font-medium">
                              Conservative ({liveBusinessCase.scenarios.conservative.effectiveImprovementPct}%)
                            </th>
                            <th className="bg-[#FAF0EC]/65 px-4 py-3 text-right font-semibold text-[#B84A27]">
                              Base ({liveBusinessCase.scenarios.base.effectiveImprovementPct}%)
                            </th>
                            <th className="px-5 py-3 text-right font-medium">
                              Upside ({liveBusinessCase.scenarios.upside.effectiveImprovementPct}%)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EDE9DF] text-[13px]">
                          <tr className="bg-[#FCFBF8]/50">
                            <td className="px-5 py-3.5 font-medium text-[#171614]">3-Year NPV (10% WACC)</td>
                            {([
                              liveBusinessCase.scenarios.conservative,
                              liveBusinessCase.scenarios.base,
                              liveBusinessCase.scenarios.upside,
                            ] as const).map((sc) => (
                              <td
                                key={sc.scenario}
                                className={`px-4 py-3.5 text-right font-mono text-[15.5px] font-semibold tabular-nums ${
                                  sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                                } ${sc.threeYearNpvUsd >= 0 ? 'text-[#171614]' : 'text-[#A62B2B]'}`}
                              >
                                {formatUsd(sc.threeYearNpvUsd)}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="px-5 py-3 text-[#5A5852]">Payback Period</td>
                            {([
                              liveBusinessCase.scenarios.conservative,
                              liveBusinessCase.scenarios.base,
                              liveBusinessCase.scenarios.upside,
                            ] as const).map((sc) => (
                              <td
                                key={sc.scenario}
                                className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                                  sc.scenario === 'base' ? 'bg-[#FAF0EC]/45 text-[#B84A27]' : 'text-[#171614]'
                                }`}
                              >
                                {sc.paybackMonths !== null ? `${sc.paybackMonths} mo` : '>60 mo'}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="px-5 py-3 text-[#5A5852]">Steady Annual Benefit</td>
                            {([
                              liveBusinessCase.scenarios.conservative,
                              liveBusinessCase.scenarios.base,
                              liveBusinessCase.scenarios.upside,
                            ] as const).map((sc) => (
                              <td
                                key={sc.scenario}
                                className={`px-4 py-3 text-right font-mono font-medium text-[#2F6B4F] tabular-nums ${
                                  sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                                }`}
                              >
                                {formatUsd(sc.steadyStateAnnualBenefitUsd)}/yr
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="px-5 py-3 text-[#5A5852]">Year-1 Net Value</td>
                            {([
                              liveBusinessCase.scenarios.conservative,
                              liveBusinessCase.scenarios.base,
                              liveBusinessCase.scenarios.upside,
                            ] as const).map((sc) => (
                              <td
                                key={sc.scenario}
                                className={`px-4 py-3 text-right font-mono font-medium tabular-nums ${
                                  sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                                } ${sc.year1NetValueUsd >= 0 ? 'text-[#171614]' : 'text-[#9A6700]'}`}
                              >
                                {formatUsd(sc.year1NetValueUsd)}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="px-5 py-3 text-[#5A5852]">3-Yr Net Value</td>
                            {([
                              liveBusinessCase.scenarios.conservative,
                              liveBusinessCase.scenarios.base,
                              liveBusinessCase.scenarios.upside,
                            ] as const).map((sc) => (
                              <td
                                key={sc.scenario}
                                className={`px-4 py-3 text-right font-mono font-medium text-[#171614] tabular-nums ${
                                  sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                                }`}
                              >
                                {formatUsd(sc.threeYearNetValueUsd)}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <td className="px-5 py-3 text-[#5A5852]">Ramp / Implementation Cost</td>
                            {([
                              liveBusinessCase.scenarios.conservative,
                              liveBusinessCase.scenarios.base,
                              liveBusinessCase.scenarios.upside,
                            ] as const).map((sc) => (
                              <td
                                key={sc.scenario}
                                className={`px-4 py-3 text-right font-mono text-[12px] text-[#5A5852] tabular-nums ${
                                  sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                                }`}
                              >
                                {sc.effectiveRampMonths}m · {formatUsd(sc.effectiveImplementationCostUsd)}
                              </td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Interactive 36-Month Cumulative Net Cashflow & Payback Curve */}
                  <CumulativeCashflowPaybackChart model={liveBusinessCase} />

                  {/* Unit Economics Register */}
                  <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
                    <div className="border-b border-[#E5E0D5] px-5 py-3.5">
                      <h3 className="font-serif text-[21px] font-normal text-[#171614]">
                        Deterministic Unit Economics (Base Case)
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 divide-y divide-[#E5E0D5] bg-[#FFFFFF] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                      <div className="p-4">
                        <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                          Annual Volume
                        </div>
                        <div className="mt-1 font-mono text-[17px] font-semibold text-[#171614] tabular-nums">
                          {liveBusinessCase.unitEconomics.annualVolume.toLocaleString('en-US')}
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                          Cost / Unit Before
                        </div>
                        <div className="mt-1 font-mono text-[17px] font-semibold text-[#171614] tabular-nums">
                          ${liveBusinessCase.unitEconomics.costPerUnitBeforeUsd.toFixed(2)}
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                          Cost / Unit After
                        </div>
                        <div className="mt-1 font-mono text-[17px] font-semibold text-[#B84A27] tabular-nums">
                          ${liveBusinessCase.unitEconomics.costPerUnitAfterBaseUsd.toFixed(2)}
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                          Savings / Unit
                        </div>
                        <div className="mt-1 font-mono text-[17px] font-semibold text-[#2F6B4F] tabular-nums">
                          ${liveBusinessCase.unitEconomics.savingsPerUnitBaseUsd.toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <div className="border-t border-[#E5E0D5] px-5 py-3 font-mono text-[11px] leading-[1.55] text-[#5A5852]">
                      <strong className="font-semibold text-[#171614]">Formula Audit:</strong>{' '}
                      {liveBusinessCase.formulaDisclosure}
                    </div>
                  </section>
                </div>

                {/* Right 5 cols: 6 Editable Inputs with Measured vs Hypothesis Toggles */}
                <aside className="min-w-0 lg:col-span-5">
                  <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
                    <div className="border-b border-[#E5E0D5] px-5 py-4">
                      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                        Editable Model Inputs
                      </div>
                      <h2 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                        Customer Parameters
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[#5A5852]">
                        Tag each input as customer-measured or seller hypothesis. Scenarios update deterministically.
                      </p>
                    </div>

                    <div className="divide-y divide-[#EDE9DF] bg-[#FFFFFF]">
                      {BUSINESS_CASE_META.map((meta) => {
                        const field = bcDraft[meta.key];
                        const isMeasured = field.basis === 'measured';
                        return (
                          <div key={meta.key} className="px-5 py-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label
                                htmlFor={`bc-${meta.key}`}
                                className="text-[13px] font-medium text-[#171614]"
                              >
                                {meta.label}
                              </label>
                              <div className="inline-flex rounded border border-[#E5E0D5] bg-[#F5F3EC] p-0.5 font-mono text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => updateBcField(meta.key, { basis: 'measured' })}
                                  className={`rounded px-2 py-0.5 font-medium transition ${
                                    isMeasured
                                      ? 'bg-[#2F6B4F] text-[#FCFBF8]'
                                      : 'text-[#5A5852] hover:text-[#171614]'
                                  }`}
                                >
                                  Measured
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateBcField(meta.key, { basis: 'hypothesis' })}
                                  className={`rounded px-2 py-0.5 font-medium transition ${
                                    !isMeasured
                                      ? 'bg-[#9A6700] text-[#FCFBF8]'
                                      : 'text-[#5A5852] hover:text-[#171614]'
                                  }`}
                                >
                                  Hypothesis
                                </button>
                              </div>
                            </div>

                            <div className="mt-2 flex items-center gap-2">
                              <input
                                id={`bc-${meta.key}`}
                                type="number"
                                min={meta.min}
                                max={meta.max}
                                step={meta.step}
                                value={field.value}
                                onChange={(e) =>
                                  updateBcField(meta.key, { value: Number(e.target.value) })
                                }
                                className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-right font-mono text-[13.5px] font-medium text-[#171614] tabular-nums focus:border-[#B84A27] focus:outline-none"
                              />
                              <span className="w-16 shrink-0 font-mono text-[11px] text-[#85827A]">
                                {meta.unit}
                              </span>
                            </div>
                            <div className="mt-1 text-[11px] text-[#85827A]">{meta.helper}</div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </aside>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: MEETING PREP BRIEF, DISCOVERY QUESTIONS & BATTLECARDS      */}
          {/* ================================================================= */}
          {activeTab === 'prep' && (
            <div className="space-y-6">
              <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
                <div className="border-b border-[#E5E0D5] px-5 py-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                    Executive Meeting Prep Memorandum
                  </div>
                  <h2 className="mt-1 font-serif text-[25px] font-normal text-[#171614]">
                    {selectedAccount.meetingPrep.headline}
                  </h2>
                  <div className="mt-3 rounded-md border border-[#B84A27]/30 bg-[#FAF0EC] px-4 py-3 text-[13px] text-[#171614]">
                    <strong className="inline-flex items-center gap-1.5 font-semibold text-[#B84A27]">
                      <Target className="h-3.5 w-3.5" />
                      Recommended Next Step:
                    </strong>{' '}
                    {selectedAccount.meetingPrep.recommendedNextStep}
                  </div>
                </div>

                <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] bg-[#FFFFFF] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                  <div className="p-5">
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#2F6B4F]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verified Facts (Safe for Executive Brief)
                    </div>
                    <ul className="mt-3 divide-y divide-[#EDE9DF] text-[13px] text-[#171614]">
                      {selectedAccount.meetingPrep.verifiedFacts.map((f, idx) => (
                        <li key={idx} className="py-2.5 first:pt-0 last:pb-0 leading-[1.55]">
                          {f.text}{' '}
                          {f.evidenceIds.map((id) => (
                            <EvidenceBadgeButton
                              key={id}
                              evId={id}
                              tone="emerald"
                              className="ml-1"
                            />
                          ))}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-5">
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#9A6700]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Open Hypotheses to Validate on Call
                    </div>
                    <ul className="mt-3 divide-y divide-[#EDE9DF] text-[13px] text-[#5A5852]">
                      {selectedAccount.meetingPrep.openHypothesesToValidate.map((h, idx) => (
                        <li key={idx} className="py-2.5 first:pt-0 last:pb-0 leading-[1.55]">
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Discovery Questions */}
                <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 lg:col-span-5">
                  <div className="border-b border-[#E5E0D5] pb-3">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                      Call Guide
                    </div>
                    <h3 className="mt-0.5 font-serif text-[22px] font-normal text-[#171614]">
                      Grounded Discovery Questions
                    </h3>
                  </div>
                  <ol className="divide-y divide-[#EDE9DF] text-[13px] text-[#171614]">
                    {selectedAccount.meetingPrep.discoveryQuestions.map((q, idx) => (
                      <li key={idx} className="py-3 last:pb-0 leading-[1.55]">
                        <span className="mr-2 font-mono text-[11.5px] font-semibold text-[#B84A27]">
                          Q{idx + 1}.
                        </span>
                        {q}
                      </li>
                    ))}
                  </ol>
                </section>

                {/* Objection Rebuttals */}
                <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 lg:col-span-7">
                  <div className="border-b border-[#E5E0D5] pb-3">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                      Counter-Arguments
                    </div>
                    <h3 className="mt-0.5 font-serif text-[22px] font-normal text-[#171614]">
                      Objection Intelligence &amp; Grounded Rebuttals
                    </h3>
                  </div>
                  <div className="divide-y divide-[#EDE9DF]">
                    {selectedAccount.objections.map((obj) => (
                      <div key={obj.id} className="py-3.5 last:pb-0 text-[13px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#171614]">{obj.objection}</span>
                          <span
                            className={`rounded border px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase ${
                              obj.provenanceTag === 'evidence_backed'
                                ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                                : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                            }`}
                          >
                            {obj.provenanceTag.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="mt-1.5 leading-[1.55] text-[#5A5852]">
                          <strong className="font-medium text-[#171614]">Rebuttal:</strong> {obj.rebuttal}
                        </p>
                        {obj.evidenceIds.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            {obj.evidenceIds.map((id) => (
                              <EvidenceBadgeButton key={id} evId={id} tone="emerald" />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Competitive Battlecards */}
              {selectedAccount.battlecards.length > 0 && (
                <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
                  <div className="border-b border-[#E5E0D5] px-5 py-4">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                      Competitive Positioning
                    </div>
                    <h3 className="mt-0.5 font-serif text-[23px] font-normal text-[#171614]">
                      Battlecards &amp; Honest Trade-Offs
                    </h3>
                  </div>
                  <div className="divide-y divide-[#E5E0D5]">
                    {selectedAccount.battlecards.map((bc) => (
                      <div key={bc.id}>
                        <div className="border-b border-[#EDE9DF] bg-[#F5F3EC]/60 px-5 py-2.5 text-[13.5px] font-semibold text-[#171614]">
                          vs. {bc.competitor}
                        </div>
                        <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] bg-[#FFFFFF] md:grid-cols-3 md:divide-x md:divide-y-0">
                          <div className="p-4">
                            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#2F6B4F]">
                              Differentiation
                            </div>
                            <ul className="mt-2 space-y-2 text-[12.5px] leading-[1.5] text-[#171614]">
                              {bc.differentiationPoints.map((dp, i) => (
                                <li key={i}>
                                  {dp.point}{' '}
                                  <span className="font-mono text-[9.5px] uppercase text-[#85827A]">
                                    ({dp.status})
                                  </span>
                                  {dp.evidenceIds.map((id) => (
                                    <EvidenceBadgeButton
                                      key={id}
                                      evId={id}
                                      tone="cobalt"
                                      className="ml-1"
                                    />
                                  ))}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div className="p-4">
                            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#B84A27]">
                              Discovery Landmines
                            </div>
                            <ul className="mt-2 space-y-2 text-[12.5px] leading-[1.5] text-[#5A5852]">
                              {bc.landmines.map((l, i) => (
                                <li key={i}>{l}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="p-4">
                            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9A6700]">
                              Honest Trade-Offs (Where Competitor Wins)
                            </div>
                            <ul className="mt-2 space-y-2 text-[12.5px] leading-[1.5] text-[#5A5852]">
                              {bc.honestTradeoffs.map((t, i) => (
                                <li key={i}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 4: INGEST MEETING NOTES & LOG DEAL OUTCOME (LOOP E)           */}
          {/* ================================================================= */}
          {activeTab === 'notes_outcomes' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Ingest Meeting Notes */}
              <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 space-y-4">
                <div className="border-b border-[#E5E0D5] pb-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                    Episodic Call Memory
                  </div>
                  <h2 className="mt-0.5 font-serif text-[23px] font-normal text-[#171614]">
                    Ingest Discovery / Executive Meeting Notes
                  </h2>
                  <p className="mt-0.5 text-[12px] text-[#5A5852]">
                    Extracts measured metrics, objections &amp; next steps, refreshes staleness, and writes immutable Episodic Memory.
                  </p>
                </div>

                <form onSubmit={handleIngestMeetingNotes} className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="date"
                      value={meetingDate}
                      onChange={(e) => setMeetingDate(e.target.value)}
                      className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={meetingAttendees}
                      onChange={(e) => setMeetingAttendees(e.target.value)}
                      placeholder="Attendees (comma-separated)"
                      className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                    />
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={meetingRawNotes}
                    onChange={(e) => setMeetingRawNotes(e.target.value)}
                    placeholder="Paste call notes — e.g. 'CFO confirmed current cost is $680,000/yr across 10,000 monthly workflows. Security concern on SOC-2 data residency. Next step: send conservative model by Friday.'"
                    className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] leading-[1.55] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-50"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Ingest &amp; Persist Call Intelligence
                  </button>
                </form>

                {/* Historical Notes */}
                <div className="border-t border-[#E5E0D5] pt-4">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#85827A]">
                    Recorded Meeting Notes ({selectedAccount.meetingNotes.length})
                  </div>
                  <div className="mt-2 divide-y divide-[#EDE9DF]">
                    {selectedAccount.meetingNotes.map((note) => (
                      <div key={note.id} className="space-y-1.5 py-3 last:pb-0 text-[12.5px]">
                        <div className="flex items-center justify-between font-mono text-[10.5px] text-[#85827A]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {note.meetingDate}
                          </span>
                          <span>{note.recordedBy}</span>
                        </div>
                        <div className="font-medium text-[#171614]">{note.summary}</div>
                        {note.extractedMeasuredInputs.length > 0 && (
                          <div className="text-[11.5px] text-[#2F6B4F]">
                            <strong>Measured cues:</strong> {note.extractedMeasuredInputs.join(' · ')}
                          </div>
                        )}
                        {note.extractedObjections.length > 0 && (
                          <div className="text-[11.5px] text-[#9A6700]">
                            <strong>Objections surfaced:</strong> {note.extractedObjections.join(' · ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Record Deal Outcome (Loop E Outcome Learning) */}
              <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 space-y-4">
                <div className="border-b border-[#E5E0D5] pb-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                    Loop E · Empirical Outcome Ledger
                  </div>
                  <h2 className="mt-0.5 font-serif text-[23px] font-normal text-[#171614]">
                    Log Deal Outcome &amp; Win-Loss Lesson
                  </h2>
                  <p className="mt-0.5 text-[12px] text-[#5A5852]">
                    Records Won / Lost / Stalled outcomes into the measured Outcome Ledger and immutable Episodic Memory for human-reviewed learning.
                  </p>
                </div>

                <form onSubmit={handleRecordOutcome} className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      value={outcomeStatus}
                      onChange={(e) => setOutcomeStatus(e.target.value as DealOutcomeStatus)}
                      className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] font-medium text-[#171614] focus:border-[#B84A27] focus:outline-none"
                    >
                      <option value="won">Closed Won</option>
                      <option value="lost">Closed Lost</option>
                      <option value="stalled">Stalled</option>
                    </select>
                    <input
                      type="number"
                      value={outcomeAcv}
                      onChange={(e) => setOutcomeAcv(e.target.value)}
                      placeholder="Actual / Pipeline ACV ($)"
                      className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] tabular-nums placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={outcomeExpected}
                    onChange={(e) => setOutcomeExpected(e.target.value)}
                    placeholder="Expected deal milestone / hypothesis"
                    className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={outcomeActual}
                    onChange={(e) => setOutcomeActual(e.target.value)}
                    placeholder="Observed actual deal outcome"
                    className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={outcomeLesson}
                    onChange={(e) => setOutcomeLesson(e.target.value)}
                    placeholder="Win/loss lesson or correction for Organisational Memory (never auto-mutates core policies)"
                    className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#171614] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#33302B] disabled:opacity-50"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    Commit Outcome to Loop E Ledger
                  </button>
                </form>

                {/* Outcome History */}
                <div className="border-t border-[#E5E0D5] pt-4">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#85827A]">
                    Recorded Deal Outcomes ({selectedAccount.dealOutcomes.length})
                  </div>
                  {selectedAccount.dealOutcomes.length === 0 ? (
                    <p className="mt-2 text-[12px] text-[#85827A]">
                      No closed or stalled deal outcomes logged yet for this account.
                    </p>
                  ) : (
                    <div className="mt-2 divide-y divide-[#EDE9DF]">
                      {selectedAccount.dealOutcomes.map((dh) => (
                        <div key={dh.id} className="space-y-1 py-3 last:pb-0 text-[12.5px]">
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span
                              className={`rounded border px-2 py-0.5 font-semibold uppercase ${
                                dh.status === 'won'
                                  ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                                  : dh.status === 'lost'
                                    ? 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                                    : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                              }`}
                            >
                              {dh.status}
                            </span>
                            <span className="text-[#85827A]">{dh.recordedAt.slice(0, 10)}</span>
                          </div>
                          <div className="text-[#171614]">
                            <strong className="font-medium">Actual:</strong> {dh.actualOutcome}
                          </div>
                          {dh.winLossLesson && (
                            <div className="text-[#5A5852]">
                              <strong className="font-medium text-[#171614]">Lesson:</strong> {dh.winLossLesson}
                            </div>
                          )}
                          <div className="font-mono text-[10px] text-[#85827A]">
                            Outcome: {dh.outcomeRecordId}
                            {dh.memoryRecordId ? ` · Memory: ${dh.memoryRecordId}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
