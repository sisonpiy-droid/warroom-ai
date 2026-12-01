'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArchitectureTab } from '@/components/ArchitectureTab';
import { ByokModal } from '@/components/ByokModal';
import { EvalsTab } from '@/components/EvalsTab';
import { ExecutionTimeline } from '@/components/ExecutionTimeline';
import { HeaderBar, type MainTab } from '@/components/HeaderBar';
import {
  MissionConfigPanel,
  type MissionFormState,
} from '@/components/MissionConfigPanel';
import { ResultsWorkspace } from '@/components/ResultsWorkspace';
import evalData from '@/data/eval-results.json';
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
    criticThreshold: preset.criticThreshold,
    maxRetries: preset.maxRetries,
    injectAdversarialV1: false,
  };
}

export default function WarRoomPage() {
  const [activeTab, setActiveTab] = useState<MainTab>('mission');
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

        const payload: Record<string, unknown> = {
          companyName: targetForm.companyName,
          companyUrl: targetForm.companyUrl,
          sellerProduct: targetForm.sellerProduct,
          sellerValueProp: targetForm.sellerValueProp,
          targetPersona: targetForm.targetPersona,
          criticThreshold: targetForm.criticThreshold,
          maxRetries: targetForm.maxRetries,
        };

        if (targetForm.injectAdversarialV1) {
          payload.customDraftOverride = {
            subject: `Revolutionary game-changer to supercharge ${targetForm.companyName}`,
            coldEmailBody: `Hi ${targetForm.targetPersona},\n\nHope this finds you well! ${targetForm.sellerProduct} is #1 in the world and guaranteed to deliver 500% instant ROI with seamless integration [E99]. Just checking in — let me know your thoughts!`,
            linkedinDm: `Hey! Synergy opportunity for ${targetForm.companyName} — guaranteed 100% ROI [E99]. Happy to touch base sometime!`,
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
        setResult(data as RunResult);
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
    <div className="mission-grid-bg min-h-screen bg-[#070B14] pb-12">
      <HeaderBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        activeMode={displayedMode}
        activeProvider={displayedProvider}
        hasByokKey={hasByokKey}
        onOpenByok={() => setByokOpen(true)}
        evalPassRate={evalData.summary.passRatePct}
        evalTotal={evalData.summary.totalCases}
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
            />

            {result ? (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <ExecutionTimeline result={result} />
                </div>
                <div className="lg:col-span-8">
                  <ResultsWorkspace result={result} />
                </div>
              </div>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-xl border border-slate-800 bg-[#0F172A] font-mono text-xs text-slate-400">
                Initializing Scout → Strategist → Writer ⇄ Red-Team Critic pipeline...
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
