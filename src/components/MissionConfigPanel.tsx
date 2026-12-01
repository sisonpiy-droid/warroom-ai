'use client';

import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Database,
  DollarSign,
  Globe,
  PencilLine,
  Play,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { formatUsd } from '@/lib/agent/exporter';
import type { AccountMemoryRecord, PresetConfig } from '@/lib/agent/types';

export interface MissionFormState {
  presetId: string;
  companyName: string;
  companyUrl: string;
  sellerProduct: string;
  sellerValueProp: string;
  targetPersona: string;
  dealSizeAcvUsd: number;
  criticThreshold: number;
  maxRetries: number;
  injectAdversarialV1: boolean;
}

interface MissionConfigPanelProps {
  presets: PresetConfig[];
  form: MissionFormState;
  onChange: (next: MissionFormState) => void;
  onSelectPreset: (preset: PresetConfig) => void;
  onRun: () => void;
  isRunning: boolean;
  error: string | null;
  accountMemory?: AccountMemoryRecord | null;
}

const ACV_QUICK_OPTIONS = [60000, 140000, 250000, 500000];

export function MissionConfigPanel({
  presets,
  form,
  onChange,
  onSelectPreset,
  onRun,
  isRunning,
  error,
  accountMemory,
}: MissionConfigPanelProps) {
  const [controlsOpen, setControlsOpen] = useState(false);
  const [customTargetOpen, setCustomTargetOpen] = useState(false);

  const isCustomMode = form.presetId === 'custom' || customTargetOpen;

  const handleToggleCustom = () => {
    setCustomTargetOpen((prev) => !prev);
  };

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-gradient-to-b from-[#0F172A] to-[#0B1222] p-5 shadow-[0_0_50px_rgba(8,145,178,0.06)]">
      {/* Top Hero Row */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-3 w-3" />
              1-Click Autonomous WarRoom
            </span>
            {accountMemory?.recalled && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/40 bg-violet-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-violet-200">
                <Database className="h-3 w-3 text-violet-300" />
                Account Memory Recalled · {accountMemory.priorRunCount} prior run
                {accountMemory.priorRunCount > 1 ? 's' : ''} (Prev {accountMemory.lastScore}/100)
              </span>
            )}
          </div>
          <h2 className="mt-2 text-lg font-bold tracking-tight text-white sm:text-xl">
            Pick a target account — 7 agents research, quantify ROI, draft &amp; red-team in one click.
          </h2>
        </div>

        {/* Collapsible Engine Controls Trigger */}
        <button
          type="button"
          onClick={() => setControlsOpen((o) => !o)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
            controlsOpen
              ? 'border-cyan-500/50 bg-cyan-950/40 text-cyan-200'
              : 'border-slate-700/90 bg-[#070B14] text-slate-300 hover:border-slate-600 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
          <span>Engine Controls</span>
          <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 sm:inline">
            Gate &ge;{form.criticThreshold} · {formatUsd(form.dealSizeAcvUsd)} ACV
          </span>
          {form.injectAdversarialV1 && (
            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
              [E99]
            </span>
          )}
          {controlsOpen ? (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          )}
        </button>
      </div>

      {/* 4 Startup Presets + 5th Custom Target Card */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {presets.map((preset) => {
          const active = form.presetId === preset.id && !customTargetOpen;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setCustomTargetOpen(false);
                onSelectPreset(preset);
              }}
              className={`group rounded-xl border p-3.5 text-left transition ${
                active
                  ? 'border-cyan-400/70 bg-cyan-950/35 shadow-[0_0_24px_rgba(34,211,238,0.12)]'
                  : 'border-slate-800 bg-[#070B14]/75 hover:border-slate-700 hover:bg-slate-900/70'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-1">
                <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[9px] uppercase text-slate-300">
                  {preset.badge}
                </span>
                <span className="font-mono text-[10px] text-emerald-400">
                  {formatUsd(preset.dealSizeAcvUsd)}
                </span>
              </div>
              <div
                className={`text-xs font-semibold ${
                  active ? 'text-cyan-200' : 'text-slate-100'
                }`}
              >
                {preset.label}
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                {preset.tagline}
              </p>
            </button>
          );
        })}

        {/* Custom Target Card */}
        <button
          type="button"
          onClick={handleToggleCustom}
          className={`flex flex-col justify-between rounded-xl border border-dashed p-3.5 text-left transition ${
            isCustomMode
              ? 'border-violet-400/70 bg-violet-950/30 text-violet-100'
              : 'border-slate-700 bg-[#070B14]/50 text-slate-300 hover:border-violet-500/50 hover:bg-slate-900/60'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="rounded bg-violet-500/15 px-1.5 py-0.5 font-mono text-[9px] uppercase text-violet-300">
              Custom
            </span>
            <PencilLine className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="mt-2">
            <div className="text-xs font-semibold text-white">Custom Target</div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Enter any B2B company, live URL, persona &amp; product pitch.
            </p>
          </div>
        </button>
      </div>

      {/* Expandable Custom Target Editor (only shown when Custom Target clicked) */}
      {isCustomMode && (
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-violet-500/30 bg-[#070B14]/90 p-4 lg:grid-cols-12 animate-step">
          <div className="lg:col-span-3">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Target Company
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) =>
                onChange({ ...form, presetId: 'custom', companyName: e.target.value })
              }
              placeholder="e.g., Honasa Consumer (Mamaearth)"
              className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1 flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <Globe className="h-3 w-3 text-cyan-400" />
              Company URL (Live Scout)
            </label>
            <input
              type="text"
              value={form.companyUrl}
              onChange={(e) =>
                onChange({ ...form, presetId: 'custom', companyUrl: e.target.value })
              }
              placeholder="https://mamaearth.in"
              className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 font-mono text-xs text-cyan-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Your Product / Seller
            </label>
            <input
              type="text"
              value={form.sellerProduct}
              onChange={(e) =>
                onChange({ ...form, presetId: 'custom', sellerProduct: e.target.value })
              }
              placeholder="e.g., Razorpay Magic Checkout"
              className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Target Buyer Persona
            </label>
            <input
              type="text"
              value={form.targetPersona}
              onChange={(e) =>
                onChange({ ...form, presetId: 'custom', targetPersona: e.target.value })
              }
              placeholder="e.g., VP of Growth & E-Commerce"
              className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-12">
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Value Proposition &amp; Verified Proof Points
            </label>
            <textarea
              rows={2}
              value={form.sellerValueProp}
              onChange={(e) =>
                onChange({
                  ...form,
                  presetId: 'custom',
                  sellerValueProp: e.target.value,
                })
              }
              placeholder="Describe concrete capability & verified metrics..."
              className="w-full resize-none rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Collapsible Engine Controls Drawer */}
      {controlsOpen && (
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-[#070B14] p-4 md:grid-cols-12 animate-step">
          {/* Critic Pass Gate */}
          <div className="space-y-2 md:col-span-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[11px] text-slate-300">
                Critic Pass Gate
              </span>
              <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                &ge; {form.criticThreshold}/100
              </span>
            </div>
            <input
              type="range"
              min={75}
              max={95}
              step={1}
              value={form.criticThreshold}
              onChange={(e) =>
                onChange({ ...form, criticThreshold: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer accent-cyan-400"
            />
            <p className="font-mono text-[10px] text-slate-500">
              Set &ge;92 to trigger full 3-iteration V1→V2→V3 refinement.
            </p>
          </div>

          {/* Deal Size ACV */}
          <div className="space-y-2 md:col-span-4">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-300">
                <DollarSign className="h-3 w-3 text-emerald-400" />
                Target Deal Size (ACV)
              </span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-300">
                {formatUsd(form.dealSizeAcvUsd)}/yr
              </span>
            </div>
            <input
              type="range"
              min={25000}
              max={500000}
              step={5000}
              value={form.dealSizeAcvUsd}
              onChange={(e) =>
                onChange({ ...form, dealSizeAcvUsd: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer accent-emerald-400"
            />
            <div className="flex items-center gap-1.5">
              {ACV_QUICK_OPTIONS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => onChange({ ...form, dealSizeAcvUsd: amt })}
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] transition ${
                    form.dealSizeAcvUsd === amt
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {formatUsd(amt)}
                </button>
              ))}
            </div>
          </div>

          {/* Max Retries & Red-Team Injection */}
          <div className="flex flex-col justify-between gap-2 md:col-span-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-slate-300">
                Max Retry Iterations
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onChange({ ...form, maxRetries: n })}
                    className={`h-7 w-7 rounded-md font-mono text-xs font-semibold transition ${
                      form.maxRetries === n
                        ? 'border border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                        : 'border border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-rose-500/30 bg-rose-950/20 px-3 py-2 text-xs text-rose-200">
              <div>
                <div className="font-mono text-[11px] font-semibold">
                  Red-Team Inject [E99]
                </div>
                <div className="text-[10px] text-rose-300/70">
                  Injects fake [E99] + 500% ROI into V1 to test quarantine
                </div>
              </div>
              <input
                type="checkbox"
                checked={form.injectAdversarialV1}
                onChange={(e) =>
                  onChange({ ...form, injectAdversarialV1: e.target.checked })
                }
                className="h-4 w-4 rounded border-rose-500/50 bg-slate-900 accent-rose-500"
              />
            </label>
          </div>
        </div>
      )}

      {/* Primary 1-Click Launch Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#070B14]/75 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              ACTIVE MISSION
            </span>
            <span className="font-semibold text-white">{form.companyName}</span>
            <span className="text-slate-600">·</span>
            <span className="text-cyan-300">{form.sellerProduct}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-[11px] text-slate-400">
              {form.targetPersona}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRun}
          disabled={isRunning}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_30px_rgba(34,211,238,0.25)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isRunning ? (
            <>
              <Zap className="h-4 w-4 animate-spin" />
              <span>Running 7-Node DAG...</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Launch Autonomous WarRoom</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}
    </section>
  );
}
