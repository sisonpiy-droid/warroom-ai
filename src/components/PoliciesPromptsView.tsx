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
    <div className="space-y-5 pb-10">
      <div className="exec-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <h2 className="font-serif text-[26px] leading-tight text-[#111318]">
            Critic Policies &amp; System Prompts
          </h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">
            Customize live Critic scoring weights, banned buzzword enforcement, and inspect exact agent system prompts sent to POST /api/run.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#059669]/25 bg-[#ECFDF5] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#059669]">
              <Check className="h-3.5 w-3.5" />
              Policy active
            </span>
          )}
          <button
            type="button"
            onClick={handleResetPolicy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] px-3.5 py-2 text-[12.5px] font-medium text-[#111318] transition hover:border-[#D5D2C8] hover:bg-[#ECEAE3]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#4B5563]" />
            Reset Defaults
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Critic Rubric Weights & Buzzwords (6 cols) */}
        <div className="space-y-4 xl:col-span-6">
          {/* Weights Card */}
          <div className="exec-card rounded-xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-serif text-[20px] leading-tight text-[#111318]">
                Critic Rubric Dimension Weights
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                  weightSum === 100
                    ? 'border-[#059669]/25 bg-[#ECFDF5] text-[#059669]'
                    : 'border-[#EA580C]/25 bg-[#FFF7ED] text-[#EA580C]'
                }`}
              >
                Sum: {weightSum} {weightSum !== 100 ? '(auto-normalized to 100)' : '/ 100'}
              </span>
            </div>

            <div className="space-y-4">
              {WEIGHT_LABELS.map((item) => {
                const rawVal = weights[item.key];
                const effectiveVal = resolved.weights[item.key];
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-semibold text-[#111318]">{item.label}</span>
                      <span className="font-mono text-[11.5px] font-semibold text-[#2563EB] tabular-nums">
                        {rawVal} pts
                        {weightSum !== 100 && (
                          <span className="ml-1 font-normal text-[#6B7280]">(eff. {effectiveVal})</span>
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
                      className="w-full accent-[#2563EB]"
                    />
                    <p className="text-[11.5px] text-[#6B7280]">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Banned Buzzwords Policy */}
          <div className="exec-card rounded-xl p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <span className="font-serif text-[20px] leading-tight text-[#111318]">
                Banned Buzzword List
              </span>
              <span className="font-mono text-[11px] font-medium text-[#6B7280] tabular-nums">
                {resolved.activeBuzzwords.length} active rules
              </span>
            </div>

            <form onSubmit={handleAddBuzzword} className="mb-4 flex gap-2">
              <input
                type="text"
                value={newBuzzword}
                onChange={(e) => setNewBuzzword(e.target.value)}
                placeholder="Add custom banned phrase (e.g. hypergrowth, rockstar)..."
                className="flex-1 rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-[12.5px] text-[#111318] placeholder-[#9CA3AF] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            {(policy.customBannedBuzzwords || []).length > 0 && (
              <div className="mb-4">
                <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  Custom Rules
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(policy.customBannedBuzzwords || []).map((w) => (
                    <span
                      key={w}
                      className="inline-flex items-center gap-1 rounded-full border border-[#2563EB]/30 bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#2563EB]"
                    >
                      {w}
                      <button
                        type="button"
                        onClick={() => handleRemoveCustom(w)}
                        className="text-[#2563EB]/70 hover:text-[#1D4ED8]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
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
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium transition ${
                      disabled
                        ? 'border-[#ECEAE3] bg-transparent text-[#9CA3AF] line-through'
                        : 'border-[#E5E3DC] bg-[#F7F6F2] text-[#111318] hover:border-[#2563EB]/40 hover:bg-white'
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
        <div className="exec-card rounded-xl p-5 xl:col-span-6">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-serif text-[20px] leading-tight text-[#111318]">
              Agent System Prompt Inspector
            </span>
            <div className="flex gap-1 rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] p-0.5">
              {(['strategist', 'writer', 'critic'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActivePromptTab(tab)}
                  className={`rounded-md px-3 py-1 text-[12px] font-medium capitalize transition ${
                    activePromptTab === tab
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'text-[#4B5563] hover:bg-white hover:text-[#111318]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3.5 rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#111318]">{spec.name}</span>
              <span className="rounded-full border border-[#E5E3DC] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#4B5563]">
                {spec.nodeLabel}
              </span>
            </div>
            <p className="mt-1 text-[12.5px] text-[#4B5563]">{spec.roleDescription}</p>
            <div className="mt-2 font-mono text-[10.5px] text-[#6B7280]">
              Output contract: <span className="font-medium text-[#111318]">{spec.outputContract}</span>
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
            className="code-surface w-full rounded-xl border border-[#1F2937] bg-[#111827] p-4 font-mono text-[11.5px] leading-relaxed text-[#E5E7EB] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
          />

          <div className="mt-3 flex items-center justify-between text-[11.5px] text-[#6B7280]">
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
                className="font-medium text-[#2563EB] hover:underline"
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
