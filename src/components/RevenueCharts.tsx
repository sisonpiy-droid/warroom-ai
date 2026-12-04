'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { formatUsd } from '@/lib/agent/exporter';
import type { BuyingPersona, RoiModel, RunResult } from '@/lib/agent/types';
import { runChartEntrance } from '@/lib/gsap';

function formatCompactUsd(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000).toLocaleString('en-US')}K`;
  }
  return `${sign}${formatUsd(abs)}`;
}

/* -------------------------------------------------------------------------- */
/* 1. ROI & Payback Waterfall Chart                                           */
/* -------------------------------------------------------------------------- */

interface RoiPaybackWaterfallChartProps {
  roi: RoiModel;
  runKey: string;
  subtitle?: string;
}

export function RoiPaybackWaterfallChart({
  roi,
  runKey,
  subtitle,
}: RoiPaybackWaterfallChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    return runChartEntrance(containerRef.current);
  }, [runKey]);

  const bars = [
    {
      id: 'acv',
      label: 'Target ACV',
      sub: 'Annual Investment',
      value: roi.dealSizeAcvUsd,
      color: '#5A5852',
      tint: '#EAE6DC',
    },
    {
      id: 'yr1',
      label: 'Year-1 Savings',
      sub: 'Projected Annual Value',
      value: roi.annualSavingsUsd,
      color: '#B84A27',
      tint: '#FAF0EC',
    },
    {
      id: 'npv3',
      label: '3-Year Net Value',
      sub: 'Compounded NPV',
      value: roi.threeYearNpvUsd,
      color: '#2F6B4F',
      tint: '#EEF5F1',
    },
    {
      id: 'inaction',
      label: 'Qtr Delay Cost',
      sub: 'Cost of 90-Day Wait',
      value: roi.quarterlyCostOfInactionUsd,
      color: '#9A6700',
      tint: '#FDF8E8',
    },
  ];

  const maxVal = Math.max(1, ...bars.map((b) => b.value)) * 1.18;
  const chartBottom = 186;
  const chartTop = 26;
  const chartHeight = chartBottom - chartTop;

  const activeBar = bars.find((b) => b.id === hoveredId) ?? null;

  return (
    <div
      ref={containerRef}
      className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] p-5"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-[#EDE9DF] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-[21px] font-normal leading-tight text-[#171614]">
              ROI &amp; Payback Waterfall
            </h3>
            <span className="rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#B84A27] tabular-nums">
              {roi.roiMultiple}x ROI
            </span>
          </div>
          <p className="mt-0.5 text-[12px] text-[#85827A]">
            {subtitle ||
              `${roi.confidenceBand} business case · Payback in ${roi.paybackMonths} months`}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-2.5 py-1 font-mono text-[11px] font-medium text-[#171614] tabular-nums">
            Payback: {roi.paybackMonths} mo
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 460 226"
          className="block w-full min-w-[340px]"
          role="img"
          aria-label="ROI and Payback Waterfall Bar Chart"
        >
          {/* Horizontal gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = chartBottom - frac * chartHeight;
            const tickVal = Math.round(maxVal * frac);
            return (
              <g key={frac}>
                <line
                  x1="54"
                  y1={y}
                  x2="444"
                  y2={y}
                  stroke={frac === 0 ? '#DDD8CC' : '#EDE9DF'}
                  strokeDasharray={frac === 0 ? undefined : '3,3'}
                  strokeWidth="1"
                />
                <text
                  x="46"
                  y={y + 3.5}
                  fill="#85827A"
                  fontSize="9.5"
                  fontFamily="var(--font-ibm-plex-mono), monospace"
                  textAnchor="end"
                >
                  {formatCompactUsd(tickVal)}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {bars.map((bar, idx) => {
            const slotWidth = 94;
            const barWidth = 54;
            const x = 70 + idx * slotWidth;
            const h = Math.max(8, (bar.value / maxVal) * chartHeight);
            const y = chartBottom - h;
            const isHovered = hoveredId === bar.id;

            return (
              <g
                key={bar.id}
                onMouseEnter={() => setHoveredId(bar.id)}
                onMouseLeave={() => setHoveredId(null)}
                className="cursor-pointer"
              >
                {/* Hover highlight column */}
                {isHovered && (
                  <rect
                    x={x - 8}
                    y={chartTop - 6}
                    width={barWidth + 16}
                    height={chartHeight + 10}
                    rx="4"
                    fill={bar.tint}
                    opacity="0.75"
                  />
                )}

                <rect
                  data-gsap-bar
                  x={x}
                  y={y}
                  width={barWidth}
                  height={h}
                  rx="3"
                  fill={bar.color}
                  fillOpacity={hoveredId && !isHovered ? 0.55 : 0.94}
                />

                {/* Dollar Value Label */}
                <text
                  x={x + barWidth / 2}
                  y={y - 7}
                  fill="#171614"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="var(--font-ibm-plex-mono), monospace"
                  textAnchor="middle"
                >
                  {formatCompactUsd(bar.value)}
                </text>

                {/* X-axis label */}
                <text
                  x={x + barWidth / 2}
                  y={chartBottom + 16}
                  fill="#171614"
                  fontSize="10"
                  fontWeight="500"
                  fontFamily="var(--font-source-sans), sans-serif"
                  textAnchor="middle"
                >
                  {bar.label}
                </text>
                <text
                  x={x + barWidth / 2}
                  y={chartBottom + 29}
                  fill="#85827A"
                  fontSize="8.5"
                  fontFamily="var(--font-source-sans), sans-serif"
                  textAnchor="middle"
                >
                  {bar.sub}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Footer Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE9DF] pt-3 text-[12px]">
        <span className="text-[#5A5852]">
          {activeBar ? (
            <>
              <strong className="font-medium text-[#171614]">{activeBar.label}:</strong>{' '}
              <span className="font-mono font-semibold text-[#171614] tabular-nums">
                {formatUsd(activeBar.value)}
              </span>{' '}
              ({activeBar.sub})
            </>
          ) : (
            <>
              Monthly inaction burn:{' '}
              <span className="font-mono font-semibold text-[#9A6700] tabular-nums">
                {formatUsd(roi.monthlyCostOfInactionUsd)}/mo
              </span>
            </>
          )}
        </span>
        <span className="font-mono text-[11px] text-[#85827A] tabular-nums">
          Net 3Y: {formatUsd(roi.threeYearNpvUsd)}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Critic Quality Convergence + Claim Grounding Donut Ring                 */
/* -------------------------------------------------------------------------- */

interface CriticConvergenceAndGroundingCardProps {
  scoreProgression: number[];
  threshold: number;
  verifiedClaims: number;
  totalClaims: number;
  quarantinedV1: number;
  converged: boolean;
  runKey: string;
}

export function CriticConvergenceAndGroundingCard({
  scoreProgression,
  threshold,
  verifiedClaims,
  totalClaims,
  quarantinedV1,
  converged,
  runKey,
}: CriticConvergenceAndGroundingCardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gradId = useId().replace(/:/g, '');
  const [hoveredStep, setHoveredStep] = useState<number | null>(null);

  useEffect(() => {
    return runChartEntrance(containerRef.current);
  }, [runKey]);

  const points = scoreProgression.length > 0 ? scoreProgression : [68, 86, 94];
  const scoreLift =
    points.length > 1 ? points[points.length - 1] - points[0] : 0;

  // SVG layout for line chart
  const padL = 36;
  const padR = 26;
  const padT = 22;
  const padB = 30;
  const w = 320;
  const h = 180;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const coords = points.map((score, i) => {
    const x =
      points.length === 1
        ? padL + innerW / 2
        : padL + (i / (points.length - 1)) * innerW;
    const clamped = Math.max(0, Math.min(100, score));
    const y = padT + (1 - clamped / 100) * innerH;
    return { x, y, score: clamped, label: i === points.length - 1 && points.length > 1 ? `V${i + 1} Final` : `V${i + 1}` };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const thresholdY = padT + (1 - Math.max(0, Math.min(100, threshold)) / 100) * innerH;

  // Donut Ring Math
  const safeTotal = Math.max(1, totalClaims);
  const groundingPct = Math.round((verifiedClaims / safeTotal) * 100);
  const donutR = 40;
  const circumference = 2 * Math.PI * donutR;
  const verifiedOffset = circumference * (1 - groundingPct / 100);

  return (
    <div ref={containerRef} className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-[#EDE9DF] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-[21px] font-normal leading-tight text-[#171614]">
              Critic Convergence &amp; Grounding
            </h3>
            {scoreLift > 0 && (
              <span className="rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#2F6B4F] tabular-nums">
                +{scoreLift} pts lift
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12px] text-[#85827A]">
            Red-Team verification curve vs. ≥{threshold} policy threshold &amp; claim audit ring
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[10.5px] font-medium ${
            converged
              ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
              : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              converged ? 'bg-[#2F6B4F]' : 'bg-[#9A6700]'
            }`}
          />
          {converged ? 'Gate Passed' : 'Bounded Cap'}
        </span>
      </div>

      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
        {/* Left: Convergence Area/Line Chart (7 cols) */}
        <div className="sm:col-span-7">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="block w-full"
            role="img"
            aria-label="Critic Quality Score Convergence Chart"
          >
            <defs>
              <linearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#B84A27" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#B84A27" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal reference ticks */}
            {[0, 50, 100].map((val) => {
              const y = padT + (1 - val / 100) * innerH;
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={w - padR}
                    y2={y}
                    stroke="#EDE9DF"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    fill="#85827A"
                    fontSize="9"
                    fontFamily="var(--font-ibm-plex-mono), monospace"
                    textAnchor="end"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Threshold dashed gate line */}
            <line
              x1={padL}
              y1={thresholdY}
              x2={w - padR}
              y2={thresholdY}
              stroke="#9A6700"
              strokeWidth="1.25"
              strokeDasharray="4,3"
            />
            <rect
              x={padL + 4}
              y={thresholdY - 16}
              width="54"
              height="13"
              rx="2"
              fill="#FDF8E8"
              stroke="#9A6700"
              strokeOpacity="0.35"
            />
            <text
              x={padL + 31}
              y={thresholdY - 7}
              fill="#9A6700"
              fontSize="8"
              fontWeight="600"
              fontFamily="var(--font-ibm-plex-mono), monospace"
              textAnchor="middle"
            >
              Gate {threshold}
            </text>

            {/* Area fill */}
            {areaPath && <path d={areaPath} fill={`url(#area-${gradId})`} />}

            {/* Animated Convergence Line */}
            {coords.length > 1 && (
              <path
                data-gsap-stroke
                d={linePath}
                fill="none"
                stroke="#B84A27"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Nodes */}
            {coords.map((c, idx) => {
              const passed = c.score >= threshold;
              const isHov = hoveredStep === idx;
              return (
                <g
                  key={idx}
                  onMouseEnter={() => setHoveredStep(idx)}
                  onMouseLeave={() => setHoveredStep(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={isHov ? 6.5 : 5}
                    fill="#FFFFFF"
                    stroke={passed ? '#2F6B4F' : '#B84A27'}
                    strokeWidth="2.4"
                  />
                  <text
                    x={c.x}
                    y={c.y - 10}
                    fill="#171614"
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="var(--font-ibm-plex-mono), monospace"
                    textAnchor="middle"
                  >
                    {c.score}
                  </text>
                  <text
                    x={c.x}
                    y={h - 8}
                    fill="#85827A"
                    fontSize="9.5"
                    fontFamily="var(--font-ibm-plex-mono), monospace"
                    textAnchor="middle"
                  >
                    {c.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: Animated Claim Grounding Donut Ring (5 cols) */}
        <div className="flex flex-col items-center justify-center rounded-md border border-[#E5E0D5] bg-[#FCFBF8] px-3 py-4 sm:col-span-5">
          <div className="relative flex items-center justify-center">
            <svg width="108" height="108" viewBox="0 0 108 108" className="-rotate-90">
              <circle
                cx="54"
                cy="54"
                r={donutR}
                fill="none"
                stroke="#E5E0D5"
                strokeWidth="9"
              />
              <circle
                data-gsap-donut
                data-circumference={circumference.toFixed(2)}
                data-target-offset={verifiedOffset.toFixed(2)}
                cx="54"
                cy="54"
                r={donutR}
                fill="none"
                stroke={groundingPct === 100 ? '#2F6B4F' : '#B84A27'}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={verifiedOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-[20px] font-semibold leading-none text-[#171614] tabular-nums">
                {groundingPct}%
              </span>
              <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.08em] text-[#85827A]">
                Verified
              </span>
            </div>
          </div>

          <div className="mt-3 w-full space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[#5A5852]">
                <span className="h-2 w-2 rounded-full bg-[#2F6B4F]" />
                Final Verified
              </span>
              <span className="font-mono font-semibold text-[#171614] tabular-nums">
                {verifiedClaims}/{totalClaims}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[#5A5852]">
                <span className="h-2 w-2 rounded-full bg-[#9A6700]" />
                V1 Quarantined
              </span>
              <span className="font-mono font-semibold text-[#9A6700] tabular-nums">
                {quarantinedV1} healed
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Buying Committee 2×2 Power vs. Interest Quadrant Plot                   */
/* -------------------------------------------------------------------------- */

interface BuyingCommitteeQuadrantChartProps {
  personas: BuyingPersona[];
  runKey: string;
}

const ROLE_STYLES: Record<
  string,
  { color: string; fillSoft: string; short: string; badgeClass: string }
> = {
  Champion: {
    color: '#2F6B4F',
    fillSoft: '#EEF5F1',
    short: 'CH',
    badgeClass: 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]',
  },
  'Economic Buyer': {
    color: '#B84A27',
    fillSoft: '#FAF0EC',
    short: 'EB',
    badgeClass: 'border-[#B84A27]/30 bg-[#FAF0EC] text-[#B84A27]',
  },
  'Technical Blocker': {
    color: '#9A6700',
    fillSoft: '#FDF8E8',
    short: 'TB',
    badgeClass: 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]',
  },
};

export function BuyingCommitteeQuadrantChart({
  personas,
  runKey,
}: BuyingCommitteeQuadrantChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>(
    personas[0]?.role || 'Champion'
  );

  useEffect(() => {
    return runChartEntrance(containerRef.current);
  }, [runKey]);

  const activePersona =
    personas.find((p) => p.role === selectedRole) ?? personas[0] ?? null;

  return (
    <div ref={containerRef} className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-[#EDE9DF] pb-3">
        <div>
          <h3 className="font-serif text-[21px] font-normal leading-tight text-[#171614]">
            Buying Committee Power × Interest
          </h3>
          <p className="mt-0.5 text-[12px] text-[#85827A]">
            Hover or click any stakeholder bubble to inspect win theme &amp; objection risk
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
          2×2 Stakeholder Map
        </span>
      </div>

      <svg
        viewBox="0 0 430 248"
        className="block w-full"
        role="img"
        aria-label="Buying Committee 2x2 Power vs Interest Quadrant Plot"
      >
        {/* Quadrants */}
        <rect x="44" y="14" width="182" height="98" fill="#FDF8E8" stroke="#E5E0D5" />
        <rect x="226" y="14" width="182" height="98" fill="#FAF0EC" stroke="#E5E0D5" />
        <rect x="44" y="112" width="182" height="98" fill="#F5F3EC" stroke="#E5E0D5" />
        <rect x="226" y="112" width="182" height="98" fill="#EEF5F1" stroke="#E5E0D5" />

        {/* Crosshairs */}
        <line x1="226" y1="14" x2="226" y2="210" stroke="#DDD8CC" strokeDasharray="4,3" />
        <line x1="44" y1="112" x2="408" y2="112" stroke="#DDD8CC" strokeDasharray="4,3" />

        {/* Quadrant Labels */}
        <text x="54" y="30" fill="#9A6700" fontSize="8.5" fontWeight="600" fontFamily="var(--font-ibm-plex-mono), monospace">
          KEEP SATISFIED
        </text>
        <text x="236" y="30" fill="#B84A27" fontSize="8.5" fontWeight="600" fontFamily="var(--font-ibm-plex-mono), monospace">
          MANAGE CLOSELY
        </text>
        <text x="54" y="128" fill="#85827A" fontSize="8.5" fontWeight="600" fontFamily="var(--font-ibm-plex-mono), monospace">
          MONITOR
        </text>
        <text x="236" y="128" fill="#2F6B4F" fontSize="8.5" fontWeight="600" fontFamily="var(--font-ibm-plex-mono), monospace">
          KEEP INFORMED
        </text>

        {/* Axis labels */}
        <text
          x="16"
          y="112"
          fill="#85827A"
          fontSize="8.5"
          fontFamily="var(--font-ibm-plex-mono), monospace"
          textAnchor="middle"
          transform="rotate(-90 16 112)"
        >
          POWER / AUTHORITY →
        </text>
        <text
          x="226"
          y="232"
          fill="#85827A"
          fontSize="8.5"
          fontFamily="var(--font-ibm-plex-mono), monospace"
          textAnchor="middle"
        >
          INTEREST / ENGAGEMENT →
        </text>

        {/* Plotted Stakeholder Bubbles */}
        {personas.map((p) => {
          const cx = 44 + (Math.max(10, Math.min(93, p.interestScore)) / 100) * 364;
          const cy = 210 - (Math.max(10, Math.min(93, p.powerScore)) / 100) * 196;
          const style = ROLE_STYLES[p.role] || ROLE_STYLES['Economic Buyer'];
          const isSelected = activePersona?.role === p.role;
          const radius = isSelected ? 18 : 15;

          return (
            <g
              key={p.role}
              data-gsap-bubble
              onMouseEnter={() => setSelectedRole(p.role)}
              onClick={() => setSelectedRole(p.role)}
              className="cursor-pointer"
            >
              {isSelected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius + 6}
                  fill={style.color}
                  fillOpacity="0.14"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="#FFFFFF"
                stroke={style.color}
                strokeWidth={isSelected ? '2.8' : '2'}
              />
              <text
                x={cx}
                y={cy + 3.5}
                fill={style.color}
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--font-ibm-plex-mono), monospace"
                textAnchor="middle"
              >
                {style.short}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend Selector Pills */}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {personas.map((p) => {
          const style = ROLE_STYLES[p.role] || ROLE_STYLES['Economic Buyer'];
          const isSelected = activePersona?.role === p.role;
          return (
            <button
              key={p.role}
              type="button"
              onMouseEnter={() => setSelectedRole(p.role)}
              onClick={() => setSelectedRole(p.role)}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                isSelected
                  ? style.badgeClass
                  : 'border-[#E5E0D5] bg-[#FCFBF8] text-[#5A5852] hover:border-[#CFC8B8]'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: style.color }}
              />
              <span>{p.role}</span>
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                {p.powerScore}/{p.interestScore}
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive Tooltip Inspector Card */}
      {activePersona && (
        <div className="mt-3 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-3.5 text-[12.5px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#171614]">
              {activePersona.title}
            </span>
            <span className="font-mono text-[10.5px] text-[#5A5852] tabular-nums">
              Stance: <strong className="font-medium text-[#171614]">{activePersona.stance}</strong> · Power{' '}
              {activePersona.powerScore} · Interest {activePersona.interestScore}
            </span>
          </div>
          <p className="mt-1.5 text-[#5A5852]">
            <span className="font-medium text-[#171614]">Win Theme:</span> {activePersona.winTheme}
          </p>
          <p className="mt-1 text-[12px] text-[#85827A]">
            <span className="font-medium text-[#9A6700]">Likely Objection:</span> “
            {activePersona.likelyObjection}”
          </p>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Composite Executive RevenueCharts Deck (for Workspace Executive View)   */
/* -------------------------------------------------------------------------- */

export function RevenueCharts({ result }: { result: RunResult }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <RoiPaybackWaterfallChart
        roi={result.strategist.roi}
        runKey={result.runId}
        subtitle={`${result.input.companyName} · ${result.strategist.roi.confidenceBand} business case · Payback in ${result.strategist.roi.paybackMonths} months`}
      />
      <CriticConvergenceAndGroundingCard
        scoreProgression={result.scoreProgression}
        threshold={result.input.criticThreshold}
        verifiedClaims={result.finalCritique.verifiedClaimCount}
        totalClaims={result.finalCritique.totalAuditedClaims}
        quarantinedV1={result.metrics.claimsQuarantinedV1}
        converged={result.converged}
        runKey={result.runId}
      />
    </div>
  );
}
