'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  ArrowRight,
  Building2,
  Calculator,
  Calendar,
  Check,
  Command,
  FileText,
  Link2,
  Lock,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type { AppView } from '@/components/AppSidebar';

interface HomeShowcaseViewProps {
  onNavigate: (view: AppView) => void;
  onOpenPalette: () => void;
  savedDossierCount: number;
}

type WorkflowChapter = 'research' | 'roi' | 'share';

const CHAPTERS: Array<{ id: WorkflowChapter; index: string; label: string }> = [
  { id: 'research', index: '1', label: 'Research account' },
  { id: 'roi', index: '2', label: 'Edit ROI live' },
  { id: 'share', index: '3', label: 'Share CFO link' },
];

const DEFAULT_TEAM_SIZE = 40;
const DEFAULT_HOURS_SAVED = 2.5;
const LOADED_HOURLY_RATE = 75;
const WORKING_WEEKS_PER_YEAR = 48;
const BASE_ANNUAL_PLATFORM_USD = 24_000;
const PER_SEAT_ANNUAL_USD = 450;
const ONE_TIME_ROLLOUT_USD = 15_000;

interface RoiPreviewNumbers {
  annualValueUsd: number;
  annualHoursRecovered: number;
  annualPlatformCostUsd: number;
  year1TotalCostUsd: number;
  year1NetUsd: number;
  year2CumulativeNetUsd: number;
  year3CumulativeNetUsd: number;
  paybackMonths: number | null;
}

function computePreviewRoi(teamSize: number, hoursSavedPerWeek: number): RoiPreviewNumbers {
  const annualHoursRecovered = Math.round(teamSize * hoursSavedPerWeek * WORKING_WEEKS_PER_YEAR);
  const annualValueUsd = annualHoursRecovered * LOADED_HOURLY_RATE;
  const annualPlatformCostUsd = BASE_ANNUAL_PLATFORM_USD + teamSize * PER_SEAT_ANNUAL_USD;
  const year1TotalCostUsd = annualPlatformCostUsd + ONE_TIME_ROLLOUT_USD;

  // 3-month rollout ramp: Month 1 = 25%, Month 2 = 60%, Month 3+ = 100%
  const monthlySteadyValue = annualValueUsd / 12;
  const rampFactors = [0.25, 0.6];
  const year1Gross =
    monthlySteadyValue * (rampFactors[0] + rampFactors[1] + 10);

  const year1NetUsd = Math.round(year1Gross - year1TotalCostUsd);
  const year2Net = Math.round(annualValueUsd - annualPlatformCostUsd);
  const year3Net = Math.round(annualValueUsd - annualPlatformCostUsd);

  const year2CumulativeNetUsd = year1NetUsd + year2Net;
  const year3CumulativeNetUsd = year2CumulativeNetUsd + year3Net;

  // Month-by-month cumulative cashflow with upfront annual subscription payments
  let cumulative = -year1TotalCostUsd;
  let paybackMonths: number | null = null;
  for (let m = 1; m <= 36; m++) {
    if (m === 13 || m === 25) {
      cumulative -= annualPlatformCostUsd;
    }
    const factor = m === 1 ? 0.25 : m === 2 ? 0.6 : 1;
    const monthGain = monthlySteadyValue * factor;
    const prev = cumulative;
    cumulative += monthGain;
    if (cumulative >= 0 && monthGain > 0) {
      const fraction = prev < 0 ? Math.abs(prev) / monthGain : 0;
      paybackMonths = Math.round((m - 1 + fraction) * 10) / 10;
      break;
    }
  }

  return {
    annualValueUsd,
    annualHoursRecovered,
    annualPlatformCostUsd,
    year1TotalCostUsd,
    year1NetUsd,
    year2CumulativeNetUsd,
    year3CumulativeNetUsd,
    paybackMonths,
  };
}

const CHART_SCALE_TIERS = [
  150_000,
  350_000,
  750_000,
  1_250_000,
  2_000_000,
  3_500_000,
  6_000_000,
  10_000_000,
  18_000_000,
  30_000_000,
];

function pickNiceChartCeiling(peakAbsUsd: number): number {
  for (const tier of CHART_SCALE_TIERS) {
    if (peakAbsUsd <= tier * 0.92) return tier;
  }
  return Math.ceil(peakAbsUsd / 5_000_000) * 5_000_000;
}

