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

const QUICK_CHIPS = STARTER_TARGETS;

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

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    cleanups.push(
      runStaggerReveal(pageRef.current, '[data-gsap-reveal]', {
        y: 18,
        duration: 0.55,
        stagger: 0.055,
      })
    );
    return () => cleanups.forEach((fn) => fn());
  }, [latestResult]);

  const providerLabel =
    activeProvider === 'gemini'
      ? 'Google Gemini via OpenRouter'
      : 'Local Deterministic Engine';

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
      onNavigate('accounts');
      return;
    }
    onQuickLaunchDomain(trimmed);
  };

  return (
    <div ref={pageRef} className="space-y-8 pb-10">
      {/* Editorial Masthead + Inline Quick-Launch Bar (Zero Blur Blobs, Directly on Parchment) */}
      <header data-gsap-reveal className="border-b border-[#E5E0D5] pb-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Executive Revenue Intelligence Studio · 7-Node Red-Team DAG
            </div>

            <h1 className="mt-2 font-serif text-[36px] font-normal leading-[1.1] tracking-[-0.015em] text-[#171614] sm:text-[44px]">
              Turn any prospect URL into{' '}
              <span className="italic text-[#B84A27]">verified, CFO-ready</span> outreach.
            </h1>

            <p className="mt-2.5 max-w-2xl text-[14.5px] leading-[1.55] text-[#5A5852]">
              WarRoom AI researches live websites, models the buying committee, quantifies
              ACV-scaled ROI, and enforces a deterministic Red-Team Critic loop so zero
              hallucinations or fluff ever reach your prospects.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('settings', { settingsSection: 'seller' })}
              className="inline-flex items-center gap-2 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[13px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
            >
              <Building2 className="h-3.5 w-3.5 text-[#B84A27]" />
              Customize Business
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex items-center gap-2 rounded-md border border-[#B84A27]/35 bg-[#FAF0EC] px-3.5 py-2 text-[13px] font-medium text-[#B84A27] transition hover:bg-[#B84A27] hover:text-[#FCFBF8]"
            >
              <Layers className="h-3.5 w-3.5" />
              Open Workspace
            </button>
          </div>
        </div>

        {/* Inline Quick-Launch Bar */}
        <div className="mt-6 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-4 sm:p-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#171614]">
              <Play className="h-3 w-3 fill-[#B84A27] text-[#B84A27]" />
              Research Any Live Company Domain
            </span>
            <span className="font-mono text-[11px] text-[#85827A]">
              Launches live 7-node DAG &amp; activates Workspace
            </span>
          </div>

          <form onSubmit={handleQuickSubmit} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#85827A]" />
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Enter any company domain or name (e.g. stripe.com, razorpay.com, linear.app)..."
                className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] py-2.5 pl-10 pr-4 font-mono text-[13px] text-[#171614] placeholder:text-[#85827A] transition focus:border-[#B84A27] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#B84A27] px-5 py-2.5 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
            >
              <span>Launch Live Research</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {QUICK_CHIPS.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#85827A]">
              Quick target:
            </span>
            {QUICK_CHIPS.map((target) => {
              const host = target.companyUrl.replace(/^https?:\/\//, '');
              return (
                <button
                  key={target.companyName}
                  type="button"
                  onClick={() => onQuickLaunchTarget(target)}
                  className="inline-flex items-center gap-1.5 rounded border border-[#E5E0D5] bg-[#FFFFFF] px-2.5 py-1 text-[12px] font-medium text-[#171614] transition hover:border-[#B84A27] hover:bg-[#FAF0EC] hover:text-[#B84A27]"
                >
                  <span>{target.companyName}</span>
                  <span className="font-mono text-[10.5px] text-[#85827A]">{host}</span>
                </button>
              );
            })}
          </div>
          )}
        </div>

        {/* Hairline 4-Column Status Ledger */}
        <div className="mt-5 grid grid-cols-1 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FCFBF8] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <div className="px-4 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
              Epistemic Provenance
            </div>
            <div className="mt-1 font-mono text-[16px] font-semibold text-[#2F6B4F]">
              4-Tier Strict
            </div>
            <span className="text-[11.5px] text-[#5A5852]">Customer · Verified · Seller · AI</span>
          </div>

          <div className="px-4 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
              Latest Critic Score
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-[20px] font-semibold text-[#B84A27] tabular-nums">
                {latestResult ? `${latestResult.finalCritique.totalScore}/100` : '—'}
              </span>
              <span className="text-[11.5px] text-[#85827A]">
                {latestResult ? 'latest run' : 'run an account first'}
              </span>
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
              Saved Dossiers
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-[20px] font-semibold text-[#171614] tabular-nums">
                {savedDossierCount}
              </span>
              <span className="text-[11.5px] text-[#85827A]">persisted in browser</span>
            </div>
          </div>

          <div className="px-4 py-3.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
              Active Workspace Setup
            </div>
            <div className="mt-1 truncate text-[13.5px] font-semibold text-[#171614]">
              {sellerProfile.companyName || 'Not yet configured'}
            </div>
            <div className="mt-0.5 flex items-center gap-2 font-mono text-[10.5px] text-[#85827A]">
              <span className="truncate">{toneLabel} tone</span>
              <span>·</span>
              <span>{providerLabel}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Executive Revenue Telemetry (Only shown when real run telemetry exists) */}
      {latestResult && (
      <section data-gsap-reveal className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
              Live Run Telemetry
            </div>
            <h2 className="mt-1 font-serif text-[26px] font-normal leading-tight text-[#171614]">
              Latest Account Run Telemetry
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5A5852]">
              Live telemetry from {latestResult.input.companyName} ({latestResult.scout.domain}).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded border border-[#E5E0D5] bg-[#FCFBF8] px-2.5 py-1 font-mono text-[11px] text-[#5A5852]">
            <span
              className={`h-2 w-2 rounded-full ${
                activeProvider === 'none' ? 'bg-[#2F6B4F]' : 'bg-[#B84A27]'
              }`}
            />
            {providerLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <RoiPaybackWaterfallChart
            roi={latestResult.strategist.roi}
            runKey={latestResult.runId}
            subtitle={`${latestResult.input.companyName} · ${latestResult.strategist.roi.confidenceBand} model`}
          />
          <CriticConvergenceAndGroundingCard
            scoreProgression={latestResult.scoreProgression}
            threshold={latestResult.input.criticThreshold}
            verifiedClaims={latestResult.finalCritique.verifiedClaimCount}
            totalClaims={latestResult.finalCritique.totalAuditedClaims}
            quarantinedV1={latestResult.metrics.claimsQuarantinedV1}
            converged={latestResult.converged}
            runKey={latestResult.runId}
          />
        </div>
      </section>
      )}

      {/* Asymmetric 8/4 Playbook & Quick Reference Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 cols: Interactive 5-Step Getting Started Playbook */}
        <section className="space-y-4 lg:col-span-8">
          <div data-gsap-reveal className="flex flex-wrap items-end justify-between gap-2 border-b border-[#E5E0D5] pb-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                Operating Procedure
              </div>
              <h2 className="mt-1 font-serif text-[26px] font-normal leading-tight text-[#171614]">
                5-Step Getting Started Playbook
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#85827A]">~2 min end-to-end setup</span>
          </div>

          <div className="divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
            {WALKTHROUGH_STEPS.map((item) => (
              <div
                key={item.step}
                data-gsap-reveal
                className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start"
              >
                <div className="flex items-start gap-4">
                  <span className="mt-0.5 font-mono text-[12px] font-semibold text-[#B84A27]">
                    {item.step}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-[14.5px] font-semibold text-[#171614]">{item.title}</h3>
                    <p className="text-[13px] leading-[1.55] text-[#5A5852]">
                      {item.description}
                    </p>
                    <p className="text-[12px] leading-[1.5] text-[#85827A]">{item.detail}</p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 sm:pl-0">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        item.targetView,
                        item.settingsSection ? { settingsSection: item.settingsSection } : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-3.5 py-1.5 text-[12px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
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
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
                    >
                      <span>{item.secondaryAction.label}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#85827A]" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right 4 cols: Keyboard Shortcuts, Mode Notes & Citations Rail */}
        <aside data-gsap-reveal className="space-y-5 lg:col-span-4">
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="flex items-center gap-2 border-b border-[#E5E0D5] pb-2.5 text-[13px] font-semibold text-[#171614]">
              <Keyboard className="h-4 w-4 text-[#B84A27]" />
              <span>Keyboard Shortcuts</span>
            </div>
            <div className="mt-3 divide-y divide-[#EDE9DF] text-[12.5px]">
              <div className="flex items-center justify-between py-2 first:pt-0">
                <span className="text-[#5A5852]">Open Command Palette</span>
                <kbd className="inline-flex items-center gap-0.5 rounded border border-[#DDD8CC] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10.5px] text-[#171614]">
                  <Command className="h-2.5 w-2.5" />K / Ctrl+K
                </kbd>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#5A5852]">Navigate Results</span>
                <kbd className="rounded border border-[#DDD8CC] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10.5px] text-[#171614]">
                  ↑ ↓ + Enter
                </kbd>
              </div>
              <div className="flex items-center justify-between py-2 last:pb-0">
                <span className="text-[#5A5852]">Close Modal / Drawer</span>
                <kbd className="rounded border border-[#DDD8CC] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10.5px] text-[#171614]">
                  ESC
                </kbd>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="flex items-center gap-2 border-b border-[#E5E0D5] pb-2.5 text-[13px] font-semibold text-[#171614]">
              <Cpu className="h-4 w-4 text-[#B84A27]" />
              <span>BYOK vs. Local Deterministic Mode</span>
            </div>
            <ul className="mt-3 space-y-2.5 text-[12.5px] leading-[1.55] text-[#5A5852]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F6B4F]" />
                <span>
                  <strong className="font-medium text-[#171614]">Local Heuristic</strong> runs instantly with zero
                  API cost while performing live HTML scraping and full Red-Team auditing.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B84A27]" />
                <span>
                  <strong className="font-medium text-[#171614]">BYOK Live Models</strong> keep keys in{' '}
                  <code className="rounded bg-[#EAE6DC] px-1 py-0.5 font-mono text-[11px] text-[#171614]">
                    sessionStorage
                  </code>{' '}
                  only and auto-fallback on upstream errors.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="flex items-center gap-2 border-b border-[#E5E0D5] pb-2.5 text-[13px] font-semibold text-[#171614]">
              <Sparkles className="h-4 w-4 text-[#B84A27]" />
              <span>How [E#] Evidence Citations Work</span>
            </div>
            <p className="mt-3 text-[12.5px] leading-[1.55] text-[#5A5852]">
              Every factual statement in generated outreach carries a clickable{' '}
              <span className="rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#B84A27]">
                [E1]
              </span>{' '}
              –{' '}
              <span className="rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#B84A27]">
                [E6]
              </span>{' '}
              badge linked to Scout&apos;s Verified Evidence Registry. Fabricated tags like{' '}
              <code className="rounded border border-[#A62B2B]/30 bg-[#FDF2F2] px-1 py-0.5 font-mono text-[11px] text-[#A62B2B]">
                [E99]
              </code>{' '}
              are quarantined immediately by the Critic.
            </p>
          </div>
        </aside>
      </div>

      {/* Capability Ledger (2-Column Editorial Specification Sheet, Zero Icon-Box Grid) */}
      <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
        <div data-gsap-reveal className="border-b border-[#E5E0D5] px-5 py-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
            System Capabilities
          </div>
          <h2 className="mt-1 font-serif text-[26px] font-normal leading-tight text-[#171614]">
            Built for Enterprise Revenue Teams
          </h2>
        </div>

        <div className="grid grid-cols-1 divide-y divide-[#EDE9DF] bg-[#FFFFFF] md:grid-cols-2 md:divide-y-0">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                data-gsap-reveal
                className="border-b border-[#EDE9DF] p-5 md:odd:border-r"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[#171614]">
                    <Icon className="h-4 w-4 text-[#B84A27]" />
                    <span>{cap.title}</span>
                  </div>
                  <span className="rounded border border-[#E5E0D5] bg-[#F5F3EC] px-2 py-0.5 font-mono text-[10px] text-[#5A5852]">
                    {cap.tag}
                  </span>
                </div>
                <p className="mt-2 text-[12.5px] leading-[1.55] text-[#5A5852]">
                  {cap.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <BusinessImpactCard />
    </div>
  );
}
