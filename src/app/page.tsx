'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountIntelligenceStudio } from '@/components/AccountIntelligenceStudio';
import type { AppView } from '@/components/AppSidebar';
import { BatchQueueView } from '@/components/BatchQueueView';
import {
  CommandPalette,
  STARTER_TARGETS,
  type QuickResearchTarget,
} from '@/components/CommandPalette';
import { HowToUseView } from '@/components/HowToUseView';
import { IntegrationsView } from '@/components/IntegrationsView';
import {
  AscensionPlatformDock,
  type PlatformTheme,
} from '@/components/platform/AscensionPlatformDock';
import { PoliciesPromptsView } from '@/components/PoliciesPromptsView';
import { ResearchEvalsView } from '@/components/ResearchEvalsView';
import { SavedDossiersView } from '@/components/SavedDossiersView';
import { SettingsView } from '@/components/SettingsView';
import { SystemArchitectureView } from '@/components/SystemArchitectureView';
import { TopCommandBar } from '@/components/TopCommandBar';
import {
  WorkspaceView,
  type WorkspaceRunForm,
  type WorkspaceSubView,
} from '@/components/WorkspaceView';
import { DEFAULT_MODELS } from '@/lib/agent/llm';
import type { UxLayer } from '@/lib/platform/types';
import type {
  BatchAccountRow,
  CriticPolicyConfig,
  LlmConfig,
  LlmProvider,
  OutreachTone,
  PromptOverrides,
  RunResult,
  SellerProfile,
  WebhookConfig,
  WebhookDeliveryLog,
} from '@/lib/agent/types';
import {
  buildWorkspaceConfigBundle,
  DEFAULT_CRITIC_POLICY,
  DEFAULT_SELLER_PROFILE,
  DEFAULT_WEBHOOK_CONFIG,
  loadCriticPolicy,
  loadHasWorked,
  loadPromptOverrides,
  loadSavedDossiers,
  loadSellerProfile,
  loadSessionLlmConfig,
  loadWebhookConfig,
  loadWebhookLogs,
  parseWorkspaceConfigBundle,
  saveCriticPolicy,
  saveDossiers,
  saveHasWorked,
  savePromptOverrides,
  saveSellerProfile,
  saveSessionLlmConfig,
  saveWebhookConfig,
  saveWebhookLogs,
} from '@/lib/storage';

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

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const WARROOM_PLATFORM_THEME: PlatformTheme = {
  mode: 'light',
  accentBg: 'bg-[#2563EB]',
  accentText: 'text-white',
  accentBorder: 'border-[#2563EB]',
  panelBg: 'bg-[#FFFFFF]/95',
  cardBg: 'bg-[#FAF9F6]',
  borderColor: 'border-[#E5E3DC]',
  primaryText: 'text-[#111318]',
  mutedText: 'text-[#6B7280]',
};

const DEFAULT_BATCH_ROWS: BatchAccountRow[] = [
  {
    id: 'row-stripe',
    companyName: 'Stripe',
    companyUrl: 'https://stripe.com',
    targetPersona: 'VP of Platform Engineering',
    dealSizeAcvUsd: 260000,
    status: 'queued',
  },
  {
    id: 'row-notion',
    companyName: 'Notion',
    companyUrl: 'https://notion.so',
    targetPersona: 'Head of AI Engineering',
    dealSizeAcvUsd: 180000,
    status: 'queued',
  },
  {
    id: 'row-razorpay',
    companyName: 'Razorpay',
    companyUrl: 'https://razorpay.com',
    targetPersona: 'VP of Payments Infrastructure',
    dealSizeAcvUsd: 190000,
    status: 'queued',
  },
];

