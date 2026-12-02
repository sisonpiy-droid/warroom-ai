import { DEFAULT_CRITIC_WEIGHTS } from './agent/critic';
import type {
  CriticPolicyConfig,
  LlmConfig,
  PromptOverrides,
  RunResult,
  SellerProfile,
  WebhookConfig,
  WebhookDeliveryLog,
} from './agent/types';

const KEYS = {
  sellerProfile: 'warroom_v3_seller_profile',
  dossiers: 'warroom_v3_saved_dossiers',
  criticPolicy: 'warroom_v3_critic_policy',
  promptOverrides: 'warroom_v3_prompt_overrides',
  webhookConfig: 'warroom_v3_webhook_config',
  webhookLogs: 'warroom_v3_webhook_logs',
  llmSession: 'warroom_v3_llm_session',
  hasWorked: 'warroom_v3_has_worked',
};

export const DEFAULT_SELLER_PROFILE: SellerProfile = {
  workspaceName: 'WarRoom',
  companyName: 'Acme Revenue Cloud',
  sellerProduct: 'Postman Enterprise API Governance',
  sellerValueProp:
    'Automated OpenAPI spec linting, private API catalog governance, and pre-release contract testing that prevents breaking schema changes and cuts partner integration time by 45%.',
  outreachTone: 'executive',
  defaultPersona: 'VP of Platform Engineering & Developer Experience',
  defaultAcvUsd: 240000,
  defaultCriticThreshold: 85,
  defaultMaxRetries: 3,
};

export interface SellerStarterTemplate {
  id: string;
  label: string;
  industry: string;
  tagline: string;
  profile: SellerProfile;
}

export const SELLER_TEMPLATES: SellerStarterTemplate[] = [
  {
    id: 'saas-devtools',
    label: 'B2B SaaS / DevTools',
    industry: 'Developer Infrastructure',
    tagline: 'Technical API governance, CI/CD & engineering velocity platforms.',
    profile: {
      workspaceName: 'DevStack WarRoom',
      companyName: 'DevStack Systems',
      sellerProduct: 'DevStack Contract Guard',
      sellerValueProp:
        'Automated OpenAPI spec linting, private API catalog governance, and pre-release contract testing that prevents breaking schema changes and cuts partner integration time by 45%.',
      outreachTone: 'technical',
      defaultPersona: 'VP of Platform Engineering & Developer Experience',
      defaultAcvUsd: 240000,
      defaultCriticThreshold: 85,
      defaultMaxRetries: 3,
    },
  },
  {
    id: 'ai-agency',
    label: 'AI Agency / Consulting',
    industry: 'AI Systems & Advisory',
    tagline: 'Bespoke agentic workflows, RAG pipelines & enterprise GTM automation.',
    profile: {
      workspaceName: 'SignalCraft Studio',
      companyName: 'SignalCraft AI Advisors',
      sellerProduct: 'Enterprise AI Workflow Sprint',
      sellerValueProp:
        'Production-hardened AI agent workflows with deterministic QA guardrails that cut manual analyst research time by 60% and deploy inside your VPC in 4 weeks.',
      outreachTone: 'consultative',
      defaultPersona: 'VP of Operations & Digital Transformation',
      defaultAcvUsd: 160000,
      defaultCriticThreshold: 85,
      defaultMaxRetries: 3,
    },
  },
  {
    id: 'fintech-payments',
    label: 'FinTech / Payments',
    industry: 'Financial Infrastructure',
    tagline: 'Treasury, reconciliation, risk controls & payment orchestration.',
    profile: {
      workspaceName: 'LedgerPulse GTM',
      companyName: 'LedgerPulse Financial',
      sellerProduct: 'LedgerPulse Automated Reconciliation',
      sellerValueProp:
        'Real-time multi-rail ledger reconciliation and automated exception triage that cuts month-end close cycles by 40% and reduces payment settlement leakage by 25%.',
      outreachTone: 'executive',
      defaultPersona: 'VP of Finance & Payments Operations',
      defaultAcvUsd: 220000,
      defaultCriticThreshold: 88,
      defaultMaxRetries: 3,
    },
  },
];

