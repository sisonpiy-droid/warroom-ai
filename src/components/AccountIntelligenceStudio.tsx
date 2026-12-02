'use client';

import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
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
      ? 'border-[#059669]/25 bg-[#ECFDF5] text-[#059669] hover:border-[#059669] hover:bg-[#059669] hover:text-white'
      : 'border-[#2563EB]/25 bg-[#EFF6FF] text-[#2563EB] hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white';
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openEvidenceInspector(evId);
      }}
      title={`Open Evidence Provenance Inspector for ${evId}`}
      className={`inline-flex cursor-pointer items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${palette} ${className}`}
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
      color: '#059669',
      bg: '#ECFDF5',
      month: model.scenarios.upside.paybackMonths,
    },
    {
      key: 'base' as const,
      short: 'Base',
      color: '#2563EB',
      bg: '#EFF6FF',
      month: model.scenarios.base.paybackMonths,
    },
    {
      key: 'conservative' as const,
      short: 'Cons.',
      color: '#64748B',
      bg: '#F1F5F9',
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
    <div className="exec-card rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#2563EB]" />
            <h3 className="font-serif text-[20px] leading-tight text-[#111318]">
              36-Month Cumulative Net Cashflow &amp; Payback Curve
            </h3>
            <span className="rounded-full border border-[#2563EB]/20 bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#2563EB]">
              Live Model
            </span>
          </div>
          <p className="mt-0.5 text-[11.5px] text-[#6B7280]">
            Real-time cumulative net cashflow across Months 0–36 with linear deployment ramp &amp; exact $0 break-even crossovers. Hover chart to inspect any month.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-0.5 text-[#475569] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#64748B]" />
            Cons:{' '}
            <strong>
              {model.scenarios.conservative.paybackMonths !== null
                ? `${model.scenarios.conservative.paybackMonths}m`
                : '>60m'}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/25 bg-[#EFF6FF] px-2.5 py-0.5 text-[#2563EB] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
            Base:{' '}
            <strong>
              {model.scenarios.base.paybackMonths !== null
                ? `${model.scenarios.base.paybackMonths}m`
                : '>60m'}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[#059669] tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#059669]" />
            Upside:{' '}
            <strong>
              {model.scenarios.upside.paybackMonths !== null
                ? `${model.scenarios.upside.paybackMonths}m`
                : '>60m'}
            </strong>
          </span>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-[#ECEAE3] bg-[#FAF9F6]/75 p-2">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="block w-full min-w-[480px] select-none"
          role="img"
          aria-label="36-Month Cumulative Net Cashflow and Payback Curve"
          onMouseLeave={() => setHoveredMonth(null)}
        >
          <defs>
            <linearGradient id={`cf-base-area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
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
                  stroke="#E5E3DC"
                  strokeDasharray="2,3"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  fill="#6B7280"
                  fontSize="9.5"
                  fontFamily="var(--font-jetbrains-mono), monospace"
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
                  stroke={isYear ? '#DDDAD0' : '#ECEAE3'}
                  strokeDasharray={isYear ? undefined : '2,3'}
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={h - 14}
                  fill={isYear ? '#111318' : '#6B7280'}
                  fontSize="9.5"
                  fontWeight={isYear ? '600' : '400'}
                  fontFamily="var(--font-jetbrains-mono), monospace"
                  textAnchor="middle"
                >
                  {m === 0 ? 'M0' : isYear ? `M${m} (Y${m / 12})` : `M${m}`}
                </text>
              </g>
            );
          })}

          {/* Soft Base Scenario Area Fill */}
          <path d={baseAreaPath} fill={`url(#cf-base-area-${gradId})`} />

          {/* Dashed $0 Break-Even Line */}
          <line
            x1={padL}
            y1={yZero}
            x2={w - padR}
            y2={yZero}
            stroke="#EA580C"
            strokeWidth="1.4"
            strokeDasharray="5,4"
          />
          <rect
            x={w - padR - 86}
            y={breakEvenTagY}
            width="84"
            height="15"
            rx="4"
            fill="#FFF7ED"
            stroke="#EA580C"
            strokeOpacity="0.4"
          />
          <text
            x={w - padR - 44}
            y={breakEvenTagY + 10.5}
            fill="#C2410C"
            fontSize="8.5"
            fontWeight="700"
            fontFamily="var(--font-jetbrains-mono), monospace"
            textAnchor="middle"
          >
            $0 Break-Even
          </text>

          {/* Cumulative Cashflow Curves */}
          <path
            d={conservativePath}
            fill="none"
            stroke="#64748B"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={upsidePath}
            fill="none"
            stroke="#059669"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={basePath}
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Month 36 Terminal Dots */}
          <circle cx={xForMonth(36)} cy={yForValue(series.conservative[36])} r="3.5" fill="#64748B" />
          <circle cx={xForMonth(36)} cy={yForValue(series.upside[36])} r="3.5" fill="#059669" />
          <circle cx={xForMonth(36)} cy={yForValue(series.base[36])} r="4.2" fill="#2563EB" />

          {/* Payback Crossover Markers & Labeled Pills */}
          {positionedMarkers.map((mk) => (
            <g key={mk.key}>
              <line
                x1={mk.cx}
                y1={yZero}
                x2={mk.cx}
                y2={mk.pillY < yZero ? mk.pillY + mk.pillH : mk.pillY}
                stroke={mk.color}
                strokeWidth="1"
                strokeOpacity="0.65"
              />
              <circle
                cx={mk.cx}
                cy={yZero}
                r="4.5"
                fill="#FFFFFF"
                stroke={mk.color}
                strokeWidth="2.4"
              />
              <rect
                x={mk.pillX}
                y={mk.pillY}
                width={mk.pillW}
                height={mk.pillH}
                rx="4"
                fill={mk.bg}
                stroke={mk.color}
                strokeOpacity="0.45"
              />
              <text
                x={mk.pillX + mk.pillW / 2}
                y={mk.pillY + 12}
                fill={mk.color}
                fontSize="8.5"
                fontWeight="700"
                fontFamily="var(--font-jetbrains-mono), monospace"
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
                stroke="#2563EB"
                strokeWidth="1.2"
                strokeDasharray="3,3"
                strokeOpacity="0.7"
              />
              <circle
                cx={xForMonth(activeMonth)}
                cy={yForValue(series.conservative[activeMonth])}
                r="4.5"
                fill="#FFFFFF"
                stroke="#64748B"
                strokeWidth="2.2"
              />
              <circle
                cx={xForMonth(activeMonth)}
                cy={yForValue(series.base[activeMonth])}
                r="5.2"
                fill="#FFFFFF"
                stroke="#2563EB"
                strokeWidth="2.6"
              />
              <circle
                cx={xForMonth(activeMonth)}
                cy={yForValue(series.upside[activeMonth])}
                r="4.5"
                fill="#FFFFFF"
                stroke="#059669"
                strokeWidth="2.2"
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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] px-3.5 py-2 font-mono text-[11px] tabular-nums">
        <span className="font-semibold text-[#111318]">
          {activeMonth !== null
            ? activeMonth === 0
              ? 'Month 0 (Initial Outlay)'
              : `Month ${activeMonth} Cumulative Net`
            : 'Month 36 Terminal Cumulative Net'}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[#475569]">
            Cons:{' '}
            <strong className="text-[#111318]">
              {formatUsd(series.conservative[activeMonth ?? 36])}
            </strong>
          </span>
          <span className="text-[#2563EB]">
            Base:{' '}
            <strong>{formatUsd(series.base[activeMonth ?? 36])}</strong>
          </span>
          <span className="text-[#059669]">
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
    <div className="space-y-6 pb-20">
      {/* Studio Executive Header */}
      <section className="exec-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                <Building2 className="h-3 w-3" />
                Account Digital Twins &amp; Customer Business Case
              </span>
              <span className="rounded-full border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#6B7280]">
                Depth: {uxLayer}
              </span>
            </div>
            <h1 className="mt-2 font-serif text-3xl tracking-tight text-[#111318]">
              Account Twins, Stakeholder Verification &amp; Editable CFO Business Case
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#4B5563]">
              Longitudinal B2B account memory with strict epistemic guardrails: every stakeholder is
              tagged <strong>Verified</strong> vs <strong>Inferred</strong>, every business case input is
              tagged <strong>Measured</strong> vs <strong>Hypothesis</strong>, and stale intelligence
              (&gt;90 days) triggers mandatory refresh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeDossier && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePromoteActiveDossier()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2563EB]/30 bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#2563EB] transition hover:bg-[#DBEAFE] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Sync &ldquo;{activeDossier.input.companyName}&rdquo; Dossier
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Account Twin
            </button>
          </div>
        </div>

        {/* Portfolio Summary Strip */}
        {summary && (
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#ECEAE3] pt-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3.5 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                Persisted Twins
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#111318] tabular-nums">
                {summary.totalAccounts}
                {summary.staleAccountsCount > 0 && (
                  <span className="ml-2 rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-semibold text-[#EA580C]">
                    {summary.staleAccountsCount} stale &gt;90d
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3.5 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                Stakeholders Mapped
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#111318] tabular-nums">
                <span className="text-[#059669]">{summary.verifiedStakeholdersCount}V</span>
                <span className="mx-1 text-[#9CA3AF]">/</span>
                <span className="text-[#D97706]">{summary.inferredStakeholdersCount}I</span>
              </div>
              <div className="text-[10.5px] text-[#6B7280]">Verified vs Inferred</div>
            </div>

            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3.5 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                Avg Deal Risk
              </div>
              <div
                className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                  summary.avgDealRiskScore >= 60
                    ? 'text-[#DC2626]'
                    : summary.avgDealRiskScore >= 38
                      ? 'text-[#EA580C]'
                      : 'text-[#059669]'
                }`}
              >
                {summary.avgDealRiskScore}/100
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3.5 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                Modeled Base 3Y NPV
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#2563EB] tabular-nums">
                {formatUsd(summary.totalBaseThreeYearNpvUsd)}
              </div>
            </div>
          </div>
        )}

        {/* New Account Twin Collapsible Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateAccount}
            className="mt-4 space-y-3 rounded-xl border border-[#2563EB]/25 bg-[#F8FAFF] p-4"
          >
            <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#2563EB]">
              + Create Persistent Org-Scoped Account Digital Twin
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <input
                type="text"
                required
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Company Name (e.g. Stripe)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs text-[#111318] focus:border-[#2563EB] focus:outline-none"
              />
              <input
                type="text"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="Domain (e.g. stripe.com)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs text-[#111318] focus:border-[#2563EB] focus:outline-none"
              />
              <input
                type="text"
                value={newIndustry}
                onChange={(e) => setNewIndustry(e.target.value)}
                placeholder="Industry"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs text-[#111318] focus:border-[#2563EB] focus:outline-none"
              />
              <input
                type="number"
                value={newAcv}
                onChange={(e) => setNewAcv(e.target.value)}
                placeholder="Target ACV ($)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 font-mono text-xs text-[#111318] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={newSignalText}
                onChange={(e) => setNewSignalText(e.target.value)}
                placeholder="Optional verified buying signal (rumors/fluff are filtered automatically)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs text-[#111318] sm:col-span-2 focus:border-[#2563EB] focus:outline-none"
              />
              <input
                type="text"
                value={newSignalSource}
                onChange={(e) => setNewSignalSource(e.target.value)}
                placeholder="Signal Source Ref (e.g. Q4 Earnings)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs text-[#111318] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs text-[#4B5563]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                Persist Account Twin
              </button>
            </div>
          </form>
        )}

        {/* Account Selector Ribbon */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {accounts.map((acc) => {
            const active = selectedAccount?.id === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => setSelectedId(acc.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-xs transition ${
                  active
                    ? 'border-[#2563EB] bg-[#2563EB] text-white shadow-sm'
                    : 'border-[#E5E3DC] bg-[#FAF9F6] text-[#111318] hover:border-[#D5D2C8] hover:bg-white'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    acc.staleness.isStale
                      ? 'bg-[#EA580C]'
                      : active
                        ? 'bg-emerald-300'
                        : 'bg-[#059669]'
                  }`}
                />
                <span className="font-semibold">{acc.companyName}</span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? 'text-white/80' : 'text-[#6B7280]'
                  }`}
                >
                  Risk {acc.dealRisk.score}
                </span>
              </button>
            );
          })}
          {!loading && accounts.length === 0 && (
            <div className="text-xs text-[#6B7280]">
              No Account Digital Twins in this organisation yet. Create one above or sync an active WarRoom dossier.
            </div>
          )}
        </div>
      </section>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.tone === 'ok'
              ? 'border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]'
              : banner.tone === 'warn'
                ? 'border-[#D97706]/35 bg-[#FFFBEB] text-[#92400E]'
                : 'border-[#DC2626]/35 bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {selectedAccount && (
        <>
          {/* Stale Intelligence Banner (>90d) */}
          {selectedAccount.staleness.refreshRequired && (
            <div className="rounded-2xl border border-[#EA580C]/40 bg-[#FFF7ED] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
                  <div>
                    <div className="text-xs font-bold text-[#9A3412]">
                      Stale Account Intelligence Detected ({selectedAccount.staleness.ageDays} days old &gt; 90-day policy)
                    </div>
                    <p className="mt-0.5 text-xs text-[#9A3412]/90">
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
                    className="rounded-lg border border-[#FDBA74] bg-white px-2.5 py-1.5 text-xs text-[#111318]"
                  />
                  <input
                    type="text"
                    value={refreshSignalSource}
                    onChange={(e) => setRefreshSignalSource(e.target.value)}
                    placeholder="Source ref"
                    className="w-32 rounded-lg border border-[#FDBA74] bg-white px-2.5 py-1.5 text-xs text-[#111318]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh Account Intel
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Sub-Navigation Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E5E3DC] bg-white p-1 shadow-sm">
              {([
                { id: 'twin', label: 'Account Twin & Stakeholders', icon: Users },
                { id: 'business_case', label: 'Editable Business Case', icon: Calculator },
                { id: 'prep', label: 'Meeting Prep & Battlecards', icon: Swords },
                { id: 'notes_outcomes', label: 'Meeting Notes & Deal Outcomes', icon: Trophy },
              ] as const).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-[#2563EB] text-white shadow-sm'
                        : 'text-[#4B5563] hover:bg-[#F7F6F2] hover:text-[#111318]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 font-mono text-[11px] text-[#6B7280]">
              <span>{selectedAccount.domain}</span>
              <span>·</span>
              <span>Target ACV {formatUsd(selectedAccount.annualContractTargetUsd)}</span>
              <span>·</span>
              <span
                className={
                  selectedAccount.staleness.isStale
                    ? 'font-semibold text-[#EA580C]'
                    : 'text-[#059669]'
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
              {/* Left 7 cols: Stakeholder Graph + Add/Verify */}
              <div className="space-y-5 lg:col-span-7">
                <div className="exec-card rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE3] pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[#111318]">
                        Buying Committee &amp; Stakeholder Graph ({selectedAccount.stakeholders.length})
                      </h2>
                      <p className="text-[11.5px] text-[#6B7280]">
                        Unverified committee seats remain explicitly tagged <strong>Inferred</strong> until verified with a real name and source provenance.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
                      <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#059669]">
                        {selectedAccount.dealRisk.verifiedStakeholderCount} Verified
                      </span>
                      <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 font-semibold text-[#D97706]">
                        {selectedAccount.dealRisk.inferredStakeholderCount} Inferred
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {selectedAccount.stakeholders.map((stk) => {
                      const isVerified = stk.verificationStatus === 'verified';
                      return (
                        <div
                          key={stk.id}
                          className={`rounded-xl border p-3.5 ${
                            isVerified
                              ? 'border-[#D1FAE5] bg-[#FAFFFD]'
                              : 'border-dashed border-[#FCD34D] bg-[#FFFDF7]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[13px] font-semibold text-[#111318]">
                                  {stk.name}
                                </span>
                                <span className="rounded-md bg-[#F3F1EA] px-2 py-0.5 font-mono text-[10px] font-medium text-[#374151]">
                                  {ROLE_LABELS[stk.role]}
                                </span>
                                {isVerified ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#059669]">
                                    <ShieldCheck className="h-3 w-3" />
                                    VERIFIED
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#D97706]">
                                    <HelpCircle className="h-3 w-3" />
                                    INFERRED
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-xs text-[#4B5563]">
                                {stk.title} · Stance:{' '}
                                <span className="font-medium capitalize">{stk.stance}</span> · Influence{' '}
                                <span className="font-mono">{stk.influenceScore}/100</span>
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
                                className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                              >
                                <UserCheck className="h-3 w-3" />
                                Verify with Source
                              </button>
                            )}
                          </div>

                          <p className="mt-2 text-xs text-[#4B5563]">{stk.notes}</p>

                          {(stk.sourceRef || stk.evidenceIds.length > 0) && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#6B7280]">
                              {stk.sourceRef && <span>Source: {stk.sourceRef}</span>}
                              {stk.evidenceIds.map((evId) => (
                                <EvidenceBadgeButton key={evId} evId={evId} tone="cobalt" />
                              ))}
                            </div>
                          )}

                          {verifyingId === stk.id && (
                            <form
                              onSubmit={handleVerifyStakeholder}
                              className="mt-3 space-y-2 rounded-lg border border-[#2563EB]/25 bg-white p-3"
                            >
                              <div className="font-mono text-[10px] font-semibold uppercase text-[#2563EB]">
                                Promote to Verified (Requires Real Name &amp; Source Provenance)
                              </div>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input
                                  type="text"
                                  required
                                  value={verifyName}
                                  onChange={(e) => setVerifyName(e.target.value)}
                                  placeholder="Confirmed Full Name"
                                  className="rounded-lg border border-[#D5D2C8] px-2.5 py-1.5 text-xs"
                                />
                                <input
                                  type="text"
                                  required
                                  value={verifySource}
                                  onChange={(e) => setVerifySource(e.target.value)}
                                  placeholder="Source Ref (e.g. Call #2, SEC Filing)"
                                  className="rounded-lg border border-[#D5D2C8] px-2.5 py-1.5 text-xs"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setVerifyingId(null)}
                                  className="rounded-lg border border-[#E5E3DC] px-2.5 py-1 text-[11px] text-[#4B5563]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={busy}
                                  className="rounded-lg bg-[#059669] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#047857]"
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
                    className="mt-4 space-y-2.5 rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3.5"
                  >
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#4B5563]">
                      + Map Buying Committee Stakeholder
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={stkName}
                        onChange={(e) => setStkName(e.target.value)}
                        placeholder="Full name (blank if inferred)"
                        className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={stkTitle}
                        onChange={(e) => setStkTitle(e.target.value)}
                        placeholder="Job Title (e.g. VP Security)"
                        className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={stkRole}
                        onChange={(e) => setStkRole(e.target.value as StakeholderRole)}
                        className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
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
                        className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="inferred">Inferred (Unverified)</option>
                        <option value="verified">Verified (Requires SourceRef)</option>
                      </select>
                      <select
                        value={stkStance}
                        onChange={(e) => setStkStance(e.target.value as StakeholderStance)}
                        className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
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
                        className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={stkNotes}
                        onChange={(e) => setStkNotes(e.target.value)}
                        placeholder="Decision priorities or discovery notes..."
                        className="flex-1 rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add to Graph
                      </button>
                    </div>
                  </form>
                </div>

                {/* Longitudinal Scraping History & Claim Audit (Operator / Advanced) */}
                {uxLayer !== 'executive' && (
                  <div className="exec-card rounded-2xl p-5 space-y-4">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                        Longitudinal Signal Runs ({selectedAccount.scrapingRuns.length})
                      </h3>
                      <div className="mt-2 space-y-2">
                        {selectedAccount.scrapingRuns.slice(0, 5).map((run) => (
                          <div
                            key={run.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#ECEAE3] bg-[#FAF9F6] px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-medium text-[#111318]">{run.summary}</span>
                              <div className="font-mono text-[10px] text-[#6B7280]">
                                {run.source} · +{run.signalsAdded} signal(s)
                                {run.criticScore ? ` · Critic ${run.criticScore}/100` : ''}
                              </div>
                            </div>
                            <span className="font-mono text-[10px] text-[#6B7280]">
                              {run.runAt.slice(0, 10)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {uxLayer === 'advanced' && (
                      <form onSubmit={handleAuditClaim} className="space-y-2 border-t border-[#ECEAE3] pt-3">
                        <div className="font-mono text-[10px] font-semibold uppercase text-[#2563EB]">
                          Adversarial Account Claim Gate (Test Grounding Against Scoped Evidence)
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={auditClaimText}
                            onChange={(e) => setAuditClaimText(e.target.value)}
                            placeholder="Paste an outbound claim (e.g. 'Guaranteed 400% instant ROI [EV-FAKE-99]')..."
                            className="flex-1 rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Audit Claim
                          </button>
                        </div>
                        {auditClaimResult && (
                          <div
                            className={`rounded-lg border p-2.5 text-xs ${
                              auditClaimResult.accepted
                                ? 'border-[#059669]/35 bg-[#ECFDF5] text-[#065F46]'
                                : 'border-[#DC2626]/35 bg-[#FEF2F2] text-[#991B1B]'
                            }`}
                          >
                            <div className="font-mono text-[10px] font-bold uppercase">
                              {auditClaimResult.classification.replace(/_/g, ' ')}
                            </div>
                            <ul className="mt-1 list-disc pl-4 text-[11px]">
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
                  </div>
                )}
              </div>

              {/* Right 5 cols: Deal Risk Score + Buying Signals + Pain Hypotheses */}
              <div className="space-y-5 lg:col-span-5">
                <div className="exec-card rounded-2xl p-5">
                  <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-3">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-[#EA580C]" />
                      <h2 className="text-sm font-semibold text-[#111318]">Deal Risk Engine</h2>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase ${
                        selectedAccount.dealRisk.band === 'critical'
                          ? 'bg-[#FEF2F2] text-[#DC2626]'
                          : selectedAccount.dealRisk.band === 'elevated'
                            ? 'bg-[#FFF7ED] text-[#EA580C]'
                            : selectedAccount.dealRisk.band === 'moderate'
                              ? 'bg-[#FFFBEB] text-[#D97706]'
                              : 'bg-[#ECFDF5] text-[#059669]'
                      }`}
                    >
                      {selectedAccount.dealRisk.score}/100 · {selectedAccount.dealRisk.band}
                    </span>
                  </div>

                  {/* Risk bar */}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#ECEAE3]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        selectedAccount.dealRisk.score >= 70
                          ? 'bg-[#DC2626]'
                          : selectedAccount.dealRisk.score >= 48
                            ? 'bg-[#EA580C]'
                            : selectedAccount.dealRisk.score >= 28
                              ? 'bg-[#D97706]'
                              : 'bg-[#059669]'
                      }`}
                      style={{ width: `${selectedAccount.dealRisk.score}%` }}
                    />
                  </div>

                  <div className="mt-3.5 space-y-2.5">
                    {selectedAccount.dealRisk.flags.length === 0 ? (
                      <div className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
                        Zero critical deal risk flags detected across stakeholders, freshness, and ROI validation.
                      </div>
                    ) : (
                      selectedAccount.dealRisk.flags.map((flag) => (
                        <div
                          key={flag.id}
                          className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111318]">{flag.title}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] uppercase font-bold ${
                                flag.severity === 'high'
                                  ? 'bg-[#FEE2E2] text-[#DC2626]'
                                  : flag.severity === 'medium'
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : 'bg-[#E5E7EB] text-[#4B5563]'
                              }`}
                            >
                              {flag.severity}
                            </span>
                          </div>
                          <p className="mt-1 text-[11.5px] text-[#4B5563]">{flag.detail}</p>
                          <div className="mt-1.5 text-[11px] font-medium text-[#2563EB]">
                            Mitigation: {flag.mitigation}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Verified Buying Signals */}
                <div className="exec-card rounded-2xl p-5">
                  <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-2.5">
                    <h3 className="text-sm font-semibold text-[#111318]">
                      Verified Buying Signals ({selectedAccount.buyingSignals.length})
                    </h3>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRefreshSignals()}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:bg-white"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Re-verify
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {selectedAccount.buyingSignals.map((sig) => (
                      <div
                        key={sig.id}
                        className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-semibold uppercase text-[#2563EB]">
                            {sig.category.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[#6B7280]">
                            {sig.observedAt.slice(0, 10)} · {sig.confidence}% conf
                          </span>
                        </div>
                        <p className="mt-1.5 text-[#111318]">{sig.signalText}</p>
                        <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-[#6B7280]">
                          <span>Source: {sig.sourceRef}</span>
                          {sig.evidenceId && (
                            <EvidenceBadgeButton evId={sig.evidenceId} tone="emerald" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pain Hypotheses with Unsupported Flagging */}
                <div className="exec-card rounded-2xl p-5">
                  <h3 className="border-b border-[#ECEAE3] pb-2.5 text-sm font-semibold text-[#111318]">
                    Pain Hypotheses ({selectedAccount.painHypotheses.length})
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {selectedAccount.painHypotheses.map((p) => (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-3 text-xs ${
                          p.flaggedUnsupported
                            ? 'border-[#FCD34D] bg-[#FFFBEB]'
                            : 'border-[#D1FAE5] bg-[#FAFFFD]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[9.5px] font-bold uppercase">
                            {p.flaggedUnsupported ? (
                              <span className="text-[#B45309]">UNSUPPORTED HYPOTHESIS</span>
                            ) : (
                              <span className="text-[#059669]">{p.status.replace(/_/g, ' ')}</span>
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
                        <p className="mt-1 font-medium text-[#111318]">{p.hypothesis}</p>
                        {p.flagReason && (
                          <p className="mt-1 text-[11px] text-[#92400E]">{p.flagReason}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: INTERACTIVE EDITABLE CUSTOMER BUSINESS CASE MODELLER       */}
          {/* ================================================================= */}
          {activeTab === 'business_case' && (
            <div className="space-y-5">
              {/* Epistemic Guardrail Disclosure Banner */}
              <div
                className={`rounded-2xl border p-4 ${
                  liveBusinessCase.epistemicAudit.measuredCount === 6
                    ? 'border-[#059669]/35 bg-[#ECFDF5]'
                    : 'border-[#D97706]/35 bg-[#FFFBEB]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        liveBusinessCase.epistemicAudit.measuredCount === 6
                          ? 'text-[#059669]'
                          : 'text-[#D97706]'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-bold text-[#111318]">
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
                      <p className="mt-0.5 text-xs text-[#4B5563]">
                        {liveBusinessCase.epistemicAudit.disclaimer}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !bcDirty}
                    onClick={() => void handleSaveBusinessCase()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8] disabled:opacity-45"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {bcDirty ? 'Save Business Case to Twin' : 'Saved to Twin'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left 5 cols: 6 Editable Inputs with Measured vs Hypothesis Toggles */}
                <div className="exec-card rounded-2xl p-5 space-y-4 lg:col-span-5">
                  <div className="border-b border-[#ECEAE3] pb-3">
                    <h2 className="text-sm font-semibold text-[#111318]">
                      Editable Customer Inputs (Measured vs Hypothesis)
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-[#6B7280]">
                      Toggle every parameter explicitly as customer-measured or seller hypothesis. Scenarios recalculate deterministically in real time.
                    </p>
                  </div>

                  <div className="space-y-3.5">
                    {BUSINESS_CASE_META.map((meta) => {
                      const field = bcDraft[meta.key];
                      const isMeasured = field.basis === 'measured';
                      return (
                        <div
                          key={meta.key}
                          className={`rounded-xl border p-3 ${
                            isMeasured
                              ? 'border-[#A7F3D0] bg-[#FAFFFD]'
                              : 'border-[#FDE68A] bg-[#FFFDF7]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`bc-${meta.key}`}
                              className="text-xs font-semibold text-[#111318]"
                            >
                              {meta.label}
                            </label>
                            <div className="inline-flex rounded-lg border border-[#E5E3DC] bg-white p-0.5 font-mono text-[10px]">
                              <button
                                type="button"
                                onClick={() => updateBcField(meta.key, { basis: 'measured' })}
                                className={`rounded-md px-2 py-0.5 font-semibold transition ${
                                  isMeasured
                                    ? 'bg-[#059669] text-white'
                                    : 'text-[#6B7280] hover:text-[#111318]'
                                }`}
                              >
                                Measured
                              </button>
                              <button
                                type="button"
                                onClick={() => updateBcField(meta.key, { basis: 'hypothesis' })}
                                className={`rounded-md px-2 py-0.5 font-semibold transition ${
                                  !isMeasured
                                    ? 'bg-[#D97706] text-white'
                                    : 'text-[#6B7280] hover:text-[#111318]'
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
                              className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 font-mono text-sm font-semibold text-[#111318] tabular-nums focus:border-[#2563EB] focus:outline-none"
                            />
                            <span className="w-16 shrink-0 font-mono text-[11px] text-[#6B7280]">
                              {meta.unit}
                            </span>
                          </div>
                          <div className="mt-1 text-[10.5px] text-[#6B7280]">{meta.helper}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right 7 cols: Conservative / Base / Upside Deterministic Results */}
                <div className="space-y-5 lg:col-span-7">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {([
                      liveBusinessCase.scenarios.conservative,
                      liveBusinessCase.scenarios.base,
                      liveBusinessCase.scenarios.upside,
                    ] as const).map((sc) => {
                      const isBase = sc.scenario === 'base';
                      return (
                        <div
                          key={sc.scenario}
                          className={`rounded-2xl border p-4 ${
                            isBase
                              ? 'border-[#2563EB] bg-white shadow-md ring-1 ring-[#2563EB]/15'
                              : 'border-[#E5E3DC] bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                sc.scenario === 'conservative'
                                  ? 'bg-[#F3F1EA] text-[#4B5563]'
                                  : isBase
                                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                                    : 'bg-[#ECFDF5] text-[#059669]'
                              }`}
                            >
                              {sc.scenario}
                            </span>
                            <span className="font-mono text-[10px] text-[#6B7280]">
                              {sc.effectiveImprovementPct}% uplift
                            </span>
                          </div>

                          <div className="mt-3">
                            <div className="font-mono text-[10px] uppercase text-[#6B7280]">
                              3-Year NPV (10% WACC)
                            </div>
                            <div
                              className={`mt-0.5 font-mono text-2xl font-bold tabular-nums ${
                                sc.threeYearNpvUsd >= 0 ? 'text-[#111318]' : 'text-[#DC2626]'
                              }`}
                            >
                              {formatUsd(sc.threeYearNpvUsd)}
                            </div>
                          </div>

                          <div className="mt-3 space-y-1.5 border-t border-[#ECEAE3] pt-3 text-xs">
                            <div className="flex justify-between">
                              <span className="text-[#6B7280]">Payback Period</span>
                              <span className="font-mono font-semibold text-[#111318] tabular-nums">
                                {sc.paybackMonths !== null ? `${sc.paybackMonths} mo` : '>60 mo'}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#6B7280]">Steady Annual Benefit</span>
                              <span className="font-mono font-semibold text-[#059669] tabular-nums">
                                {formatUsd(sc.steadyStateAnnualBenefitUsd)}/yr
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#6B7280]">Year-1 Net Value</span>
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  sc.year1NetValueUsd >= 0 ? 'text-[#111318]' : 'text-[#EA580C]'
                                }`}
                              >
                                {formatUsd(sc.year1NetValueUsd)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#6B7280]">3-Yr Net Value</span>
                              <span className="font-mono font-semibold text-[#111318] tabular-nums">
                                {formatUsd(sc.threeYearNetValueUsd)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#6B7280]">Ramp / Impl Cost</span>
                              <span className="font-mono text-[#4B5563] tabular-nums">
                                {sc.effectiveRampMonths}m · {formatUsd(sc.effectiveImplementationCostUsd)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Interactive 36-Month Cumulative Net Cashflow & Payback Curve */}
                  <CumulativeCashflowPaybackChart model={liveBusinessCase} />

                  {/* Unit Economics Card */}
                  <div className="exec-card rounded-2xl p-5">
                    <h3 className="text-sm font-semibold text-[#111318]">
                      Deterministic Unit Economics (Base Case)
                    </h3>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3">
                        <div className="font-mono text-[10px] uppercase text-[#6B7280]">
                          Annual Volume
                        </div>
                        <div className="mt-1 font-mono text-base font-bold text-[#111318] tabular-nums">
                          {liveBusinessCase.unitEconomics.annualVolume.toLocaleString('en-US')}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3">
                        <div className="font-mono text-[10px] uppercase text-[#6B7280]">
                          Cost / Unit Before
                        </div>
                        <div className="mt-1 font-mono text-base font-bold text-[#111318] tabular-nums">
                          ${liveBusinessCase.unitEconomics.costPerUnitBeforeUsd.toFixed(2)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3">
                        <div className="font-mono text-[10px] uppercase text-[#6B7280]">
                          Cost / Unit After
                        </div>
                        <div className="mt-1 font-mono text-base font-bold text-[#2563EB] tabular-nums">
                          ${liveBusinessCase.unitEconomics.costPerUnitAfterBaseUsd.toFixed(2)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3">
                        <div className="font-mono text-[10px] uppercase text-[#6B7280]">
                          Savings / Unit
                        </div>
                        <div className="mt-1 font-mono text-base font-bold text-[#059669] tabular-nums">
                          ${liveBusinessCase.unitEconomics.savingsPerUnitBaseUsd.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 font-mono text-[11px] leading-relaxed text-[#4B5563]">
                      <strong className="text-[#111318]">Formula Audit:</strong>{' '}
                      {liveBusinessCase.formulaDisclosure}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: MEETING PREP BRIEF, DISCOVERY QUESTIONS & BATTLECARDS      */}
          {/* ================================================================= */}
          {activeTab === 'prep' && (
            <div className="space-y-5">
              <div className="exec-card rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                      Executive Meeting Prep Brief
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-[#111318]">
                      {selectedAccount.meetingPrep.headline}
                    </h2>
                  </div>
                </div>
                <div className="mt-3 rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] p-3.5 text-xs text-[#1E3A8A]">
                  <strong className="inline-flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5" />
                    Recommended Next Step:
                  </strong>{' '}
                  {selectedAccount.meetingPrep.recommendedNextStep}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#D1FAE5] bg-[#FAFFFD] p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase text-[#059669]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verified Facts (Safe for Executive Brief)
                    </div>
                    <ul className="mt-2.5 space-y-2 text-xs text-[#111318]">
                      {selectedAccount.meetingPrep.verifiedFacts.map((f, idx) => (
                        <li key={idx} className="leading-relaxed">
                          • {f.text}{' '}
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

                  <div className="rounded-xl border border-[#FDE68A] bg-[#FFFDF7] p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase text-[#B45309]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Open Hypotheses to Validate on Call
                    </div>
                    <ul className="mt-2.5 space-y-2 text-xs text-[#111318]">
                      {selectedAccount.meetingPrep.openHypothesesToValidate.map((h, idx) => (
                        <li key={idx} className="leading-relaxed">
                          • {h}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Discovery Questions */}
                <div className="exec-card rounded-2xl p-5">
                  <h3 className="text-sm font-semibold text-[#111318]">
                    Grounded Discovery Questions
                  </h3>
                  <ol className="mt-3 space-y-2.5 text-xs text-[#374151]">
                    {selectedAccount.meetingPrep.discoveryQuestions.map((q, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 leading-relaxed"
                      >
                        <span className="mr-2 font-mono font-bold text-[#2563EB]">
                          Q{idx + 1}.
                        </span>
                        {q}
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Objection Rebuttals */}
                <div className="exec-card rounded-2xl p-5">
                  <h3 className="text-sm font-semibold text-[#111318]">
                    Objection Intelligence &amp; Grounded Rebuttals
                  </h3>
                  <div className="mt-3 space-y-3">
                    {selectedAccount.objections.map((obj) => (
                      <div
                        key={obj.id}
                        className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#111318]">{obj.objection}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase ${
                              obj.provenanceTag === 'evidence_backed'
                                ? 'bg-[#ECFDF5] text-[#059669]'
                                : 'bg-[#FFFBEB] text-[#D97706]'
                            }`}
                          >
                            {obj.provenanceTag.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="mt-1.5 leading-relaxed text-[#4B5563]">
                          <strong className="text-[#111318]">Rebuttal:</strong> {obj.rebuttal}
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
                </div>
              </div>

              {/* Competitive Battlecards */}
              {selectedAccount.battlecards.length > 0 && (
                <div className="exec-card rounded-2xl p-5">
                  <h3 className="text-sm font-semibold text-[#111318]">
                    Competitive Battlecard &amp; Honest Trade-Offs
                  </h3>
                  <div className="mt-3 space-y-4">
                    {selectedAccount.battlecards.map((bc) => (
                      <div
                        key={bc.id}
                        className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-4 space-y-3"
                      >
                        <div className="font-semibold text-sm text-[#111318]">
                          vs. {bc.competitor}
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                          <div className="rounded-lg border border-[#E5E3DC] bg-white p-3">
                            <div className="font-mono text-[10px] font-semibold uppercase text-[#059669]">
                              Differentiation
                            </div>
                            <ul className="mt-1.5 space-y-1.5 text-xs text-[#374151]">
                              {bc.differentiationPoints.map((dp, i) => (
                                <li key={i}>
                                  • {dp.point}{' '}
                                  <span className="font-mono text-[9.5px] uppercase text-[#6B7280]">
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
                          <div className="rounded-lg border border-[#E5E3DC] bg-white p-3">
                            <div className="font-mono text-[10px] font-semibold uppercase text-[#2563EB]">
                              Discovery Landmines
                            </div>
                            <ul className="mt-1.5 space-y-1.5 text-xs text-[#374151]">
                              {bc.landmines.map((l, i) => (
                                <li key={i}>• {l}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="rounded-lg border border-[#E5E3DC] bg-white p-3">
                            <div className="font-mono text-[10px] font-semibold uppercase text-[#EA580C]">
                              Honest Trade-Offs (Where Competitor Wins)
                            </div>
                            <ul className="mt-1.5 space-y-1.5 text-xs text-[#374151]">
                              {bc.honestTradeoffs.map((t, i) => (
                                <li key={i}>• {t}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 4: INGEST MEETING NOTES & LOG DEAL OUTCOME (LOOP E)           */}
          {/* ================================================================= */}
          {activeTab === 'notes_outcomes' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Ingest Meeting Notes */}
              <div className="exec-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-[#ECEAE3] pb-3">
                  <MessageSquarePlus className="h-4 w-4 text-[#2563EB]" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#111318]">
                      Ingest Discovery / Executive Meeting Notes
                    </h2>
                    <p className="text-[11.5px] text-[#6B7280]">
                      Extracts measured metrics, objections &amp; next steps, refreshes staleness, and writes immutable Episodic Memory.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleIngestMeetingNotes} className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="date"
                      value={meetingDate}
                      onChange={(e) => setMeetingDate(e.target.value)}
                      className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={meetingAttendees}
                      onChange={(e) => setMeetingAttendees(e.target.value)}
                      placeholder="Attendees (comma-separated)"
                      className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={meetingRawNotes}
                    onChange={(e) => setMeetingRawNotes(e.target.value)}
                    placeholder="Paste call notes — e.g. 'CFO confirmed current cost is $680,000/yr across 10,000 monthly workflows. Security concern on SOC-2 data residency. Next step: send conservative model by Friday.'"
                    className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs leading-relaxed focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Ingest &amp; Persist Call Intelligence
                  </button>
                </form>

                {/* Historical Notes */}
                <div className="space-y-2.5 border-t border-[#ECEAE3] pt-3">
                  <div className="font-mono text-[10px] font-semibold uppercase text-[#6B7280]">
                    Recorded Meeting Notes ({selectedAccount.meetingNotes.length})
                  </div>
                  {selectedAccount.meetingNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#6B7280]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {note.meetingDate}
                        </span>
                        <span>{note.recordedBy}</span>
                      </div>
                      <div className="font-medium text-[#111318]">{note.summary}</div>
                      {note.extractedMeasuredInputs.length > 0 && (
                        <div className="text-[11px] text-[#059669]">
                          <strong>Measured cues:</strong> {note.extractedMeasuredInputs.join(' · ')}
                        </div>
                      )}
                      {note.extractedObjections.length > 0 && (
                        <div className="text-[11px] text-[#EA580C]">
                          <strong>Objections surfaced:</strong> {note.extractedObjections.join(' · ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Record Deal Outcome (Loop E Outcome Learning) */}
              <div className="exec-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-[#ECEAE3] pb-3">
                  <Trophy className="h-4 w-4 text-[#EA580C]" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#111318]">
                      Log Deal Outcome (Loop E Learning &amp; Org Memory)
                    </h2>
                    <p className="text-[11.5px] text-[#6B7280]">
                      Records Won / Lost / Stalled outcomes into the measured Outcome Ledger and immutable Episodic Memory for human-reviewed learning.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleRecordOutcome} className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      value={outcomeStatus}
                      onChange={(e) => setOutcomeStatus(e.target.value as DealOutcomeStatus)}
                      className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs font-semibold"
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
                      className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={outcomeExpected}
                    onChange={(e) => setOutcomeExpected(e.target.value)}
                    placeholder="Expected deal milestone / hypothesis"
                    className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={outcomeActual}
                    onChange={(e) => setOutcomeActual(e.target.value)}
                    placeholder="Observed actual deal outcome"
                    className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={outcomeLesson}
                    onChange={(e) => setOutcomeLesson(e.target.value)}
                    placeholder="Win/loss lesson or correction for Organisational Memory (never auto-mutates core policies)"
                    className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] disabled:opacity-50"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    Commit Outcome to Loop E Ledger
                  </button>
                </form>

                {/* Outcome History */}
                <div className="space-y-2.5 border-t border-[#ECEAE3] pt-3">
                  <div className="font-mono text-[10px] font-semibold uppercase text-[#6B7280]">
                    Recorded Deal Outcomes ({selectedAccount.dealOutcomes.length})
                  </div>
                  {selectedAccount.dealOutcomes.length === 0 ? (
                    <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs text-[#6B7280]">
                      No closed or stalled deal outcomes logged yet for this account.
                    </div>
                  ) : (
                    selectedAccount.dealOutcomes.map((dh) => (
                      <div
                        key={dh.id}
                        className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span
                            className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                              dh.status === 'won'
                                ? 'bg-[#ECFDF5] text-[#059669]'
                                : dh.status === 'lost'
                                  ? 'bg-[#FEF2F2] text-[#DC2626]'
                                  : 'bg-[#FFFBEB] text-[#D97706]'
                            }`}
                          >
                            {dh.status}
                          </span>
                          <span className="text-[#6B7280]">{dh.recordedAt.slice(0, 10)}</span>
                        </div>
                        <div className="text-[#111318]">
                          <strong>Actual:</strong> {dh.actualOutcome}
                        </div>
                        {dh.winLossLesson && (
                          <div className="text-[#4B5563]">
                            <strong>Lesson:</strong> {dh.winLossLesson}
                          </div>
                        )}
                        <div className="font-mono text-[10px] text-[#6B7280]">
                          Outcome: {dh.outcomeRecordId}
                          {dh.memoryRecordId ? ` · Memory: ${dh.memoryRecordId}` : ''}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
