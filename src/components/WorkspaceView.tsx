'use client';

import {
  Activity,
  ArrowRight,
  Briefcase,
  Building2,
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
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { STARTER_TARGETS, type QuickResearchTarget } from '@/components/CommandPalette';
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
            className={`mx-0.5 inline-flex items-center rounded px-1 py-0.5 font-mono text-[10px] font-medium transition ${
              !valid
                ? 'border border-[#ef4444]/40 bg-[#ef4444]/15 text-[#ef4444]'
                : active
                  ? 'bg-[#5e6ad2] text-white'
                  : 'border border-white/[0.08] bg-white/[0.04] text-[#d0d6e0] hover:border-[#7170ff]/60 hover:text-white'
            }`}
          >
            [{id}]
          </button>
        );
      })}
    </>
  );
}

function PowerInterestMatrix({ result }: { result: RunResult }) {
  const roleDot: Record<string, { color: string; short: string }> = {
    Champion: { color: '#10b981', short: 'CH' },
    'Economic Buyer': { color: '#7170ff', short: 'EB' },
    'Technical Blocker': { color: '#f59e0b', short: 'TB' },
  };

  return (
    <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[12px] font-medium text-[#f7f8f8]">
          Buying Committee Power / Interest 2×2
        </span>
        <span className="font-mono text-[10px] text-[#62666d]">
          X: Interest · Y: Power
        </span>
      </div>
      <svg viewBox="0 0 420 230" className="w-full max-w-[440px]">
        <rect x="38" y="14" width="176" height="92" fill="rgba(255,255,255,0.015)" stroke="rgba(255,255,255,0.06)" />
        <rect x="214" y="14" width="176" height="92" fill="rgba(94,106,210,0.06)" stroke="rgba(255,255,255,0.06)" />
        <rect x="38" y="106" width="176" height="92" fill="rgba(255,255,255,0.01)" stroke="rgba(255,255,255,0.06)" />
        <rect x="214" y="106" width="176" height="92" fill="rgba(255,255,255,0.015)" stroke="rgba(255,255,255,0.06)" />

        <text x="46" y="28" fill="#62666d" fontSize="8.5" fontFamily="monospace">KEEP SATISFIED</text>
        <text x="222" y="28" fill="#8a8f98" fontSize="8.5" fontFamily="monospace">MANAGE CLOSELY</text>
        <text x="46" y="120" fill="#62666d" fontSize="8.5" fontFamily="monospace">MONITOR</text>
        <text x="222" y="120" fill="#62666d" fontSize="8.5" fontFamily="monospace">KEEP INFORMED</text>

        {result.strategist.personas.map((p) => {
          const cx = 38 + (Math.max(8, Math.min(95, p.interestScore)) / 100) * 352;
          const cy = 198 - (Math.max(8, Math.min(95, p.powerScore)) / 100) * 184;
          const style = roleDot[p.role] || { color: '#7170ff', short: 'BP' };
          return (
            <g key={p.role}>
              <circle cx={cx} cy={cy} r="12" fill="#191a1b" stroke={style.color} strokeWidth="1.5" />
              <text x={cx} y={cy + 3.5} fill="#f7f8f8" fontSize="9" fontWeight="600" fontFamily="monospace" textAnchor="middle">
                {style.short}
              </text>
            </g>
          );
        })}

        <text x="214" y="218" fill="#62666d" fontSize="9" fontFamily="monospace" textAnchor="middle">
          INTEREST / ENGAGEMENT →
        </text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[#8a8f98]">
        {result.strategist.personas.map((p) => (
          <span key={p.role} className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: roleDot[p.role]?.color || '#7170ff' }}
            />
            <span>{p.role}:</span>
            <span className="font-mono text-[#d0d6e0] tabular-nums">
              {p.powerScore}/{p.interestScore}
            </span>
          </span>
        ))}
      </div>
    </div>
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
    <div className="space-y-5">
      {/* Subtle Consistent Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#f7f8f8]">
            Account Intelligence Workspace
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#8a8f98]">
            Research any live company URL through the 7-node DAG to generate Critic-verified outreach, buying committee strategy, and ROI math.
          </p>
        </div>
      </div>

      {/* Prominent Self-Serve "Your Business Setup" Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#7170ff]/25 bg-[#0f1011] px-4 py-3.5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#7170ff]/35 bg-[#5e6ad2]/15">
            <Building2 className="h-4 w-4 text-[#7170ff]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#7170ff]">
                Your Business Setup
              </span>
              <span className="rounded border border-white/[0.08] bg-[#191a1b] px-1.5 py-0.5 font-mono text-[10px] text-[#d0d6e0]">
                {sellerProfile.companyName}
              </span>
            </div>
            <div className="mt-0.5 truncate text-[13px] font-medium text-[#f7f8f8]">
              Pitching: <span className="text-[#d0d6e0]">{sellerProfile.sellerProduct}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pl-11 lg:pl-0">
          {/* Quick Inline Outreach Tone Toggle */}
          <div className="flex items-center gap-1 rounded-md border border-white/[0.07] bg-[#08090a] p-0.5">
            <span className="px-2 font-mono text-[10px] uppercase text-[#62666d]">Tone</span>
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
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-[#5e6ad2] text-white'
                      : 'text-[#8a8f98] hover:bg-[#191a1b] hover:text-[#d0d6e0]'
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
            className="inline-flex items-center gap-1.5 rounded-md border border-[#7170ff]/45 bg-[#5e6ad2]/15 px-3 py-1.5 text-[12px] font-medium text-[#f7f8f8] transition hover:bg-[#5e6ad2] hover:text-white"
          >
            <span>Customize for Your Business</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Crisp Target Launcher Bar */}
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRun();
          }}
          className="grid grid-cols-1 gap-2.5 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
              Target Account
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => onChangeForm({ ...form, companyName: e.target.value })}
              placeholder="e.g. Stripe, Notion, Figma"
              className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 text-[13px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
              Company Domain / URL (Live HTML Fetch)
            </label>
            <div className="relative">
              <Globe className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#62666d]" />
              <input
                type="text"
                value={form.companyUrl}
                onBlur={handleDomainBlur}
                onChange={(e) => onChangeForm({ ...form, companyUrl: e.target.value })}
                placeholder="https://stripe.com"
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] py-2 pl-8 pr-3 font-mono text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
              Target Buyer Persona
            </label>
            <input
              type="text"
              value={form.targetPersona}
              onChange={(e) => onChangeForm({ ...form, targetPersona: e.target.value })}
              placeholder="VP of Engineering"
              className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 text-[13px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2 lg:col-span-3">
            <button
              type="submit"
              disabled={isRunning}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#5e6ad2] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#7170ff] disabled:opacity-60"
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
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-2 text-[12px] text-[#8a8f98] transition hover:bg-[#222428] hover:text-[#f7f8f8]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {showAdvanced ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </form>

        {/* Subtle Starter Examples Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#62666d]">Quick target:</span>
            {STARTER_TARGETS.map((t) => {
              const host = t.companyUrl.replace(/^https?:\/\//, '');
              const active = form.companyUrl.toLowerCase().includes(host);
              return (
                <button
                  key={t.companyName}
                  type="button"
                  onClick={() => onQuickTarget(t)}
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] transition ${
                    active
                      ? 'border-[#7170ff]/60 bg-[#5e6ad2]/15 text-[#f7f8f8]'
                      : 'border-white/[0.07] bg-white/[0.02] text-[#8a8f98] hover:border-white/[0.14] hover:text-[#d0d6e0]'
                  }`}
                >
                  {host}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-[11px] text-[#62666d]">
            Seller: <span className="text-[#8a8f98]">{sellerProfile.companyName} · {sellerProfile.sellerProduct}</span>
          </span>
        </div>

        {/* Collapsible Run Controls */}
        {showAdvanced && (
          <div className="mt-3 grid grid-cols-1 gap-3 rounded-md border border-white/[0.06] bg-[#08090a] p-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 flex justify-between text-[11px] text-[#8a8f98]">
                <span>Target ACV (USD)</span>
                <span className="font-mono text-[#d0d6e0] tabular-nums">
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
                className="w-full rounded border border-white/[0.08] bg-[#0f1011] px-2.5 py-1.5 font-mono text-[12px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 flex justify-between text-[11px] text-[#8a8f98]">
                <span>Critic Pass Threshold</span>
                <span className="font-mono text-[#d0d6e0] tabular-nums">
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
                className="mt-1.5 w-full accent-[#5e6ad2]"
              />
            </div>

            <div>
              <label className="mb-1 flex justify-between text-[11px] text-[#8a8f98]">
                <span>Max Critic Retries</span>
                <span className="font-mono text-[#d0d6e0] tabular-nums">
                  {form.maxRetries} pass(es)
                </span>
              </label>
              <div className="flex gap-1.5">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangeForm({ ...form, maxRetries: n })}
                    className={`flex-1 rounded border py-1 font-mono text-[11px] transition ${
                      form.maxRetries === n
                        ? 'border-[#7170ff] bg-[#5e6ad2]/20 text-[#f7f8f8]'
                        : 'border-white/[0.07] bg-[#0f1011] text-[#8a8f98] hover:text-[#d0d6e0]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-center gap-2 text-[12px]">
              <label className="flex cursor-pointer items-center gap-2 text-[#d0d6e0]">
                <input
                  type="checkbox"
                  checked={!form.skipWebFetch}
                  onChange={(e) => onChangeForm({ ...form, skipWebFetch: !e.target.checked })}
                  className="accent-[#5e6ad2]"
                />
                <span>Live HTML Website Fetch (4s SSRF-safe)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[#8a8f98]">
                <input
                  type="checkbox"
                  checked={form.injectAdversarialV1}
                  onChange={(e) =>
                    onChangeForm({ ...form, injectAdversarialV1: e.target.checked })
                  }
                  className="accent-[#5e6ad2]"
                />
                <span>Red-Team Stress Test (Inject [E99] in V1)</span>
              </label>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-md border border-[#ef4444]/30 bg-[#ef4444]/10 px-3 py-2 text-[12px] text-[#f7f8f8]">
            <span className="h-2 w-2 rounded-full bg-[#ef4444]" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results Area */}
      {!result ? (
        <div className="flex h-60 items-center justify-center rounded-lg border border-white/[0.07] bg-[#0f1011] font-mono text-[12px] text-[#8a8f98]">
          {isRunning
            ? 'Executing 7-node multi-agent DAG (Scout HTML fetch → Committee || ROI → Writer ⇄ Critic)...'
            : 'Enter any company domain above and run the intelligence loop.'}
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
              <div className="text-[11px] font-medium text-[#8a8f98]">
                Projected Annual Value
              </div>
              <div className="mt-1.5 font-mono text-[22px] font-semibold tracking-tight text-[#f7f8f8] tabular-nums">
                {formatUsd(result.strategist.roi.annualSavingsUsd)}
                <span className="ml-1 text-[12px] font-normal text-[#8a8f98]">/yr</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#62666d] tabular-nums">
                {result.strategist.roi.roiMultiple}x ROI on{' '}
                {formatUsd(result.strategist.roi.dealSizeAcvUsd)} ACV
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
              <div className="text-[11px] font-medium text-[#8a8f98]">
                Payback &amp; Delay Cost
              </div>
              <div className="mt-1.5 font-mono text-[22px] font-semibold tracking-tight text-[#f7f8f8] tabular-nums">
                {result.strategist.roi.paybackMonths}
                <span className="ml-1 text-[12px] font-normal text-[#8a8f98]">months</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#62666d] tabular-nums">
                {formatUsd(result.strategist.roi.monthlyCostOfInactionUsd)}/mo cost of inaction
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#8a8f98]">
                <span>Red-Team Critic Gate</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    result.converged ? 'bg-[#10b981]' : 'bg-[#f59e0b]'
                  }`}
                />
              </div>
              <div className="mt-1.5 font-mono text-[22px] font-semibold tracking-tight text-[#f7f8f8] tabular-nums">
                {result.finalCritique.totalScore}
                <span className="text-[13px] font-normal text-[#62666d]">/100</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#62666d] tabular-nums">
                {result.scoreProgression.join(' → ')} · {result.finalCritique.verifiedClaimCount}/
                {result.finalCritique.totalAuditedClaims} claims verified
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#8a8f98]">
                <span>Live Website Intelligence</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    result.scout.liveFetch.reachable
                      ? 'bg-[#10b981]'
                      : result.scout.liveFetch.status === 'blocked-ssrf'
                        ? 'bg-[#ef4444]'
                        : 'bg-[#8a8f98]'
                  }`}
                />
              </div>
              <div className="mt-1.5 font-mono text-[16px] font-semibold text-[#f7f8f8] tabular-nums">
                {result.scout.liveFetch.reachable
                  ? `HTTP ${result.scout.liveFetch.httpStatus} · ${result.scout.liveFetch.extractedQuotes.length} quotes`
                  : result.scout.liveFetch.status === 'blocked-ssrf'
                    ? 'SSRF Blocked'
                    : 'Structured Fallback'}
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-[#62666d]">
                {result.scout.evidence.length} cited records · {result.metrics.totalLatencyMs}ms
              </div>
            </div>
          </div>

          {/* Sub-View Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2">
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
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition ${
                      active
                        ? 'bg-white/[0.07] text-[#f7f8f8]'
                        : 'text-[#8a8f98] hover:bg-white/[0.03] hover:text-[#d0d6e0]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${active ? 'text-[#7170ff]' : 'text-[#62666d]'}`}
                    />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {result.accountMemory.recalled && (
                <span className="rounded border border-white/[0.07] bg-white/[0.02] px-2 py-1 font-mono text-[10px] text-[#8a8f98]">
                  Memory recalled ({result.accountMemory.priorRunCount} prior)
                </span>
              )}
              <button
                type="button"
                onClick={() => onSendWebhook(result)}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[12px] font-medium text-[#d0d6e0] transition hover:bg-[#222428]"
              >
                <Send className="h-3 w-3 text-[#7170ff]" />
                Send to Webhook
              </button>
            </div>
          </div>

          {/* 1. EXECUTIVE SUMMARY (DEFAULT) */}
          {activeSubView === 'executive' && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              {/* Left: 4 Coordinated Grounded Artifacts */}
              <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] xl:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] px-4 py-3">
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
                          className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[12px] font-medium transition ${
                            active
                              ? 'bg-[#222428] text-[#f7f8f8]'
                              : 'text-[#8a8f98] hover:text-[#d0d6e0]'
                          }`}
                        >
                          <Icon className="h-3 w-3" />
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
                    className="inline-flex items-center gap-1.5 rounded border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[11px] text-[#d0d6e0] hover:bg-[#222428]"
                  >
                    {copiedKey === channel ? (
                      <Check className="h-3 w-3 text-[#10b981]" />
                    ) : (
                      <Copy className="h-3 w-3 text-[#8a8f98]" />
                    )}
                    {copiedKey === channel ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="p-5">
                  {channel === 'email' && (
                    <div className="space-y-4">
                      <div className="rounded-md border border-white/[0.06] bg-[#08090a] px-3.5 py-2.5">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
                          Subject
                        </div>
                        <div className="mt-0.5 text-[14px] font-medium text-[#f7f8f8]">
                          {result.finalDraft.coldEmail.subject}
                        </div>
                      </div>
                      <div className="whitespace-pre-line text-[13.5px] leading-[1.68] text-[#d0d6e0]">
                        <CitedText
                          text={result.finalDraft.coldEmail.body}
                          validIds={validEvidenceIds}
                          selectedId={selectedEvidenceId}
                          onSelect={handleSelectEvidence}
                        />
                      </div>
                      <div className="flex items-center justify-between border-t border-white/[0.05] pt-3 font-mono text-[11px] text-[#62666d]">
                        <span>{result.finalDraft.wordCounts.coldEmail} words</span>
                        <span>Click any [E#] tag to inspect verified source →</span>
                      </div>
                    </div>
                  )}

                  {channel === 'linkedin' && (
                    <div className="space-y-4">
                      <div className="rounded-md border border-white/[0.06] bg-[#08090a] p-4 text-[13.5px] leading-[1.68] text-[#d0d6e0]">
                        <CitedText
                          text={result.finalDraft.linkedinDm}
                          validIds={validEvidenceIds}
                          selectedId={selectedEvidenceId}
                          onSelect={handleSelectEvidence}
                        />
                      </div>
                      <div className="font-mono text-[11px] text-[#62666d]">
                        Day {result.finalDraft.linkedinDay} follow-up ·{' '}
                        {result.finalDraft.wordCounts.linkedinDm} words
                      </div>
                    </div>
                  )}

                  {channel === 'memo' && (
                    <div className="space-y-4">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
                          To: {result.finalDraft.executiveMemo.recipient}
                        </div>
                        <h3 className="mt-1 text-[15px] font-semibold text-[#f7f8f8]">
                          {result.finalDraft.executiveMemo.title}
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {result.finalDraft.executiveMemo.keyMetrics.map((m) => (
                          <div
                            key={m}
                            className="rounded border border-white/[0.06] bg-[#08090a] px-3 py-2 font-mono text-[11px] text-[#d0d6e0]"
                          >
                            {m}
                          </div>
                        ))}
                      </div>
                      <div className="whitespace-pre-line text-[13.5px] leading-[1.68] text-[#d0d6e0]">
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
                    <div className="space-y-3 text-[13px] leading-relaxed text-[#d0d6e0]">
                      <div className="rounded-md border border-white/[0.06] bg-[#08090a] p-3.5">
                        <div className="mb-1 font-mono text-[10px] uppercase text-[#62666d]">
                          Executive Summary
                        </div>
                        <CitedText
                          text={result.finalDraft.battlecard.executiveSummary}
                          validIds={validEvidenceIds}
                          selectedId={selectedEvidenceId}
                          onSelect={handleSelectEvidence}
                        />
                      </div>
                      <div className="rounded-md border border-white/[0.06] bg-[#08090a] p-3.5">
                        <div className="mb-1 font-mono text-[10px] uppercase text-[#62666d]">
                          Why Now
                        </div>
                        <CitedText
                          text={result.finalDraft.battlecard.whyNow}
                          validIds={validEvidenceIds}
                          selectedId={selectedEvidenceId}
                          onSelect={handleSelectEvidence}
                        />
                      </div>
                      <div className="rounded-md border border-white/[0.06] bg-[#08090a] p-3.5">
                        <div className="mb-1 font-mono text-[10px] uppercase text-[#62666d]">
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
                        <p className="mt-2 text-[#8a8f98]">
                          <CitedText
                            text={result.finalDraft.battlecard.roiProof}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </p>
                      </div>
                      <div className="rounded-md border border-white/[0.06] bg-[#08090a] p-3.5">
                        <div className="mb-1.5 font-mono text-[10px] uppercase text-[#62666d]">
                          Discovery Questions
                        </div>
                        <ul className="space-y-1.5 text-[12.5px]">
                          {result.finalDraft.battlecard.discoveryQuestions.map((q, i) => (
                            <li key={i} className="flex gap-2">
                              <span className="font-mono text-[#62666d]">0{i + 1}.</span>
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
                  <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-[#10b981]" />
                        <span className="text-[12px] font-medium text-[#f7f8f8]">
                          Live HTML Extracted from {result.scout.domain}
                        </span>
                      </div>
                      <a
                        href={result.scout.liveFetch.finalUrl || result.input.companyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-[#8a8f98] hover:text-[#f7f8f8]"
                      >
                        HTTP {result.scout.liveFetch.httpStatus}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                    {result.scout.liveFetch.title && (
                      <div className="mt-2 text-[12px] font-medium text-[#d0d6e0]">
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
                            className="rounded border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[#d0d6e0]"
                          >
                            {sig}
                          </span>
                        ))}
                    </div>
                  </div>
                )}

                {/* Evidence Registry [E1..E6] */}
                <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#f7f8f8]">
                      Verified Evidence Registry
                    </span>
                    <span className="font-mono text-[10px] text-[#62666d] tabular-nums">
                      {result.scout.evidence.length} records
                    </span>
                  </div>
                  <div className="space-y-2">
                    {result.scout.evidence.map((ev: EvidenceItem) => {
                      const highlighted = selectedEvidenceId === ev.id;
                      return (
                        <div
                          key={ev.id}
                          onClick={() => setSelectedEvidenceId(ev.id)}
                          className={`cursor-pointer rounded-md border p-3 transition ${
                            highlighted
                              ? 'border-[#7170ff] bg-[#191a1b]'
                              : 'border-white/[0.05] bg-[#08090a] hover:border-white/[0.12]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#f7f8f8]">
                                [{ev.id}]
                              </span>
                              <span className="font-mono text-[10px] text-[#8a8f98]">
                                {ev.category}
                              </span>
                              {ev.liveExtracted && (
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#10b981]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                                  live html
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-[#62666d] tabular-nums">
                              {Math.round(ev.confidence * 100)}%
                            </span>
                          </div>
                          <p className="mt-1.5 text-[12px] leading-relaxed text-[#d0d6e0]">
                            {ev.claim}
                          </p>
                          <div className="mt-1 font-mono text-[10px] text-[#62666d]">
                            {ev.source}
                          </div>
                        </div>
                      );
                    })}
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
              <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#f7f8f8]">
                    Final Weighted Critic Rubric ({result.finalCritique.totalScore}/100)
                  </span>
                  <span className="font-mono text-[11px] text-[#8a8f98] tabular-nums">
                    Gate ≥ {result.input.criticThreshold} · {result.finalCritique.activeBuzzwordCount} buzzword rules enforced
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {result.finalCritique.dimensions.map((d) => {
                    const pct = Math.round((d.score / Math.max(1, d.maxScore)) * 100);
                    return (
                      <div
                        key={d.key}
                        className="rounded-md border border-white/[0.06] bg-[#08090a] p-3"
                      >
                        <div className="text-[11px] text-[#8a8f98]">{d.name}</div>
                        <div className="mt-1.5 font-mono text-[18px] font-semibold text-[#f7f8f8] tabular-nums">
                          {d.score}
                          <span className="text-[11px] font-normal text-[#62666d]">
                            /{d.maxScore}
                          </span>
                        </div>
                        <div className="mt-2 h-1 w-full rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-[#5e6ad2]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-2 text-[11px] leading-snug text-[#62666d]">
                          {d.notes}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sentence-Level Claim Audit Table */}
              <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-[#f7f8f8]">
                    Sentence-Level Claim-to-Evidence Audit Matrix (Final V{result.totalIterations})
                  </span>
                  <span className="font-mono text-[11px] text-[#8a8f98] tabular-nums">
                    {result.finalCritique.verifiedClaimCount}/
                    {result.finalCritique.totalAuditedClaims} verified
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-white/[0.07] font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
                        <th className="py-2 pr-3">ID</th>
                        <th className="py-2 pr-3">Channel</th>
                        <th className="py-2 pr-3">Claim Sentence</th>
                        <th className="py-2 pr-3">Citations</th>
                        <th className="py-2">Verdict</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {result.finalCritique.claimAudit.map((row) => (
                        <tr key={row.id} className="hover:bg-white/[0.02]">
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-[#8a8f98]">
                            {row.id}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-[#8a8f98]">
                            {row.channel}
                          </td>
                          <td className="py-2.5 pr-3 text-[#d0d6e0]">{row.claimText}</td>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-[#d0d6e0]">
                            {row.citedEvidenceIds.length
                              ? row.citedEvidenceIds.map((c) => `[${c}]`).join(' ')
                              : '—'}
                          </td>
                          <td className="py-2.5">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#d0d6e0]">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  row.verdict === 'VERIFIED'
                                    ? 'bg-[#10b981]'
                                    : row.verdict === 'BUZZWORD'
                                      ? 'bg-[#f59e0b]'
                                      : 'bg-[#ef4444]'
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

              {/* V1 -> Final Diff */}
              {latestDiff && (
                <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-medium text-[#f7f8f8]">
                      <GitCompare className="h-3.5 w-3.5 text-[#7170ff]" />
                      Revision Diff (V{result.totalIterations - 1} → V{result.totalIterations})
                    </div>
                    <div className="flex gap-3 font-mono text-[11px] text-[#8a8f98] tabular-nums">
                      <span>+{latestDiff.summary.linesAdded} added</span>
                      <span>-{latestDiff.summary.linesRemoved} removed</span>
                      <span>{latestDiff.summary.buzzwordsRemoved} buzzwords stripped</span>
                    </div>
                  </div>
                  <div className="space-y-1 rounded-md border border-white/[0.06] bg-[#08090a] p-3 font-mono text-[11px]">
                    {latestDiff.coldEmailBody.map((line, idx) => (
                      <div
                        key={idx}
                        className={`rounded px-2 py-0.5 ${
                          line.type === 'added'
                            ? 'bg-[#10b981]/10 text-[#d0d6e0]'
                            : line.type === 'removed'
                              ? 'bg-[#ef4444]/10 text-[#8a8f98] line-through'
                              : 'text-[#62666d]'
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
                <PowerInterestMatrix result={result} />
                <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
                  <div className="mb-2.5 text-[12px] font-medium text-[#f7f8f8]">
                    Quantified ROI Assumptions
                  </div>
                  <div className="space-y-2">
                    {result.strategist.roi.assumptions.map((a) => (
                      <div
                        key={a.label}
                        className="flex items-center justify-between gap-2 rounded border border-white/[0.05] bg-[#08090a] px-3 py-2 text-[12px]"
                      >
                        <span className="text-[#8a8f98]">{a.label}</span>
                        <span className="font-mono text-[11px] text-[#f7f8f8] tabular-nums">
                          {a.value} [{a.sourceEvidenceId}]
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3 xl:col-span-7">
                {result.strategist.personas.map((p) => (
                  <div
                    key={p.role}
                    className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#7170ff]">
                          {p.role}
                        </span>
                        <h4 className="text-[14px] font-medium text-[#f7f8f8]">{p.title}</h4>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px] text-[#8a8f98] tabular-nums">
                        <span>Power {p.powerScore}</span>
                        <span>·</span>
                        <span>Interest {p.interestScore}</span>
                        <span>·</span>
                        <span>{p.stance}</span>
                      </div>
                    </div>
                    <p className="mt-2 text-[12.5px] text-[#d0d6e0]">{p.winTheme}</p>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {p.objectionTree.map((branch, idx) => (
                        <div
                          key={idx}
                          className="rounded border border-white/[0.05] bg-[#08090a] p-2.5 text-[11.5px]"
                        >
                          <div className="font-mono text-[10px] text-[#8a8f98]">
                            {branch.trigger}
                          </div>
                          <div className="mt-1 text-[#d0d6e0]">“{branch.objection}”</div>
                          <div className="mt-1.5 text-[#8a8f98]">→ {branch.rebuttal}</div>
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
            <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
                      className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition ${
                        exportFmt === f.id
                          ? 'bg-[#222428] text-[#f7f8f8]'
                          : 'text-[#8a8f98] hover:text-[#d0d6e0]'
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
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-[12px] text-[#d0d6e0] hover:bg-[#222428]"
                  >
                    {copiedKey === `exp-${exportFmt}` ? (
                      <Check className="h-3.5 w-3.5 text-[#10b981]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#8a8f98]" />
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
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#5e6ad2] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#7170ff]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
              </div>

              <pre className="max-h-[420px] overflow-auto rounded-md border border-white/[0.06] bg-[#08090a] p-4 font-mono text-[11px] leading-relaxed text-[#d0d6e0]">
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
