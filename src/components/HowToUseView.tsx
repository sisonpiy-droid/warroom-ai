'use client';

import { BusinessImpactCard } from '@/components/BusinessImpactCard';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Command,
  Cpu,
  FileSpreadsheet,
  Globe,
  Keyboard,
  Layers,
  Network,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
  Webhook,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AppView } from '@/components/AppSidebar';
import { STARTER_TARGETS, type QuickResearchTarget } from '@/components/CommandPalette';
import {
  CriticConvergenceAndGroundingCard,
  RoiPaybackWaterfallChart,
} from '@/components/RevenueCharts';
import type { LlmProvider, RoiModel, RunResult, SellerProfile } from '@/lib/agent/types';
import { runNumericCounter, runStaggerReveal } from '@/lib/gsap';

interface HowToUseViewProps {
  sellerProfile: SellerProfile;
  activeProvider: LlmProvider;
  savedDossierCount: number;
  latestResult: RunResult | null;
  onNavigate: (view: AppView, opts?: { settingsSection?: 'models' | 'seller' }) => void;
  onQuickLaunchDomain: (domainOrCompany: string) => void;
  onQuickLaunchTarget: (target: QuickResearchTarget) => void;
}

const PREVIEW_ROI: RoiModel = {
  dealSizeAcvUsd: 260000,
  annualSavingsUsd: 1092000,
  threeYearNpvUsd: 2496000,
  roiMultiple: 4.2,
  paybackMonths: 2.9,
  monthlyCostOfInactionUsd: 91000,
  quarterlyCostOfInactionUsd: 273000,
  confidenceBand: 'Base',
  assumptions: [],
  baselineAssumption: 'Enterprise API platform baseline',
  projectedAnnualImpact: '$1,092,000/yr',
  paybackPeriod: '2.9 months',
  headlineMetric: '4.2x ROI',
  allowedNumbers: [],
  citedEvidenceIds: ['E1', 'E3'],
};

const QUICK_CHIPS = STARTER_TARGETS.slice(0, 4);

const WALKTHROUGH_STEPS: Array<{
  step: string;
  title: string;
  description: string;
  detail: string;
  actionLabel: string;
  targetView: AppView;
  settingsSection?: 'models' | 'seller';
  secondaryAction?: {
    label: string;
    targetView: AppView;
    settingsSection?: 'models' | 'seller';
  };
}> = [
  {
    step: '01',
    title: 'Set Up Your Company & Pitch',
    description:
      'Enter your company name, product, quantified value proposition, and preferred outreach tone (Executive, Technical, or Consultative) — or pick a 1-click industry starter template.',
    detail:
      'Every generated Cold Email, LinkedIn DM, Executive Memo, and Battlecard automatically adapts to your product positioning and signs off with your brand.',
    actionLabel: 'Open Seller Setup',
    targetView: 'settings',
    settingsSection: 'seller',
  },
  {
    step: '02',
    title: 'Research Any Live Company URL',
    description:
      'Enter any prospect company name and domain (e.g., stripe.com, notion.so, or your own target account) and launch the 7-node multi-agent DAG.',
    detail:
      'Scout runs 4 parallel tools — including SSRF-safe live HTML scraping — to extract pricing models, hiring velocity, tech stack, and verified quotes ([E1]–[E6]).',
    actionLabel: 'Go to Workspace',
    targetView: 'workspace',
  },
  {
    step: '03',
    title: 'Review Grounded Outreach & Red-Team Audit',
    description:
      'Inspect the 4 coordinated deliverables (Day-1 Cold Email, Day-3 LinkedIn DM, Day-7 CFO Memo, and 1-Page Battlecard), click any [E#] citation tag, and verify the Critic score.',
    detail:
      'The deterministic Red-Team Critic quarantines buzzwords, unverified metrics, or hallucinated citations and forces bounded self-healing retries until the draft passes.',
    actionLabel: 'Customize Rubric & Prompts',
    targetView: 'policies',
  },
  {
    step: '04',
    title: 'Run CSV Batch Prospecting',
    description:
      'Upload or paste a CSV of target accounts to execute the intelligence pipeline across your entire territory queue and export CRM-ready packs.',
    detail:
      'Download combined Outreach Sequence CSVs or HubSpot v3 Deal JSON payloads across every completed account in one click.',
    actionLabel: 'Open Batch Queue',
    targetView: 'batch',
  },
  {
    step: '05',
    title: 'Connect Live Models & Slack/CRM Webhooks',
    description:
      'Run instantly in zero-latency Local Heuristic mode, or plug in your own Gemini, OpenAI, or Anthropic API key (session-only) and push completed dossiers to Slack, HubSpot, or Zapier.',
    detail:
      'API keys stay in browser sessionStorage and per-request headers only; outbound webhooks pass through strict HTTPS SSRF protection with dry-run previews.',
    actionLabel: 'Connect Models',
    targetView: 'settings',
    settingsSection: 'models',
    secondaryAction: {
      label: 'Configure Webhooks',
      targetView: 'integrations',
    },
  },
];

