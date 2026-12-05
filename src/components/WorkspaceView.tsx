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
  onSaveSellerProfile?: (next: SellerProfile) => void;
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
}> = [];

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
            className={`mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10.5px] font-medium transition ${
              !valid
                ? 'border border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                : active
                  ? 'bg-[#B84A27] text-[#FCFBF8]'
                  : 'border border-[#B84A27]/30 bg-[#FAF0EC] text-[#B84A27] hover:bg-[#B84A27] hover:text-[#FCFBF8]'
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
  onSaveSellerProfile,
  onCustomizeBusiness,
}: WorkspaceViewProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showSellerEditor, setShowSellerEditor] = useState(false);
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
    <div className="space-y-6 pb-10">
      {/* Editorial Masthead Directly on Parchment */}
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              7-Node Multi-Agent DAG · Live HTML &amp; Red-Team Critic
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Account Intelligence Workspace
            </h1>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#5A5852]">
              Research any live company URL through the 7-node DAG to generate Critic-verified outreach, buying committee strategy, and ROI math.
            </p>
          </div>
          <button
            type="button"
            onClick={onCustomizeBusiness}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[12.5px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
          >
            <Building2 className="h-3.5 w-3.5 text-[#B84A27]" />
            <span>Customize Seller Setup</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#85827A]" />
          </button>
        </div>

        {/* Quiet Inline Seller Context & Tone Strip */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
              Seller Profile
            </span>
            <span className="rounded border border-[#E5E0D5] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#171614]">
              {sellerProfile.companyName || 'Not yet configured'}
            </span>
            {sellerProfile.sellerProduct && (
              <span className="text-[#5A5852]">· Pitching {sellerProfile.sellerProduct}</span>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] p-0.5">
            <span className="px-2 font-mono text-[10px] uppercase text-[#5A5852]">Tone</span>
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
                  className={`rounded px-2.5 py-1 text-[11.5px] font-medium transition ${
                    active
                      ? 'bg-[#FCFBF8] text-[#171614]'
                      : 'text-[#5A5852] hover:text-[#171614]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Target Launcher Sheet */}
      <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRun();
          }}
          className="grid grid-cols-1 gap-3 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
              Target Account
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => onChangeForm({ ...form, companyName: e.target.value })}
              placeholder="e.g. Stripe, Notion, Figma"
              className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] transition focus:border-[#B84A27] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
              Company Domain / URL
            </label>
            <div className="relative">
              <Globe className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#85827A]" />
              <input
                type="text"
                value={form.companyUrl}
                onBlur={handleDomainBlur}
                onChange={(e) => onChangeForm({ ...form, companyUrl: e.target.value })}
                placeholder="https://stripe.com"
                className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] py-2 pl-9 pr-3 font-mono text-[12.5px] text-[#171614] placeholder:text-[#85827A] transition focus:border-[#B84A27] focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
              Target Buyer Persona
            </label>
            <input
              type="text"
              value={form.targetPersona}
              onChange={(e) => onChangeForm({ ...form, targetPersona: e.target.value })}
              placeholder="VP of Engineering"
              className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] transition focus:border-[#B84A27] focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2 lg:col-span-3">
            <button
              type="submit"
              disabled={isRunning}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#B84A27] px-4 py-2 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-55"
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
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-2 text-[12px] transition ${
                showAdvanced
                  ? 'border-[#B84A27] bg-[#FAF0EC] text-[#B84A27]'
                  : 'border-[#E5E0D5] bg-[#EAE6DC] text-[#171614] hover:bg-[#E1DCCF]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {showAdvanced ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </form>

        {/* Workspace Seller Summary & Inline Pitch Setup */}
        {(() => {
          const sellerReady =
            sellerProfile.sellerProduct.trim().length >= 2 &&
            sellerProfile.sellerValueProp.trim().length >= 10;
          const editorOpen = !sellerReady || showSellerEditor;
          return (
            <div className="mt-3.5 border-t border-[#E5E0D5] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] text-[#85827A]">
                  Enter any real public company URL above — zero hardcoded fake prospect accounts.
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] text-[#85827A]">
                    Seller:{' '}
                    <span className="font-medium text-[#171614]">
                      {sellerProfile.companyName || sellerProfile.sellerProduct || 'Not configured yet'}
                      {sellerProfile.companyName && sellerProfile.sellerProduct
                        ? ` · ${sellerProfile.sellerProduct}`
                        : ''}
                    </span>
                  </span>
                  {onSaveSellerProfile && (
                    <button
                      type="button"
                      onClick={() => setShowSellerEditor((v) => !v)}
                      className="rounded border border-[#E5E0D5] bg-[#EAE6DC] px-2 py-0.5 text-[11px] font-medium text-[#171614] hover:bg-[#E1DCCF]"
                    >
                      {editorOpen && sellerReady ? 'Hide Pitch' : 'Edit Pitch'}
                    </button>
                  )}
                </div>
              </div>

              {editorOpen && onSaveSellerProfile && (
                <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-md border border-[#E5E0D5] bg-[#F5F3EC] p-3.5 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                      Your Company
                    </label>
                    <input
                      type="text"
                      value={sellerProfile.companyName}
                      onChange={(e) =>
                        onSaveSellerProfile({ ...sellerProfile, companyName: e.target.value })
                      }
                      placeholder="e.g. Acme Systems"
                      className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                      Your Product *
                    </label>
                    <input
                      type="text"
                      value={sellerProfile.sellerProduct}
                      onChange={(e) =>
                        onSaveSellerProfile({ ...sellerProfile, sellerProduct: e.target.value })
                      }
                      placeholder="e.g. Cloud Cost Governance"
                      className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                      Value Proposition (10+ chars) *
                    </label>
                    <input
                      type="text"
                      value={sellerProfile.sellerValueProp}
                      onChange={(e) =>
                        onSaveSellerProfile({ ...sellerProfile, sellerValueProp: e.target.value })
                      }
                      placeholder="Describe the concrete problem your product solves for this buyer..."
                      className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Collapsible Run Controls */}
        {showAdvanced && (
          <div className="mt-3.5 grid grid-cols-1 gap-4 rounded-md border border-[#E5E0D5] bg-[#F5F3EC] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 flex justify-between text-[11.5px] font-medium text-[#5A5852]">
                <span>Target ACV (USD)</span>
                <span className="font-mono font-semibold text-[#171614] tabular-nums">
                  {formatUsd(form.dealSizeAcvUsd)}
                </span>
              </label>
              <input
                type="number"
                min={0}
                max={2000000}
                step={5000}
                value={form.dealSizeAcvUsd}
                onChange={(e) =>
                  onChangeForm({
                    ...form,
                    dealSizeAcvUsd: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[12px] text-[#171614] tabular-nums focus:border-[#B84A27] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 flex justify-between text-[11.5px] font-medium text-[#5A5852]">
                <span>Critic Pass Threshold</span>
                <span className="font-mono font-semibold text-[#171614] tabular-nums">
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
                className="mt-1.5 w-full accent-[#B84A27]"
              />
            </div>

            <div>
              <label className="mb-1.5 flex justify-between text-[11.5px] font-medium text-[#5A5852]">
                <span>Max Critic Retries</span>
                <span className="font-mono font-semibold text-[#171614] tabular-nums">
                  {form.maxRetries} pass(es)
                </span>
              </label>
              <div className="flex gap-1.5">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChangeForm({ ...form, maxRetries: n })}
                    className={`flex-1 rounded-md border py-1.5 font-mono text-[11.5px] font-medium transition ${
                      form.maxRetries === n
                        ? 'border-[#B84A27] bg-[#B84A27] text-[#FCFBF8]'
                        : 'border-[#DDD8CC] bg-[#FFFFFF] text-[#5A5852] hover:border-[#CFC8B8] hover:text-[#171614]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-center gap-2 text-[12px]">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-[#171614]">
                <input
                  type="checkbox"
                  checked={!form.skipWebFetch}
                  onChange={(e) => onChangeForm({ ...form, skipWebFetch: !e.target.checked })}
                  className="accent-[#B84A27]"
                />
                <span>Live HTML Website Fetch (4s SSRF-safe)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[#5A5852]">
                <input
                  type="checkbox"
                  checked={form.injectAdversarialV1}
                  onChange={(e) =>
                    onChangeForm({ ...form, injectAdversarialV1: e.target.checked })
                  }
                  className="accent-[#B84A27]"
                />
                <span>Red-Team Stress Test (Inject [E99] in V1)</span>
              </label>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-md border border-[#A62B2B]/30 bg-[#FDF2F2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#A62B2B]">
            <span className="h-2 w-2 rounded-full bg-[#A62B2B]" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results Area */}
      {!result ? (
        isRunning ? (
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] pb-4">
              <div className="flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin text-[#B84A27]" />
                <div>
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#B84A27]">
                    7-Node Multi-Agent DAG Executing
                  </div>
                  <h3 className="font-serif text-[24px] font-normal leading-tight text-[#171614]">
                    Researching {form.companyName || form.companyUrl || 'Target Account'}…
                  </h3>
                </div>
              </div>
              <span className="rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-2.5 py-1 font-mono text-[11px] font-medium text-[#B84A27]">
                SSRF-safe HTML fetch · Bounded Critic Gate
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FFFFFF] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
              {[
                { step: '01', name: '4-Tool Scout', detail: 'Live HTML scrape & [E1]–[E6] extraction' },
                { step: '02', name: 'Committee || ROI', detail: 'Power×Interest map & ACV payback math' },
                { step: '03', name: 'Writer ⇄ Critic', detail: 'Sentence-level grounding & buzzword gate' },
                { step: '04', name: 'CRM Exporter', detail: 'HubSpot v3 JSON, Sequence CSV & Brief' },
              ].map((node) => (
                <div key={node.step} className="p-4">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-semibold text-[#B84A27]">NODE {node.step}</span>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#B84A27]" />
                  </div>
                  <div className="mt-1.5 text-[13px] font-semibold text-[#171614]">{node.name}</div>
                  <div className="mt-0.5 text-[12px] text-[#5A5852]">{node.detail}</div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-6">
            <div className="flex flex-col justify-between gap-4 border-b border-[#E5E0D5] pb-5 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#85827A]">
                  Strict Empty-Workspace State · 7-Node Intelligence Pipeline
                </div>
                <h3 className="mt-2 font-serif text-[26px] font-normal leading-tight text-[#171614]">
                  Ready to Research a Real Enterprise Account
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#5A5852]">
                  Enter a real prospect company name, public URL, and target persona in the bar above
                  (and configure your seller profile in Settings) to run SSRF-safe public HTML
                  extraction, buying committee strategy, and bounded Red-Team Critic verification.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { icon: Globe, label: 'Live HTML Scrape' },
                  { icon: Users, label: 'Buying Committee Map' },
                  { icon: ShieldCheck, label: 'Critic Convergence' },
                  { icon: Calculator, label: 'ROI Model' },
                ].map((pill) => {
                  const Icon = pill.icon;
                  return (
                    <span
                      key={pill.label}
                      className="inline-flex items-center gap-1.5 rounded border border-[#E5E0D5] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[10.5px] text-[#5A5852]"
                    >
                      <Icon className="h-3 w-3 text-[#B84A27]" />
                      {pill.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </section>
        )
      ) : (
        <>
          {/* Hairline 4-Column Financial & Audit Ledger (Zero Floating KPI Cards) */}
          <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FCFBF8] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            <div className="p-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                Projected Annual Value
              </div>
              <div className="mt-1.5 font-mono text-[22px] font-semibold tracking-tight text-[#B84A27] tabular-nums">
                {formatUsd(result.strategist.roi.annualSavingsUsd)}
                <span className="ml-1 text-[12px] font-normal text-[#85827A]">/yr</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#5A5852] tabular-nums">
                {result.strategist.roi.roiMultiple}x ROI on{' '}
                {formatUsd(result.strategist.roi.dealSizeAcvUsd)} ACV
              </div>
            </div>

            <div className="p-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                Payback &amp; Delay Cost
              </div>
              <div className="mt-1.5 font-mono text-[22px] font-semibold tracking-tight text-[#171614] tabular-nums">
                {result.strategist.roi.paybackMonths}
                <span className="ml-1 text-[12px] font-normal text-[#85827A]">months</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#9A6700] tabular-nums">
                {formatUsd(result.strategist.roi.monthlyCostOfInactionUsd)}/mo cost of inaction
              </div>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                <span>Red-Team Critic Gate</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    result.converged ? 'bg-[#2F6B4F]' : 'bg-[#9A6700]'
                  }`}
                />
              </div>
              <div className="mt-1.5 font-mono text-[22px] font-semibold tracking-tight text-[#2F6B4F] tabular-nums">
                {result.finalCritique.totalScore}
                <span className="text-[13px] font-normal text-[#85827A]">/100</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-[#5A5852] tabular-nums">
                {result.scoreProgression.join(' → ')} · {result.finalCritique.verifiedClaimCount}/
                {result.finalCritique.totalAuditedClaims} verified
              </div>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                <span>Live Website Intelligence</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    result.scout.liveFetch.reachable
                      ? 'bg-[#2F6B4F]'
                      : result.scout.liveFetch.status === 'blocked-ssrf'
                        ? 'bg-[#A62B2B]'
                        : 'bg-[#85827A]'
                  }`}
                />
              </div>
              <div className="mt-1.5 font-mono text-[15px] font-semibold text-[#171614] tabular-nums">
                {result.scout.liveFetch.reachable
                  ? `HTTP ${result.scout.liveFetch.httpStatus} · ${result.scout.liveFetch.extractedQuotes.length} quotes`
                  : result.scout.liveFetch.status === 'blocked-ssrf'
                    ? 'SSRF Blocked'
                    : 'Structured Fallback'}
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-[#85827A]">
                {result.scout.evidence.length} cited records · {result.metrics.totalLatencyMs}ms
              </div>
            </div>
          </div>

          {/* Hairline Sub-View Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5]">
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
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[13px] font-medium transition ${
                      active
                        ? 'border-[#B84A27] text-[#171614]'
                        : 'border-transparent text-[#85827A] hover:text-[#171614]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${active ? 'text-[#B84A27]' : 'text-[#85827A]'}`}
                    />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pb-1.5">
              {result.accountMemory.recalled && (
                <span className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-2.5 py-1 font-mono text-[10.5px] text-[#5A5852]">
                  Memory recalled ({result.accountMemory.priorRunCount} prior)
                </span>
              )}
              <button
                type="button"
                onClick={() => onSendWebhook(result)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
              >
                <Send className="h-3.5 w-3.5 text-[#B84A27]" />
                Send to Webhook
              </button>
            </div>
          </div>

          {/* 1. EXECUTIVE SUMMARY (DEFAULT) */}
          {activeSubView === 'executive' && (
            <div className="space-y-5">
              {/* Prominent Executive Revenue Charts (ROI Waterfall + Critic Convergence & Grounding) */}
              <RevenueCharts result={result} />

              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                {/* Left: 4 Coordinated Grounded Artifacts */}
                <div className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] xl:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] bg-[#FCFBF8] px-4 py-3">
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
                            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[12px] font-medium transition ${
                              active
                                ? 'bg-[#FAF0EC] text-[#B84A27]'
                                : 'text-[#5A5852] hover:bg-[#EAE6DC]/60 hover:text-[#171614]'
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
                      className="inline-flex items-center gap-1.5 rounded border border-[#E5E0D5] bg-[#EAE6DC] px-2.5 py-1 text-[11.5px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
                    >
                      {copiedKey === channel ? (
                        <Check className="h-3.5 w-3.5 text-[#2F6B4F]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#5A5852]" />
                      )}
                      {copiedKey === channel ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <div className="p-5">
                    {channel === 'email' && (
                      <div className="space-y-4">
                        <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] px-4 py-3">
                          <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                            Subject
                          </div>
                          <div className="mt-0.5 text-[14.5px] font-semibold text-[#171614]">
                            {result.finalDraft.coldEmail.subject}
                          </div>
                        </div>
                        <div className="whitespace-pre-line text-[14px] leading-[1.72] text-[#171614]">
                          <CitedText
                            text={result.finalDraft.coldEmail.body}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                        <div className="flex items-center justify-between border-t border-[#EDE9DF] pt-3 font-mono text-[11px] text-[#85827A]">
                          <span>{result.finalDraft.wordCounts.coldEmail} words</span>
                          <span>Click any [E#] tag to inspect verified source →</span>
                        </div>
                      </div>
                    )}

                    {channel === 'linkedin' && (
                      <div className="space-y-4">
                        <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-4 text-[14px] leading-[1.72] text-[#171614]">
                          <CitedText
                            text={result.finalDraft.linkedinDm}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                        <div className="font-mono text-[11px] text-[#85827A]">
                          Day {result.finalDraft.linkedinDay} follow-up ·{' '}
                          {result.finalDraft.wordCounts.linkedinDm} words
                        </div>
                      </div>
                    )}

                    {channel === 'memo' && (
                      <div className="space-y-4">
                        <div>
                          <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                            To: {result.finalDraft.executiveMemo.recipient}
                          </div>
                          <h3 className="mt-1 font-serif text-[23px] font-normal leading-snug text-[#171614]">
                            {result.finalDraft.executiveMemo.title}
                          </h3>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {result.finalDraft.executiveMemo.keyMetrics.map((m) => (
                            <div
                              key={m}
                              className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-3 py-2 font-mono text-[11px] font-medium text-[#171614]"
                            >
                              {m}
                            </div>
                          ))}
                        </div>
                        <div className="whitespace-pre-line text-[14px] leading-[1.72] text-[#171614]">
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
                      <div className="divide-y divide-[#EDE9DF] text-[13.5px] leading-[1.6] text-[#171614]">
                        <div className="pb-4">
                          <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                            Executive Summary
                          </div>
                          <CitedText
                            text={result.finalDraft.battlecard.executiveSummary}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                        <div className="py-4">
                          <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                            Why Now
                          </div>
                          <CitedText
                            text={result.finalDraft.battlecard.whyNow}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelect={handleSelectEvidence}
                          />
                        </div>
                        <div className="py-4">
                          <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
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
                          <p className="mt-2 text-[#5A5852]">
                            <CitedText
                              text={result.finalDraft.battlecard.roiProof}
                              validIds={validEvidenceIds}
                              selectedId={selectedEvidenceId}
                              onSelect={handleSelectEvidence}
                            />
                          </p>
                        </div>
                        <div className="pt-4">
                          <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                            Discovery Questions
                          </div>
                          <ul className="space-y-2 text-[13px]">
                            {result.finalDraft.battlecard.discoveryQuestions.map((q, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="font-mono font-semibold text-[#B84A27]">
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
                    <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-[#2F6B4F]" />
                          <span className="text-[12.5px] font-semibold text-[#171614]">
                            Live HTML Extracted from {result.scout.domain}
                          </span>
                        </div>
                        <a
                          href={result.scout.liveFetch.finalUrl || result.input.companyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2F6B4F] hover:bg-[#2F6B4F] hover:text-[#FCFBF8]"
                        >
                          HTTP {result.scout.liveFetch.httpStatus}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      {result.scout.liveFetch.title && (
                        <div className="mt-2 text-[12.5px] font-medium text-[#5A5852]">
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
                              className="rounded border border-[#E5E0D5] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[10.5px] text-[#171614]"
                            >
                              {sig}
                            </span>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Evidence Registry [E1..E6] */}
                  <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                    <div className="mb-3 flex items-center justify-between border-b border-[#E5E0D5] pb-2.5">
                      <span className="font-serif text-[20px] font-normal leading-tight text-[#171614]">
                        Verified Evidence Registry
                      </span>
                      <span className="font-mono text-[10.5px] text-[#85827A] tabular-nums">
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
                            className={`cursor-pointer rounded-md border p-3 transition ${
                              highlighted
                                ? 'border-[#B84A27] bg-[#FAF0EC]/65'
                                : 'border-[#E5E0D5] bg-[#FFFFFF] hover:border-[#CFC8B8]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono text-[10.5px] font-medium ${
                                    highlighted
                                      ? 'bg-[#B84A27] text-[#FCFBF8]'
                                      : 'border border-[#B84A27]/30 bg-[#FAF0EC] text-[#B84A27]'
                                  }`}
                                >
                                  [{ev.id}]
                                </span>
                                <span className="font-mono text-[10.5px] text-[#5A5852]">
                                  {ev.category}
                                </span>
                                {ev.liveExtracted && (
                                  <span className="inline-flex items-center gap-1 rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[#2F6B4F]">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#2F6B4F]" />
                                    live html
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[10.5px] font-medium text-[#85827A] tabular-nums">
                                {Math.round(ev.confidence * 100)}%
                              </span>
                            </div>
                            <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#171614]">
                              {ev.claim}
                            </p>
                            <div className="mt-1 font-mono text-[10px] text-[#85827A]">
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
            <div className="space-y-5">
              {/* 5-Dimension Weighted Rubric */}
              <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3">
                  <span className="font-serif text-[21px] font-normal leading-tight text-[#171614]">
                    Final Weighted Critic Rubric ({result.finalCritique.totalScore}/100)
                  </span>
                  <span className="font-mono text-[11px] text-[#85827A] tabular-nums">
                    Gate ≥ {result.input.criticThreshold} · {result.finalCritique.activeBuzzwordCount} buzzword rules enforced
                  </span>
                </div>
                <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FFFFFF] sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
                  {result.finalCritique.dimensions.map((d) => {
                    const pct = Math.round((d.score / Math.max(1, d.maxScore)) * 100);
                    return (
                      <div key={d.key} className="p-3.5">
                        <div className="text-[11.5px] font-medium text-[#5A5852]">{d.name}</div>
                        <div className="mt-1.5 font-mono text-[20px] font-semibold text-[#171614] tabular-nums">
                          {d.score}
                          <span className="text-[11.5px] font-normal text-[#85827A]">
                            /{d.maxScore}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EAE6DC]">
                          <div
                            className="h-full rounded-full bg-[#B84A27]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-2 text-[11.5px] leading-snug text-[#85827A]">
                          {d.notes}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sentence-Level Claim Audit Table */}
              <div className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
                  <span className="font-serif text-[21px] font-normal leading-tight text-[#171614]">
                    Sentence-Level Claim-to-Evidence Audit Matrix (Final V{result.totalIterations})
                  </span>
                  <span className="rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#2F6B4F] tabular-nums">
                    {result.finalCritique.verifiedClaimCount}/
                    {result.finalCritique.totalAuditedClaims} verified
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                        <th className="px-5 py-2.5 font-medium">ID</th>
                        <th className="px-3 py-2.5 font-medium">Channel</th>
                        <th className="px-3 py-2.5 font-medium">Claim Sentence</th>
                        <th className="px-3 py-2.5 font-medium">Citations</th>
                        <th className="px-5 py-2.5 font-medium">Verdict</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE9DF]">
                      {result.finalCritique.claimAudit.map((row) => (
                        <tr key={row.id} className="transition hover:bg-[#FCFBF8]">
                          <td className="px-5 py-2.5 font-mono text-[11px] text-[#85827A]">
                            {row.id}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-[#5A5852]">
                            {row.channel}
                          </td>
                          <td className="px-3 py-2.5 text-[#171614]">{row.claimText}</td>
                          <td className="px-3 py-2.5 font-mono text-[11px] font-medium text-[#B84A27]">
                            {row.citedEvidenceIds.length
                              ? row.citedEvidenceIds.map((c) => `[${c}]`).join(' ')
                              : '—'}
                          </td>
                          <td className="px-5 py-2.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${
                                row.verdict === 'VERIFIED'
                                  ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                                  : row.verdict === 'BUZZWORD'
                                    ? 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                                    : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  row.verdict === 'VERIFIED'
                                    ? 'bg-[#2F6B4F]'
                                    : row.verdict === 'BUZZWORD'
                                      ? 'bg-[#9A6700]'
                                      : 'bg-[#A62B2B]'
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

              {/* V1 -> Final Diff (Warm Espresso Code Surface) */}
              {latestDiff && (
                <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-serif text-[21px] font-normal leading-tight text-[#171614]">
                      <GitCompare className="h-4 w-4 text-[#B84A27]" />
                      Revision Diff (V{result.totalIterations - 1} → V{result.totalIterations})
                    </div>
                    <div className="flex gap-3 font-mono text-[11px] text-[#5A5852] tabular-nums">
                      <span className="text-[#2F6B4F]">+{latestDiff.summary.linesAdded} added</span>
                      <span className="text-[#A62B2B]">-{latestDiff.summary.linesRemoved} removed</span>
                      <span className="text-[#9A6700]">{latestDiff.summary.buzzwordsRemoved} buzzwords stripped</span>
                    </div>
                  </div>
                  <div className="code-surface space-y-1 rounded-md border border-[#2C2925] bg-[#1C1A17] p-4 font-mono text-[11.5px] leading-relaxed">
                    {latestDiff.coldEmailBody.map((line, idx) => (
                      <div
                        key={idx}
                        className={`rounded px-2 py-0.5 ${
                          line.type === 'added'
                            ? 'bg-[#2F6B4F]/25 text-[#B7E1CD]'
                            : line.type === 'removed'
                              ? 'bg-[#A62B2B]/25 text-[#F6B8B8] line-through'
                              : 'text-[#B5AEA2]'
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
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="space-y-5 xl:col-span-5">
                <BuyingCommitteeQuadrantChart
                  personas={result.strategist.personas}
                  runKey={result.runId}
                />
                <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                  <div className="mb-3 border-b border-[#E5E0D5] pb-2.5 font-serif text-[20px] font-normal leading-tight text-[#171614]">
                    Quantified ROI Assumptions
                  </div>
                  <div className="divide-y divide-[#EDE9DF]">
                    {result.strategist.roi.assumptions.map((a) => (
                      <div
                        key={a.label}
                        className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-[12.5px]"
                      >
                        <span className="text-[#5A5852]">{a.label}</span>
                        <span className="font-mono text-[11.5px] font-semibold text-[#171614] tabular-nums">
                          {a.value}{' '}
                          <span className="text-[#B84A27]">[{a.sourceEvidenceId}]</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-4 xl:col-span-7">
                {result.strategist.personas.map((p) => (
                  <div key={p.role} className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3">
                      <div>
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#B84A27]">
                          {p.role}
                        </span>
                        <h4 className="mt-0.5 text-[15px] font-semibold text-[#171614]">
                          {p.title}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 rounded border border-[#E5E0D5] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#5A5852] tabular-nums">
                        <span>Power {p.powerScore}</span>
                        <span>·</span>
                        <span>Interest {p.interestScore}</span>
                        <span>·</span>
                        <span className="font-semibold text-[#171614]">{p.stance}</span>
                      </div>
                    </div>
                    <p className="mt-3 text-[13px] leading-[1.55] text-[#171614]">
                      {p.winTheme}
                    </p>
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {p.objectionTree.map((branch, idx) => (
                        <div
                          key={idx}
                          className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] p-3.5 text-[12.5px]"
                        >
                          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9A6700]">
                            {branch.trigger}
                          </div>
                          <div className="mt-1 font-medium text-[#171614]">
                            “{branch.objection}”
                          </div>
                          <div className="mt-1.5 leading-[1.5] text-[#5A5852]">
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
            <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3">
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
                      className={`rounded px-3 py-1.5 text-[12.5px] font-medium transition ${
                        exportFmt === f.id
                          ? 'bg-[#FAF0EC] text-[#B84A27]'
                          : 'text-[#5A5852] hover:bg-[#EAE6DC]/60 hover:text-[#171614]'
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
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
                  >
                    {copiedKey === `exp-${exportFmt}` ? (
                      <Check className="h-3.5 w-3.5 text-[#2F6B4F]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#5A5852]" />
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
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-3.5 py-1.5 text-[12px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>
              </div>

              <pre className="code-surface max-h-[440px] overflow-auto rounded-md border border-[#2C2925] bg-[#1C1A17] p-4 font-mono text-[11.5px] leading-relaxed text-[#E9E4D8]">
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
