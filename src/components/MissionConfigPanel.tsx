'use client';

import {
  AlertTriangle,
  Globe,
  Play,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { PresetConfig } from '@/lib/agent/types';

export interface MissionFormState {
  presetId: string;
  companyName: string;
  companyUrl: string;
  sellerProduct: string;
  sellerValueProp: string;
  targetPersona: string;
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
}

export function MissionConfigPanel({
  presets,
  form,
  onChange,
  onSelectPreset,
  onRun,
  isRunning,
  error,
}: MissionConfigPanelProps) {
  return (
    <section className="rounded-xl border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">
            Mission Control · Target Account &amp; Loop Guardrails
          </h2>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          4-Agent Bounded Loop · Scout → Strategist → Writer ⇄ Critic
        </span>
      </div>

      {/* 4 Startup Presets */}
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {presets.map((preset) => {
          const active = form.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`group rounded-lg border p-3 text-left transition ${
                active
                  ? 'border-cyan-500/60 bg-cyan-950/30 shadow-[0_0_20px_rgba(34,211,238,0.08)]'
                  : 'border-slate-800 bg-[#070B14]/70 hover:border-slate-700 hover:bg-slate-900/70'
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-1">
                <span
                  className={`text-xs font-semibold ${
                    active ? 'text-cyan-300' : 'text-slate-100'
                  }`}
                >
                  {preset.label}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  {preset.badge}
                </span>
              </div>
              <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                {preset.tagline}
              </p>
            </button>
          );
        })}
      </div>

      {/* Form Inputs */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Target Company
          </label>
          <input
            type="text"
            value={form.companyName}
            onChange={(e) =>
              onChange({ ...form, presetId: 'custom', companyName: e.target.value })
            }
            placeholder="e.g., Honasa Consumer (Mamaearth)"
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <label className="mb-1 flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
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
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-xs text-cyan-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Your Product / Seller
          </label>
          <input
            type="text"
            value={form.sellerProduct}
            onChange={(e) =>
              onChange({ ...form, presetId: 'custom', sellerProduct: e.target.value })
            }
            placeholder="e.g., Razorpay Magic Checkout"
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Target Buyer Persona
          </label>
          <input
            type="text"
            value={form.targetPersona}
            onChange={(e) =>
              onChange({ ...form, presetId: 'custom', targetPersona: e.target.value })
            }
            placeholder="e.g., VP of Growth & E-Commerce"
            className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-6">
          <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-slate-400">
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
            className="w-full resize-none rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        {/* Guardrail Controls */}
        <div className="flex flex-col justify-between gap-2 rounded-lg border border-slate-800 bg-[#070B14]/80 p-3 lg:col-span-4">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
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
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[10px] text-slate-400">
                MAX RETRIES:
              </span>
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onChange({ ...form, maxRetries: n })}
                  className={`h-6 w-6 rounded font-mono text-xs font-semibold transition ${
                    form.maxRetries === n
                      ? 'border border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                      : 'border border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-rose-300">
              <input
                type="checkbox"
                checked={form.injectAdversarialV1}
                onChange={(e) =>
                  onChange({ ...form, injectAdversarialV1: e.target.checked })
                }
                className="h-3.5 w-3.5 rounded border-rose-500/50 bg-slate-900 accent-rose-500"
              />
              <span className="font-mono text-[10px]">Red-Team Inject [E99]</span>
            </label>
          </div>
        </div>

        {/* Launch Button */}
        <div className="flex flex-col justify-end lg:col-span-2">
          <button
            type="button"
            onClick={onRun}
            disabled={isRunning}
            className="flex h-full min-h-[72px] w-full flex-col items-center justify-center gap-1.5 rounded-lg bg-gradient-to-br from-cyan-400 to-emerald-400 px-4 py-3 text-slate-950 font-semibold shadow-[0_0_25px_rgba(34,211,238,0.2)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRunning ? (
              <>
                <Zap className="h-5 w-5 animate-spin" />
                <span className="text-xs font-bold">Running Loop...</span>
              </>
            ) : (
              <>
                <Play className="h-5 w-5 fill-slate-950" />
                <span className="text-xs font-bold">Run WarRoom Loop</span>
              </>
            )}
          </button>
        </div>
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
