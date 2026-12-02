'use client';

import {
  Activity,
  ArrowRight,
  Briefcase,
  Building2,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  GitCompare,
  Globe,
  Loader2,
  Mail,
  MessageSquare,
  Play,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { STARTER_TARGETS, type QuickResearchTarget } from '@/components/CommandPalette';
import {
  BuyingCommitteeQuadrantChart,
  RevenueCharts,
} from '@/components/RevenueCharts';
import { TraceWaterfallDag } from '@/components/TraceWaterfallDag';
import { formatUsd } from '@/lib/agent/exporter';
import type { EvidenceItem, OutreachTone, RunResult, SellerProfile } from '@/lib/agent/types';

export type WorkspaceSubView =
  | 'executive'
  | 'trace'
  | 'audit'
  | 'committee'
  | 'exports';

export interface WorkspaceRunForm {
  companyName: string;
  companyUrl: string;
  targetPersona: string;
  dealSizeAcvUsd: number;
  criticThreshold: number;
  maxRetries: number;
  skipWebFetch: boolean;
  injectAdversarialV1: boolean;
}

interface WorkspaceViewProps {
  form: WorkspaceRunForm;
  onChangeForm: (next: WorkspaceRunForm) => void;
  onRun: () => void;
  onQuickTarget: (target: QuickResearchTarget) => void;
  isRunning: boolean;
  error: string | null;
  result: RunResult | null;
  activeSubView: WorkspaceSubView;
  onSubViewChange: (sub: WorkspaceSubView) => void;
  onSendWebhook: (run: RunResult) => void;
  sellerProfile: SellerProfile;
  onChangeOutreachTone: (tone: OutreachTone) => void;
  onCustomizeBusiness: () => void;
}

const WORKSPACE_STARTER_CARDS: Array<{
  target: QuickResearchTarget;
  sector: string;
  domain: string;
  accentBg: string;
  accentText: string;
  outputs: {
    scrape: string;
    committee: string;
    critic: string;
    roi: string;
  };
}> = [
  {
    target: {
      companyName: 'Stripe',
      companyUrl: 'https://stripe.com',
      targetPersona: 'VP of Platform Engineering & Developer Experience',
      dealSizeAcvUsd: 260000,
    },
    sector: 'Global Payments & FinTech Infrastructure',
    domain: 'stripe.com',
    accentBg: 'bg-[#EFF6FF]',
    accentText: 'text-[#2563EB]',
    outputs: {
      scrape: 'Live HTML pricing, enterprise API & SOC-2 cues from stripe.com',
      committee: 'VP Platform (Champion) · CFO (Econ Buyer) · CISO (Blocker)',
      critic: '5-dimension Red-Team rubric · Target ≥ 85/100 · [E1]–[E6] grounded',
      roi: '$260,000 ACV baseline · 3Y NPV, payback & quarterly delay cost',
    },
  },
  {
    target: {
      companyName: 'Razorpay',
      companyUrl: 'https://razorpay.com',
      targetPersona: 'VP of Payments Infrastructure',
      dealSizeAcvUsd: 190000,
    },
    sector: 'Enterprise Payments & Banking Stack',
    domain: 'razorpay.com',
    accentBg: 'bg-[#FFF7ED]',
    accentText: 'text-[#EA580C]',
    outputs: {
      scrape: 'Live HTML checkout, enterprise payment gateway & compliance signals',
      committee: 'VP Payments Infra (Champion) · CRO/CFO · InfoSec Lead (Blocker)',
      critic: 'Sentence-level claim audit · Zero-fluff hallucination quarantine',
      roi: '$190,000 ACV baseline · Editable payback curve & inaction burn',
    },
  },
  {
    target: {
      companyName: 'Vercel',
      companyUrl: 'https://vercel.com',
      targetPersona: 'VP of Engineering',
      dealSizeAcvUsd: 180000,
    },
    sector: 'Frontend Cloud & AI Infrastructure',
    domain: 'vercel.com',
    accentBg: 'bg-[#ECFDF5]',
    accentText: 'text-[#059669]',
    outputs: {
      scrape: 'Live HTML edge runtime, enterprise cloud & security posture quotes',
      committee: 'VP Engineering (Champion) · VP Finance · Platform Sec (Blocker)',
      critic: 'Bounded V1→V3 self-healing rewrite · Verified multi-channel drafts',
      roi: '$180,000 ACV baseline · Quantified CFO memo & HubSpot v3 pack',
    },
  },
];

function CitedText({
  text,
  validIds,
  selectedId,
  onSelect,
}: {
  text: string;
  validIds: Set<string>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const parts = text.split(/(\[E\d+\])/g);
  return (
    <>
      {parts.map((part, idx) => {
        const match = part.match(/^\[(E\d+)\]$/);
        if (!match) return <span key={idx}>{part}</span>;
        const id = match[1];
        const valid = validIds.has(id);
        const active = selectedId === id;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => valid && onSelect(id)}
            className={`mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold transition ${
              !valid
                ? 'border border-[#DC2626]/30 bg-[#FEF2F2] text-[#DC2626]'
                : active
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'border border-[#2563EB]/25 bg-[#EFF6FF] text-[#2563EB] hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white'
            }`}
          >
            [{id}]
          </button>
        );
      })}
    </>
  );
}