export interface WorkspaceConfigBundle {
  schemaVersion: 'warroom-workspace-v1';
  exportedAt: string;
  sellerProfile: SellerProfile;
  criticPolicy: CriticPolicyConfig;
  promptOverrides: PromptOverrides;
  webhookConfig: WebhookConfig;
}

export function buildWorkspaceConfigBundle(data: {
  sellerProfile: SellerProfile;
  criticPolicy: CriticPolicyConfig;
  promptOverrides: PromptOverrides;
  webhookConfig: WebhookConfig;
}): WorkspaceConfigBundle {
  return {
    schemaVersion: 'warroom-workspace-v1',
    exportedAt: new Date().toISOString(),
    sellerProfile: data.sellerProfile,
    criticPolicy: data.criticPolicy,
    promptOverrides: data.promptOverrides,
    webhookConfig: data.webhookConfig,
  };
}

export function parseWorkspaceConfigBundle(rawJson: string): Partial<{
  sellerProfile: SellerProfile;
  criticPolicy: CriticPolicyConfig;
  promptOverrides: PromptOverrides;
  webhookConfig: WebhookConfig;
}> {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Config file must be a valid JSON object.');
  }
  const out: Partial<{
    sellerProfile: SellerProfile;
    criticPolicy: CriticPolicyConfig;
    promptOverrides: PromptOverrides;
    webhookConfig: WebhookConfig;
  }> = {};

  if (parsed.sellerProfile && typeof parsed.sellerProfile === 'object') {
    const sp = parsed.sellerProfile as Partial<SellerProfile>;
    const validTone =
      sp.outreachTone === 'executive' ||
      sp.outreachTone === 'technical' ||
      sp.outreachTone === 'consultative'
        ? sp.outreachTone
        : DEFAULT_SELLER_PROFILE.outreachTone;
    out.sellerProfile = {
      ...DEFAULT_SELLER_PROFILE,
      ...sp,
      outreachTone: validTone,
    };
  }
  if (parsed.criticPolicy && typeof parsed.criticPolicy === 'object') {
    const cp = parsed.criticPolicy as CriticPolicyConfig;
    out.criticPolicy = {
      weights: { ...DEFAULT_CRITIC_WEIGHTS, ...(cp.weights || {}) },
      customBannedBuzzwords: Array.isArray(cp.customBannedBuzzwords)
        ? cp.customBannedBuzzwords
        : [],
      disabledDefaultBuzzwords: Array.isArray(cp.disabledDefaultBuzzwords)
        ? cp.disabledDefaultBuzzwords
        : [],
    };
  }
  if (parsed.promptOverrides && typeof parsed.promptOverrides === 'object') {
    out.promptOverrides = parsed.promptOverrides as PromptOverrides;
  }
  if (parsed.webhookConfig && typeof parsed.webhookConfig === 'object') {
    out.webhookConfig = {
      ...DEFAULT_WEBHOOK_CONFIG,
      ...(parsed.webhookConfig as Partial<WebhookConfig>),
    };
  }
  if (!out.sellerProfile && !out.criticPolicy && !out.promptOverrides && !out.webhookConfig) {
    throw new Error('No recognizable WarRoom workspace settings found in JSON.');
  }
  return out;
}

export const DEFAULT_CRITIC_POLICY: CriticPolicyConfig = {
  weights: { ...DEFAULT_CRITIC_WEIGHTS },
  customBannedBuzzwords: [],
  disabledDefaultBuzzwords: [],
};

export const DEFAULT_WEBHOOK_CONFIG: WebhookConfig = {
  url: 'https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXX',
  format: 'slack',
  label: 'GTM Deal Room (#enterprise-pipeline)',
  autoDispatch: false,
};

function safeReadJson<T>(storage: Storage | undefined, key: string, fallback: T): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(storage: Storage | undefined, key: string, value: unknown): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function loadSellerProfile(): SellerProfile {
  if (typeof window === 'undefined') return DEFAULT_SELLER_PROFILE;
  const saved = safeReadJson<Partial<SellerProfile>>(
    window.localStorage,
    KEYS.sellerProfile,
    {}
  );
  return { ...DEFAULT_SELLER_PROFILE, ...saved };
}