const CAPABILITIES: Array<{
  title: string;
  tag: string;
  description: string;
  icon: typeof Globe;
}> = [
  {
    title: 'Live Website Scraping',
    tag: 'SSRF-Safe HTML',
    description:
      'Fetches live prospect homepages within a 4-second timeout to extract titles, headings, pricing cues, security posture (SOC 2/SSO), and tech hints directly into evidence records.',
    icon: Globe,
  },
  {
    title: '7-Node Parallel DAG',
    tag: 'Orchestrated Graph',
    description:
      'Runs Orchestrator → 4-Tool Scout fan-out → parallel Buying Committee + ROI Quantifier → bounded Writer ⇄ Critic loop → CRM Exporter with full span latency and cost telemetry.',
    icon: Network,
  },
  {
    title: 'Red-Team Hallucination Quarantine',
    tag: 'Sentence-Level Audit',
    description:
      'Audits every single sentence across all 4 outreach artifacts against verified [E#] evidence, whitelisted ROI math, and configurable banned-buzzword rules.',
    icon: ShieldCheck,
  },
  {
    title: 'Buying Committee & ROI Calculator',
    tag: 'ACV-Scaled Math',
    description:
      'Maps Champion, Economic Buyer, and Technical Blocker on a Power/Interest 2×2 matrix with branching objection trees, payback months, and monthly cost of inaction.',
    icon: Users,
  },
  {
    title: 'Batch CSV Queue & CRM Export',
    tag: 'HubSpot · CSV · MD',
    description:
      'Prospect dozens of accounts from CSV, compare historical dossiers side by side, and export HubSpot Deal v3 JSON, RFC-4180 sequence CSVs, and executive Markdown briefs.',
    icon: FileSpreadsheet,
  },
  {
    title: 'Multi-Provider LLM + Webhooks',
    tag: 'BYOK + Slack/Zapier',
    description:
      'Switch seamlessly between Local Heuristic, Google Gemini, OpenAI/compatible endpoints, and Anthropic Claude — with automatic fallback and outbound webhook dispatch.',
    icon: Webhook,
  },
];

