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
  Sparkles,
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
    <div className="space-y-4">
      {/* Header + Sub-nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E3DC] bg-white p-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#111318]">Workspace Settings</h2>
          <p className="mt-0.5 text-[12px] text-[#4B5563]">
            Customize WarRoom for your own business in 10 seconds, export/import config JSON, or connect BYOK AI models.
          </p>
        </div>

        <div className="flex gap-1 rounded-md border border-[#E5E3DC] bg-[#F7F6F2] p-0.5">
          <button
            type="button"
            onClick={() => setSection('seller')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-[12px] font-medium transition ${
              section === 'seller'
                ? 'bg-[#EFECE4] text-[#111318]'
                : 'text-[#4B5563] hover:text-[#374151]'
            }`}
          >
            <Building2 className="h-3.5 w-3.5 text-[#2563EB]" />
            Your Business / Seller Profile
          </button>
          <button
            type="button"
            onClick={() => setSection('models')}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-[12px] font-medium transition ${
              section === 'models'
                ? 'bg-[#EFECE4] text-[#111318]'
                : 'text-[#4B5563] hover:text-[#374151]'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 text-[#2563EB]" />
            AI Models (BYOK)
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
                      ? 'border-[#7170ff] bg-[#FAF9F6]'
                      : 'border-[#E5E3DC] bg-white hover:bg-[#FAF9F6]/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[13px] font-medium text-[#111318]">
                      <Cpu className={`h-3.5 w-3.5 ${selected ? 'text-[#2563EB]' : 'text-[#6B7280]'}`} />
                      {card.title}
                    </span>
                    <span className="font-mono text-[10px] text-[#4B5563]">{card.model}</span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[#4B5563]">
                    {card.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-[#E5E3DC] bg-white p-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
                  Model Identifier
                </label>
                <input
                  type="text"
                  value={draftLlm.model || DEFAULT_MODELS[draftLlm.provider]}
                  disabled={draftLlm.provider === 'none'}
                  onChange={(e) => setDraftLlm({ ...draftLlm, model: e.target.value })}
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 font-mono text-[12px] text-[#111318] focus:border-[#7170ff] focus:outline-none disabled:opacity-60"
                />
              </div>

              {draftLlm.provider !== 'none' && (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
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
                      className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] py-2 pl-3 pr-9 font-mono text-[12px] text-[#111318] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-[#6B7280] hover:text-[#374151]"
                    >
                      {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {draftLlm.provider === 'openai' && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
                  Custom OpenAI-Compatible Base URL (optional)
                </label>
                <input
                  type="url"
                  value={draftLlm.baseUrl || ''}
                  onChange={(e) => setDraftLlm({ ...draftLlm, baseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 font-mono text-[12px] text-[#111318] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={testing}
                  onClick={handleTestConnectivity}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-[#F3F1EA] px-3.5 py-2 text-[12px] font-medium text-[#111318] hover:bg-[#EFECE4] disabled:opacity-50"
                >
                  {testing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wifi className="h-3.5 w-3.5 text-[#2563EB]" />
                  )}
                  Test Connection
                </button>
                <button
                  type="button"
                  onClick={handleSaveModels}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#1D4ED8]"
                >
                  {savedFlag === 'models' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {savedFlag === 'models' ? 'Saved' : 'Save Model Config'}
                </button>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6B7280]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#10b981]" />
                Keys live in sessionStorage &amp; per-request headers only
              </span>
            </div>

            {testResult && (
              <div className="flex items-center justify-between gap-3 rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3.5 py-2.5 text-[12px]">
                <div className="flex items-center gap-2 text-[#374151]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      testResult.ok ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                    }`}
                  />
                  <span>{testResult.message}</span>
                </div>
                <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                  HTTP {testResult.httpStatus} · {testResult.latencyMs}ms
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SELLER PROFILE SECTION */}
      {section === 'seller' && (
        <div className="space-y-4">
          {/* 3 Instant Industry Starter Templates */}
          <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                <span className="text-[13px] font-semibold text-[#111318]">
                  Instant Industry Starter Templates
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#6B7280]">
                1-click prefill — edit any field below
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
                    className={`rounded-lg border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-[#7170ff] bg-[#FAF9F6]'
                        : 'border-[#E5E3DC] bg-[#F7F6F2] hover:border-white/[0.14] hover:bg-[#141517]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#111318]">{tpl.label}</span>
                      <span className="rounded border border-[#E5E3DC] bg-[#F3F1EA] px-1.5 py-0.5 font-mono text-[10px] text-[#4B5563]">
                        {tpl.profile.outreachTone}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#2563EB]">{tpl.industry}</div>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-[#4B5563]">
                      {tpl.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seller Identity & Pitch Form */}
          <form
            onSubmit={handleSaveSeller}
            className="space-y-4 rounded-lg border border-[#E5E3DC] bg-white p-4"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
                  Workspace Display Name (Sidebar Header)
                </label>
                <input
                  type="text"
                  value={draftSeller.workspaceName}
                  onChange={(e) =>
                    setDraftSeller({ ...draftSeller, workspaceName: e.target.value })
                  }
                  placeholder="e.g. Acme GTM WarRoom"
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 text-[13px] text-[#111318] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
                  Your Company Name (Used in Outreach Sign-Off)
                </label>
                <input
                  type="text"
                  value={draftSeller.companyName}
                  onChange={(e) =>
                    setDraftSeller({ ...draftSeller, companyName: e.target.value })
                  }
                  placeholder="e.g. Acme Revenue Cloud"
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 text-[13px] text-[#111318] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
                  Your Product / Service Name
                </label>
                <input
                  type="text"
                  value={draftSeller.sellerProduct}
                  onChange={(e) =>
                    setDraftSeller({ ...draftSeller, sellerProduct: e.target.value })
                  }
                  placeholder="e.g. Enterprise API Governance"
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 text-[13px] text-[#111318] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
                Verified Seller Value Proposition (Quantified Numbers Permitted in Outreach)
              </label>
              <textarea
                rows={3}
                value={draftSeller.sellerValueProp}
                onChange={(e) =>
                  setDraftSeller({ ...draftSeller, sellerValueProp: e.target.value })
                }
                className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] p-3 text-[13px] text-[#111318] focus:border-[#7170ff] focus:outline-none"
              />
            </div>

            {/* Outreach Tone Selector */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[#4B5563]">
                Outreach Tone (Adapts Cold Email, LinkedIn DM &amp; Executive Memo)
              </label>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {TONE_OPTIONS.map((tone) => {
                  const selected = draftSeller.outreachTone === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setDraftSeller({ ...draftSeller, outreachTone: tone.id })}
                      className={`rounded-md border p-3 text-left transition ${
                        selected
                          ? 'border-[#7170ff] bg-[#FAF9F6]'
                          : 'border-[#E5E3DC] bg-[#F7F6F2] hover:border-white/[0.14]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-[#111318]">
                          {tone.label}
                        </span>
                        <span className="font-mono text-[10px] text-[#2563EB]">{tone.badge}</span>
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-[#4B5563]">
                        {tone.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
                  Default Target Persona
                </label>
                <input
                  type="text"
                  value={draftSeller.defaultPersona}
                  onChange={(e) =>
                    setDraftSeller({ ...draftSeller, defaultPersona: e.target.value })
                  }
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 text-[12px] text-[#111318] focus:border-[#7170ff] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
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
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 font-mono text-[12px] text-[#111318] focus:border-[#7170ff] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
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
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 font-mono text-[12px] text-[#111318] focus:border-[#7170ff] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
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
                  className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 font-mono text-[12px] text-[#111318] focus:border-[#7170ff] focus:outline-none"
                >
                  <option value={1}>1 (Single-Shot)</option>
                  <option value={2}>2 (Single-Pass Critic)</option>
                  <option value={3}>3 (Bounded Critic DAG)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEAE3] pt-3">
              <span className="text-[11.5px] text-[#6B7280]">
                Saved automatically in browser localStorage and applied to all Workspace &amp; Batch runs.
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-[12px] font-medium text-white transition hover:bg-[#1D4ED8]"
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
          <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-[13px] font-semibold text-[#111318]">
                  Workspace Configuration Portability
                </h3>
                <p className="mt-0.5 text-[12px] text-[#4B5563]">
                  Share or back up your Seller Profile, Critic rubric weights, prompt overrides, and webhook settings as JSON (excludes API keys).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onExportWorkspaceConfig}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-medium text-[#111318] transition hover:bg-[#EFECE4]"
                >
                  <Download className="h-3.5 w-3.5 text-[#2563EB]" />
                  Export Config JSON
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-medium text-[#111318] transition hover:bg-[#EFECE4]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#2563EB]" />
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
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-3 py-1.5 text-[12px] font-medium text-[#4B5563] transition hover:border-[#2563EB]/40 hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Onboarding
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-medium text-[#4B5563] transition hover:border-[#ef4444]/40 hover:bg-[#ef4444]/10 hover:text-[#111318]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Defaults
                </button>
              </div>
            </div>

            {configNotice && (
              <div
                className={`mt-3 flex items-center gap-2 rounded-md border px-3 py-2 text-[12px] ${
                  configNotice.ok
                    ? 'border-[#10b981]/30 bg-[#10b981]/10 text-[#374151]'
                    : 'border-[#ef4444]/30 bg-[#ef4444]/10 text-[#111318]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    configNotice.ok ? 'bg-[#10b981]' : 'bg-[#ef4444]'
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