export function saveSellerProfile(profile: SellerProfile): void {
  if (typeof window === 'undefined') return;
  safeWriteJson(window.localStorage, KEYS.sellerProfile, profile);
}

export function loadSavedDossiers(): RunResult[] {
  if (typeof window === 'undefined') return [];
  const list = safeReadJson<RunResult[]>(window.localStorage, KEYS.dossiers, []);
  return Array.isArray(list) ? list : [];
}

export function saveDossiers(dossiers: RunResult[]): void {
  if (typeof window === 'undefined') return;
  // Cap at 25 most recent dossiers to stay comfortably within localStorage quota
  safeWriteJson(window.localStorage, KEYS.dossiers, dossiers.slice(0, 25));
}

export function loadCriticPolicy(): CriticPolicyConfig {
  if (typeof window === 'undefined') return DEFAULT_CRITIC_POLICY;
  const saved = safeReadJson<CriticPolicyConfig>(
    window.localStorage,
    KEYS.criticPolicy,
    DEFAULT_CRITIC_POLICY
  );
  return {
    weights: { ...DEFAULT_CRITIC_WEIGHTS, ...(saved.weights || {}) },
    customBannedBuzzwords: Array.isArray(saved.customBannedBuzzwords)
      ? saved.customBannedBuzzwords
      : [],
    disabledDefaultBuzzwords: Array.isArray(saved.disabledDefaultBuzzwords)
      ? saved.disabledDefaultBuzzwords
      : [],
  };
}

export function saveCriticPolicy(policy: CriticPolicyConfig): void {
  if (typeof window === 'undefined') return;
  safeWriteJson(window.localStorage, KEYS.criticPolicy, policy);
}

export function loadPromptOverrides(): PromptOverrides {
  if (typeof window === 'undefined') return {};
  return safeReadJson<PromptOverrides>(window.localStorage, KEYS.promptOverrides, {});
}

export function savePromptOverrides(overrides: PromptOverrides): void {
  if (typeof window === 'undefined') return;
  safeWriteJson(window.localStorage, KEYS.promptOverrides, overrides);
}

export function loadWebhookConfig(): WebhookConfig {
  if (typeof window === 'undefined') return DEFAULT_WEBHOOK_CONFIG;
  const saved = safeReadJson<Partial<WebhookConfig>>(
    window.localStorage,
    KEYS.webhookConfig,
    {}
  );
  return { ...DEFAULT_WEBHOOK_CONFIG, ...saved };
}

export function saveWebhookConfig(config: WebhookConfig): void {
  if (typeof window === 'undefined') return;
  safeWriteJson(window.localStorage, KEYS.webhookConfig, config);
}

export function loadWebhookLogs(): WebhookDeliveryLog[] {
  if (typeof window === 'undefined') return [];
  const logs = safeReadJson<WebhookDeliveryLog[]>(window.localStorage, KEYS.webhookLogs, []);
  return Array.isArray(logs) ? logs : [];
}

export function saveWebhookLogs(logs: WebhookDeliveryLog[]): void {
  if (typeof window === 'undefined') return;
  safeWriteJson(window.localStorage, KEYS.webhookLogs, logs.slice(0, 30));
}

export function loadSessionLlmConfig(): LlmConfig {
  if (typeof window === 'undefined') return { provider: 'none', apiKey: '', model: '' };
  const saved = safeReadJson<LlmConfig>(window.sessionStorage, KEYS.llmSession, {
    provider: 'none',
    apiKey: '',
    model: '',
  });
  return saved;
}

export function saveSessionLlmConfig(config: LlmConfig): void {
  if (typeof window === 'undefined') return;
  if (config.provider === 'none') {
    window.sessionStorage.removeItem(KEYS.llmSession);
  } else {
    safeWriteJson(window.sessionStorage, KEYS.llmSession, config);
  }
}

export function loadHasWorked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(KEYS.hasWorked) === 'true';
  } catch {
    return false;
  }
}

export function saveHasWorked(worked: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (worked) {
      window.localStorage.setItem(KEYS.hasWorked, 'true');
    } else {
      window.localStorage.removeItem(KEYS.hasWorked);
    }
  } catch {
    // Ignore storage quota/privacy errors
  }
}
