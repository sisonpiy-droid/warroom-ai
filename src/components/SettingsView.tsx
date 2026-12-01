'use client';

import { Check, Cpu, Eye, EyeOff, Loader2, Save, ShieldCheck, Wifi } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_MODELS } from '@/lib/agent/llm';
import type { LlmConfig, LlmProvider, SellerProfile } from '@/lib/agent/types';

interface SettingsViewProps {
  initialSection?: 'models' | 'seller';
  llmConfig: LlmConfig;
  onSaveLlmConfig: (next: LlmConfig) => void;
  sellerProfile: SellerProfile;
  onSaveSellerProfile: (next: SellerProfile) => void;
}

const PROVIDER_CARDS: Array<{
  id: LlmProvider;
  title: string;
  model: string;
  description: string;
}> = [
  {
    id: 'none',
    title: 'Local Heuristic Engine',
    model: 'warroom-v3-heuristic-dag',
    description: 'Zero-latency deterministic DAG with full live HTML parsing and Red-Team Critic verification.',
  },
  {
    id: 'gemini',
    title: 'Google Gemini',
    model: 'gemini-2.5-flash',
    description: 'Structured JSON synthesis via Gemini API, guarded by the deterministic Critic loop.',
  },
  {
    id: 'openai',
    title: 'OpenAI / Compatible',
    model: 'gpt-4o-mini',
    description: 'Supports OpenAI API or any custom OpenAI-compatible base URL (OpenRouter, Groq, Ollama).',
  },
  {
    id: 'anthropic',
    title: 'Anthropic Claude',
    model: 'claude-3-5-haiku-latest',
    description: 'Claude Messages API structured synthesis with automatic heuristic fallback on upstream errors.',
  },
];