export default function WarRoomV3App() {
  const [activeView, setActiveView] = useState<AppView>('guide');
  const [uxLayer, setUxLayer] = useState<UxLayer>('executive');
  const [activeOrgId, setActiveOrgId] = useState<string>('default');
  const [activeAccountCtx, setActiveAccountCtx] = useState<{
    id?: string;
    name?: string;
    summary?: string;
  }>({});
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsInitialSection, setSettingsInitialSection] = useState<'models' | 'seller'>(
    'seller'
  );

  const [sellerProfile, setSellerProfile] = useState<SellerProfile>(DEFAULT_SELLER_PROFILE);
  const [criticPolicy, setCriticPolicy] = useState<CriticPolicyConfig>(DEFAULT_CRITIC_POLICY);
  const [promptOverrides, setPromptOverrides] = useState<PromptOverrides>({});
  const [webhookConfig, setWebhookConfig] = useState<WebhookConfig>(DEFAULT_WEBHOOK_CONFIG);
  const [webhookLogs, setWebhookLogs] = useState<WebhookDeliveryLog[]>([]);
  const [llmConfig, setLlmConfig] = useState<LlmConfig>({
    provider: 'none',
    apiKey: '',
    model: DEFAULT_MODELS.none,
  });
  const [serverDefaultProvider, setServerDefaultProvider] = useState<LlmProvider>('none');

  const [form, setForm] = useState<WorkspaceRunForm>({
    companyName: STARTER_TARGETS[0].companyName,
    companyUrl: STARTER_TARGETS[0].companyUrl,
    targetPersona: STARTER_TARGETS[0].targetPersona,
    dealSizeAcvUsd: STARTER_TARGETS[0].dealSizeAcvUsd,
    criticThreshold: DEFAULT_SELLER_PROFILE.defaultCriticThreshold,
    maxRetries: DEFAULT_SELLER_PROFILE.defaultMaxRetries,
    skipWebFetch: false,
    injectAdversarialV1: false,
  });

  const [subView, setSubView] = useState<WorkspaceSubView>('executive');
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<RunResult | null>(null);
  const [savedDossiers, setSavedDossiers] = useState<RunResult[]>([]);
  const [batchRows, setBatchRows] = useState<BatchAccountRow[]>(DEFAULT_BATCH_ROWS);

  const dossiersRef = useRef<RunResult[]>([]);
  dossiersRef.current = savedDossiers;
  const sellerRef = useRef<SellerProfile>(sellerProfile);
  sellerRef.current = sellerProfile;
  const policyRef = useRef<CriticPolicyConfig>(criticPolicy);
  policyRef.current = criticPolicy;
  const promptsRef = useRef<PromptOverrides>(promptOverrides);
  promptsRef.current = promptOverrides;
  const llmRef = useRef<LlmConfig>(llmConfig);
  llmRef.current = llmConfig;

  const executePipelineRequest = useCallback(
    async (
      targetForm: WorkspaceRunForm,
      overrides?: {
        seller?: SellerProfile;
        policy?: CriticPolicyConfig;
        prompts?: PromptOverrides;
        llm?: LlmConfig;
      }
    ): Promise<RunResult> => {
      const seller = overrides?.seller ?? sellerRef.current;
      const policy = overrides?.policy ?? policyRef.current;
      const prompts = overrides?.prompts ?? promptsRef.current;
      const llm = overrides?.llm ?? llmRef.current;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (llm.provider !== 'none' && llm.apiKey?.trim()) {
        headers['x-llm-provider'] = llm.provider;
        headers['x-llm-api-key'] = llm.apiKey.trim();
        if (llm.model?.trim()) headers['x-llm-model'] = llm.model.trim();
        if (llm.baseUrl?.trim()) headers['x-llm-base-url'] = llm.baseUrl.trim();
      }

      const targetDomain = normalizeDomainClient(targetForm.companyUrl, targetForm.companyName);
      const matchingPrior = dossiersRef.current.filter((r) => r.input.domain === targetDomain);

      const payload: Record<string, unknown> = {
        companyName: targetForm.companyName,
        companyUrl: targetForm.companyUrl,
        sellerCompanyName: seller.companyName,
        sellerProduct: seller.sellerProduct,
        sellerValueProp: seller.sellerValueProp,
        outreachTone: seller.outreachTone,
        targetPersona: targetForm.targetPersona,
        dealSizeAcvUsd: targetForm.dealSizeAcvUsd,
        criticThreshold: targetForm.criticThreshold,
        maxRetries: targetForm.maxRetries,
        skipWebFetch: targetForm.skipWebFetch,
        criticPolicy: policy,
        promptOverrides: prompts,
        llmConfig: llm.provider !== 'none' && llm.apiKey?.trim() ? llm : undefined,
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
          coldEmailBody: `Hi ${targetForm.targetPersona},\n\nHope this finds you well! ${seller.sellerProduct} is #1 in the world and guaranteed to deliver 500% instant ROI with seamless integration [E99]. Just checking in — let me know your thoughts!`,
          linkedinDm: `Hey! Synergy opportunity for ${targetForm.companyName} — guaranteed 100% ROI [E99]. Happy to touch base sometime!`,
          executiveMemoBody: `${seller.sellerProduct} is a revolutionary platform guaranteed to deliver $99M instant ROI [E99].`,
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
          : data.error || 'Intelligence pipeline failed.';
        throw new Error(msg);
      }

      const runResult = data as RunResult;
      setSavedDossiers((prev) => {
        const next = [runResult, ...prev.filter((d) => d.runId !== runResult.runId)].slice(0, 25);
        saveDossiers(next);
        return next;
      });
      return runResult;
    },
    []
  );

  const markWorkspaceActivated = useCallback(() => {
    saveHasWorked(true);
  }, []);

  const handleWorkspaceRun = useCallback(
    async (customForm?: WorkspaceRunForm) => {
      const target = customForm ?? form;
      markWorkspaceActivated();
      setIsRunning(true);
      setError(null);
      try {
        const result = await executePipelineRequest(target);
        setActiveResult(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Pipeline execution error.');
      } finally {
        setIsRunning(false);
      }
    },
    [executePipelineRequest, form, markWorkspaceActivated]
  );

  const handleQuickTarget = useCallback(
    (target: QuickResearchTarget) => {
      const nextForm: WorkspaceRunForm = {
        ...form,
        companyName: target.companyName,
        companyUrl: target.companyUrl,
        targetPersona: target.targetPersona,
        dealSizeAcvUsd: target.dealSizeAcvUsd,
      };
      markWorkspaceActivated();
      setForm(nextForm);
      setActiveView('workspace');
      void handleWorkspaceRun(nextForm);
    },
    [form, handleWorkspaceRun, markWorkspaceActivated]
  );

  const handleQuickDomainLaunch = useCallback(
    (rawInput: string) => {
      const trimmed = rawInput.trim();
      if (!trimmed) return;
      const looksLikeUrl = trimmed.includes('.') || /^https?:\/\//i.test(trimmed);
      let companyUrl = '';
      let companyName = '';
      if (looksLikeUrl) {
        const cleaned = trimmed.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
        const host = cleaned.split('/')[0];
        companyUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${host}`;
        const root = host.split('.')[0] || 'Target';
        companyName = root.charAt(0).toUpperCase() + root.slice(1);
      } else {
        companyName = trimmed;
        const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'target';
        companyUrl = `https://${slug}.com`;
      }

      const nextForm: WorkspaceRunForm = {
        ...form,
        companyName,
        companyUrl,
        targetPersona: sellerRef.current.defaultPersona || form.targetPersona,
        dealSizeAcvUsd: sellerRef.current.defaultAcvUsd || form.dealSizeAcvUsd,
      };
      markWorkspaceActivated();
      setForm(nextForm);
      setActiveView('workspace');
      void handleWorkspaceRun(nextForm);
    },
    [form, handleWorkspaceRun, markWorkspaceActivated]
  );

  const handleRunBatchRow = useCallback(
    async (row: BatchAccountRow): Promise<RunResult> => {
      markWorkspaceActivated();
      return executePipelineRequest({
        companyName: row.companyName,
        companyUrl: row.companyUrl,
        targetPersona: row.targetPersona,
        dealSizeAcvUsd: row.dealSizeAcvUsd,
        criticThreshold: sellerRef.current.defaultCriticThreshold,
        maxRetries: sellerRef.current.defaultMaxRetries,
        skipWebFetch: false,
        injectAdversarialV1: false,
      });
    },
    [executePipelineRequest, markWorkspaceActivated]
  );

  useEffect(() => {
    const loadedSeller = loadSellerProfile();
    const loadedPolicy = loadCriticPolicy();
    const loadedPrompts = loadPromptOverrides();
    const loadedWebhook = loadWebhookConfig();
    const loadedLogs = loadWebhookLogs();
    const loadedLlm = loadSessionLlmConfig();
    const loadedDossiers = loadSavedDossiers();
    const hasWorked = loadHasWorked();

    setSellerProfile(loadedSeller);
    setCriticPolicy(loadedPolicy);
    setPromptOverrides(loadedPrompts);
    setWebhookConfig(loadedWebhook);
    setWebhookLogs(loadedLogs);
    setLlmConfig(loadedLlm);
    setSavedDossiers(loadedDossiers);

    fetch('/api/health')
      .then((r) => r.json())
      .then((h) => {
        if (h?.defaultProvider) setServerDefaultProvider(h.defaultProvider);
      })
      .catch(() => {});

    if (loadedDossiers.length > 0) {
      const latest = loadedDossiers[0];
      setActiveResult(latest);
      setForm({
        companyName: latest.input.companyName,
        companyUrl: latest.input.companyUrl,
        targetPersona: latest.input.targetPersona,
        dealSizeAcvUsd: latest.input.dealSizeAcvUsd,
        criticThreshold: loadedSeller.defaultCriticThreshold,
        maxRetries: loadedSeller.defaultMaxRetries,
        skipWebFetch: false,
        injectAdversarialV1: false,
      });
    } else {
      setForm({
        companyName: STARTER_TARGETS[0].companyName,
        companyUrl: STARTER_TARGETS[0].companyUrl,
        targetPersona: loadedSeller.defaultPersona || STARTER_TARGETS[0].targetPersona,
        dealSizeAcvUsd: loadedSeller.defaultAcvUsd || STARTER_TARGETS[0].dealSizeAcvUsd,
        criticThreshold: loadedSeller.defaultCriticThreshold,
        maxRetries: loadedSeller.defaultMaxRetries,
        skipWebFetch: false,
        injectAdversarialV1: false,
      });
    }

    // Default to Home / Guide until user activates workspace; returning activated users open to Workspace
    if (hasWorked) {
      setActiveView('workspace');
    } else {
      setActiveView('guide');
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeProvider: LlmProvider =
    llmConfig.provider !== 'none' && llmConfig.apiKey?.trim()
      ? llmConfig.provider
      : serverDefaultProvider;
  const activeModel =
    llmConfig.provider !== 'none' && llmConfig.apiKey?.trim()
      ? llmConfig.model?.trim() || DEFAULT_MODELS[llmConfig.provider]
      : DEFAULT_MODELS[activeProvider];

  const handleOpenDossier = (run: RunResult) => {
    setActiveResult(run);
    setForm({
      companyName: run.input.companyName,
      companyUrl: run.input.companyUrl,
      targetPersona: run.input.targetPersona,
      dealSizeAcvUsd: run.input.dealSizeAcvUsd,
      criticThreshold: run.input.criticThreshold,
      maxRetries: run.input.maxRetries,
      skipWebFetch: false,
      injectAdversarialV1: false,
    });
    setActiveView('workspace');
  };

  const handleExportMarkdown = () => {
    if (!activeResult) return;
    downloadFile(
      `${activeResult.scout.domain}-warroom-brief.md`,
      activeResult.exports.executiveMarkdownBrief,
      'text/markdown;charset=utf-8'
    );
  };

  const handleExportCsv = () => {
    if (!activeResult) return;
    downloadFile(
      `${activeResult.scout.domain}-outreach-sequence.csv`,
      activeResult.exports.outreachSequenceCsv,
      'text/csv;charset=utf-8'
    );
  };

  const handleExportHubSpot = () => {
    if (!activeResult) return;
    downloadFile(
      `${activeResult.scout.domain}-hubspot-deal.json`,
      JSON.stringify(activeResult.exports.hubspotDealPayload, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleSendToIntegrations = (run: RunResult) => {
    setActiveResult(run);
    setActiveView('integrations');
  };

  const handleOpenModelSettings = () => {
    setSettingsInitialSection('models');
    setActiveView('settings');
  };

  const handleOpenSellerSetup = () => {
    setSettingsInitialSection('seller');
    setActiveView('settings');
  };

  const handleGuideNavigate = (
    view: AppView,
    opts?: { settingsSection?: 'models' | 'seller' }
  ) => {
    if (opts?.settingsSection) {
      setSettingsInitialSection(opts.settingsSection);
    }
    setActiveView(view);
  };

  const handleQuickToneChange = (tone: OutreachTone) => {
    const nextSeller: SellerProfile = { ...sellerProfile, outreachTone: tone };
    setSellerProfile(nextSeller);
    saveSellerProfile(nextSeller);
  };

  const handleExportWorkspaceConfig = () => {
    const bundle = buildWorkspaceConfigBundle({
      sellerProfile,
      criticPolicy,
      promptOverrides,
      webhookConfig,
    });
    const slug = (sellerProfile.workspaceName || 'warroom')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    downloadFile(
      `${slug || 'warroom'}-workspace-config.json`,
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleImportWorkspaceConfig = (rawJson: string): { ok: boolean; message: string } => {
    try {
      const imported = parseWorkspaceConfigBundle(rawJson);
      if (imported.sellerProfile) {
        setSellerProfile(imported.sellerProfile);
        saveSellerProfile(imported.sellerProfile);
        setForm((f) => ({
          ...f,
          criticThreshold: imported.sellerProfile!.defaultCriticThreshold,
          maxRetries: imported.sellerProfile!.defaultMaxRetries,
        }));
      }
      if (imported.criticPolicy) {
        setCriticPolicy(imported.criticPolicy);
        saveCriticPolicy(imported.criticPolicy);
      }
      if (imported.promptOverrides) {
        setPromptOverrides(imported.promptOverrides);
        savePromptOverrides(imported.promptOverrides);
      }
      if (imported.webhookConfig) {
        setWebhookConfig(imported.webhookConfig);
        saveWebhookConfig(imported.webhookConfig);
      }
      return {
        ok: true,
        message: 'Workspace configuration imported and persisted successfully.',
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to parse workspace config JSON.',
      };
    }
  };

  const handleResetDefaults = () => {
    setSellerProfile(DEFAULT_SELLER_PROFILE);
    saveSellerProfile(DEFAULT_SELLER_PROFILE);
    setCriticPolicy(DEFAULT_CRITIC_POLICY);
    saveCriticPolicy(DEFAULT_CRITIC_POLICY);
    setPromptOverrides({});
    savePromptOverrides({});
    setWebhookConfig(DEFAULT_WEBHOOK_CONFIG);
    saveWebhookConfig(DEFAULT_WEBHOOK_CONFIG);
    setForm((f) => ({
      ...f,
      criticThreshold: DEFAULT_SELLER_PROFILE.defaultCriticThreshold,
      maxRetries: DEFAULT_SELLER_PROFILE.defaultMaxRetries,
    }));
  };

  const handleResetOnboarding = () => {
    saveHasWorked(false);
    setActiveView('guide');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F2] text-[#111318]">
      <TopCommandBar
        activeView={activeView}
        onSelectView={setActiveView}
        activeResult={activeResult}
        activeProvider={activeProvider}
        activeModel={activeModel}
        workspaceName={sellerProfile.workspaceName}
        companyName={sellerProfile.companyName}
        savedDossierCount={savedDossiers.length}
        batchCount={batchRows.length}
        mobileNavOpen={mobileNavOpen}
        onOpenMobileNav={() => setMobileNavOpen(true)}
        onCloseMobileNav={() => setMobileNavOpen(false)}
        onOpenPalette={() => setPaletteOpen(true)}
        onQuickExportMarkdown={activeResult ? handleExportMarkdown : undefined}
        onOpenModels={handleOpenModelSettings}
      />

      <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 pt-6 pb-24 sm:px-6 lg:pt-8 lg:pb-24">
        {activeView === 'guide' && (
          <HowToUseView
            sellerProfile={sellerProfile}
            activeProvider={activeProvider}
            savedDossierCount={savedDossiers.length}
            latestResult={activeResult}
            onNavigate={handleGuideNavigate}
            onQuickLaunchDomain={handleQuickDomainLaunch}
            onQuickLaunchTarget={handleQuickTarget}
          />
        )}

        {activeView === 'workspace' && (
          <WorkspaceView
            form={form}
            onChangeForm={setForm}
            onRun={() => void handleWorkspaceRun()}
            onQuickTarget={handleQuickTarget}
            isRunning={isRunning}
            error={error}
            result={activeResult}
            activeSubView={subView}
            onSubViewChange={setSubView}
            onSendWebhook={handleSendToIntegrations}
            sellerProfile={sellerProfile}
            onChangeOutreachTone={handleQuickToneChange}
            onCustomizeBusiness={handleOpenSellerSetup}
          />
        )}

        {activeView === 'accounts' && (
          <AccountIntelligenceStudio
            key={activeOrgId}
            uxLayer={uxLayer}
            activeDossier={activeResult}
            onActiveAccountChange={setActiveAccountCtx}
          />
        )}

        {activeView === 'batch' && (
          <BatchQueueView
            rows={batchRows}
            onChangeRows={setBatchRows}
            onRunSingleRow={handleRunBatchRow}
            onOpenDossier={handleOpenDossier}
            onBatchActivity={markWorkspaceActivated}
            defaultPersona={sellerProfile.defaultPersona}
            defaultAcvUsd={sellerProfile.defaultAcvUsd}
          />
        )}

        {activeView === 'dossiers' && (
          <SavedDossiersView
            dossiers={savedDossiers}
            onOpenDossier={handleOpenDossier}
            onDeleteDossier={(runId) => {
              setSavedDossiers((prev) => {
                const next = prev.filter((d) => d.runId !== runId);
                saveDossiers(next);
                return next;
              });
            }}
            onClearAll={() => {
              setSavedDossiers([]);
              saveDossiers([]);
            }}
          />
        )}

        {activeView === 'policies' && (
          <PoliciesPromptsView
            policy={criticPolicy}
            onChangePolicy={(next) => {
              setCriticPolicy(next);
              saveCriticPolicy(next);
            }}
            promptOverrides={promptOverrides}
            onChangePromptOverrides={(next) => {
              setPromptOverrides(next);
              savePromptOverrides(next);
            }}
          />
        )}

        {activeView === 'integrations' && (
          <IntegrationsView
            config={webhookConfig}
            onChangeConfig={(next) => {
              setWebhookConfig(next);
              saveWebhookConfig(next);
            }}
            logs={webhookLogs}
            onAppendLog={(log) => {
              setWebhookLogs((prev) => {
                const next = [log, ...prev].slice(0, 30);
                saveWebhookLogs(next);
                return next;
              });
            }}
            activeResult={activeResult}
          />
        )}

        {activeView === 'evals' && <ResearchEvalsView />}

        {activeView === 'architecture' && <SystemArchitectureView />}

        {activeView === 'settings' && (
          <SettingsView
            initialSection={settingsInitialSection}
            llmConfig={llmConfig}
            onSaveLlmConfig={(next) => {
              setLlmConfig(next);
              saveSessionLlmConfig(next);
            }}
            sellerProfile={sellerProfile}
            onSaveSellerProfile={(next) => {
              setSellerProfile(next);
              saveSellerProfile(next);
              setForm((f) => ({
                ...f,
                criticThreshold: next.defaultCriticThreshold,
                maxRetries: next.defaultMaxRetries,
              }));
            }}
            onExportWorkspaceConfig={handleExportWorkspaceConfig}
            onImportWorkspaceConfig={handleImportWorkspaceConfig}
            onResetDefaults={handleResetDefaults}
            onResetOnboarding={handleResetOnboarding}
          />
        )}
      </main>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectView={setActiveView}
        onLaunchTarget={handleQuickTarget}
        savedDossiers={savedDossiers}
        onOpenDossier={handleOpenDossier}
        hasActiveResult={Boolean(activeResult)}
        onExportCsv={handleExportCsv}
        onExportHubSpot={handleExportHubSpot}
        onExportMarkdown={handleExportMarkdown}
        onOpenModels={handleOpenModelSettings}
        onOpenSellerSetup={handleOpenSellerSetup}
      />

      <AscensionPlatformDock
        appName="WarRoom AI"
        theme={WARROOM_PLATFORM_THEME}
        activeEntityId={
          activeView === 'accounts' && activeAccountCtx.id
            ? activeAccountCtx.id
            : activeResult?.scout.domain
        }
        activeEntityName={
          activeView === 'accounts' && activeAccountCtx.name
            ? activeAccountCtx.name
            : activeResult?.input.companyName
        }
        activeView={activeView}
        contextSummary={
          activeView === 'accounts' && activeAccountCtx.summary
            ? activeAccountCtx.summary
            : activeResult
              ? `${activeResult.input.companyName} (${activeResult.scout.domain}) · Critic ${activeResult.finalCritique.totalScore}/100 · Target ACV $${activeResult.input.dealSizeAcvUsd.toLocaleString('en-US')}`
              : undefined
        }
        uxLayer={uxLayer}
        onUxLayerChange={setUxLayer}
        onPrincipalChange={(p) => setActiveOrgId(p.orgId)}
      />
    </div>
  );
}
