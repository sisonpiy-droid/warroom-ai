'use client';

import {
  Building2,
  Check,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Wifi,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_MODELS } from '@/lib/agent/llm';
import type { LlmConfig, LlmProvider, OutreachTone, SellerProfile } from '@/lib/agent/types';
import { SELLER_TEMPLATES } from '@/lib/storage';

interface SettingsViewProps {
  initialSection?: 'models' | 'seller';
  llmConfig: LlmConfig;
  onSaveLlmConfig: (next: LlmConfig) => void;
  sellerProfile: SellerProfile;
  onSaveSellerProfile: (next: SellerProfile) => void;
  onExportWorkspaceConfig: () => void;
  onImportWorkspaceConfig: (rawJson: string) => { ok: boolean; message: string };
  onResetDefaults: () => void;
  onResetOnboarding?: () => void;
}

const TONE_OPTIONS: Array<{
  id: OutreachTone;
  label: string;
  badge: string;
  description: string;
}> = [
  {
    id: 'executive',
    label: 'Executive',
    badge: 'CFO / Board Lens',
    description: 'Concise ROI, payback months, and cost-of-inaction framing built for VP & C-suite buyers.',
  },
  {
    id: 'technical',
    label: 'Technical',
    badge: 'Architecture Lens',
    description: 'Highlights cloud stack, shadow-mode deployment, P99 latency validation, and sandbox walkthroughs.',
  },
  {
    id: 'consultative',
    label: 'Consultative',
    badge: 'Peer Benchmark Lens',
    description: 'Collaborative discovery angle comparing peer roadmap tradeoffs and team bandwidth constraints.',
  },
];

const PROVIDER_CARDS: Array<{
  id: LlmProvider;
  title: string;
  model: string;
  description: string;
}> = [
  {
    id: 'none',
    title: 'Local Deterministic Engine',
    model: 'warroom-v3-heuristic-dag',
    description:
      'Zero-cost deterministic runtime with SSRF-safe public web retrieval, 4-tier CFO math, and Red-Team Critic verification. Runs 100% reliably without external API keys.',
  },
  {
    id: 'gemini',
    title: 'Google Gemini via OpenRouter (Google-Only Policy)',
    model: 'google/gemini-3.7-flash',
    description:
      'Routes strictly to google/* models pinned to Google infrastructure (google-vertex / google-ai-studio, allow_fallbacks: false) via OpenRouter API key.',
  },
];