export function SettingsView({
  initialSection = 'models',
  llmConfig,
  onSaveLlmConfig,
  sellerProfile,
  onSaveSellerProfile,
}: SettingsViewProps) {
  const [section, setSection] = useState<'models' | 'seller'>(initialSection);
  const [draftLlm, setDraftLlm] = useState<LlmConfig>(llmConfig);
  const [draftSeller, setDraftSeller] = useState<SellerProfile>(sellerProfile);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs: number;
    httpStatus: number;
  } | null>(null);
  const [savedFlag, setSavedFlag] = useState<'models' | 'seller' | null>(null);

  const handleSelectProvider = (provider: LlmProvider) => {
    setDraftLlm((prev) => ({
      ...prev,
      provider,
      model: DEFAULT_MODELS[provider],
    }));
    setTestResult(null);
  };

  const handleTestConnectivity = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/test-model', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draftLlm),
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message: data.message || 'Connectivity check completed.',
        latencyMs: Number(data.latencyMs || 0),
        httpStatus: Number(data.httpStatus || res.status),
      });
    } catch {
      setTestResult({
        ok: false,
        message: 'Unable to contact /api/test-model.',
        latencyMs: 0,
        httpStatus: 500,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveModels = () => {
    onSaveLlmConfig(draftLlm);
    setSavedFlag('models');
    setTimeout(() => setSavedFlag(null), 1500);
  };

  const handleSaveSeller = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSellerProfile(draftSeller);
    setSavedFlag('seller');
    setTimeout(() => setSavedFlag(null), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Header + Sub-nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#f7f8f8]">Workspace Settings</h2>
          <p className="mt-0.5 text-[12px] text-[#8a8f98]">
            Configure inference model providers and persistent seller profile defaults.
          </p>
        </div>

        <div className="flex gap-1 rounded-md border border-white/[0.07] bg-[#08090a] p-0.5">
          <button
            type="button"
            onClick={() => setSection('models')}
            className={`rounded px-3 py-1 text-[12px] font-medium transition ${
              section === 'models'
                ? 'bg-[#222428] text-[#f7f8f8]'
                : 'text-[#8a8f98] hover:text-[#d0d6e0]'
            }`}
          >
            Models
          </button>
          <button
            type="button"
            onClick={() => setSection('seller')}
            className={`rounded px-3 py-1 text-[12px] font-medium transition ${
              section === 'seller'
                ? 'bg-[#222428] text-[#f7f8f8]'
                : 'text-[#8a8f98] hover:text-[#d0d6e0]'
            }`}
          >
            Seller Profile
          </button>
        </div>
      </div>

      {/* MODELS SECTION */}
      {section === 'models' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {PROVIDER_CARDS.map((card) => {
              const selected = draftLlm.provider === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelectProvider(card.id)}
                  className={`rounded-lg border p-4 text-left transition ${
                    selected
                      ? 'border-[#7170ff] bg-[#191a1b]'
                      : 'border-white/[0.07] bg-[#0f1011] hover:bg-[#191a1b]/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[13px] font-medium text-[#f7f8f8]">
                      <Cpu className={`h-3.5 w-3.5 ${selected ? 'text-[#7170ff]' : 'text-[#62666d]'}`} />
                      {card.title}
                    </span>
                    <span className="font-mono text-[10px] text-[#8a8f98]">{card.model}</span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[#8a8f98]">
                    {card.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                  Model Identifier
                </label>
                <input
                  type="text"
                  value={draftLlm.model || DEFAULT_MODELS[draftLlm.provider]}
                  disabled={draftLlm.provider === 'none'}
                  onChange={(e) => setDraftLlm({ ...draftLlm, model: e.target.value })}
                  className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 font-mono text-[12px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none disabled:opacity-60"
                />
              </div>

              {draftLlm.provider !== 'none' && (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                    API Key (Session Memory Only — Never Persisted to Disk)
                  </label>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={draftLlm.apiKey || ''}
                      onChange={(e) => setDraftLlm({ ...draftLlm, apiKey: e.target.value })}
                      placeholder={
                        draftLlm.provider === 'gemini'
                          ? 'AIza...'
                          : draftLlm.provider === 'anthropic'
                            ? 'sk-ant-...'
                            : 'sk-...'
                      }
                      className="w-full rounded-md border border-white/[0.08] bg-[#08090a] py-2 pl-3 pr-9 font-mono text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-[#62666d] hover:text-[#d0d6e0]"
                    >
                      {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {draftLlm.provider === 'openai' && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                  Custom OpenAI-Compatible Base URL (optional)
                </label>
                <input
                  type="url"
                  value={draftLlm.baseUrl || ''}
                  onChange={(e) => setDraftLlm({ ...draftLlm, baseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                  className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 font-mono text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={testing}
                  onClick={handleTestConnectivity}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-[12px] font-medium text-[#f7f8f8] hover:bg-[#222428] disabled:opacity-50"
                >
                  {testing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wifi className="h-3.5 w-3.5 text-[#7170ff]" />
                  )}
                  Test Connection
                </button>
                <button
                  type="button"
                  onClick={handleSaveModels}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#5e6ad2] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#7170ff]"
                >
                  {savedFlag === 'models' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {savedFlag === 'models' ? 'Saved' : 'Save Model Config'}
                </button>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#62666d]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#10b981]" />
                Keys live in sessionStorage &amp; per-request headers only
              </span>
            </div>

            {testResult && (
              <div className="flex items-center justify-between gap-3 rounded-md border border-white/[0.07] bg-[#08090a] px-3.5 py-2.5 text-[12px]">
                <div className="flex items-center gap-2 text-[#d0d6e0]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      testResult.ok ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                    }`}
                  />
                  <span>{testResult.message}</span>
                </div>
                <span className="font-mono text-[11px] text-[#62666d] tabular-nums">
                  HTTP {testResult.httpStatus} · {testResult.latencyMs}ms
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SELLER PROFILE SECTION */}
      {section === 'seller' && (
        <form
          onSubmit={handleSaveSeller}
          className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                Your Company Name
              </label>
              <input
                type="text"
                value={draftSeller.companyName}
                onChange={(e) =>
                  setDraftSeller({ ...draftSeller, companyName: e.target.value })
                }
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 text-[13px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                Seller Product / Platform
              </label>
              <input
                type="text"
                value={draftSeller.sellerProduct}
                onChange={(e) =>
                  setDraftSeller({ ...draftSeller, sellerProduct: e.target.value })
                }
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 text-[13px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
              Verified Seller Value Proposition (Quantified Numbers Permitted in Outreach)
            </label>
            <textarea
              rows={3}
              value={draftSeller.sellerValueProp}
              onChange={(e) =>
                setDraftSeller({ ...draftSeller, sellerValueProp: e.target.value })
              }
              className="w-full rounded-md border border-white/[0.08] bg-[#08090a] p-3 text-[13px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                Default Target Persona
              </label>
              <input
                type="text"
                value={draftSeller.defaultPersona}
                onChange={(e) =>
                  setDraftSeller({ ...draftSeller, defaultPersona: e.target.value })
                }
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 text-[12px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                Default Deal ACV (USD)
              </label>
              <input
                type="number"
                min={15000}
                max={2000000}
                step={10000}
                value={draftSeller.defaultAcvUsd}
                onChange={(e) =>
                  setDraftSeller({
                    ...draftSeller,
                    defaultAcvUsd: Number(e.target.value) || 140000,
                  })
                }
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 font-mono text-[12px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                Default Critic Gate
              </label>
              <input
                type="number"
                min={75}
                max={95}
                value={draftSeller.defaultCriticThreshold}
                onChange={(e) =>
                  setDraftSeller({
                    ...draftSeller,
                    defaultCriticThreshold: Math.min(95, Math.max(75, Number(e.target.value) || 85)),
                  })
                }
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 font-mono text-[12px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                Default Max Retries
              </label>
              <select
                value={draftSeller.defaultMaxRetries}
                onChange={(e) =>
                  setDraftSeller({
                    ...draftSeller,
                    defaultMaxRetries: Number(e.target.value),
                  })
                }
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 font-mono text-[12px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
              >
                <option value={1}>1 (Single-Shot)</option>
                <option value={2}>2 (Single-Pass Critic)</option>
                <option value={3}>3 (Bounded Critic DAG)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#5e6ad2] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#7170ff]"
            >
              {savedFlag === 'seller' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {savedFlag === 'seller' ? 'Saved to Workspace' : 'Save Seller Profile'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
