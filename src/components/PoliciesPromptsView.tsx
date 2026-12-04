'use client';

import { Check, Plus, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import {
  BANNED_BUZZWORDS,
  DEFAULT_CRITIC_WEIGHTS,
  resolveActiveCriticPolicy,
} from '@/lib/agent/critic';
import { DEFAULT_AGENT_PROMPTS } from '@/lib/agent/prompts';
import type {
  CriticPolicyConfig,
  CriticRubricWeights,
  PromptOverrides,
} from '@/lib/agent/types';

interface PoliciesPromptsViewProps {
  policy: CriticPolicyConfig;
  onChangePolicy: (next: CriticPolicyConfig) => void;
  promptOverrides: PromptOverrides;
  onChangePromptOverrides: (next: PromptOverrides) => void;
}

const WEIGHT_LABELS: Array<{ key: keyof CriticRubricWeights; label: string; desc: string }> = [
  {
    key: 'evidenceGrounding',
    label: 'Evidence Grounding',
    desc: 'Verified [E#] citation density across Email, LinkedIn DM, Executive Memo, and Battlecard.',
  },
  {
    key: 'specificityVsFluff',
    label: 'Specificity vs Generic Fluff',
    desc: 'Penalizes banned buzzwords and rewards account-specific tech stack / domain references.',
  },
  {
    key: 'personaFit',
    label: 'Persona Fit & Brevity',
    desc: 'Enforces executive word-count ceilings, subject length, and buyer-role alignment.',
  },
  {
    key: 'unverifiedClaimPenalty',
    label: 'Unverified Claim Penalty',
    desc: 'Blocks unsupported guarantees, analyst rankings, and numbers outside Scout/ROI whitelist.',
  },
  {
    key: 'ctaClarity',
    label: 'CTA Clarity',
    desc: 'Requires a single low-friction, time-boxed decision question with zero vague sign-offs.',
  },
];

export function PoliciesPromptsView({
  policy,
  onChangePolicy,
  promptOverrides,
  onChangePromptOverrides,
}: PoliciesPromptsViewProps) {
  const [activePromptTab, setActivePromptTab] = useState<'strategist' | 'writer' | 'critic'>(
    'writer'
  );
  const [newBuzzword, setNewBuzzword] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const weights: CriticRubricWeights = {
    ...DEFAULT_CRITIC_WEIGHTS,
    ...(policy.weights || {}),
  };
  const weightSum =
    weights.evidenceGrounding +
    weights.specificityVsFluff +
    weights.personaFit +
    weights.unverifiedClaimPenalty +
    weights.ctaClarity;

  const resolved = resolveActiveCriticPolicy(policy);

  const flashSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1200);
  };

  const handleWeightChange = (key: keyof CriticRubricWeights, val: number) => {
    onChangePolicy({
      ...policy,
      weights: { ...weights, [key]: val },
    });
    flashSaved();
  };

  const handleAddBuzzword = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newBuzzword.trim().toLowerCase();
    if (cleaned.length < 2) return;
    const custom = Array.from(new Set([...(policy.customBannedBuzzwords || []), cleaned]));
    onChangePolicy({ ...policy, customBannedBuzzwords: custom });
    setNewBuzzword('');
    flashSaved();
  };

  const handleRemoveCustom = (word: string) => {
    onChangePolicy({
      ...policy,
      customBannedBuzzwords: (policy.customBannedBuzzwords || []).filter((w) => w !== word),
    });
    flashSaved();
  };

  const toggleDefaultBuzzword = (word: string) => {
    const disabled = new Set(policy.disabledDefaultBuzzwords || []);
    if (disabled.has(word)) {
      disabled.delete(word);
    } else {
      disabled.add(word);
    }
    onChangePolicy({
      ...policy,
      disabledDefaultBuzzwords: Array.from(disabled),
    });
    flashSaved();
  };

  const handleResetPolicy = () => {
    onChangePolicy({
      weights: { ...DEFAULT_CRITIC_WEIGHTS },
      customBannedBuzzwords: [],
      disabledDefaultBuzzwords: [],
    });
    flashSaved();
  };

  const spec = DEFAULT_AGENT_PROMPTS[activePromptTab];
  const currentPromptText =
    activePromptTab === 'critic'
      ? spec.defaultSystemPrompt
      : promptOverrides[activePromptTab] ?? spec.defaultSystemPrompt;

  return (
    <div className="space-y-6 pb-10">
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Governance Rules · Rubric Weights &amp; Prompts
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Critic Policies &amp; System Prompts
            </h1>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#5A5852]">
              Customize live Critic scoring weights, banned buzzword enforcement, and inspect exact agent system prompts sent to POST /api/run.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-2.5 py-1 font-mono text-[11px] font-medium text-[#2F6B4F]">
                <Check className="h-3.5 w-3.5" />
                Policy active
              </span>
            )}
            <button
              type="button"
              onClick={handleResetPolicy}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[12.5px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#5A5852]" />
              Reset Defaults
            </button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Critic Rubric Weights & Buzzwords (5 cols) */}
        <div className="space-y-5 xl:col-span-5">
          {/* Weights Card */}
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[#E5E0D5] pb-3">
              <span className="font-serif text-[22px] font-normal leading-tight text-[#171614]">
                Critic Rubric Weights
              </span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums ${
                  weightSum === 100
                    ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                    : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                }`}
              >
                Sum: {weightSum} {weightSum !== 100 ? '(auto-norm 100)' : '/ 100'}
              </span>
            </div>

            <div className="space-y-4">
              {WEIGHT_LABELS.map((item) => {
                const rawVal = weights[item.key];
                const effectiveVal = resolved.weights[item.key];
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-semibold text-[#171614]">{item.label}</span>
                      <span className="font-mono text-[11.5px] font-semibold text-[#B84A27] tabular-nums">
                        {rawVal} pts
                        {weightSum !== 100 && (
                          <span className="ml-1 font-normal text-[#85827A]">(eff. {effectiveVal})</span>
                        )}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={45}
                      step={5}
                      value={rawVal}
                      onChange={(e) => handleWeightChange(item.key, Number(e.target.value))}
                      className="w-full accent-[#B84A27]"
                    />
                    <p className="text-[11.5px] text-[#5A5852]">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Banned Buzzwords Policy */}
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="mb-3.5 flex items-center justify-between border-b border-[#E5E0D5] pb-3">
              <span className="font-serif text-[22px] font-normal leading-tight text-[#171614]">
                Banned Buzzword List
              </span>
              <span className="font-mono text-[11px] font-medium text-[#85827A] tabular-nums">
                {resolved.activeBuzzwords.length} active rules
              </span>
            </div>

            <form onSubmit={handleAddBuzzword} className="mb-4 flex gap-2">
              <input
                type="text"
                value={newBuzzword}
                onChange={(e) => setNewBuzzword(e.target.value)}
                placeholder="Add custom banned phrase (e.g. hypergrowth, rockstar)..."
                className="flex-1 rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-[#B84A27] px-3.5 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            {(policy.customBannedBuzzwords || []).length > 0 && (
              <div className="mb-4">
                <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#B84A27]">
                  Custom Rules
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(policy.customBannedBuzzwords || []).map((w) => (
                    <span
                      key={w}
                      className="inline-flex items-center gap-1 rounded border border-[#B84A27]/35 bg-[#FAF0EC] px-2 py-0.5 font-mono text-[11px] font-medium text-[#B84A27]"
                    >
                      {w}
                      <button
                        type="button"
                        onClick={() => handleRemoveCustom(w)}
                        className="text-[#B84A27]/75 hover:text-[#9B3B1D]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
              Default Policy Corpus (click to toggle)
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {BANNED_BUZZWORDS.map((word) => {
                const disabled = (policy.disabledDefaultBuzzwords || []).includes(word);
                return (
                  <button
                    key={word}
                    type="button"
                    onClick={() => toggleDefaultBuzzword(word)}
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium transition ${
                      disabled
                        ? 'border-[#EDE9DF] bg-transparent text-[#85827A] line-through'
                        : 'border-[#E5E0D5] bg-[#FFFFFF] text-[#171614] hover:border-[#B84A27]/40 hover:bg-[#FAF0EC]'
                    }`}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: System Prompt Inspector & Override Editor (7 cols) */}
        <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3">
            <span className="font-serif text-[22px] font-normal leading-tight text-[#171614]">
              Agent System Prompt Inspector
            </span>
            <div className="flex gap-1 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] p-0.5">
              {(['strategist', 'writer', 'critic'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActivePromptTab(tab)}
                  className={`rounded px-3 py-1 text-[12px] font-medium capitalize transition ${
                    activePromptTab === tab
                      ? 'bg-[#B84A27] text-[#FCFBF8]'
                      : 'text-[#5A5852] hover:text-[#171614]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 rounded-md border border-[#E5E0D5] bg-[#FFFFFF] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-[#171614]">{spec.name}</span>
              <span className="rounded border border-[#E5E0D5] bg-[#F5F3EC] px-2 py-0.5 font-mono text-[10px] font-medium text-[#5A5852]">
                {spec.nodeLabel}
              </span>
            </div>
            <p className="mt-1 text-[12.5px] leading-[1.5] text-[#5A5852]">{spec.roleDescription}</p>
            <div className="mt-2 font-mono text-[10.5px] text-[#85827A]">
              Output contract: <span className="font-medium text-[#171614]">{spec.outputContract}</span>
            </div>
          </div>

          <textarea
            rows={15}
            readOnly={activePromptTab === 'critic'}
            value={currentPromptText}
            onChange={(e) => {
              if (activePromptTab === 'critic') return;
              onChangePromptOverrides({
                ...promptOverrides,
                [activePromptTab]: e.target.value,
              });
              flashSaved();
            }}
            className="code-surface w-full rounded-md border border-[#2C2925] bg-[#1C1A17] p-4 font-mono text-[11.5px] leading-relaxed text-[#E9E4D8] focus:border-[#B84A27] focus:outline-none"
          />

          <div className="mt-3 flex items-center justify-between text-[12px] text-[#85827A]">
            <span>
              {activePromptTab === 'critic'
                ? 'Critic gate logic is deterministically enforced via weights & buzzword rules on the left.'
                : 'Edits apply live to Strategist/Writer LLM requests on POST /api/run.'}
            </span>
            {activePromptTab !== 'critic' && promptOverrides[activePromptTab] && (
              <button
                type="button"
                onClick={() => {
                  const next = { ...promptOverrides };
                  delete next[activePromptTab];
                  onChangePromptOverrides(next);
                  flashSaved();
                }}
                className="font-medium text-[#B84A27] hover:underline"
              >
                Restore default
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