function formatAxisTick(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `$${Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  return `$${Math.round(value / 1_000)}K`;
}

function formatCompactUsd(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HomeShowcaseView({
  onNavigate,
  onOpenPalette,
  savedDossierCount,
}: HomeShowcaseViewProps) {
  const [activeChapter, setActiveChapter] = useState<WorkflowChapter>('roi');
  const [teamSize, setTeamSize] = useState<number>(DEFAULT_TEAM_SIZE);
  const [hoursSaved, setHoursSaved] = useState<number>(DEFAULT_HOURS_SAVED);

  // Interactive controls inside Chapter 3 (Share CFO link preview)
  const [shareExpiryDays, setShareExpiryDays] = useState<3 | 7 | 14>(7);
  const [buyerCanEdit, setBuyerCanEdit] = useState<boolean>(true);
  const [copiedPreview, setCopiedPreview] = useState<boolean>(false);

  const roi = useMemo(() => computePreviewRoi(teamSize, hoursSaved), [teamSize, hoursSaved]);

  // Smooth GSAP-tweened numeric display state
  const tweenStateRef = useRef({
    annualValueUsd: roi.annualValueUsd,
    year1NetUsd: roi.year1NetUsd,
    year2CumulativeNetUsd: roi.year2CumulativeNetUsd,
    year3CumulativeNetUsd: roi.year3CumulativeNetUsd,
    paybackMonths: roi.paybackMonths ?? 36,
  });

  const [animatedNumbers, setAnimatedNumbers] = useState({
    annualValueUsd: roi.annualValueUsd,
    year1NetUsd: roi.year1NetUsd,
    year2CumulativeNetUsd: roi.year2CumulativeNetUsd,
    year3CumulativeNetUsd: roi.year3CumulativeNetUsd,
    paybackMonths: roi.paybackMonths,
  });

  useEffect(() => {
    const targetPayback = roi.paybackMonths ?? 36;
    if (prefersReducedMotion()) {
      tweenStateRef.current = {
        annualValueUsd: roi.annualValueUsd,
        year1NetUsd: roi.year1NetUsd,
        year2CumulativeNetUsd: roi.year2CumulativeNetUsd,
        year3CumulativeNetUsd: roi.year3CumulativeNetUsd,
        paybackMonths: targetPayback,
      };
      setAnimatedNumbers({
        annualValueUsd: roi.annualValueUsd,
        year1NetUsd: roi.year1NetUsd,
        year2CumulativeNetUsd: roi.year2CumulativeNetUsd,
        year3CumulativeNetUsd: roi.year3CumulativeNetUsd,
        paybackMonths: roi.paybackMonths,
      });
      return;
    }

    const tween = gsap.to(tweenStateRef.current, {
      annualValueUsd: roi.annualValueUsd,
      year1NetUsd: roi.year1NetUsd,
      year2CumulativeNetUsd: roi.year2CumulativeNetUsd,
      year3CumulativeNetUsd: roi.year3CumulativeNetUsd,
      paybackMonths: targetPayback,
      duration: 0.28,
      ease: 'power2.out',
      overwrite: 'auto',
      onUpdate: () => {
        const cur = tweenStateRef.current;
        setAnimatedNumbers({
          annualValueUsd: Math.round(cur.annualValueUsd),
          year1NetUsd: Math.round(cur.year1NetUsd),
          year2CumulativeNetUsd: Math.round(cur.year2CumulativeNetUsd),
          year3CumulativeNetUsd: Math.round(cur.year3CumulativeNetUsd),
          paybackMonths:
            roi.paybackMonths === null ? null : Math.round(cur.paybackMonths * 10) / 10,
        });
      },
    });

    return () => {
      tween.kill();
    };
  }, [
    roi.annualValueUsd,
    roi.year1NetUsd,
    roi.year2CumulativeNetUsd,
    roi.year3CumulativeNetUsd,
    roi.paybackMonths,
  ]);

  // Sliding chapter pill geometry & subtle chapter cross-fade
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<WorkflowChapter, HTMLButtonElement | null>>({
    research: null,
    roi: null,
    share: null,
  });
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const [indicatorReady, setIndicatorReady] = useState(false);
  const stageBodyRef = useRef<HTMLDivElement | null>(null);
  const prevChapterIdxRef = useRef<number>(1);

  useEffect(() => {
    const updateIndicator = (animate: boolean) => {
      const activeBtn = tabRefs.current[activeChapter];
      const indicator = indicatorRef.current;
      if (!activeBtn || !indicator) return;

      const x = activeBtn.offsetLeft;
      const width = activeBtn.offsetWidth;

      if (!animate || prefersReducedMotion()) {
        gsap.set(indicator, { x, width, opacity: 1 });
      } else {
        gsap.to(indicator, {
          x,
          width,
          opacity: 1,
          duration: 0.3,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
      setIndicatorReady(true);
    };

    updateIndicator(indicatorReady);

    const container = tabListRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => updateIndicator(false));
    ro.observe(container);
    return () => ro.disconnect();
  }, [activeChapter, indicatorReady]);

  const handleSelectChapter = (next: WorkflowChapter) => {
    if (next === activeChapter) return;
    const nextIdx = CHAPTERS.findIndex((c) => c.id === next);
    const direction = nextIdx > prevChapterIdxRef.current ? 1 : -1;
    prevChapterIdxRef.current = nextIdx;
    setActiveChapter(next);

    if (!prefersReducedMotion()) {
      window.requestAnimationFrame(() => {
        if (!stageBodyRef.current) return;
        gsap.fromTo(
          stageBodyRef.current,
          { opacity: 0.35, x: direction * 12 },
          { opacity: 1, x: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' }
        );
      });
    }
  };

  const handleCopyPreviewLink = () => {
    const sampleUrl = `https://warroom.app/share/cfo-review-${shareExpiryDays}d`;
    navigator.clipboard?.writeText(sampleUrl).catch(() => {});
    setCopiedPreview(true);
    window.setTimeout(() => setCopiedPreview(false), 1800);
  };

  const teamSliderPct = ((teamSize - 10) / (250 - 10)) * 100;
  const hoursSliderPct = ((hoursSaved - 1) / (10 - 1)) * 100;
  const isModified = teamSize !== DEFAULT_TEAM_SIZE || hoursSaved !== DEFAULT_HOURS_SAVED;

  // Bar heights relative to peak positive/negative magnitude across 3 years
  const chartBars = [
    {
      id: 'y1',
      label: 'Year 1',
      caption: 'Ramp + setup',
      value: animatedNumbers.year1NetUsd,
      fillClass: 'bg-[#D7B3A1]',
    },
    {
      id: 'y2',
      label: 'Year 2',
      caption: 'Full run-rate',
      value: animatedNumbers.year2CumulativeNetUsd,
      fillClass: 'bg-[#C97656]',
    },
    {
      id: 'y3',
      label: 'Year 3',
      caption: '3-year total',
      value: animatedNumbers.year3CumulativeNetUsd,
      fillClass: 'bg-[#B84A27]',
    },
  ];

  const rawPeakAbs = Math.max(
    1,
    Math.abs(roi.year1NetUsd),
    Math.abs(roi.year2CumulativeNetUsd),
    Math.abs(roi.year3CumulativeNetUsd)
  );
  const chartCeiling = pickNiceChartCeiling(rawPeakAbs);

  return (
    <div className="mx-auto max-w-[1120px] pb-12">
      {/* 1. Unhurried Boardroom Editorial Hero */}
      <section className="mx-auto max-w-[780px] pt-4 pb-11 text-center sm:pt-8 sm:pb-14 lg:pt-12 lg:pb-16">
        <div className="editorial-rise inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#85827A]">
          <span className="h-1.5 w-1.5 rounded-[1px] bg-[#B84A27]" aria-hidden="true" />
          <span>Account Research &amp; Buyer ROI</span>
        </div>

        <h1 className="editorial-rise-1 mt-4 font-serif text-[42px] font-normal leading-[1.06] tracking-[-0.02em] text-[#171614] sm:text-[56px] lg:text-[64px]">
          Walk into every executive call with numbers{' '}
          <span className="italic">the CFO can edit.</span>
        </h1>

        <p className="editorial-rise-2 mx-auto mt-5 max-w-[590px] text-[17px] leading-[1.6] text-[#5A5852] sm:text-[18.5px]">
          Research any account in minutes, build an ROI model your buyer can adjust live, and
          share it with one expiring link.
        </p>

        <div className="editorial-rise-3 mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('accounts')}
            className="group inline-flex items-center gap-2 rounded-lg bg-[#B84A27] px-5 py-3 text-[14.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] active:translate-y-[0.5px]"
          >
            <span>Research an account</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('business_case')}
            className="inline-flex items-center gap-2 rounded-lg border border-[#DDD8CC] bg-[#EAE6DC]/80 px-5 py-3 text-[14.5px] font-medium text-[#171614] transition hover:border-[#CFC8B8] hover:bg-[#EAE6DC]"
          >
            <span>Build a business case</span>
          </button>
        </div>

        <div className="editorial-rise-3 mt-4 flex justify-center">
          <button
            type="button"
            onClick={onOpenPalette}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-[#85827A] transition hover:text-[#5A5852]"
          >
            <span>Press</span>
            <kbd className="inline-flex items-center gap-0.5 rounded border border-[#DDD8CC] bg-[#FCFBF8] px-1.5 py-0.5 font-mono text-[10.5px] text-[#5A5852]">
              <Command className="h-2.5 w-2.5" />K
            </kbd>
            <span>to jump anywhere</span>
          </button>
        </div>
      </section>

      {/* 2. Signature Interactive Homescreen Stage ("Live Editable CFO Preview") */}
      <section
        aria-label="Interactive product preview"
        className="editorial-rise-4 overflow-hidden rounded-xl border border-[#E5E0D5] bg-[#FCFBF8] shadow-[0_22px_54px_-34px_rgba(23,22,20,0.22)]"
      >
        {/* Top Stage Bar with 3 Smooth Clickable Workflow Chapters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] bg-[#FCFBF8] px-4 py-3 sm:px-6">
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="Workflow chapters"
            className="relative inline-flex max-w-full items-center overflow-x-auto rounded-lg border border-[#E5E0D5] bg-[#F5F3EC] p-1"
          >
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-md border border-[#E5E0D5] bg-[#FFFFFF] opacity-0 shadow-[0_1px_2px_rgba(23,22,20,0.05)]"
            />
            {CHAPTERS.map((chapter) => {
              const isActive = activeChapter === chapter.id;
              return (
                <button
                  key={chapter.id}
                  ref={(el) => {
                    tabRefs.current[chapter.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectChapter(chapter.id)}
                  className={`relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] transition-colors sm:px-3.5 ${
                    isActive
                      ? `${indicatorReady ? '' : 'border border-[#E5E0D5] bg-[#FFFFFF]'} font-medium text-[#171614]`
                      : 'text-[#5A5852] hover:text-[#171614]'
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-[#B84A27]' : 'text-[#85827A]'
                    }`}
                  >
                    {chapter.index}.
                  </span>
                  <span>{chapter.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-2 font-mono text-[11px] text-[#85827A] sm:inline-flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                activeChapter === 'roi' ? 'bg-[#2F6B4F]' : 'bg-[#B84A27]'
              }`}
              aria-hidden="true"
            />
            <span>
              {activeChapter === 'roi'
                ? 'Interactive calculator'
                : activeChapter === 'research'
                  ? 'Sample account brief'
                  : 'Buyer share preview'}
            </span>
          </div>
        </div>

        {/* Stage Content Body */}
        <div ref={stageBodyRef} className="bg-[#FFFFFF]">
          {/* CHAPTER 2 (DEFAULT): LIVE EDITABLE ROI PREVIEW */}
          {activeChapter === 'roi' && (
            <div role="tabpanel" aria-label="Edit ROI live">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Column: Two Tactile Sliders + Plain Working Assumptions */}
                <div className="flex flex-col justify-between border-b border-[#E5E0D5] bg-[#FCFBF8] p-6 sm:p-8 lg:col-span-5 lg:border-r lg:border-b-0">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-serif text-[26px] font-normal leading-tight text-[#171614]">
                          Adjust buyer assumptions
                        </h2>
                        <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#5A5852]">
                          Move either slider to watch annual value, payback, and 3-year return
                          update together.
                        </p>
                      </div>
                      {isModified && (
                        <button
                          type="button"
                          onClick={() => {
                            setTeamSize(DEFAULT_TEAM_SIZE);
                            setHoursSaved(DEFAULT_HOURS_SAVED);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-2 py-1 text-[11.5px] text-[#5A5852] transition hover:border-[#CFC8B8] hover:text-[#171614]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>

                    <div className="mt-7 space-y-7">
                      {/* Slider 1: Team Size */}
                      <div>
                        <div className="mb-2.5 flex items-baseline justify-between gap-2">
                          <label
                            htmlFor="home-slider-team-size"
                            className="text-[13.5px] font-medium text-[#171614]"
                          >
                            Team size
                          </label>
                          <span className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[13px] font-medium text-[#171614] tabular-nums">
                            {teamSize} people
                          </span>
                        </div>
                        <input
                          id="home-slider-team-size"
                          type="range"
                          min={10}
                          max={250}
                          step={5}
                          value={teamSize}
                          onChange={(e) => setTeamSize(Number(e.target.value))}
                          style={
                            { '--slider-pct': `${teamSliderPct}%` } as React.CSSProperties
                          }
                          className="warm-slider"
                        />
                        <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-[#85827A] tabular-nums">
                          <span>10</span>
                          <span>125</span>
                          <span>250</span>
                        </div>
                      </div>

                      {/* Slider 2: Hours Saved Per Week */}
                      <div>
                        <div className="mb-2.5 flex items-baseline justify-between gap-2">
                          <label
                            htmlFor="home-slider-hours-saved"
                            className="text-[13.5px] font-medium text-[#171614]"
                          >
                            Hours saved per week
                          </label>
                          <span className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[13px] font-medium text-[#171614] tabular-nums">
                            {hoursSaved.toFixed(1)} hrs / person
                          </span>
                        </div>
                        <input
                          id="home-slider-hours-saved"
                          type="range"
                          min={1}
                          max={10}
                          step={0.5}
                          value={hoursSaved}
                          onChange={(e) => setHoursSaved(Number(e.target.value))}
                          style={
                            { '--slider-pct': `${hoursSliderPct}%` } as React.CSSProperties
                          }
                          className="warm-slider"
                        />
                        <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-[#85827A] tabular-nums">
                          <span>1.0 hr</span>
                          <span>5.5 hrs</span>
                          <span>10.0 hrs</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Transparent Math Footnote */}
                  <div className="mt-8 rounded-lg border border-[#E5E0D5] bg-[#F5F3EC]/70 px-4 py-3 text-[12px] text-[#5A5852]">
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span>Loaded hourly rate</span>
                      <span className="font-mono text-[#171614] tabular-nums">
                        ${LOADED_HOURLY_RATE}/hr · {WORKING_WEEKS_PER_YEAR} wks
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span>Year-1 license &amp; rollout</span>
                      <span className="font-mono text-[#171614] tabular-nums">
                        {formatCompactUsd(roi.year1TotalCostUsd)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span>Ongoing annual cost</span>
                      <span className="font-mono text-[#171614] tabular-nums">
                        {formatCompactUsd(roi.annualPlatformCostUsd)}/yr
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Column: Live Tabular KPIs + 3-Year Net Return Bar Chart */}
                <div className="flex flex-col justify-between bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-7">
                  {/* Top KPI Row */}
                  <div className="grid grid-cols-1 gap-5 border-b border-[#EDE9DF] pb-6 sm:grid-cols-3">
                    <div>
                      <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#85827A]">
                        Annual Value
                      </div>
                      <div className="mt-1.5 font-mono text-[26px] font-medium leading-none tracking-[-0.02em] text-[#171614] tabular-nums sm:text-[28px]">
                        {formatCompactUsd(animatedNumbers.annualValueUsd)}
                      </div>
                      <div className="mt-1.5 text-[12px] text-[#85827A] tabular-nums">
                        {roi.annualHoursRecovered.toLocaleString('en-US')} hrs/yr recovered
                      </div>
                    </div>

                    <div>
                      <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#85827A]">
                        Payback Months
                      </div>
                      <div
                        className={`mt-1.5 font-mono text-[26px] font-medium leading-none tracking-[-0.02em] tabular-nums sm:text-[28px] ${
                          animatedNumbers.paybackMonths !== null &&
                          animatedNumbers.paybackMonths <= 12
                            ? 'text-[#B84A27]'
                            : 'text-[#171614]'
                        }`}
                      >
                        {animatedNumbers.paybackMonths !== null
                          ? `${animatedNumbers.paybackMonths.toFixed(1)} mo`
                          : '> 36 mo'}
                      </div>
                      <div className="mt-1.5 text-[12px] text-[#85827A]">
                        Includes 3-month rollout
                      </div>
                    </div>

                    <div>
                      <div className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#85827A]">
                        3-Year Net Return
                      </div>
                      <div
                        className={`mt-1.5 font-mono text-[26px] font-medium leading-none tracking-[-0.02em] tabular-nums sm:text-[28px] ${
                          animatedNumbers.year3CumulativeNetUsd >= 0
                            ? 'text-[#2F6B4F]'
                            : 'text-[#A62B2B]'
                        }`}
                      >
                        {formatCompactUsd(animatedNumbers.year3CumulativeNetUsd)}
                      </div>
                      <div className="mt-1.5 text-[12px] text-[#85827A]">
                        Cumulative after all costs
                      </div>
                    </div>
                  </div>

                  {/* 3-Year Net Return Bar Chart */}
                  <div className="pt-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-[13.5px] font-medium text-[#171614]">
                        3-Year Net Return
                      </h3>
                      <span className="font-mono text-[11px] text-[#85827A]">
                        Cumulative net cashflow
                      </span>
                    </div>

                    <div className="mt-5">
                      {/* Plot area: crisp linear scale with bars resting flush on baseline */}
                      <div className="relative h-[168px] border-b border-[#E5E0D5]">
                        {/* Subtle linear ledger guide lines with quiet right-aligned scale labels */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 flex flex-col justify-between"
                        >
                          <div className="relative border-t border-dashed border-[#EDE9DF]">
                            <span className="absolute -top-2.5 right-0 bg-[#FFFFFF] pl-2 font-mono text-[10px] text-[#85827A] tabular-nums">
                              {formatAxisTick(chartCeiling)}
                            </span>
                          </div>
                          <div className="relative border-t border-dashed border-[#EDE9DF]">
                            <span className="absolute -top-2.5 right-0 bg-[#FFFFFF] pl-2 font-mono text-[10px] text-[#85827A] tabular-nums">
                              {formatAxisTick(chartCeiling / 2)}
                            </span>
                          </div>
                          <div className="h-0" />
                        </div>

                        <div className="relative z-10 grid h-full grid-cols-3 items-end gap-4 pr-11 sm:gap-7 sm:pr-14">
                          {chartBars.map((bar) => {
                            const isNegative = bar.value < 0;
                            const barPx = Math.max(
                              10,
                              Math.min(
                                134,
                                Math.round((Math.abs(bar.value) / chartCeiling) * 134)
                              )
                            );
                            return (
                              <div
                                key={bar.id}
                                className="flex h-full flex-col items-center justify-end"
                              >
                                <span
                                  className={`mb-1.5 rounded bg-[#FFFFFF]/90 px-1 font-mono text-[12px] font-medium tabular-nums sm:text-[13px] ${
                                    isNegative ? 'text-[#A62B2B]' : 'text-[#171614]'
                                  }`}
                                >
                                  {formatCompactUsd(bar.value)}
                                </span>
                                <div
                                  style={{ height: `${barPx}px` }}
                                  className={`w-full max-w-[112px] rounded-t-md transition-[height,background-color] duration-200 ease-out ${
                                    isNegative
                                      ? 'border border-b-0 border-[#A62B2B]/30 bg-[#FDF2F2]'
                                      : bar.fillClass
                                  }`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Clean bottom X-axis labels */}
                      <div className="mt-2.5 grid grid-cols-3 gap-4 pr-11 text-center sm:gap-7 sm:pr-14">
                        {chartBars.map((bar) => (
                          <div key={`${bar.id}-axis`}>
                            <div className="text-[12.5px] font-medium text-[#171614]">
                              {bar.label}
                            </div>
                            <div className="text-[11px] text-[#85827A]">{bar.caption}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Explicit Preview Label + Direct Lab CTA */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D5] bg-[#FAF8F3] px-5 py-3.5 sm:px-6">
                <p className="text-[12.5px] text-[#5A5852]">
                  Interactive preview — open Business Case Lab to save with real buyer
                  assumptions &amp; generate an expiring share link
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('business_case')}
                  className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-[#B84A27] transition hover:text-[#9B3B1D]"
                >
                  <span>Open Business Case Lab</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* CHAPTER 1: RESEARCH ACCOUNT PREVIEW */}
          {activeChapter === 'research' && (
            <div role="tabpanel" aria-label="Research account">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left: Observed Account Signals */}
                <div className="border-b border-[#E5E0D5] bg-[#FCFBF8] p-6 sm:p-8 lg:col-span-6 lg:border-r lg:border-b-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#85827A]">
                        Sample Account Brief
                      </div>
                      <h2 className="mt-1 font-serif text-[26px] font-normal text-[#171614]">
                        Northstar Logistics
                      </h2>
                    </div>
                    <span className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#5A5852]">
                      northstar.example
                    </span>
                  </div>

                  <p className="mt-2 text-[13.5px] leading-[1.55] text-[#5A5852]">
                    Every claim stays tied to a public page or gets marked as an open question to
                    check on the call.
                  </p>

                  <div className="mt-5 space-y-3">
                    <div className="rounded-lg border border-[#E5E0D5] bg-[#FFFFFF] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12.5px] font-medium text-[#171614]">
                          Hiring &amp; team load
                        </span>
                        <span className="rounded-full border border-[#2F6B4F]/25 bg-[#EEF5F1] px-2 py-0.5 font-mono text-[10px] text-[#2F6B4F]">
                          Verified · Careers page
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-[1.5] text-[#5A5852]">
                        Seven open roles across regional freight billing and invoice reconciliation.
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#E5E0D5] bg-[#FFFFFF] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12.5px] font-medium text-[#171614]">
                          Executive priority
                        </span>
                        <span className="rounded-full border border-[#2F6B4F]/25 bg-[#EEF5F1] px-2 py-0.5 font-mono text-[10px] text-[#2F6B4F]">
                          Verified · Annual letter
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-[1.5] text-[#5A5852]">
                        Leadership cited shorter billing cycles and tighter operating margins for
                        the fiscal year.
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#E5E0D5] bg-[#FFFFFF] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12.5px] font-medium text-[#171614]">
                          Discovery question
                        </span>
                        <span className="rounded-full border border-[#E5E0D5] bg-[#F5F3EC] px-2 py-0.5 font-mono text-[10px] text-[#5A5852]">
                          To confirm on call
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-[1.5] text-[#5A5852]">
                        Check whether manual dispatch-to-billing handoffs are the main bottleneck
                        for the regional ops team.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right: Stakeholder Verification Card */}
                <div className="flex flex-col justify-between bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-6">
                  <div>
                    <div className="flex items-baseline justify-between gap-2 border-b border-[#EDE9DF] pb-4">
                      <div>
                        <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#85827A]">
                          Stakeholder Verification
                        </div>
                        <h3 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
                          Buying committee
                        </h3>
                      </div>
                      <span className="font-mono text-[11px] text-[#85827A]">3 roles</span>
                    </div>

                    <div className="divide-y divide-[#EDE9DF]">
                      <div className="py-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[14px] font-medium text-[#171614]">
                              VP of Finance
                            </div>
                            <div className="text-[12px] text-[#85827A]">Economic buyer</div>
                          </div>
                          <span className="rounded-full border border-[#2F6B4F]/25 bg-[#EEF5F1] px-2.5 py-0.5 font-mono text-[10.5px] text-[#2F6B4F]">
                            Confirmed
                          </span>
                        </div>
                        <p className="mt-2 text-[13px] leading-[1.5] text-[#5A5852]">
                          Focused on payback within two quarters and clear, editable cost baselines.
                        </p>
                      </div>

                      <div className="py-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[14px] font-medium text-[#171614]">
                              Director of Revenue Operations
                            </div>
                            <div className="text-[12px] text-[#85827A]">Champion</div>
                          </div>
                          <span className="rounded-full border border-[#2F6B4F]/25 bg-[#EEF5F1] px-2.5 py-0.5 font-mono text-[10.5px] text-[#2F6B4F]">
                            Confirmed
                          </span>
                        </div>
                        <p className="mt-2 text-[13px] leading-[1.5] text-[#5A5852]">
                          Owns weekly reconciliation reporting and prepares leadership call briefs.
                        </p>
                      </div>

                      <div className="py-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[14px] font-medium text-[#171614]">
                              Head of Security &amp; IT
                            </div>
                            <div className="text-[12px] text-[#85827A]">Technical reviewer</div>
                          </div>
                          <span className="rounded-full border border-[#E5E0D5] bg-[#F5F3EC] px-2.5 py-0.5 font-mono text-[10.5px] text-[#5A5852]">
                            Needs verification
                          </span>
                        </div>
                        <p className="mt-2 text-[13px] leading-[1.5] text-[#5A5852]">
                          Will review read-only CRM permissions and data handling before rollout.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 rounded-lg border border-[#EDE9DF] bg-[#FCFBF8] px-4 py-3 text-[12px] text-[#5A5852]">
                    Your real workspace starts empty until you add a company URL of your own.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D5] bg-[#FAF8F3] px-5 py-3.5 sm:px-6">
                <p className="text-[12.5px] text-[#5A5852]">
                  Illustrative walkthrough — add any real company domain in Accounts to start live
                  research
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('accounts')}
                  className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-[#B84A27] transition hover:text-[#9B3B1D]"
                >
                  <span>Open Accounts</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* CHAPTER 3: SHARE CFO LINK PREVIEW */}
          {activeChapter === 'share' && (
            <div role="tabpanel" aria-label="Share CFO link">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left: Expiring Link Controls Preview */}
                <div className="flex flex-col justify-between border-b border-[#E5E0D5] bg-[#FCFBF8] p-6 sm:p-8 lg:col-span-5 lg:border-r lg:border-b-0">
                  <div>
                    <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#85827A]">
                      Expiring Buyer Link
                    </div>
                    <h2 className="mt-1 font-serif text-[26px] font-normal text-[#171614]">
                      One link, no login required
                    </h2>
                    <p className="mt-2 text-[13.5px] leading-[1.55] text-[#5A5852]">
                      Choose how long the link stays active and whether the buyer can edit their
                      own baseline numbers.
                    </p>

                    {/* Preview Link Field */}
                    <div className="mt-5 flex items-center justify-between gap-2 rounded-lg border border-[#E5E0D5] bg-[#FFFFFF] px-3.5 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#2F6B4F]" />
                        <span className="truncate font-mono text-[12px] text-[#171614]">
                          /share/cfo-review-{shareExpiryDays}d
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyPreviewLink}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E5E0D5] bg-[#F5F3EC] px-2 py-1 text-[11px] font-medium text-[#171614] transition hover:bg-[#EAE6DC]"
                      >
                        {copiedPreview ? (
                          <>
                            <Check className="h-3 w-3 text-[#2F6B4F]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="h-3 w-3 text-[#85827A]" />
                            <span>Copy sample</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Interactive Expiration Chips */}
                    <div className="mt-5">
                      <div className="text-[12.5px] font-medium text-[#171614]">
                        Link expiration
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {([3, 7, 14] as const).map((days) => {
                          const selected = shareExpiryDays === days;
                          return (
                            <button
                              key={days}
                              type="button"
                              onClick={() => setShareExpiryDays(days)}
                              className={`rounded-md border px-2.5 py-1.5 font-mono text-[12px] transition ${
                                selected
                                  ? 'border-[#B84A27] bg-[#FAF0EC] font-medium text-[#B84A27]'
                                  : 'border-[#E5E0D5] bg-[#FFFFFF] text-[#5A5852] hover:border-[#CFC8B8] hover:text-[#171614]'
                              }`}
                            >
                              {days} days
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Interactive Buyer Permission Toggle */}
                    <label className="mt-5 flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#E5E0D5] bg-[#FFFFFF] p-3.5 text-[13px] text-[#171614]">
                      <input
                        type="checkbox"
                        checked={buyerCanEdit}
                        onChange={(e) => setBuyerCanEdit(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded accent-[#B84A27]"
                      />
                      <span>
                        <span className="block font-medium">
                          Allow buyer to edit baseline inputs
                        </span>
                        <span className="mt-0.5 block text-[12px] text-[#85827A]">
                          Revisions and comments are logged automatically.
                        </span>
                      </span>
                    </label>
                  </div>

                  <p className="mt-6 text-[12px] text-[#85827A]">
                    Links can be revoked at any time from Business Cases.
                  </p>
                </div>

                {/* Right: What the CFO Sees (Synced with Live Sliders from Chapter 2) */}
                <div className="flex flex-col justify-between bg-[#FFFFFF] p-6 sm:p-8 lg:col-span-7">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#85827A]">
                        What your buyer sees
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectChapter('roi')}
                        className="inline-flex items-center gap-1.5 text-[12px] text-[#5A5852] transition hover:text-[#B84A27]"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>Adjust sliders in step 2</span>
                      </button>
                    </div>

                    <div className="rounded-xl border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3.5">
                        <div>
                          <div className="font-serif text-[21px] font-normal text-[#171614]">
                            Shared ROI Review
                          </div>
                          <div className="font-mono text-[11px] text-[#85827A]">
                            Expires in {shareExpiryDays} days
                          </div>
                        </div>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] ${
                            buyerCanEdit
                              ? 'border-[#2F6B4F]/25 bg-[#EEF5F1] text-[#2F6B4F]'
                              : 'border-[#E5E0D5] bg-[#EAE6DC] text-[#5A5852]'
                          }`}
                        >
                          {buyerCanEdit ? 'Editable by buyer' : 'View-only link'}
                        </span>
                      </div>

                      {/* Carried-over numbers from Chapter 2 */}
                      <div className="mt-4 grid grid-cols-3 gap-3 border-b border-[#EDE9DF] pb-4">
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                            Annual Value
                          </div>
                          <div className="mt-1 font-mono text-[18px] font-medium text-[#171614] tabular-nums">
                            {formatCompactUsd(roi.annualValueUsd)}
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                            Payback
                          </div>
                          <div className="mt-1 font-mono text-[18px] font-medium text-[#B84A27] tabular-nums">
                            {roi.paybackMonths !== null
                              ? `${roi.paybackMonths.toFixed(1)} mo`
                              : '> 36 mo'}
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                            3-Year Net
                          </div>
                          <div
                            className={`mt-1 font-mono text-[18px] font-medium tabular-nums ${
                              roi.year3CumulativeNetUsd >= 0
                                ? 'text-[#2F6B4F]'
                                : 'text-[#A62B2B]'
                            }`}
                          >
                            {formatCompactUsd(roi.year3CumulativeNetUsd)}
                          </div>
                        </div>
                      </div>

                      {/* Shared Assumptions Row */}
                      <div className="mt-4 space-y-2 text-[12.5px]">
                        <div className="flex items-center justify-between rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-3 py-2">
                          <span className="text-[#5A5852]">Team size</span>
                          <span className="flex items-center gap-2 font-mono text-[#171614] tabular-nums">
                            <span>{teamSize} people</span>
                            <span className="rounded bg-[#F5F3EC] px-1.5 py-0.5 text-[10px] text-[#85827A]">
                              {buyerCanEdit ? 'Editable' : 'Locked'}
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-3 py-2">
                          <span className="text-[#5A5852]">Hours saved / week</span>
                          <span className="flex items-center gap-2 font-mono text-[#171614] tabular-nums">
                            <span>{hoursSaved.toFixed(1)} hrs</span>
                            <span className="rounded bg-[#F5F3EC] px-1.5 py-0.5 text-[10px] text-[#85827A]">
                              {buyerCanEdit ? 'Editable' : 'Locked'}
                            </span>
                          </span>
                        </div>
                      </div>

                      {/* Sample Buyer Note */}
                      <div className="mt-4 rounded-md border border-[#EDE9DF] bg-[#FFFFFF] px-3.5 py-2.5 text-[12px] text-[#5A5852]">
                        <span className="font-medium text-[#171614]">Buyer note preview: </span>
                        &quot;Let&apos;s keep the 3-month ramp and review headcount on Thursday.&quot;
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D5] bg-[#FAF8F3] px-5 py-3.5 sm:px-6">
                <p className="text-[12.5px] text-[#5A5852]">
                  Interactive preview — issue signed, expiring share links for any saved account in
                  Business Case Lab
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('business_case')}
                  className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-[#B84A27] transition hover:text-[#9B3B1D]"
                >
                  <span>Create a share link</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Zero-Anxiety "Where to Begin" Strip */}
      <section aria-labelledby="where-to-begin-heading" className="mt-14 sm:mt-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="where-to-begin-heading"
              className="font-serif text-[28px] font-normal leading-tight text-[#171614] sm:text-[32px]"
            >
              Where to begin
            </h2>
            <p className="mt-1 text-[14.5px] text-[#5A5852]">
              Pick the step closest to your next conversation.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate('accounts')}
            className="lift-card group flex flex-col justify-between rounded-xl border border-[#E5E0D5] bg-[#FCFBF8] p-6 text-left"
          >
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E0D5] bg-[#F5F3EC] text-[#B84A27]">
                <Building2 className="h-4 w-4" />
              </div>
              <h3 className="mt-4 font-serif text-[23px] font-normal leading-snug text-[#171614]">
                Research a target account
              </h3>
              <p className="mt-2 text-[13.5px] leading-[1.55] text-[#5A5852]">
                Paste a company website to pull live public signals and map out the buying
                committee.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#B84A27]">
              <span>Open Accounts</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('business_case')}
            className="lift-card group flex flex-col justify-between rounded-xl border border-[#E5E0D5] bg-[#FCFBF8] p-6 text-left"
          >
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E0D5] bg-[#F5F3EC] text-[#B84A27]">
                <Calculator className="h-4 w-4" />
              </div>
              <h3 className="mt-4 font-serif text-[23px] font-normal leading-snug text-[#171614]">
                Build an editable CFO case
              </h3>
              <p className="mt-2 text-[13.5px] leading-[1.55] text-[#5A5852]">
                Keep buyer facts separate from estimates, test conservative cases, and send one
                expiring link.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#B84A27]">
              <span>Open Business Cases</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('meetings')}
            className="lift-card group flex flex-col justify-between rounded-xl border border-[#E5E0D5] bg-[#FCFBF8] p-6 text-left"
          >
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E0D5] bg-[#F5F3EC] text-[#B84A27]">
                <Calendar className="h-4 w-4" />
              </div>
              <h3 className="mt-4 font-serif text-[23px] font-normal leading-snug text-[#171614]">
                Prep for your next call
              </h3>
              <p className="mt-2 text-[13.5px] leading-[1.55] text-[#5A5852]">
                Turn upcoming meetings into concise briefs with account context and open questions
                ready.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#B84A27]">
              <span>Open Meetings</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>

        {/* Quiet resume link — only shown when real briefs already exist */}
        {savedDossierCount > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E0D5] bg-[#FCFBF8] px-5 py-3.5">
            <div className="flex items-center gap-2.5 text-[13.5px] text-[#5A5852]">
              <FileText className="h-4 w-4 text-[#85827A]" />
              <span>
                You have{' '}
                <span className="font-medium text-[#171614] tabular-nums">
                  {savedDossierCount}
                </span>{' '}
                saved account {savedDossierCount === 1 ? 'brief' : 'briefs'} ready to revisit.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dossiers')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#B84A27] transition hover:text-[#9B3B1D]"
            >
              <span>View Saved Dossiers</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
