'use client';

import { History, Scale } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArchitectureTab } from '@/components/ArchitectureTab';
import { ByokModal } from '@/components/ByokModal';
import { EvalsTab } from '@/components/EvalsTab';
import { HeaderBar, type MainTab } from '@/components/HeaderBar';
import { LiveDagCanvas } from '@/components/LiveDagCanvas';
import {
  MissionConfigPanel,
  type MissionFormState,
} from '@/components/MissionConfigPanel';
import {
  ResultsWorkspace,
  type DeepSubTab,
  type WorkspaceLens,
} from '@/components/ResultsWorkspace';
import evalData from '@/data/eval-results.json';
import { formatUsd } from '@/lib/agent/exporter';
import { STARTUP_PRESETS } from '@/lib/agent/presets';
import type {
  EngineMode,
  LlmConfig,
  LlmProvider,
  PresetConfig,
  RunResult,
} from '@/lib/agent/types';

const DEFAULT_PRESET = STARTUP_PRESETS[0];

function formFromPreset(preset: PresetConfig): MissionFormState {
  return {
    presetId: preset.id,
    companyName: preset.companyName,
    companyUrl: preset.companyUrl,
    sellerProduct: preset.sellerProduct,
    sellerValueProp: preset.sellerValueProp,
    targetPersona: preset.targetPersona,
    dealSizeAcvUsd: preset.dealSizeAcvUsd,
    criticThreshold: preset.criticThreshold,
    maxRetries: preset.maxRetries,
    injectAdversarialV1: false,
  };
}

