'use client';

import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Command,
  Cpu,
  FileSpreadsheet,
  Globe,
  Keyboard,
  Layers,
  Network,
  ShieldCheck,
  Sparkles,
  Users,
  Webhook,
} from 'lucide-react';
import type { AppView } from '@/components/AppSidebar';
import type { LlmProvider, SellerProfile } from '@/lib/agent/types';

interface HowToUseViewProps {
  sellerProfile: SellerProfile;
  activeProvider: LlmProvider;
  savedDossierCount: number;
  onNavigate: (view: AppView, opts?: { settingsSection?: 'models' | 'seller' }) => void;
}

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
  onNavigate,
}: HowToUseViewProps) {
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

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Overview */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0f1011] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#7170ff]/30 bg-[#5e6ad2]/15 px-3 py-1 text-[11px] font-medium text-[#d0d6e0]">
              <BookOpen className="h-3.5 w-3.5 text-[#7170ff]" />
              <span>Getting Started &amp; Playbook</span>
            </div>

            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#f7f8f8] sm:text-[26px]">
              Turn any prospect URL into verified, CFO-ready outreach in seconds.
            </h1>

            <p className="text-[14px] leading-relaxed text-[#8a8f98]">
              WarRoom AI is a self-serve B2B revenue intelligence workspace built for founders,
              account executives, and GTM teams. Enter your own product once, drop in any live
              company URL, and our 7-node agent pipeline researches the account, maps the buying
              committee, quantifies the ROI business case, and runs a strict Red-Team Critic loop
              so zero hallucinations or fluff reach your prospects.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('settings', { settingsSection: 'seller' })}
              className="inline-flex items-center gap-2 rounded-md bg-[#5e6ad2] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#7170ff]"
            >
              <Building2 className="h-4 w-4" />
              Customize for Your Business
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex items-center gap-2 rounded-md border border-white/[0.08] bg-[#191a1b] px-4 py-2.5 text-[13px] font-medium text-[#f7f8f8] transition hover:bg-[#222428]"
            >
              <Layers className="h-4 w-4 text-[#7170ff]" />
              Open Workspace
            </button>
          </div>
        </div>

        {/* Live Workspace Status Strip */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-5 sm:grid-cols-3">
          <div className="rounded-lg border border-white/[0.06] bg-[#08090a] px-3.5 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
              Active Business Profile
            </div>
            <div className="mt-1 truncate text-[13px] font-medium text-[#f7f8f8]">
              {sellerProfile.companyName} · {sellerProfile.sellerProduct}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#8a8f98]">
              Tone: <span className="text-[#d0d6e0]">{toneLabel}</span>
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-[#08090a] px-3.5 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
              Active Inference Engine
            </div>
            <div className="mt-1 flex items-center gap-2 text-[13px] font-medium text-[#f7f8f8]">
              <span
                className={`h-2 w-2 rounded-full ${
                  activeProvider === 'none' ? 'bg-[#10b981]' : 'bg-[#7170ff]'
                }`}
              />
              <span className="truncate">{providerLabel}</span>
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#8a8f98]">
              Change anytime in Settings → Models
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-[#08090a] px-3.5 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
              Account Memory &amp; Dossiers
            </div>
            <div className="mt-1 font-mono text-[13px] font-medium text-[#f7f8f8] tabular-nums">
              {savedDossierCount} saved account brief{savedDossierCount === 1 ? '' : 's'}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#8a8f98]">
              Persisted locally in your browser
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 5-Step Getting Started Walkthrough */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#f7f8f8]">
              5-Step Getting Started Walkthrough
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#8a8f98]">
              Follow these five steps in order — every button jumps straight to the matching view.
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#62666d]">~2 min end-to-end setup</span>
        </div>

        <div className="space-y-2.5">
          {WALKTHROUGH_STEPS.map((item) => (
            <div
              key={item.step}
              className="group rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 transition hover:border-white/[0.13] hover:bg-[#141517]"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#7170ff]/35 bg-[#5e6ad2]/15 font-mono text-[12px] font-semibold text-[#d0d6e0]">
                    {item.step}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[14px] font-semibold text-[#f7f8f8]">{item.title}</h3>
                    <p className="text-[13px] leading-relaxed text-[#d0d6e0]">{item.description}</p>
                    <p className="text-[12px] leading-relaxed text-[#8a8f98]">{item.detail}</p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 pl-11 lg:pl-0">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        item.targetView,
                        item.settingsSection ? { settingsSection: item.settingsSection } : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#7170ff]/40 bg-[#5e6ad2]/15 px-3.5 py-2 text-[12px] font-medium text-[#f7f8f8] transition hover:bg-[#5e6ad2] hover:text-white"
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
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#191a1b] px-3 py-2 text-[12px] font-medium text-[#d0d6e0] transition hover:bg-[#222428] hover:text-[#f7f8f8]"
                    >
                      <span>{item.secondaryAction.label}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#8a8f98]" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Capability Matrix (6 Cards) */}
      <section className="space-y-3">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-[#f7f8f8]">
            What WarRoom AI Can Do
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#8a8f98]">
            Core production capabilities built into every single run.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 transition hover:border-white/[0.12]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.07] bg-[#191a1b]">
                    <Icon className="h-4 w-4 text-[#7170ff]" />
                  </div>
                  <span className="rounded border border-white/[0.07] bg-[#08090a] px-2 py-0.5 font-mono text-[10px] text-[#8a8f98]">
                    {cap.tag}
                  </span>
                </div>
                <h3 className="mt-3 text-[14px] font-semibold text-[#f7f8f8]">{cap.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8a8f98]">
                  {cap.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Tips & Keyboard Shortcuts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f7f8f8]">
            <Keyboard className="h-4 w-4 text-[#7170ff]" />
            <span>Keyboard Shortcuts</span>
          </div>
          <div className="mt-3 space-y-2.5 text-[12.5px]">
            <div className="flex items-center justify-between rounded-md border border-white/[0.05] bg-[#08090a] px-3 py-2">
              <span className="text-[#d0d6e0]">Open Command Palette</span>
              <kbd className="inline-flex items-center gap-0.5 rounded border border-white/[0.1] bg-[#191a1b] px-2 py-0.5 font-mono text-[11px] text-[#f7f8f8]">
                <Command className="h-2.5 w-2.5" />K / Ctrl+K
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-md border border-white/[0.05] bg-[#08090a] px-3 py-2">
              <span className="text-[#d0d6e0]">Navigate Palette Results</span>
              <kbd className="rounded border border-white/[0.1] bg-[#191a1b] px-2 py-0.5 font-mono text-[11px] text-[#f7f8f8]">
                ↑ ↓ + Enter
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-md border border-white/[0.05] bg-[#08090a] px-3 py-2">
              <span className="text-[#d0d6e0]">Close Palette / Drawer</span>
              <kbd className="rounded border border-white/[0.1] bg-[#191a1b] px-2 py-0.5 font-mono text-[11px] text-[#f7f8f8]">
                ESC
              </kbd>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f7f8f8]">
            <Cpu className="h-4 w-4 text-[#7170ff]" />
            <span>BYOK vs. Local Heuristic Mode</span>
          </div>
          <ul className="mt-3 space-y-2 text-[12.5px] leading-relaxed text-[#8a8f98]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10b981]" />
              <span>
                <strong className="text-[#d0d6e0]">Local Heuristic</strong> runs instantly with zero
                API cost while still performing live HTML scraping and full Red-Team auditing.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7170ff]" />
              <span>
                <strong className="text-[#d0d6e0]">BYOK Live Models</strong> (Gemini, OpenAI,
                Anthropic) keep keys in <code className="font-mono text-[#d0d6e0]">sessionStorage</code>{' '}
                only and auto-fallback if a provider rate-limits.
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f7f8f8]">
            <Sparkles className="h-4 w-4 text-[#7170ff]" />
            <span>How [E#] Evidence Citations Work</span>
          </div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-[#8a8f98]">
            Every factual statement in generated outreach carries a clickable{' '}
            <span className="rounded border border-white/[0.1] bg-[#191a1b] px-1.5 py-0.5 font-mono text-[11px] text-[#f7f8f8]">
              [E1]
            </span>{' '}
            –{' '}
            <span className="rounded border border-white/[0.1] bg-[#191a1b] px-1.5 py-0.5 font-mono text-[11px] text-[#f7f8f8]">
              [E6]
            </span>{' '}
            citation badge linked to Scout&apos;s Verified Evidence Registry. Click any tag in the
            draft to highlight its exact source, confidence score, and live HTML quote. Any
            fabricated tag (like <code className="font-mono text-[#ef4444]">[E99]</code>) is
            immediately quarantined by the Critic.
          </p>
        </div>
      </section>
    </div>
  );
}
