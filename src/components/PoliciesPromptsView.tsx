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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#f7f8f8]">
            Critic Policies &amp; System Prompts
          </h2>
          <p className="mt-0.5 text-[12px] text-[#8a8f98]">
            Customize live Critic scoring weights, banned buzzword enforcement, and inspect exact agent system prompts sent to POST /api/run.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#10b981]">
              <Check className="h-3.5 w-3.5" />
              Policy active
            </span>
          )}
          <button
            type="button"
            onClick={handleResetPolicy}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[12px] text-[#d0d6e0] hover:bg-[#222428]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#8a8f98]" />
            Reset Defaults
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Critic Rubric Weights & Buzzwords (6 cols) */}
        <div className="space-y-4 xl:col-span-6">
          {/* Weights Card */}
          <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#f7f8f8]">
                Critic Rubric Dimension Weights
              </span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  weightSum === 100 ? 'text-[#10b981]' : 'text-[#f59e0b]'
                }`}
              >
                Sum: {weightSum} {weightSum !== 100 ? '(auto-normalized to 100)' : '/ 100'}
              </span>
            </div>

            <div className="space-y-3.5">
              {WEIGHT_LABELS.map((item) => {
                const rawVal = weights[item.key];
                const effectiveVal = resolved.weights[item.key];
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#d0d6e0]">{item.label}</span>
                      <span className="font-mono text-[11px] text-[#f7f8f8] tabular-nums">
                        {rawVal} pts
                        {weightSum !== 100 && (
                          <span className="ml-1 text-[#62666d]">(eff. {effectiveVal})</span>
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
                      className="w-full accent-[#5e6ad2]"
                    />
                    <p className="text-[11px] text-[#62666d]">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Banned Buzzwords Policy */}
          <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#f7f8f8]">
                Banned Buzzword List
              </span>
              <span className="font-mono text-[11px] text-[#8a8f98] tabular-nums">
                {resolved.activeBuzzwords.length} active rules
              </span>
            </div>

            <form onSubmit={handleAddBuzzword} className="mb-3 flex gap-2">
              <input
                type="text"
                value={newBuzzword}
                onChange={(e) => setNewBuzzword(e.target.value)}
                placeholder="Add custom banned phrase (e.g. hypergrowth, rockstar)..."
                className="flex-1 rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-1.5 text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-[#5e6ad2] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#7170ff]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            {(policy.customBannedBuzzwords || []).length > 0 && (
              <div className="mb-3">
                <div className="mb-1.5 font-mono text-[10px] uppercase text-[#7170ff]">
                  Custom Rules
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(policy.customBannedBuzzwords || []).map((w) => (
                    <span
                      key={w}
                      className="inline-flex items-center gap-1 rounded border border-[#7170ff]/40 bg-[#5e6ad2]/15 px-2 py-0.5 font-mono text-[11px] text-[#f7f8f8]"
                    >
                      {w}
                      <button
                        type="button"
                        onClick={() => handleRemoveCustom(w)}
                        className="text-[#8a8f98] hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="font-mono text-[10px] uppercase text-[#62666d]">
              Default Policy Corpus (click to toggle)
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {BANNED_BUZZWORDS.map((word) => {
                const disabled = (policy.disabledDefaultBuzzwords || []).includes(word);
                return (
                  <button
                    key={word}
                    type="button"
                    onClick={() => toggleDefaultBuzzword(word)}
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] transition ${
                      disabled
                        ? 'border-white/[0.05] bg-transparent text-[#62666d] line-through'
                        : 'border-white/[0.08] bg-[#08090a] text-[#d0d6e0] hover:border-white/[0.16]'
                    }`}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: System Prompt Inspector & Override Editor (6 cols) */}
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 xl:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#f7f8f8]">
              Agent System Prompt Inspector
            </span>
            <div className="flex gap-1">
              {(['strategist', 'writer', 'critic'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActivePromptTab(tab)}
                  className={`rounded px-2.5 py-1 text-[12px] font-medium capitalize transition ${
                    activePromptTab === tab
                      ? 'bg-[#222428] text-[#f7f8f8]'
                      : 'text-[#8a8f98] hover:text-[#d0d6e0]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3 rounded-md border border-white/[0.06] bg-[#08090a] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#f7f8f8]">{spec.name}</span>
              <span className="font-mono text-[10px] text-[#8a8f98]">{spec.nodeLabel}</span>
            </div>
            <p className="mt-1 text-[12px] text-[#8a8f98]">{spec.roleDescription}</p>
            <div className="mt-2 font-mono text-[10px] text-[#62666d]">
              Output contract: <span className="text-[#d0d6e0]">{spec.outputContract}</span>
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
            className="w-full rounded-md border border-white/[0.08] bg-[#08090a] p-3 font-mono text-[11.5px] leading-relaxed text-[#d0d6e0] focus:border-[#7170ff] focus:outline-none"
          />

          <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#62666d]">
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
                className="text-[#7170ff] hover:underline"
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