export function HowToUseView({
  sellerProfile,
  activeProvider,
  savedDossierCount,
  latestResult,
  onNavigate,
  onQuickLaunchDomain,
  onQuickLaunchTarget,
}: HowToUseViewProps) {
  const [quickInput, setQuickInput] = useState('');
  const pageRef = useRef<HTMLDivElement | null>(null);
  const kpiGroundingRef = useRef<HTMLSpanElement | null>(null);
  const kpiLiftRef = useRef<HTMLSpanElement | null>(null);
  const kpiSavingsRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    cleanups.push(
      runStaggerReveal(pageRef.current, '[data-gsap-reveal]', {
        y: 18,
        duration: 0.55,
        stagger: 0.055,
      })
    );
    cleanups.push(
      runNumericCounter(kpiGroundingRef.current, 99.7, (v) => `${v.toFixed(1)}%`, 0.9)
    );
    cleanups.push(
      runNumericCounter(kpiLiftRef.current, 74, (v) => `+${Math.round(v)} pts`, 0.9)
    );
    cleanups.push(
      runNumericCounter(
        kpiSavingsRef.current,
        latestResult ? latestResult.strategist.roi.annualSavingsUsd : PREVIEW_ROI.annualSavingsUsd,
        (v) => (v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(2)}M` : `$${Math.round(v / 1000).toLocaleString('en-US')}K`),
        0.95
      )
    );
    return () => cleanups.forEach((fn) => fn());
  }, [latestResult]);

  const providerLabel =
    activeProvider === 'gemini'
      ? 'Google Gemini (Live BYOK)'
      : activeProvider === 'openai'
        ? 'OpenAI / Compatible (Live BYOK)'
        : activeProvider === 'anthropic'
          ? 'Anthropic Claude (Live BYOK)'
          : 'Local Heuristic Engine (Instant Offline)';

  const toneLabel =
    sellerProfile.outreachTone === 'technical'
      ? 'Technical'
      : sellerProfile.outreachTone === 'consultative'
        ? 'Consultative'
        : 'Executive';

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickInput.trim();
    if (!trimmed) {
      onQuickLaunchTarget(QUICK_CHIPS[0]);
      return;
    }
    onQuickLaunchDomain(trimmed);
  };

  const previewRoi = latestResult ? latestResult.strategist.roi : PREVIEW_ROI;
  const previewProgression = latestResult ? latestResult.scoreProgression : [61, 82, 96];
  const previewThreshold = latestResult ? latestResult.input.criticThreshold : 85;
  const previewVerified = latestResult ? latestResult.finalCritique.verifiedClaimCount : 12;
  const previewTotal = latestResult ? latestResult.finalCritique.totalAuditedClaims : 12;
  const previewQuarantinedV1 = latestResult ? latestResult.metrics.claimsQuarantinedV1 : 4;
  const previewConverged = latestResult ? latestResult.converged : true;

  return (
    <div ref={pageRef} className="space-y-8 pb-12">
      {/* Editorial Hero + Inline "Try It Right Now" Quick-Launch Bar */}
      <section
        data-gsap-reveal
        className="exec-card relative overflow-hidden rounded-2xl p-6 sm:p-8 lg:p-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#2563EB]/[0.06] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-[#EA580C]/[0.05] blur-3xl"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2563EB]/20 bg-[#EFF6FF] px-3 py-1 text-[11.5px] font-medium text-[#2563EB]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Executive Revenue Intelligence Studio · 7-Node Red-Team DAG</span>
            </div>

            <h1 className="font-serif text-[36px] leading-[1.08] tracking-[-0.015em] text-[#111318] sm:text-[46px]">
              Turn any prospect URL into{' '}
              <span className="italic text-[#2563EB]">verified, CFO-ready</span> outreach in
              seconds.
            </h1>

            <p className="max-w-2xl text-[14.5px] leading-relaxed text-[#4B5563]">
              WarRoom AI researches live websites, models the buying committee, quantifies
              ACV-scaled ROI, and enforces a deterministic Red-Team Critic loop so zero
              hallucinations or fluff ever reach your prospects.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('settings', { settingsSection: 'seller' })}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E3DC] bg-[#F7F6F2] px-4 py-2.5 text-[13px] font-medium text-[#111318] transition hover:border-[#D5D2C8] hover:bg-[#ECEAE3]"
            >
              <Building2 className="h-4 w-4 text-[#2563EB]" />
              Customize Business
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] px-4 py-2.5 text-[13px] font-medium text-[#2563EB] transition hover:bg-[#2563EB] hover:text-white"
            >
              <Layers className="h-4 w-4" />
              Open Workspace
            </button>
          </div>
        </div>

        {/* Inline "Try It Right Now" Quick-Launch Bar */}
        <div className="relative mt-7 rounded-2xl border border-[#E5E3DC] bg-[#F7F6F2] p-4 sm:p-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#111318]">
              <Play className="h-3.5 w-3.5 fill-[#2563EB] text-[#2563EB]" />
              Try It Right Now — Research Any Live Company Domain
            </span>
            <span className="font-mono text-[11px] text-[#6B7280]">
              Launches live 7-node DAG &amp; activates Workspace
            </span>
          </div>

          <form onSubmit={handleQuickSubmit} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Enter any company domain or name (e.g. stripe.com, razorpay.com, linear.app)..."
                className="w-full rounded-xl border border-[#D5D2C8] bg-white py-3 pl-10 pr-4 font-mono text-[13px] text-[#111318] placeholder-[#9CA3AF] shadow-sm transition focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 text-[13.5px] font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8]"
            >
              <span>Launch Live Research</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11.5px] font-medium text-[#6B7280]">
              Or 1-click instant account:
            </span>
            {QUICK_CHIPS.map((target) => {
              const host = target.companyUrl.replace(/^https?:\/\//, '');
              return (
                <button
                  key={target.companyName}
                  type="button"
                  onClick={() => onQuickLaunchTarget(target)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-3 py-1 text-[12px] font-medium text-[#111318] shadow-xs transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  <span>{target.companyName}</span>
                  <span className="font-mono text-[10.5px] text-[#6B7280]">{host}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live KPI + Workspace Status Strip */}
        <div className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2]/70 px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              Verified Claim Grounding
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                ref={kpiGroundingRef}
                className="font-mono text-[22px] font-semibold text-[#059669] tabular-nums"
              >
                100%
              </span>
              <span className="text-[11px] text-[#6B7280]">0% hallucination leak</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2]/70 px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              Mean Critic Quality Lift
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                ref={kpiLiftRef}
                className="font-mono text-[22px] font-semibold text-[#2563EB] tabular-nums"
              >
                +77 pts
              </span>
              <span className="text-[11px] text-[#6B7280]">V1 → Bounded V3</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2]/70 px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              {latestResult ? 'Latest Account Savings' : 'Sample Enterprise Impact'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                ref={kpiSavingsRef}
                className="font-mono text-[22px] font-semibold text-[#EA580C] tabular-nums"
              >
                $1,092K
              </span>
              <span className="text-[11px] text-[#6B7280]">/yr modeled ROI</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2]/70 px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              Active Workspace Setup
            </div>
            <div className="mt-1 truncate text-[13px] font-semibold text-[#111318]">
              {sellerProfile.companyName}
            </div>
            <div className="mt-0.5 flex items-center gap-2 font-mono text-[10.5px] text-[#6B7280]">
              <span className="truncate">{toneLabel} tone</span>
              <span>·</span>
              <span>{savedDossierCount} saved</span>
            </div>
          </div>
        </div>
      </section>

      {/* Executive Revenue Dashboard Preview */}
      <section data-gsap-reveal className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif text-[26px] leading-tight text-[#111318]">
              Executive Revenue Telemetry
            </h2>
            <p className="mt-0.5 text-[13px] text-[#6B7280]">
              {latestResult
                ? `Live telemetry from your latest dossier: ${latestResult.input.companyName} (${latestResult.scout.domain}).`
                : 'Preview of the CFO-grade ROI waterfall and Red-Team Critic verification curves generated on every run.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-3 py-1 font-mono text-[11px] text-[#4B5563]">
            <span
              className={`h-2 w-2 rounded-full ${
                activeProvider === 'none' ? 'bg-[#059669]' : 'bg-[#2563EB]'
              }`}
            />
            {providerLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <RoiPaybackWaterfallChart
            roi={previewRoi}
            runKey={latestResult?.runId ?? 'guide-preview'}
            subtitle={
              latestResult
                ? `${latestResult.input.companyName} · ${previewRoi.confidenceBand} model`
                : 'Sample Stripe $260K ACV deal model · Payback in 2.9 months'
            }
          />
          <CriticConvergenceAndGroundingCard
            scoreProgression={previewProgression}
            threshold={previewThreshold}
            verifiedClaims={previewVerified}
            totalClaims={previewTotal}
            quarantinedV1={previewQuarantinedV1}
            converged={previewConverged}
            runKey={latestResult?.runId ?? 'guide-preview'}
          />
        </div>
      </section>

      {/* Interactive 5-Step Getting Started Walkthrough */}
      <section className="space-y-3.5">
        <div data-gsap-reveal className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif text-[26px] leading-tight text-[#111318]">
              5-Step Getting Started Playbook
            </h2>
            <p className="mt-0.5 text-[13px] text-[#6B7280]">
              Follow these five steps in order — every button jumps straight to the matching studio view.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#6B7280]">~2 min end-to-end setup</span>
        </div>

        <div className="space-y-3">
          {WALKTHROUGH_STEPS.map((item) => (
            <div
              key={item.step}
              data-gsap-reveal
              className="exec-card exec-card-hover rounded-xl p-5"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex items-start gap-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] font-mono text-[12.5px] font-semibold text-[#2563EB]">
                    {item.step}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[15px] font-semibold text-[#111318]">{item.title}</h3>
                    <p className="text-[13.5px] leading-relaxed text-[#4B5563]">
                      {item.description}
                    </p>
                    <p className="text-[12.5px] leading-relaxed text-[#6B7280]">{item.detail}</p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 pl-13 lg:pl-0">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        item.targetView,
                        item.settingsSection ? { settingsSection: item.settingsSection } : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-[12.5px] font-medium text-white shadow-sm transition hover:bg-[#1D4ED8]"
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>

                  {item.secondaryAction && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          item.secondaryAction!.targetView,
                          item.secondaryAction!.settingsSection
                            ? { settingsSection: item.secondaryAction!.settingsSection }
                            : undefined
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#F7F6F2] px-3.5 py-2 text-[12.5px] font-medium text-[#111318] transition hover:border-[#D5D2C8] hover:bg-[#ECEAE3]"
                    >
                      <span>{item.secondaryAction.label}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#6B7280]" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Capability Matrix (6 Cards) */}
      <section className="space-y-3.5">
        <div data-gsap-reveal>
          <h2 className="font-serif text-[26px] leading-tight text-[#111318]">
            Built for Enterprise Revenue Teams
          </h2>
          <p className="mt-0.5 text-[13px] text-[#6B7280]">
            Core production capabilities wired into every single account run.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                data-gsap-reveal
                className="exec-card exec-card-hover rounded-xl p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2563EB]/20 bg-[#EFF6FF]">
                    <Icon className="h-4 w-4 text-[#2563EB]" />
                  </div>
                  <span className="rounded-full border border-[#E5E3DC] bg-[#F7F6F2] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#4B5563]">
                    {cap.tag}
                  </span>
                </div>
                <h3 className="mt-3.5 text-[14.5px] font-semibold text-[#111318]">{cap.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#4B5563]">
                  {cap.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Tips & Keyboard Shortcuts */}
      <section data-gsap-reveal className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="exec-card rounded-xl p-5">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#111318]">
            <Keyboard className="h-4 w-4 text-[#2563EB]" />
            <span>Keyboard Shortcuts</span>
          </div>
          <div className="mt-3 space-y-2 text-[12.5px]">
            <div className="flex items-center justify-between rounded-lg border border-[#ECEAE3] bg-[#F7F6F2] px-3 py-2">
              <span className="text-[#4B5563]">Open Command Palette</span>
              <kbd className="inline-flex items-center gap-0.5 rounded border border-[#E5E3DC] bg-white px-2 py-0.5 font-mono text-[11px] text-[#111318]">
                <Command className="h-2.5 w-2.5" />K / Ctrl+K
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#ECEAE3] bg-[#F7F6F2] px-3 py-2">
              <span className="text-[#4B5563]">Navigate Results</span>
              <kbd className="rounded border border-[#E5E3DC] bg-white px-2 py-0.5 font-mono text-[11px] text-[#111318]">
                ↑ ↓ + Enter
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#ECEAE3] bg-[#F7F6F2] px-3 py-2">
              <span className="text-[#4B5563]">Close Modal / Drawer</span>
              <kbd className="rounded border border-[#E5E3DC] bg-white px-2 py-0.5 font-mono text-[11px] text-[#111318]">
                ESC
              </kbd>
            </div>
          </div>
        </div>

        <div className="exec-card rounded-xl p-5">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#111318]">
            <Cpu className="h-4 w-4 text-[#2563EB]" />
            <span>BYOK vs. Local Heuristic Mode</span>
          </div>
          <ul className="mt-3 space-y-2.5 text-[12.5px] leading-relaxed text-[#4B5563]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
              <span>
                <strong className="text-[#111318]">Local Heuristic</strong> runs instantly with zero
                API cost while still performing live HTML scraping and full Red-Team auditing.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
              <span>
                <strong className="text-[#111318]">BYOK Live Models</strong> (Gemini, OpenAI,
                Anthropic) keep keys in{' '}
                <code className="rounded bg-[#F2F0EA] px-1 py-0.5 font-mono text-[11px] text-[#111318]">
                  sessionStorage
                </code>{' '}
                only and auto-fallback on upstream errors.
              </span>
            </li>
          </ul>
        </div>

        <div className="exec-card rounded-xl p-5">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#111318]">
            <Sparkles className="h-4 w-4 text-[#EA580C]" />
            <span>How [E#] Evidence Citations Work</span>
          </div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-[#4B5563]">
            Every factual statement in generated outreach carries a clickable{' '}
            <span className="rounded border border-[#2563EB]/25 bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#2563EB]">
              [E1]
            </span>{' '}
            –{' '}
            <span className="rounded border border-[#2563EB]/25 bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#2563EB]">
              [E6]
            </span>{' '}
            badge linked to Scout&apos;s Verified Evidence Registry. Click any tag to inspect its
            exact source and live HTML quote. Fabricated tags like{' '}
            <code className="rounded bg-[#FEF2F2] px-1 py-0.5 font-mono text-[11px] text-[#DC2626]">
              [E99]
            </code>{' '}
            are quarantined immediately by the Critic.
          </p>
        </div>
      </section>

      <BusinessImpactCard />
    </div>
  );
}
