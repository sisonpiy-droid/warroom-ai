'use client';

import React, { useMemo, useState } from 'react';
import type { CfoBusinessCaseReport } from '@/lib/agent/businessCaseLab';
import type { AccountDigitalTwinView } from '@/lib/agent/businessCaseModel';
import type { WinLossDealStatus } from '@/lib/agent/winLossLearning';

function formatUsdCompact(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000).toLocaleString('en-US')}K`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

function formatUsdExact(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

type ValueMetricMode = 'annual_net' | 'three_year_net' | 'three_year_npv';

interface TierPoint {
  id: 'conservative' | 'base' | 'upside' | 'boardroom';
  label: string;
  subtitle: string;
  annualNetValueUsd: number;
  threeYearNetValueUsd: number;
  threeYearNpvUsd: number;
  roiMultiple: number | null;
  roiPct: number | null;
  paybackMonths: number | null;
  color: string;
  tint: string;
}

export function CfoValuePaybackChart({
  report,
  title = '4-Tier CFO Net Value & Payback Profile',
}: {
  report: CfoBusinessCaseReport;
  title?: string;
}) {
  const [metric, setMetric] = useState<ValueMetricMode>('annual_net');
  const [selectedTierId, setSelectedTierId] = useState<TierPoint['id']>('base');

  const tiers = useMemo<TierPoint[]>(() => {
    const cons = report.scenarios.conservative;
    const base = report.scenarios.base;
    const aggr = report.scenarios.aggressive;
    const trustedRatio = Math.max(0, Math.min(1, report.epistemicAudit.cfoTrustedSharePct / 100));

    // Steady-state annual net = steady-state gross - annual operating cost
    const consAnnualNet = cons.steadyStateAnnualGrossValueUsd - cons.effectiveAnnualOperatingCostUsd;
    const baseAnnualNet = base.steadyStateAnnualGrossValueUsd - base.effectiveAnnualOperatingCostUsd;
    const aggrAnnualNet = aggr.steadyStateAnnualGrossValueUsd - aggr.effectiveAnnualOperatingCostUsd;

    // Boardroom Verified tier: deterministic epistemic-weighted view of Base Case
    // (scales realized gross value by CFO-trusted provenance share, keeping full costs)
    const boardroomGross3Y = Math.round(base.threeYearGrossValueUsd * trustedRatio);
    const boardroomNet3Y = boardroomGross3Y - base.threeYearTotalCostUsd;
    const boardroomAnnualNet = Math.round(
      base.steadyStateAnnualGrossValueUsd * trustedRatio - base.effectiveAnnualOperatingCostUsd
    );
    const boardroomNpv3Y = Math.round(base.threeYearNpvUsd * trustedRatio);
    const boardroomMultiple =
      base.threeYearTotalCostUsd > 0
        ? Number((boardroomGross3Y / base.threeYearTotalCostUsd).toFixed(2))
        : null;
    const boardroomRoiPct =
      base.threeYearTotalCostUsd > 0
        ? Number(((boardroomNet3Y / base.threeYearTotalCostUsd) * 100).toFixed(1))
        : null;
    const boardroomPayback =
      trustedRatio <= 0 || base.paybackMonths === null
        ? null
        : Number(Math.min(60, base.paybackMonths / trustedRatio).toFixed(1));

    return [
      {
        id: 'conservative',
        label: 'Conservative',
        subtitle: `0.65x · ${cons.effectiveImprovementPct}% impr`,
        annualNetValueUsd: consAnnualNet,
        threeYearNetValueUsd: cons.threeYearNetValueUsd,
        threeYearNpvUsd: cons.threeYearNpvUsd,
        roiMultiple: cons.roiMultiple,
        roiPct: cons.roiPct,
        paybackMonths: cons.paybackMonths,
        color: '#6E695E',
        tint: '#EAE6DC',
      },
      {
        id: 'base',
        label: 'Base Case',
        subtitle: `1.00x · ${base.effectiveImprovementPct}% impr`,
        annualNetValueUsd: baseAnnualNet,
        threeYearNetValueUsd: base.threeYearNetValueUsd,
        threeYearNpvUsd: base.threeYearNpvUsd,
        roiMultiple: base.roiMultiple,
        roiPct: base.roiPct,
        paybackMonths: base.paybackMonths,
        color: '#B84A27',
        tint: '#FAF0EC',
      },
      {
        id: 'upside',
        label: 'Upside',
        subtitle: `1.25x · ${aggr.effectiveImprovementPct}% impr`,
        annualNetValueUsd: aggrAnnualNet,
        threeYearNetValueUsd: aggr.threeYearNetValueUsd,
        threeYearNpvUsd: aggr.threeYearNpvUsd,
        roiMultiple: aggr.roiMultiple,
        roiPct: aggr.roiPct,
        paybackMonths: aggr.paybackMonths,
        color: '#2F6B4F',
        tint: '#EEF5F1',
      },
      {
        id: 'boardroom',
        label: 'Boardroom',
        subtitle: `${report.epistemicAudit.cfoTrustedSharePct}% CFO-trusted`,
        annualNetValueUsd: boardroomAnnualNet,
        threeYearNetValueUsd: boardroomNet3Y,
        threeYearNpvUsd: boardroomNpv3Y,
        roiMultiple: boardroomMultiple,
        roiPct: boardroomRoiPct,
        paybackMonths: boardroomPayback,
        color: '#171614',
        tint: '#F5F3EC',
      },
    ];
  }, [report]);

  const getMetricValue = (t: TierPoint): number => {
    if (metric === 'annual_net') return t.annualNetValueUsd;
    if (metric === 'three_year_npv') return t.threeYearNpvUsd;
    return t.threeYearNetValueUsd;
  };

  const selectedTier = tiers.find((t) => t.id === selectedTierId) ?? tiers[1];

  if (report.epistemicAudit.missingCustomerBaseline) {
    return (
      <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
        <div className="border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
            Visual Exhibit · Deterministic CFO Waterfall
          </div>
          <h3 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">{title}</h3>
        </div>
        <div className="px-5 py-8 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#85827A]">
            $0 Customer Operating Baseline
          </p>
          <p className="mx-auto mt-2 max-w-lg text-[13px] leading-[1.55] text-[#5A5852]">
            WarRoom AI never plots synthetic savings curves. Supply a customer operating cost or
            monthly employee hours in the schedule below to render live Conservative, Base, Upside,
            and Boardroom Verified net value and payback bars.
          </p>
        </div>
      </section>
    );
  }

  // SVG geometry
  const svgW = 640;
  const svgH = 244;
  const padL = 72;
  const padR = 24;
  const padT = 26;
  const padB = 46;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const vals = tiers.map(getMetricValue);
  const rawMin = Math.min(0, ...vals);
  const rawMax = Math.max(0, ...vals);
  const span = rawMax - rawMin || 1000;
  const yMin = rawMin < 0 ? rawMin - span * 0.14 : 0;
  const yMax = rawMax + span * 0.18;

  const yFor = (v: number) => padT + ((yMax - v) / (yMax - yMin)) * innerH;
  const yZero = yFor(0);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMin + f * (yMax - yMin));
  const slotW = innerW / tiers.length;
  const barW = Math.min(78, slotW * 0.52);

  return (
    <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
            Visual Exhibit · Deterministic 4-Tier CFO Value &amp; Payback
          </div>
          <h3 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">{title}</h3>
        </div>
        <div className="inline-flex rounded-md border border-[#E5E0D5] bg-[#F5F3EC] p-0.5 font-mono text-[10.5px]">
          {(
            [
              { id: 'annual_net', label: 'Annual Net' },
              { id: 'three_year_net', label: '3Y Net Value' },
              { id: 'three_year_npv', label: '3Y NPV' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMetric(opt.id)}
              className={`rounded px-2.5 py-1 transition ${
                metric === opt.id
                  ? 'bg-[#FFFFFF] font-semibold text-[#171614] shadow-sm'
                  : 'text-[#5A5852] hover:text-[#171614]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full min-w-[460px] select-none"
            role="img"
            aria-label={title}
          >
            {/* Horizontal grid lines */}
            {yTicks.map((tick, idx) => {
              const y = yFor(tick);
              const isZero = Math.abs(tick) < (yMax - yMin) * 0.02;
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke={isZero ? '#171614' : '#EDE9DF'}
                    strokeWidth={isZero ? 1.2 : 1}
                    strokeDasharray={isZero ? undefined : '3 3'}
                    opacity={isZero ? 0.45 : 1}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize={10}
                    fill="#85827A"
                    style={{ fontFamily: 'ui-monospace, monospace' }}
                  >
                    {formatUsdCompact(tick)}
                  </text>
                </g>
              );
            })}

            {/* Zero baseline */}
            <line
              x1={padL}
              x2={svgW - padR}
              y1={yZero}
              y2={yZero}
              stroke="#171614"
              strokeWidth={1.1}
              opacity={0.4}
            />

            {/* 4-Tier Interactive Bars */}
            {tiers.map((tier, idx) => {
              const val = getMetricValue(tier);
              const cx = padL + slotW * idx + slotW / 2;
              const bx = cx - barW / 2;
              const yVal = yFor(val);
              const barTop = Math.min(yVal, yZero);
              const barH = Math.max(2, Math.abs(yZero - yVal));
              const isSelected = tier.id === selectedTier.id;

              return (
                <g
                  key={tier.id}
                  onMouseEnter={() => setSelectedTierId(tier.id)}
                  onClick={() => setSelectedTierId(tier.id)}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <rect
                      x={cx - slotW * 0.44}
                      y={padT - 8}
                      width={slotW * 0.88}
                      height={innerH + 14}
                      rx={4}
                      fill={tier.tint}
                      opacity={0.65}
                    />
                  )}
                  <rect
                    x={bx}
                    y={barTop}
                    width={barW}
                    height={barH}
                    rx={3}
                    fill={val < 0 ? '#A62B2B' : tier.color}
                    opacity={isSelected ? 1 : 0.82}
                  />
                  <text
                    x={cx}
                    y={val >= 0 ? barTop - 7 : barTop + barH + 13}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={600}
                    fill={val < 0 ? '#A62B2B' : '#171614'}
                    style={{ fontFamily: 'ui-monospace, monospace' }}
                  >
                    {formatUsdCompact(val)}
                  </text>
                  <text
                    x={cx}
                    y={svgH - 22}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={isSelected ? 600 : 500}
                    fill={isSelected ? '#171614' : '#5A5852'}
                  >
                    {tier.label}
                  </text>
                  <text
                    x={cx}
                    y={svgH - 8}
                    textAnchor="middle"
                    fontSize={9.5}
                    fill="#85827A"
                    style={{ fontFamily: 'ui-monospace, monospace' }}
                  >
                    {tier.subtitle}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Interactive Detail Strip + Payback Horizon Track */}
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#EDE9DF] pt-3.5 sm:grid-cols-4">
          <div className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-3 py-2">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#85827A]">
              Selected Tier
            </div>
            <div className="mt-0.5 text-[13px] font-semibold text-[#171614]">
              {selectedTier.label}
            </div>
            <div className="font-mono text-[10px] text-[#85827A]">{selectedTier.subtitle}</div>
          </div>

          <div className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-3 py-2">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#85827A]">
              Annual / 3Y Net Value
            </div>
            <div className="mt-0.5 font-mono text-[13px] font-semibold text-[#171614] tabular-nums">
              {formatUsdExact(selectedTier.annualNetValueUsd)}/yr
            </div>
            <div className="font-mono text-[10px] text-[#5A5852] tabular-nums">
              3Y Net: {formatUsdExact(selectedTier.threeYearNetValueUsd)}
            </div>
          </div>

          <div className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-3 py-2">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#85827A]">
              3-Year ROI Multiple
            </div>
            <div className="mt-0.5 font-mono text-[13px] font-semibold text-[#2F6B4F] tabular-nums">
              {selectedTier.roiMultiple !== null ? `${selectedTier.roiMultiple}x` : 'N/A'}
            </div>
            <div className="font-mono text-[10px] text-[#5A5852] tabular-nums">
              {selectedTier.roiPct !== null ? `${selectedTier.roiPct}% net ROI` : 'Cost = $0'}
            </div>
          </div>

          <div className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-3 py-2">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#85827A]">
              Payback Horizon (36m Scale)
            </div>
            <div className="mt-0.5 font-mono text-[13px] font-semibold text-[#B84A27] tabular-nums">
              {selectedTier.paybackMonths !== null ? `${selectedTier.paybackMonths} mo` : '>60 mo / N/A'}
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EAE6DC]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width:
                    selectedTier.paybackMonths !== null
                      ? `${Math.min(100, Math.max(4, (selectedTier.paybackMonths / 36) * 100))}%`
                      : '0%',
                  backgroundColor:
                    selectedTier.paybackMonths !== null && selectedTier.paybackMonths <= 15
                      ? '#2F6B4F'
                      : '#B84A27',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function WinLossAccountReadinessChart({
  winLossBreakdown,
  accounts,
  title = 'Win-Loss & Account Readiness Breakdown',
}: {
  winLossBreakdown?: Record<WinLossDealStatus, number> | null;
  accounts?: AccountDigitalTwinView[];
  title?: string;
}) {
  const hasWinLoss =
    Boolean(winLossBreakdown) &&
    Object.values(winLossBreakdown ?? {}).reduce((a, b) => a + b, 0) > 0;
  const hasAccounts = Array.isArray(accounts) && accounts.length > 0;

  const [mode, setMode] = useState<'winloss' | 'readiness'>(
    hasWinLoss ? 'winloss' : 'readiness'
  );
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const effectiveMode = mode === 'winloss' && !hasWinLoss && hasAccounts ? 'readiness' : mode;

  const rows = useMemo(() => {
    if (effectiveMode === 'winloss' && winLossBreakdown) {
      const total = Object.values(winLossBreakdown).reduce((a, b) => a + b, 0);
      return [
        { key: 'won', label: 'Closed Won', count: winLossBreakdown.won, color: '#2F6B4F', total },
        { key: 'lost', label: 'Closed Lost', count: winLossBreakdown.lost, color: '#A62B2B', total },
        {
          key: 'no_decision',
          label: 'No Decision',
          count: winLossBreakdown.no_decision,
          color: '#9A6700',
          total,
        },
        { key: 'stalled', label: 'Stalled', count: winLossBreakdown.stalled, color: '#6E695E', total },
      ];
    }

    const list = accounts ?? [];
    const total = list.length;
    const low = list.filter((a) => a.dealRisk.band === 'low').length;
    const moderate = list.filter((a) => a.dealRisk.band === 'moderate').length;
    const elevated = list.filter((a) => a.dealRisk.band === 'elevated').length;
    const critical = list.filter((a) => a.dealRisk.band === 'critical').length;
    return [
      { key: 'low', label: 'Low Risk (Ready)', count: low, color: '#2F6B4F', total },
      { key: 'moderate', label: 'Moderate Risk', count: moderate, color: '#5A5852', total },
      { key: 'elevated', label: 'Elevated Risk', count: elevated, color: '#9A6700', total },
      { key: 'critical', label: 'Critical Risk', count: critical, color: '#A62B2B', total },
    ];
  }, [effectiveMode, winLossBreakdown, accounts]);

  const totalCount = rows[0]?.total ?? 0;

  return (
    <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-3.5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
            Empirical Portfolio Telemetry · Zero Fabricated Counts
          </div>
          <h3 className="mt-0.5 font-serif text-[20px] font-normal text-[#171614]">{title}</h3>
        </div>
        {hasWinLoss && hasAccounts && (
          <div className="inline-flex rounded-md border border-[#E5E0D5] bg-[#F5F3EC] p-0.5 font-mono text-[10.5px]">
            <button
              type="button"
              onClick={() => setMode('winloss')}
              className={`rounded px-2.5 py-1 transition ${
                effectiveMode === 'winloss'
                  ? 'bg-[#FFFFFF] font-semibold text-[#171614] shadow-sm'
                  : 'text-[#5A5852] hover:text-[#171614]'
              }`}
            >
              Win-Loss ({Object.values(winLossBreakdown ?? {}).reduce((a, b) => a + b, 0)})
            </button>
            <button
              type="button"
              onClick={() => setMode('readiness')}
              className={`rounded px-2.5 py-1 transition ${
                effectiveMode === 'readiness'
                  ? 'bg-[#FFFFFF] font-semibold text-[#171614] shadow-sm'
                  : 'text-[#5A5852] hover:text-[#171614]'
              }`}
            >
              Account Readiness ({accounts?.length ?? 0})
            </button>
          </div>
        )}
      </div>

      {totalCount === 0 ? (
        <div className="px-5 py-7 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#85827A]">
            0 Persisted Records
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-[1.5] text-[#5A5852]">
            No documented deal outcomes or account dossiers logged yet in this organisation. Add a
            real account or log a closed deal outcome to populate empirical distributions.
          </p>
        </div>
      ) : (
        <div className="px-5 py-4">
          <svg
            viewBox="0 0 560 148"
            className="h-auto w-full select-none"
            role="img"
            aria-label={title}
          >
            {rows.map((row, idx) => {
              const y = 12 + idx * 34;
              const pct = totalCount > 0 ? Math.round((row.count / totalCount) * 100) : 0;
              const trackX = 148;
              const trackW = 310;
              const fillW = totalCount > 0 ? Math.max(row.count > 0 ? 6 : 0, (row.count / totalCount) * trackW) : 0;
              const isHover = hoveredKey === row.key;
              return (
                <g
                  key={row.key}
                  onMouseEnter={() => setHoveredKey(row.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className="cursor-default"
                >
                  <text
                    x={0}
                    y={y + 15}
                    fontSize={12}
                    fontWeight={isHover ? 600 : 500}
                    fill={isHover ? '#171614' : '#5A5852'}
                  >
                    {row.label}
                  </text>
                  <rect
                    x={trackX}
                    y={y + 4}
                    width={trackW}
                    height={14}
                    rx={3}
                    fill="#F5F3EC"
                    stroke="#E5E0D5"
                    strokeWidth={0.8}
                  />
                  {fillW > 0 && (
                    <rect
                      x={trackX}
                      y={y + 4}
                      width={fillW}
                      height={14}
                      rx={3}
                      fill={row.color}
                      opacity={isHover ? 1 : 0.88}
                    />
                  )}
                  <text
                    x={trackX + trackW + 12}
                    y={y + 15}
                    fontSize={11.5}
                    fontWeight={600}
                    fill="#171614"
                    style={{ fontFamily: 'ui-monospace, monospace' }}
                  >
                    {row.count} ({pct}%)
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}