function normalizeDomainClient(url: string, companyName: string): string {
  const cleaned = (url || '').trim();
  if (cleaned) {
    try {
      const parsed = new URL(/^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`);
      return parsed.hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      // Fallback below
    }
  }
  return `${companyName.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'targetcompany'}.com`;
}

export default function WarRoomPage() {
  const [activeTab, setActiveTab] = useState<MainTab>('mission');
  const [lens, setLens] = useState<WorkspaceLens>('executive');
  const [deepTab, setDeepTab] = useState<DeepSubTab>('claim-audit');
  const [form, setForm] = useState<MissionFormState>(() =>
    formFromPreset(DEFAULT_PRESET)
  );
  const [byokOpen, setByokOpen] = useState(false);
  const [llmConfig, setLlmConfig] = useState<LlmConfig>({
    provider: 'none',
    apiKey: '',
    model: '',
  });
  const [defaultMode, setDefaultMode] = useState<EngineMode>(
    'hybrid-deterministic'
  );
  const [defaultProvider, setDefaultProvider] = useState<LlmProvider>('none');
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [runHistory, setRunHistory] = useState<RunResult[]>([]);
  const [compareRunAId, setCompareRunAId] = useState<string>('');
  const [compareRunBId, setCompareRunBId] = useState<string>('');

  const historyRef = useRef<RunResult[]>([]);
  historyRef.current = runHistory;

  const executeRun = useCallback(
    async (targetForm: MissionFormState, activeLlm: LlmConfig) => {
      setIsRunning(true);
      setError(null);
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (activeLlm.provider !== 'none' && activeLlm.apiKey?.trim()) {
          headers['x-llm-provider'] = activeLlm.provider;
          headers['x-llm-api-key'] = activeLlm.apiKey.trim();
          if (activeLlm.model?.trim()) {
            headers['x-llm-model'] = activeLlm.model.trim();
          }
        }

        // Check client session history for Account Memory recall hint (supports serverless cold starts)
        const targetDomain = normalizeDomainClient(
          targetForm.companyUrl,
          targetForm.companyName
        );
        const matchingPrior = historyRef.current.filter(
          (r) => r.input.domain === targetDomain
        );

        const payload: Record<string, unknown> = {
          companyName: targetForm.companyName,
          companyUrl: targetForm.companyUrl,
          sellerProduct: targetForm.sellerProduct,
          sellerValueProp: targetForm.sellerValueProp,
          targetPersona: targetForm.targetPersona,
          dealSizeAcvUsd: targetForm.dealSizeAcvUsd,
          criticThreshold: targetForm.criticThreshold,
          maxRetries: targetForm.maxRetries,
        };

        if (matchingPrior.length > 0) {
          payload.priorMemoryHint = {
            priorRunCount: matchingPrior.length,
            lastRunAt: matchingPrior[0].createdAt,
            lastScore: matchingPrior[0].finalCritique.totalScore,
            priorBuyerAngle: matchingPrior[0].strategist.targetAngle,
          };
        }

        if (targetForm.injectAdversarialV1) {
          payload.customDraftOverride = {
            subject: `Revolutionary game-changer to supercharge ${targetForm.companyName}`,
            coldEmailBody: `Hi ${targetForm.targetPersona},\n\nHope this finds you well! ${targetForm.sellerProduct} is #1 in the world and guaranteed to deliver 500% instant ROI with seamless integration [E99]. Just checking in — let me know your thoughts!`,
            linkedinDm: `Hey! Synergy opportunity for ${targetForm.companyName} — guaranteed 100% ROI [E99]. Happy to touch base sometime!`,
            executiveMemoBody: `${targetForm.sellerProduct} is a revolutionary platform guaranteed to deliver $99M instant ROI [E99].`,
          };
        }

        const res = await fetch('/api/run', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          const msg = Array.isArray(data.details)
            ? data.details.join(' · ')
            : data.error || 'Pipeline execution failed.';
          setError(msg);
          return;
        }
        const runResult = data as RunResult;
        setResult(runResult);
        setRunHistory((prev) => {
          const next = [runResult, ...prev].slice(0, 12);
          if (next.length >= 2) {
            setCompareRunAId(next[1].runId);
            setCompareRunBId(next[0].runId);
          } else {
            setCompareRunAId(runResult.runId);
            setCompareRunBId(runResult.runId);
          }
          return next;
        });
      } catch {
        setError('Network error while contacting /api/run.');
      } finally {
        setIsRunning(false);
      }
    },
    []
  );

  // Load health status & restore session BYOK if present, then run initial preset once
  useEffect(() => {
    let savedLlm: LlmConfig = { provider: 'none', apiKey: '', model: '' };
    try {
      const raw = sessionStorage.getItem('warroom_byok_v1');
      if (raw) {
        savedLlm = JSON.parse(raw) as LlmConfig;
        setLlmConfig(savedLlm);
      }
    } catch {
      // Ignore storage errors
    }

    fetch('/api/health')
      .then((r) => r.json())
      .then((h) => {
        if (h?.defaultMode) setDefaultMode(h.defaultMode);
        if (h?.defaultProvider) setDefaultProvider(h.defaultProvider);
      })
      .catch(() => {});

    executeRun(formFromPreset(DEFAULT_PRESET), savedLlm);
  }, [executeRun]);

  const handleSaveByok = (next: LlmConfig) => {
    setLlmConfig(next);
    try {
      if (next.provider === 'none' || !next.apiKey?.trim()) {
        sessionStorage.removeItem('warroom_byok_v1');
      } else {
        sessionStorage.setItem('warroom_byok_v1', JSON.stringify(next));
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectPreset = (preset: PresetConfig) => {
    const nextForm = formFromPreset(preset);
    setForm(nextForm);
    setActiveTab('mission');
    executeRun(nextForm, llmConfig);
  };

  const hasByokKey = Boolean(
    llmConfig.provider !== 'none' && llmConfig.apiKey?.trim()
  );
  const displayedMode: EngineMode = result
    ? result.mode
    : hasByokKey
      ? 'live-llm'
      : defaultMode;
  const displayedProvider: LlmProvider = result
    ? result.provider
    : hasByokKey
      ? llmConfig.provider
      : defaultProvider;

  return (
    <div className="mission-grid-bg min-h-screen bg-[#070B14] pb-14">
      <HeaderBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        activeMode={displayedMode}
        activeProvider={displayedProvider}
        hasByokKey={hasByokKey}
        onOpenByok={() => setByokOpen(true)}
        evalPassRate={evalData.summary.passRatePct}
        evalTotal={evalData.summary.totalCases}
        sessionRunCount={runHistory.length}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 pt-5 sm:px-6">
        {activeTab === 'mission' && (
          <>
            <MissionConfigPanel
              presets={STARTUP_PRESETS}
              form={form}
              onChange={setForm}
              onSelectPreset={handleSelectPreset}
              onRun={() => executeRun(form, llmConfig)}
              isRunning={isRunning}
              error={error}
              accountMemory={result?.accountMemory}
            />

            {result ? (
              <>
                {/* Interactive Live 7-Node Multi-Agent DAG */}
                <LiveDagCanvas result={result} />

                {/* Session Run History Strip (when 2+ runs exist) */}
                {runHistory.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#0B1222] px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        <History className="h-3.5 w-3.5 text-cyan-400" />
                        Session Runs ({runHistory.length})
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {runHistory.slice(0, 6).map((r, idx) => {
                          const isSelected = r.runId === result.runId;
                          return (
                            <button
                              key={r.runId}
                              type="button"
                              onClick={() => setResult(r)}
                              className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] transition ${
                                isSelected
                                  ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                                  : 'border-slate-800 bg-[#070B14] text-slate-400 hover:border-slate-700 hover:text-white'
                              }`}
                            >
                              #{runHistory.length - idx} {r.input.companyName.split(' ')[0]} ·{' '}
                              <span className="text-emerald-300">
                                {r.finalCritique.totalScore}
                              </span>{' '}
                              · {formatUsd(r.input.dealSizeAcvUsd)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setLens('telemetry');
                        setDeepTab('compare');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-violet-200 hover:bg-violet-500/25"
                    >
                      <Scale className="h-3 w-3" />
                      A/B Compare Runs
                    </button>
                  </div>
                )}

                {/* Progressive Disclosure Workspace (Executive Summary vs Deep Telemetry) */}
                <ResultsWorkspace
                  result={result}
                  runHistory={runHistory}
                  lens={lens}
                  onLensChange={setLens}
                  deepTab={deepTab}
                  onDeepTabChange={setDeepTab}
                  compareRunAId={compareRunAId}
                  compareRunBId={compareRunBId}
                  onSelectCompareA={setCompareRunAId}
                  onSelectCompareB={setCompareRunBId}
                />
              </>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-800 bg-[#0F172A] font-mono text-xs text-slate-400">
                Initializing 7-Node Parallel Multi-Agent DAG (Orchestrator → 4-Tool Scout → Strategist || ROI Quantifier → Writer ⇄ Red-Team Critic → CRM Exporter)...
              </div>
            )}
          </>
        )}

        {activeTab === 'evals' && <EvalsTab />}

        {activeTab === 'architecture' && <ArchitectureTab />}
      </main>

      <ByokModal
        open={byokOpen}
        onClose={() => setByokOpen(false)}
        config={llmConfig}
        onSave={handleSaveByok}
      />
    </div>
  );
}