export function SettingsView({
  initialSection = 'seller',
  llmConfig,
  onSaveLlmConfig,
  sellerProfile,
  onSaveSellerProfile,
  onExportWorkspaceConfig,
  onImportWorkspaceConfig,
  onResetDefaults,
  onResetOnboarding,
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
  const [configNotice, setConfigNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setDraftSeller(sellerProfile);
  }, [sellerProfile]);

  useEffect(() => {
    setDraftLlm(llmConfig);
  }, [llmConfig]);

  const handleApplyTemplate = (templateId: string) => {
    const found = SELLER_TEMPLATES.find((t) => t.id === templateId);
    if (!found) return;
    setDraftSeller({ ...found.profile });
    onSaveSellerProfile({ ...found.profile });
    setActiveTemplateId(templateId);
    setSavedFlag('seller');
    setConfigNotice({
      ok: true,
      text: `Applied "${found.label}" starter template and saved to your workspace.`,
    });
    setTimeout(() => setSavedFlag(null), 1600);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportWorkspaceConfig(content);
      setConfigNotice({ ok: res.ok, text: res.message });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleReset = () => {
    onResetDefaults();
    setActiveTemplateId(null);
    setConfigNotice({
      ok: true,
      text: 'Workspace profile, rubric policy, prompts, and webhook config reset to defaults.',
    });
  };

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
    <div className="space-y-6 pb-10">
      {/* Header + Sub-nav */}
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Workspace Configuration · Seller Profile &amp; Models
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Workspace Settings
            </h1>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#5A5852]">
              Customize WarRoom for your own business, export or import workspace JSON, or connect BYOK AI models.
            </p>
          </div>

          <div className="flex gap-1 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] p-0.5">
            <button
              type="button"
              onClick={() => setSection('seller')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[12.5px] font-medium transition ${
                section === 'seller'
                  ? 'bg-[#FCFBF8] text-[#171614]'
                  : 'text-[#5A5852] hover:text-[#171614]'
              }`}
            >
              <Building2 className="h-3.5 w-3.5 text-[#B84A27]" />
              Your Business / Seller Profile
            </button>
            <button
              type="button"
              onClick={() => setSection('models')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[12.5px] font-medium transition ${
                section === 'models'
                  ? 'bg-[#FCFBF8] text-[#171614]'
                  : 'text-[#5A5852] hover:text-[#171614]'
              }`}
            >
              <Cpu className="h-3.5 w-3.5 text-[#B84A27]" />
              AI Models (BYOK)
            </button>
          </div>
        </div>
      </header>

      {/* MODELS SECTION */}
      {section === 'models' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {PROVIDER_CARDS.map((card) => {
              const selected = draftLlm.provider === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelectProvider(card.id)}
                  className={`rounded-md border p-5 text-left transition ${
                    selected
                      ? 'border-[#B84A27] bg-[#FAF0EC]/60'
                      : 'border-[#E5E0D5] bg-[#FCFBF8] hover:border-[#CFC8B8]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[14px] font-semibold text-[#171614]">
                      <Cpu className={`h-3.5 w-3.5 ${selected ? 'text-[#B84A27]' : 'text-[#85827A]'}`} />
                      {card.title}
                    </span>
                    <span className="font-mono text-[10.5px] text-[#5A5852]">{card.model}</span>
                  </div>
                  <p className="mt-2 text-[12.5px] leading-[1.55] text-[#5A5852]">
                    {card.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="space-y-4 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                  Model Identifier
                </label>
                <input
                  type="text"
                  value={draftLlm.model || DEFAULT_MODELS[draftLlm.provider]}
                  disabled={draftLlm.provider === 'none'}
                  onChange={(e) => setDraftLlm({ ...draftLlm, model: e.target.value })}
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none disabled:bg-[#F5F3EC] disabled:opacity-65"
                />
              </div>

              {draftLlm.provider !== 'none' && (
                <div>
                  <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                    API Key (Session Memory Only — Never Persisted to Disk)
                  </label>
                  <div className="relative">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={draftLlm.apiKey || ''}
                      onChange={(e) => setDraftLlm({ ...draftLlm, apiKey: e.target.value })}
                      placeholder={
                        draftLlm.provider === 'gemini'
                          ? 'sk-or-v1-... (OpenRouter API Key)'
                          : draftLlm.provider === 'anthropic'
                            ? 'sk-ant-...'
                            : 'sk-...'
                      }
                      className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] py-2 pl-3 pr-9 font-mono text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-[#85827A] hover:text-[#171614]"
                    >
                      {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {draftLlm.provider === 'openai' && (
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                  Custom OpenAI-Compatible Base URL (optional)
                </label>
                <input
                  type="url"
                  value={draftLlm.baseUrl || ''}
                  onChange={(e) => setDraftLlm({ ...draftLlm, baseUrl: e.target.value })}
                  placeholder="https://openrouter.ai/api/v1"
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D5] pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={testing}
                  onClick={handleTestConnectivity}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[12.5px] font-medium text-[#171614] hover:bg-[#E1DCCF] disabled:opacity-50"
                >
                  {testing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wifi className="h-3.5 w-3.5 text-[#B84A27]" />
                  )}
                  Test Connection
                </button>
                <button
                  type="button"
                  onClick={handleSaveModels}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] hover:bg-[#9B3B1D]"
                >
                  {savedFlag === 'models' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {savedFlag === 'models' ? 'Saved' : 'Save Model Config'}
                </button>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[12px] text-[#5A5852]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#2F6B4F]" />
                Keys live in sessionStorage &amp; per-request headers only
              </span>
            </div>

            {testResult && (
              <div
                className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-[12.5px] ${
                  testResult.ok
                    ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                    : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      testResult.ok ? 'bg-[#2F6B4F]' : 'bg-[#A62B2B]'
                    }`}
                  />
                  <span>{testResult.message}</span>
                </div>
                <span className="font-mono text-[11px] tabular-nums">
                  HTTP {testResult.httpStatus} · {testResult.latencyMs}ms
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SELLER PROFILE SECTION */}
      {section === 'seller' && (
        <div className="space-y-5">
          {SELLER_TEMPLATES.length > 0 && (
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#B84A27]" />
                <span className="text-[13.5px] font-semibold text-[#171614]">
                  Workspace Templates
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#85827A]">
                Optional — edit any field below
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {SELLER_TEMPLATES.map((tpl) => {
                const isSelected =
                  activeTemplateId === tpl.id ||
                  draftSeller.sellerProduct === tpl.profile.sellerProduct;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl.id)}
                    className={`rounded-md border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-[#B84A27] bg-[#FAF0EC]/65'
                        : 'border-[#E5E0D5] bg-[#FFFFFF] hover:border-[#CFC8B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#171614]">{tpl.label}</span>
                      <span className="rounded border border-[#E5E0D5] bg-[#F5F3EC] px-1.5 py-0.5 font-mono text-[10px] text-[#5A5852]">
                        {tpl.profile.outreachTone}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#B84A27]">{tpl.industry}</div>
                    <p className="mt-1.5 text-[12px] leading-[1.5] text-[#5A5852]">
                      {tpl.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
          )}

          {/* Seller Identity & Pitch Form */}
          <form
            onSubmit={handleSaveSeller}
            className="space-y-5 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                  Workspace Display Name
                </label>
                <input
                  type="text"
                  value={draftSeller.workspaceName}
                  onChange={(e) =>
                    setDraftSeller({ ...draftSeller, workspaceName: e.target.value })
                  }
                  placeholder="e.g. Acme GTM WarRoom"
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                  Your Company Name
                </label>
                <input
                  type="text"
                  value={draftSeller.companyName}
                  onChange={(e) =>
                    setDraftSeller({ ...draftSeller, companyName: e.target.value })
                  }
                  placeholder="e.g. Acme Revenue Cloud"
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                  Your Product / Service Name
                </label>
                <input
                  type="text"
                  value={draftSeller.sellerProduct}
                  onChange={(e) =>
                    setDraftSeller({ ...draftSeller, sellerProduct: e.target.value })
                  }
                  placeholder="e.g. Enterprise API Governance"
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                Verified Seller Value Proposition (Quantified Numbers Permitted in Outreach)
              </label>
              <textarea
                rows={3}
                value={draftSeller.sellerValueProp}
                onChange={(e) =>
                  setDraftSeller({ ...draftSeller, sellerValueProp: e.target.value })
                }
                className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] p-3 text-[13px] leading-[1.55] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              />
            </div>

            {/* Outreach Tone Selector */}
            <div>
              <label className="mb-2 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                Outreach Tone (Adapts Cold Email, LinkedIn DM &amp; Executive Memo)
              </label>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {TONE_OPTIONS.map((tone) => {
                  const selected = draftSeller.outreachTone === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setDraftSeller({ ...draftSeller, outreachTone: tone.id })}
                      className={`rounded-md border p-3.5 text-left transition ${
                        selected
                          ? 'border-[#B84A27] bg-[#FAF0EC]/65'
                          : 'border-[#E5E0D5] bg-[#FFFFFF] hover:border-[#CFC8B8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#171614]">
                          {tone.label}
                        </span>
                        <span className="font-mono text-[10px] text-[#B84A27]">{tone.badge}</span>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-[1.5] text-[#5A5852]">
                        {tone.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                  Default Target Persona
                </label>
                <input
                  type="text"
                  value={draftSeller.defaultPersona}
                  onChange={(e) =>
                    setDraftSeller({ ...draftSeller, defaultPersona: e.target.value })
                  }
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                  Default Deal ACV (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  max={2000000}
                  step={5000}
                  value={draftSeller.defaultAcvUsd}
                  onChange={(e) =>
                    setDraftSeller({
                      ...draftSeller,
                      defaultAcvUsd: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] tabular-nums focus:border-[#B84A27] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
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
                      defaultCriticThreshold: Math.min(
                        95,
                        Math.max(75, Number(e.target.value) || 85)
                      ),
                    })
                  }
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] tabular-nums focus:border-[#B84A27] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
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
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                >
                  <option value={1}>1 (Single-Shot)</option>
                  <option value={2}>2 (Single-Pass Critic)</option>
                  <option value={3}>3 (Bounded Critic DAG)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D5] pt-4">
              <span className="text-[12px] text-[#85827A]">
                Saved automatically in browser localStorage and applied to all Workspace &amp; Batch runs.
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
              >
                {savedFlag === 'seller' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {savedFlag === 'seller' ? 'Saved to Workspace' : 'Save Business Profile'}
              </button>
            </div>
          </form>

          {/* Workspace Config Portability (Export / Import / Reset) */}
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-serif text-[20px] font-normal text-[#171614]">
                  Workspace Configuration Portability
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#5A5852]">
                  Share or back up your Seller Profile, Critic rubric weights, prompt overrides, and webhook settings as JSON (excludes API keys).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onExportWorkspaceConfig}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
                >
                  <Download className="h-3.5 w-3.5 text-[#B84A27]" />
                  Export Config JSON
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#B84A27]" />
                  Import Config JSON
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />

                {onResetOnboarding && (
                  <button
                    type="button"
                    onClick={onResetOnboarding}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-medium text-[#5A5852] transition hover:border-[#B84A27]/40 hover:bg-[#FAF0EC] hover:text-[#B84A27]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Onboarding
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-medium text-[#5A5852] transition hover:border-[#A62B2B]/40 hover:bg-[#FDF2F2] hover:text-[#A62B2B]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Defaults
                </button>
              </div>
            </div>

            {configNotice && (
              <div
                className={`mt-3 flex items-center gap-2 rounded-md border px-3 py-2 text-[12.5px] ${
                  configNotice.ok
                    ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                    : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    configNotice.ok ? 'bg-[#2F6B4F]' : 'bg-[#A62B2B]'
                  }`}
                />
                <span>{configNotice.text}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