export function WorkspaceView({
  form,
  onChangeForm,
  onRun,
  onQuickTarget,
  isRunning,
  error,
  result,
  activeSubView,
  onSubViewChange,
  onSendWebhook,
  sellerProfile,
  onChangeOutreachTone,
  onCustomizeBusiness,
}: WorkspaceViewProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [channel, setChannel] = useState<'email' | 'linkedin' | 'memo' | 'battlecard'>('email');
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportFmt, setExportFmt] = useState<'hubspot' | 'csv' | 'markdown' | 'raw-json'>('hubspot');

  const validEvidenceIds = new Set(result?.scout.evidence.map((e) => e.id) || []);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1400);
    } catch {
      // Ignore clipboard failures
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDomainBlur = () => {
    if (!form.companyName.trim() && form.companyUrl.trim()) {
      const cleaned = form.companyUrl
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .split('/')[0]
        .split('.')[0];
      if (cleaned) {
        onChangeForm({
          ...form,
          companyName: cleaned.charAt(0).toUpperCase() + cleaned.slice(1),
        });
      }
    }
  };

  const handleSelectEvidence = (id: string) => {
    setSelectedEvidenceId(id);
  };

  const latestDiff =
    result && result.iterations.length > 1
      ? result.iterations[result.iterations.length - 1].diffFromPrev
      : null;

  return (
    <div className="space-y-5 pb-10">
      {/* Subtle Consistent Editorial Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-serif text-[28px] leading-tight tracking-[-0.015em] text-[#111318]">
            Account Intelligence Workspace
          </h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">
            Research any live company URL through the 7-node DAG to generate Critic-verified outreach, buying committee strategy, and ROI math.
          </p>
        </div>
      </div>

      {/* Prominent Self-Serve "Your Business Setup" Banner */}
      <div className="exec-card flex flex-col justify-between gap-3 rounded-xl px-4 py-3.5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2563EB]/20 bg-[#EFF6FF]">
            <Building2 className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                Your Business Setup
              </span>
              <span className="rounded-full border border-[#E5E3DC] bg-[#F7F6F2] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#111318]">
                {sellerProfile.companyName}
              </span>
            </div>
            <div className="mt-0.5 truncate text-[13px] font-medium text-[#111318]">
              Pitching: <span className="text-[#4B5563]">{sellerProfile.sellerProduct}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pl-12 lg:pl-0">
          {/* Quick Inline Outreach Tone Toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] p-0.5">
            <span className="px-2 font-mono text-[10px] uppercase text-[#6B7280]">Tone</span>
            {(
              [
                { id: 'executive', label: 'Executive' },
                { id: 'technical', label: 'Technical' },
                { id: 'consultative', label: 'Consultative' },
              ] as const
            ).map((t) => {
              const active = sellerProfile.outreachTone === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeOutreachTone(t.id)}
                  className={`rounded-md px-2.5 py-1 text-[11.5px] font-medium transition ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'text-[#4B5563] hover:bg-white hover:text-[#111318]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onCustomizeBusiness}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2563EB]/25 bg-[#EFF6FF] px-3.5 py-1.5 text-[12px] font-semibold text-[#2563EB] transition hover:bg-[#2563EB] hover:text-white"
          >
            <span>Customize for Your Business</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Crisp Target Launcher Bar */}
      <div className="exec-card rounded-xl p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRun();
          }}
          className="grid grid-cols-1 gap-3 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <label className="mb-1.5 block text-[11.5px] font-medium text-[#4B5563]">
              Target Account
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => onChangeForm({ ...form, companyName: e.target.value })}
              placeholder="e.g. Stripe, Notion, Figma"
              className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-[13px] text-[#111318] placeholder-[#9CA3AF] transition focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1.5 block text-[11.5px] font-medium text-[#4B5563]">
              Company Domain / URL (Live HTML Fetch)
            </label>
            <div className="relative">
              <Globe className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B7280]" />
              <input
                type="text"
                value={form.companyUrl}
                onBlur={handleDomainBlur}
                onChange={(e) => onChangeForm({ ...form, companyUrl: e.target.value })}
                placeholder="https://stripe.com"
                className="w-full rounded-lg border border-[#D5D2C8] bg-white py-2 pl-9 pr-3 font-mono text-[12px] text-[#111318] placeholder-[#9CA3AF] transition focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1.5 block text-[11.5px] font-medium text-[#4B5563]">
              Target Buyer Persona
            </label>
            <input
              type="text"
              value={form.targetPersona}
              onChange={(e) => onChangeForm({ ...form, targetPersona: e.target.value })}
              placeholder="VP of Engineering"
              className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-[13px] text-[#111318] placeholder-[#9CA3AF] transition focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>

          <div className="flex items-end gap-2 lg:col-span-3">
            <button
              type="submit"
              disabled={isRunning}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Run Intelligence Loop
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              title="Run Options"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-[12px] transition ${
                showAdvanced
                  ? 'border-[#2563EB]/30 bg-[#EFF6FF] text-[#2563EB]'
                  : 'border-[#E5E3DC] bg-[#F7F6F2] text-[#4B5563] hover:border-[#D5D2C8] hover:text-[#111318]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {showAdvanced ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </form>

        {/* Subtle Starter Examples Row */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEAE3] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11.5px] font-medium text-[#6B7280]">Quick target:</span>
            {STARTER_TARGETS.map((t) => {
              const host = t.companyUrl.replace(/^https?:\/\//, '');
              const active = form.companyUrl.toLowerCase().includes(host);
              return (
                <button
                  key={t.companyName}
                  type="button"
                  onClick={() => onQuickTarget(t)}
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium transition ${
                    active
                      ? 'border-[#2563EB]/35 bg-[#EFF6FF] text-[#2563EB]'
                      : 'border-[#E5E3DC] bg-[#F7F6F2] text-[#4B5563] hover:border-[#2563EB]/40 hover:bg-white hover:text-[#111318]'
                  }`}
                >
                  {host}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-[11px] text-[#6B7280]">
            Seller:{' '}
            <span className="font-medium text-[#111318]">
              {sellerProfile.companyName} · {sellerProfile.sellerProduct}
            </span>
          </span>
        </div>

        {/* Collapsible Run Controls */}
        {showAdvanced && (
          <div className="mt-3.5 grid grid-cols-1 gap-3.5 rounded-xl border border-[#E5E3DC] bg-[#F7F6F2] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 flex justify-between text-[11.5px] font-medium text-[#4B5563]">
                <span>Target ACV (USD)</span>
                <span className="font-mono font-semibold text-[#111318] tabular-nums">
                  {formatUsd(form.dealSizeAcvUsd)}
                </span>
              </label>
              <input
                type="number"
                min={15000}
                max={2000000}
                step={10000}
                value={form.dealSizeAcvUsd}
                onChange={(e) =>
                  onChangeForm({ ...form, dealSizeAcvUsd: Number(e.target.value) || 140000 })
                }
                className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 font-mono text-[12px] text-[#111318] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex justify-between text-[11.5px] font-medium text-[#4B5563]">
                <span>Critic Pass Threshold</span>
                <span className="font-mono font-semibold text-[#111318] tabular-nums">
                  ≥ {form.criticThreshold}/100
                </span>
              </label>
              <input
                type="range"
                min={75}
                max={95}
                value={form.criticThreshold}
                onChange={(e) =>
                  onChangeForm({ ...form, criticThreshold: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-[#2563EB]"
              />
            </div>

            <div>
              <label className="mb-1.5 flex justify-between text-[11.5px] font-medium text-[#4B5563]">
                <span>Max Critic Retries</span>
                <span className="font-mono font-semibold text-[#111318] tabular-nums">
                  {form.maxRetries} pass(es)
                </span>
              </label>
              <div className="flex gap-1.5">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangeForm({ ...form, maxRetries: n })}
                    className={`flex-1 rounded-lg border py-1.5 font-mono text-[11.5px] font-semibold transition ${
                      form.maxRetries === n
                        ? 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-[#E5E3DC] bg-white text-[#4B5563] hover:border-[#D5D2C8] hover:text-[#111318]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-center gap-2 text-[12px]">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-[#111318]">
                <input
                  type="checkbox"
                  checked={!form.skipWebFetch}
                  onChange={(e) => onChangeForm({ ...form, skipWebFetch: !e.target.checked })}
                  className="accent-[#2563EB]"
                />
                <span>Live HTML Website Fetch (4s SSRF-safe)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[#4B5563]">
                <input
                  type="checkbox"
                  checked={form.injectAdversarialV1}
                  onChange={(e) =>
                    onChangeForm({ ...form, injectAdversarialV1: e.target.checked })
                  }
                  className="accent-[#2563EB]"
                />
                <span>Red-Team Stress Test (Inject [E99] in V1)</span>
              </label>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#DC2626]/25 bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#DC2626]">
            <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results Area */}
      {!result ? (
        isRunning ? (
          <div className="exec-card rounded-2xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE3] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF]">
                  <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
                </div>
                <div>
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                    7-Node Multi-Agent DAG Executing
                  </div>
                  <h3 className="font-serif text-[22px] leading-tight text-[#111318]">
                    Researching {form.companyName || form.companyUrl || 'Target Account'}…
                  </h3>
                </div>
              </div>
              <span className="rounded-full border border-[#2563EB]/25 bg-[#EFF6FF] px-3 py-1 font-mono text-[11px] font-medium text-[#2563EB]">
                SSRF-safe HTML fetch · Bounded Critic Gate
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { step: '01', name: '4-Tool Scout', detail: 'Live HTML scrape & [E1]–[E6] extraction' },
                { step: '02', name: 'Committee || ROI', detail: 'Power×Interest map & ACV payback math' },
                { step: '03', name: 'Writer ⇄ Critic', detail: 'Sentence-level grounding & buzzword gate' },
                { step: '04', name: 'CRM Exporter', detail: 'HubSpot v3 JSON, Sequence CSV & Brief' },
              ].map((node) => (
                <div
                  key={node.step}
                  className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3.5"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-semibold text-[#2563EB]">NODE {node.step}</span>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#2563EB]" />
                  </div>
                  <div className="mt-1.5 text-[13px] font-semibold text-[#111318]">{node.name}</div>
                  <div className="mt-0.5 text-[11.5px] text-[#6B7280]">{node.detail}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <section className="exec-card rounded-2xl p-6">
            {/* Instant Launch Starter Grid Header */}
            <div className="flex flex-col justify-between gap-4 border-b border-[#ECEAE3] pb-5 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/20 bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  <Sparkles className="h-3 w-3" />
                  Instant Launch Starter Grid · 7-Node Intelligence Pipeline
                </div>
                <h3 className="mt-2 font-serif text-[26px] leading-tight tracking-[-0.015em] text-[#111318]">
                  Launch a Live Enterprise Intelligence Loop in One Click
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-[#4B5563]">
                  Enter any custom domain above or launch one of these curated enterprise targets to
                  inspect live HTML evidence extraction, buying committee strategy, Red-Team Critic
                  convergence, and ACV-scaled ROI modeling.
                </p>
              </div>

              {/* 4 Expected Pipeline Output Pills */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { icon: Globe, label: 'Live HTML Scrape' },
                  { icon: Users, label: 'Buying Committee Map' },
                  { icon: ShieldCheck, label: 'Critic Convergence Score' },
                  { icon: Calculator, label: 'Editable ROI Model' },
                ].map((pill) => {
                  const Icon = pill.icon;
                  return (
                    <span
                      key={pill.label}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#374151]"
                    >
                      <Icon className="h-3 w-3 text-[#2563EB]" />
                      {pill.label}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* 3 Curated Live Enterprise Starter Cards */}
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {WORKSPACE_STARTER_CARDS.map((card) => (
                <div
                  key={card.target.companyName}
                  className="exec-card-hover flex flex-col justify-between rounded-xl border border-[#E5E3DC] bg-[#FAF9F6]/70 p-5"
                >
                  <div>
                    {/* Account Identity Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-serif text-[22px] leading-none text-[#111318]">
                            {card.target.companyName}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${card.accentBg} ${card.accentText}`}
                          >
                            {card.domain}
                          </span>
                        </div>
                        <div className="mt-1 text-[11.5px] text-[#6B7280]">{card.sector}</div>
                      </div>
                      <div className="rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1 text-right">
                        <div className="font-mono text-[9px] uppercase tracking-wider text-[#6B7280]">
                          Target ACV
                        </div>
                        <div className="font-mono text-[12px] font-bold text-[#111318] tabular-nums">
                          {formatUsd(card.target.dealSizeAcvUsd)}
                        </div>
                      </div>
                    </div>

                    {/* Persona Pill */}
                    <div className="mt-3 rounded-lg border border-[#ECEAE3] bg-white px-3 py-1.5 text-[11.5px] text-[#4B5563]">
                      <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
                        Buyer:{' '}
                      </span>
                      <span className="font-medium text-[#111318]">{card.target.targetPersona}</span>
                    </div>

                    {/* Expected 7-Node Pipeline Outputs */}
                    <div className="mt-3.5 space-y-2">
                      <div className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
                        Expected 7-Node Pipeline Outputs
                      </div>
                      <div className="space-y-1.5 text-[11.5px] leading-snug text-[#374151]">
                        <div className="flex items-start gap-2">
                          <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                          <span>
                            <strong className="text-[#111318]">Live HTML Scrape:</strong>{' '}
                            {card.outputs.scrape}
                          </span>
                        </div>
                        <div className="flex items-start gap-2">
                          <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                          <span>
                            <strong className="text-[#111318]">Buying Committee Map:</strong>{' '}
                            {card.outputs.committee}
                          </span>
                        </div>
                        <div className="flex items-start gap-2">
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
                          <span>
                            <strong className="text-[#111318]">Critic Convergence Score:</strong>{' '}
                            {card.outputs.critic}
                          </span>
                        </div>
                        <div className="flex items-start gap-2">
                          <Calculator className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                          <span>
                            <strong className="text-[#111318]">Editable ROI Model:</strong>{' '}
                            {card.outputs.roi}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 1-Click Trigger */}
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => onQuickTarget(card.target)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-[12.5px] font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8] disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Run Live Intelligence Loop →</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="exec-card rounded-xl p-4">
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280]">
                Projected Annual Value
              </div>
              <div className="mt-1.5 font-mono text-[23px] font-semibold tracking-tight text-[#2563EB] tabular-nums">
                {formatUsd(result.strategist.roi.annualSavingsUsd)}
                <span className="ml-1 text-[12px] font-normal text-[#6B7280]">/yr</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#4B5563] tabular-nums">
                {result.strategist.roi.roiMultiple}x ROI on{' '}
                {formatUsd(result.strategist.roi.dealSizeAcvUsd)} ACV
              </div>
            </div>

            <div className="exec-card rounded-xl p-4">
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280]">
                Payback &amp; Delay Cost
              </div>
              <div className="mt-1.5 font-mono text-[23px] font-semibold tracking-tight text-[#111318] tabular-nums">
                {result.strategist.roi.paybackMonths}
                <span className="ml-1 text-[12px] font-normal text-[#6B7280]">months</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#EA580C] tabular-nums">
                {formatUsd(result.strategist.roi.monthlyCostOfInactionUsd)}/mo cost of inaction
              </div>
            </div>

            <div className="exec-card rounded-xl p-4">
              <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280]">
                <span>Red-Team Critic Gate</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    result.converged ? 'bg-[#059669]' : 'bg-[#EA580C]'
                  }`}
                />
              </div>
              <div className="mt-1.5 font-mono text-[23px] font-semibold tracking-tight text-[#059669] tabular-nums">
                {result.finalCritique.totalScore}
                <span className="text-[13px] font-normal text-[#6B7280]">/100</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#4B5563] tabular-nums">
                {result.scoreProgression.join(' → ')} · {result.finalCritique.verifiedClaimCount}/
                {result.finalCritique.totalAuditedClaims} claims verified
              </div>
            </div>

            <div className="exec-card rounded-xl p-4">
              <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280]">
                <span>Live Website Intelligence</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    result.scout.liveFetch.reachable
                      ? 'bg-[#059669]'
                      : result.scout.liveFetch.status === 'blocked-ssrf'
                        ? 'bg-[#DC2626]'
                        : 'bg-[#9CA3AF]'
                  }`}
                />
              </div>
              <div className="mt-1.5 font-mono text-[16px] font-semibold text-[#111318] tabular-nums">
                {result.scout.liveFetch.reachable
                  ? `HTTP ${result.scout.liveFetch.httpStatus} · ${result.scout.liveFetch.extractedQuotes.length} quotes`
                  : result.scout.liveFetch.status === 'blocked-ssrf'
                    ? 'SSRF Blocked'
                    : 'Structured Fallback'}
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-[#6B7280]">
                {result.scout.evidence.length} cited records · {result.metrics.totalLatencyMs}ms
              </div>
            </div>
          </div>

          {/* Sub-View Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DC] pb-2.5">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'executive', label: 'Executive Summary', icon: Mail },
                  { id: 'trace', label: 'Trace & Live DAG', icon: Activity },
                  { id: 'audit', label: 'Claim Audit & Diff', icon: ShieldCheck },
                  { id: 'committee', label: 'Committee & ROI', icon: Users },
                  { id: 'exports', label: 'Exports', icon: Download },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeSubView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSubViewChange(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition ${
                      active
                        ? 'border-[#2563EB]/25 bg-white text-[#111318] shadow-xs'
                        : 'border-transparent text-[#6B7280] hover:bg-white/70 hover:text-[#111318]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${active ? 'text-[#2563EB]' : 'text-[#6B7280]'}`}
                    />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {result.accountMemory.recalled && (
                <span className="rounded-full border border-[#E5E3DC] bg-white px-2.5 py-1 font-mono text-[10.5px] text-[#4B5563]">
                  Memory recalled ({result.accountMemory.priorRunCount} prior)
                </span>
              )}
              <button
                type="button"
                onClick={() => onSendWebhook(result)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111318] shadow-xs transition hover:border-[#2563EB]/40 hover:text-[#2563EB]"
              >
                <Send className="h-3.5 w-3.5 text-[#2563EB]" />
                Send to Webhook
              </button>
            </div>
          </div>

          {/* 1. EXECUTIVE SUMMARY (DEFAULT) */}
          {activeSubView === 'executive' && (
            <div className="space-y-5">
              {/* Prominent Executive Revenue Charts (ROI Waterfall + Critic Convergence & Grounding) */}
              <RevenueCharts result={result} />

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                {/* Left: 4 Coordinated Grounded Artifacts */}
                <div className="exec-card rounded-xl xl:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE3] px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          { id: 'email', label: 'Day-1 Email', icon: Mail },
                          { id: 'linkedin', label: 'Day-3 LinkedIn', icon: MessageSquare },
                          { id: 'memo', label: 'Day-7 Exec Memo', icon: Briefcase },
                          { id: 'battlecard', label: 'Battlecard', icon: FileCheck2 },
                        ] as const
                      ).map((c) => {
                        const Icon = c.icon;
                        const active = channel === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setChannel(c.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition ${
                              active
                                ? 'bg-[#EFF6FF] text-[#2563EB]'
                                : 'text-[#6B7280] hover:bg-[#F7F6F2] hover:text-[#111318]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {c.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const content =
                          channel === 'email'
                            ? `Subject: ${result.finalDraft.coldEmail.subject}\n\n${result.finalDraft.coldEmail.body}`
                            : channel === 'linkedin'
                              ? result.finalDraft.linkedinDm
                              : channel === 'memo'
                                ? `${result.finalDraft.executiveMemo.title}\n\n${result.finalDraft.executiveMemo.body}`
                                : result.exports.executiveMarkdownBrief;
                        copyText(channel, content);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] px-2.5 py-1 text-[11.5px] font-medium text-[#111318] transition hover:border-[#D5D2C8] hover:bg-[#ECEAE3]"
                    >
                      {copiedKey === channel ? (
                        <Check className="h-3.5 w-3.5 text-[#059669]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#6B7280]" />
                      )}
                      {copiedKey === channel ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="p-5">
                    {channel === 'email' && (
                      <div className="space-y-4">
                        <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] px-4 py-3">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                            Subject
                          </div>
                          <div className="mt-0.5 text-[14.5px] font-semibold text-[#111318]">
                            {result.finalDraft.coldEmail.subject}
                          </div>
                        </div>
                        <div className="whitespace-pre-line text-[14px] leading-[1.72] text-[#1F2937]">
                          <CitedText
                            text={result.finalDraft.coldEmail.body}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                        <div className="flex items-center justify-between border-t border-[#ECEAE3] pt-3 font-mono text-[11px] text-[#6B7280]">
                          <span>{result.finalDraft.wordCounts.coldEmail} words</span>
                          <span>Click any [E#] tag to inspect verified source →</span>
                        </div>
                      </div>
                    )}

                    {channel === 'linkedin' && (
                      <div className="space-y-4">
                        <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-4 text-[14px] leading-[1.72] text-[#1F2937]">
                          <CitedText
                            text={result.finalDraft.linkedinDm}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                        <div className="font-mono text-[11px] text-[#6B7280]">
                          Day {result.finalDraft.linkedinDay} follow-up ·{' '}
                          {result.finalDraft.wordCounts.linkedinDm} words
                        </div>
                      </div>
                    )}

                    {channel === 'memo' && (
                      <div className="space-y-4">
                        <div>
                          <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#6B7280]">
                            To: {result.finalDraft.executiveMemo.recipient}
                          </div>
                          <h3 className="mt-1 font-serif text-[22px] leading-snug text-[#111318]">
                            {result.finalDraft.executiveMemo.title}
                          </h3>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {result.finalDraft.executiveMemo.keyMetrics.map((m) => (
                            <div
                              key={m}
                              className="rounded-lg border border-[#ECEAE3] bg-[#F7F6F2] px-3 py-2 font-mono text-[11px] font-medium text-[#111318]"
                            >
                              {m}
                            </div>
                          ))}
                        </div>
                        <div className="whitespace-pre-line text-[14px] leading-[1.72] text-[#1F2937]">
                          <CitedText
                            text={result.finalDraft.executiveMemo.body}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                      </div>
                    )}

                    {channel === 'battlecard' && (
                      <div className="space-y-3 text-[13.5px] leading-relaxed text-[#1F2937]">
                        <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-4">
                          <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                            Executive Summary
                          </div>
                          <CitedText
                            text={result.finalDraft.battlecard.executiveSummary}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                        <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-4">
                          <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                            Why Now
                          </div>
                          <CitedText
                            text={result.finalDraft.battlecard.whyNow}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                        <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-4">
                          <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                            Competitive Trap &amp; ROI Proof
                          </div>
                          <p>
                            <CitedText
                              text={result.finalDraft.battlecard.competitiveTrap}
                              validIds={validEvidenceIds}
                              selectedId={selectedEvidenceId}
                              onSelect={handleSelectEvidence}
                            />
                          </p>
                          <p className="mt-2 text-[#4B5563]">
                            <CitedText
                              text={result.finalDraft.battlecard.roiProof}
                              validIds={validEvidenceIds}
                              selectedId={selectedEvidenceId}
                              onSelect={handleSelectEvidence}
                            />
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-4">
                          <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                            Discovery Questions
                          </div>
                          <ul className="space-y-2 text-[13px]">
                            {result.finalDraft.battlecard.discoveryQuestions.map((q, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="font-mono font-semibold text-[#2563EB]">
                                  0{i + 1}.
                                </span>
                                <span>
                                  <CitedText
                                    text={q}
                                    validIds={validEvidenceIds}
                                    selectedId={selectedEvidenceId}
                                    onSelect={handleSelectEvidence}
                                  />
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Verified Evidence Registry & Live Extracted Signals */}
                <div className="space-y-4 xl:col-span-5">
                  {/* Live HTML Signal Card when fetched */}
                  {result.scout.liveFetch.reachable && (
                    <div className="exec-card rounded-xl p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#059669]" />
                          <span className="text-[12.5px] font-semibold text-[#111318]">
                            Live HTML Extracted from {result.scout.domain}
                          </span>
                        </div>
                        <a
                          href={result.scout.liveFetch.finalUrl || result.input.companyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#059669]/25 bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#059669] hover:bg-[#D1FAE5]"
                        >
                          HTTP {result.scout.liveFetch.httpStatus}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      {result.scout.liveFetch.title && (
                        <div className="mt-2 text-[12.5px] font-medium text-[#4B5563]">
                          {result.scout.liveFetch.title}
                        </div>
                      )}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {[
                          ...result.scout.liveFetch.pricingSignals,
                          ...result.scout.liveFetch.enterpriseSignals,
                          ...result.scout.liveFetch.securitySignals,
                          ...result.scout.liveFetch.techHints,
                        ]
                          .slice(0, 8)
                          .map((sig) => (
                            <span
                              key={sig}
                              className="rounded-full border border-[#E5E3DC] bg-[#F7F6F2] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[#111318]"
                            >
                              {sig}
                            </span>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Evidence Registry [E1..E6] */}
                  <div className="exec-card rounded-xl p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-serif text-[19px] leading-tight text-[#111318]">
                        Verified Evidence Registry
                      </span>
                      <span className="font-mono text-[10.5px] text-[#6B7280] tabular-nums">
                        {result.scout.evidence.length} records
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {result.scout.evidence.map((ev: EvidenceItem) => {
                        const highlighted = selectedEvidenceId === ev.id;
                        return (
                          <div
                            key={ev.id}
                            onClick={() => setSelectedEvidenceId(ev.id)}
                            className={`cursor-pointer rounded-xl border p-3 transition ${
                              highlighted
                                ? 'border-[#2563EB] bg-[#EFF6FF]/65 ring-1 ring-[#2563EB]/20'
                                : 'border-[#ECEAE3] bg-[#F7F6F2]/75 hover:border-[#D5D2C8] hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold ${
                                    highlighted
                                      ? 'bg-[#2563EB] text-white'
                                      : 'border border-[#2563EB]/20 bg-[#EFF6FF] text-[#2563EB]'
                                  }`}
                                >
                                  [{ev.id}]
                                </span>
                                <span className="font-mono text-[10.5px] text-[#4B5563]">
                                  {ev.category}
                                </span>
                                {ev.liveExtracted && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#059669]">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                                    live html
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[10.5px] font-medium text-[#6B7280] tabular-nums">
                                {Math.round(ev.confidence * 100)}%
                              </span>
                            </div>
                            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#1F2937]">
                              {ev.claim}
                            </p>
                            <div className="mt-1 font-mono text-[10px] text-[#6B7280]">
                              {ev.source}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. TRACE WATERFALL & 7-NODE LIVE DAG */}
          {activeSubView === 'trace' && <TraceWaterfallDag result={result} />}

          {/* 3. CLAIM AUDIT & V1 -> FINAL DIFF */}
          {activeSubView === 'audit' && (
            <div className="space-y-4">
              {/* 5-Dimension Weighted Rubric */}
              <div className="exec-card rounded-xl p-5">
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-serif text-[20px] leading-tight text-[#111318]">
                    Final Weighted Critic Rubric ({result.finalCritique.totalScore}/100)
                  </span>
                  <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                    Gate ≥ {result.input.criticThreshold} · {result.finalCritique.activeBuzzwordCount} buzzword rules enforced
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {result.finalCritique.dimensions.map((d) => {
                    const pct = Math.round((d.score / Math.max(1, d.maxScore)) * 100);
                    return (
                      <div
                        key={d.key}
                        className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2]/75 p-3.5"
                      >
                        <div className="text-[11.5px] font-medium text-[#4B5563]">{d.name}</div>
                        <div className="mt-1.5 font-mono text-[20px] font-semibold text-[#111318] tabular-nums">
                          {d.score}
                          <span className="text-[11.5px] font-normal text-[#6B7280]">
                            /{d.maxScore}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E3DC]">
                          <div
                            className="h-full rounded-full bg-[#2563EB]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-2 text-[11px] leading-snug text-[#6B7280]">
                          {d.notes}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sentence-Level Claim Audit Table */}
              <div className="exec-card rounded-xl p-5">
                <div className="mb-3.5 flex items-center justify-between">
                  <span className="font-serif text-[20px] leading-tight text-[#111318]">
                    Sentence-Level Claim-to-Evidence Audit Matrix (Final V{result.totalIterations})
                  </span>
                  <span className="rounded-full border border-[#059669]/25 bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#059669] tabular-nums">
                    {result.finalCritique.verifiedClaimCount}/
                    {result.finalCritique.totalAuditedClaims} verified
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#E5E3DC] bg-[#F7F6F2] font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                        <th className="px-3 py-2.5">ID</th>
                        <th className="px-3 py-2.5">Channel</th>
                        <th className="px-3 py-2.5">Claim Sentence</th>
                        <th className="px-3 py-2.5">Citations</th>
                        <th className="px-3 py-2.5">Verdict</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECEAE3]">
                      {result.finalCritique.claimAudit.map((row) => (
                        <tr key={row.id} className="transition hover:bg-[#F7F6F2]/70">
                          <td className="px-3 py-2.5 font-mono text-[11px] text-[#6B7280]">
                            {row.id}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-[#4B5563]">
                            {row.channel}
                          </td>
                          <td className="px-3 py-2.5 text-[#1F2937]">{row.claimText}</td>
                          <td className="px-3 py-2.5 font-mono text-[11px] font-medium text-[#2563EB]">
                            {row.citedEvidenceIds.length
                              ? row.citedEvidenceIds.map((c) => `[${c}]`).join(' ')
                              : '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                row.verdict === 'VERIFIED'
                                  ? 'border-[#059669]/25 bg-[#ECFDF5] text-[#059669]'
                                  : row.verdict === 'BUZZWORD'
                                    ? 'border-[#EA580C]/25 bg-[#FFF7ED] text-[#EA580C]'
                                    : 'border-[#DC2626]/25 bg-[#FEF2F2] text-[#DC2626]'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  row.verdict === 'VERIFIED'
                                    ? 'bg-[#059669]'
                                    : row.verdict === 'BUZZWORD'
                                      ? 'bg-[#EA580C]'
                                      : 'bg-[#DC2626]'
                                }`}
                              />
                              {row.verdict}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* V1 -> Final Diff (Dark Contrast Code Surface) */}
              {latestDiff && (
                <div className="exec-card rounded-xl p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-serif text-[20px] leading-tight text-[#111318]">
                      <GitCompare className="h-4 w-4 text-[#2563EB]" />
                      Revision Diff (V{result.totalIterations - 1} → V{result.totalIterations})
                    </div>
                    <div className="flex gap-3 font-mono text-[11px] text-[#4B5563] tabular-nums">
                      <span className="text-[#059669]">+{latestDiff.summary.linesAdded} added</span>
                      <span className="text-[#DC2626]">-{latestDiff.summary.linesRemoved} removed</span>
                      <span className="text-[#EA580C]">{latestDiff.summary.buzzwordsRemoved} buzzwords stripped</span>
                    </div>
                  </div>
                  <div className="code-surface space-y-1 rounded-xl border border-[#1F2937] bg-[#111827] p-4 font-mono text-[11.5px] leading-relaxed">
                    {latestDiff.coldEmailBody.map((line, idx) => (
                      <div
                        key={idx}
                        className={`rounded px-2 py-0.5 ${
                          line.type === 'added'
                            ? 'bg-[#10B981]/15 text-[#A7F3D0]'
                            : line.type === 'removed'
                              ? 'bg-[#EF4444]/15 text-[#FCA5A5] line-through'
                              : 'text-[#9CA3AF]'
                        }`}
                      >
                        {line.type === 'added' ? '+ ' : line.type === 'removed' ? '- ' : '  '}
                        {line.text}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. COMMITTEE & ROI */}
          {activeSubView === 'committee' && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div className="space-y-4 xl:col-span-5">
                <BuyingCommitteeQuadrantChart
                  personas={result.strategist.personas}
                  runKey={result.runId}
                />
                <div className="exec-card rounded-xl p-5">
                  <div className="mb-3 font-serif text-[19px] leading-tight text-[#111318]">
                    Quantified ROI Assumptions
                  </div>
                  <div className="space-y-2">
                    {result.strategist.roi.assumptions.map((a) => (
                      <div
                        key={a.label}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#ECEAE3] bg-[#F7F6F2] px-3 py-2 text-[12px]"
                      >
                        <span className="text-[#4B5563]">{a.label}</span>
                        <span className="font-mono text-[11.5px] font-semibold text-[#111318] tabular-nums">
                          {a.value}{' '}
                          <span className="text-[#2563EB]">[{a.sourceEvidenceId}]</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3.5 xl:col-span-7">
                {result.strategist.personas.map((p) => (
                  <div key={p.role} className="exec-card rounded-xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                          {p.role}
                        </span>
                        <h4 className="mt-0.5 text-[15px] font-semibold text-[#111318]">
                          {p.title}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 rounded-full border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-1 font-mono text-[11px] text-[#4B5563] tabular-nums">
                        <span>Power {p.powerScore}</span>
                        <span>·</span>
                        <span>Interest {p.interestScore}</span>
                        <span>·</span>
                        <span className="font-semibold text-[#111318]">{p.stance}</span>
                      </div>
                    </div>
                    <p className="mt-2.5 text-[13px] leading-relaxed text-[#1F2937]">
                      {p.winTheme}
                    </p>
                    <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {p.objectionTree.map((branch, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-3 text-[12px]"
                        >
                          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#EA580C]">
                            {branch.trigger}
                          </div>
                          <div className="mt-1 font-medium text-[#111318]">
                            “{branch.objection}”
                          </div>
                          <div className="mt-1.5 leading-relaxed text-[#4B5563]">
                            → {branch.rebuttal}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. EXPORTS */}
          {activeSubView === 'exports' && (
            <div className="exec-card rounded-xl p-5">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'hubspot', label: 'HubSpot Deal JSON' },
                      { id: 'csv', label: 'Sequence CSV' },
                      { id: 'markdown', label: 'Executive Brief (.md)' },
                      { id: 'raw-json', label: 'Full OTel Run JSON' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setExportFmt(f.id)}
                      className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
                        exportFmt === f.id
                          ? 'bg-[#EFF6FF] text-[#2563EB]'
                          : 'text-[#6B7280] hover:bg-[#F7F6F2] hover:text-[#111318]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const text =
                        exportFmt === 'hubspot'
                          ? JSON.stringify(result.exports.hubspotDealPayload, null, 2)
                          : exportFmt === 'csv'
                            ? result.exports.outreachSequenceCsv
                            : exportFmt === 'markdown'
                              ? result.exports.executiveMarkdownBrief
                              : JSON.stringify(result, null, 2);
                      copyText(`exp-${exportFmt}`, text);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-1.5 text-[12px] font-medium text-[#111318] transition hover:border-[#D5D2C8] hover:bg-[#ECEAE3]"
                  >
                    {copiedKey === `exp-${exportFmt}` ? (
                      <Check className="h-3.5 w-3.5 text-[#059669]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#6B7280]" />
                    )}
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const slug = result.scout.domain.replace(/[^a-z0-9]+/gi, '-');
                      if (exportFmt === 'hubspot') {
                        downloadFile(
                          `warroom-${slug}-hubspot.json`,
                          JSON.stringify(result.exports.hubspotDealPayload, null, 2),
                          'application/json'
                        );
                      } else if (exportFmt === 'csv') {
                        downloadFile(
                          `warroom-${slug}-sequence.csv`,
                          result.exports.outreachSequenceCsv,
                          'text/csv'
                        );
                      } else if (exportFmt === 'markdown') {
                        downloadFile(
                          `warroom-${slug}-brief.md`,
                          result.exports.executiveMarkdownBrief,
                          'text/markdown'
                        );
                      } else {
                        downloadFile(
                          `warroom-${slug}-trace.json`,
                          JSON.stringify(result, null, 2),
                          'application/json'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
              </div>

              <pre className="code-surface max-h-[440px] overflow-auto rounded-xl border border-[#1F2937] bg-[#111827] p-4 font-mono text-[11.5px] leading-relaxed text-[#E5E7EB]">
                {exportFmt === 'hubspot'
                  ? JSON.stringify(result.exports.hubspotDealPayload, null, 2)
                  : exportFmt === 'csv'
                    ? result.exports.outreachSequenceCsv
                    : exportFmt === 'markdown'
                      ? result.exports.executiveMarkdownBrief
                      : JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}
        </>
      )}
    </div>
  );
}
