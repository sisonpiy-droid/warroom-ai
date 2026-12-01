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
};

export const DEFAULT_SELLER_PROFILE: SellerProfile = {
  companyName: 'Acme Revenue Cloud',
  sellerProduct: 'Postman Enterprise API Governance',
  sellerValueProp:
    'Automated OpenAPI spec linting, private API catalog governance, and pre-release contract testing that prevents breaking schema changes and cuts partner integration time by 45%.',
  defaultPersona: 'VP of Platform Engineering & Developer Experience',
  defaultAcvUsd: 240000,
  defaultCriticThreshold: 85,
  defaultMaxRetries: 3,
};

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
