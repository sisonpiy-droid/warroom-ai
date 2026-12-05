// Project Ascension — Google AI Studio Direct Client (Primary LLM Provider)
// Enforces:
// 1. Direct Google AI Studio endpoint: https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent
// 2. Active Google Gemini models ONLY: gemini-3.5-flash-lite, gemini-3.5-flash, gemini-3.1-pro-preview
// 3. Multi-key failover across GEMINI_API_KEY, GEMINI_API_KEY_FALLBACK, GEMINI_API_KEYS on 401/403/429/5xx
// 4. Clean 16s timeout bounds; keys read strictly from process.env (never hardcoded or logged)
// 5. Convenience helper with OpenRouter Google-only secondary fallback

import {
  callGoogleViaOpenRouter,
  isOpenRouterConfigured,
  normalizeGoogleModelId,
} from './openrouter';

export const GEMINI_DIRECT_BASE_URL =
  'https://generativelanguage.googleapis.com/v1beta/models';

export const GEMINI_DIRECT_MODELS = {
  fastLite: 'gemini-3.5-flash-lite',
  default: 'gemini-3.5-flash',
  reasoning: 'gemini-3.1-pro-preview',
} as const;

export type GeminiDirectModelId =
  (typeof GEMINI_DIRECT_MODELS)[keyof typeof GEMINI_DIRECT_MODELS];

export type GeminiDirectTier = 'fast' | 'default' | 'reasoning';

function splitEnvKeys(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 0);
}

/**
 * Collects unique Google AI Studio API keys in failover priority order:
 * explicit runtime key -> GEMINI_API_KEY -> GEMINI_API_KEY_FALLBACK -> GEMINI_API_KEYS.
 * Ignores OpenRouter keys (sk-or-...) if accidentally passed as explicitKey.
 */
export function getGeminiDirectApiKeys(explicitKey?: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const pushIfValid = (candidate: string) => {
    const clean = candidate.trim();
    if (!clean || clean.startsWith('sk-or-') || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };

  if (explicitKey?.trim()) {
    for (const k of splitEnvKeys(explicitKey)) pushIfValid(k);
  }
  for (const k of splitEnvKeys(process.env.GEMINI_API_KEY)) pushIfValid(k);
  for (const k of splitEnvKeys(process.env.GEMINI_API_KEY_FALLBACK)) pushIfValid(k);
  for (const k of splitEnvKeys(process.env.GEMINI_API_KEYS)) pushIfValid(k);

  return out;
}

export function isGeminiDirectConfigured(): boolean {
  return getGeminiDirectApiKeys().length > 0;
}

export function normalizeGeminiDirectModel(
  requestedModel?: string,
  tier: GeminiDirectTier = 'default'
): string {
  const raw = (requestedModel || '').trim();
  if (!raw) {
    if (tier === 'fast') return GEMINI_DIRECT_MODELS.fastLite;
    if (tier === 'reasoning') return GEMINI_DIRECT_MODELS.reasoning;
    return GEMINI_DIRECT_MODELS.default;
  }

  const stripped = raw.replace(/^google\//i, '').trim();
  const lower = stripped.toLowerCase();

  // Strictly block non-Google models
  if (
    lower.includes('gpt') ||
    lower.includes('claude') ||
    lower.includes('openai') ||
    lower.includes('anthropic') ||
    lower.includes('llama') ||
    lower.includes('mistral') ||
    lower.includes('grok')
  ) {
    throw new Error(
      `POLICY_BLOCKED: Only Google Gemini models are permitted. Rejected model "${raw}".`
    );
  }

  if (
    stripped === GEMINI_DIRECT_MODELS.fastLite ||
    stripped === GEMINI_DIRECT_MODELS.default ||
    stripped === GEMINI_DIRECT_MODELS.reasoning
  ) {
    return stripped;
  }

  if (lower.includes('pro')) return GEMINI_DIRECT_MODELS.reasoning;
  if (lower.includes('lite')) return GEMINI_DIRECT_MODELS.fastLite;
  if (lower.includes('gemini') || lower.includes('gemma')) return GEMINI_DIRECT_MODELS.default;

  throw new Error(
    `POLICY_BLOCKED: Only Google Gemini models are permitted. Rejected model "${raw}".`
  );
}

export interface GeminiDirectCallParams {
  apiKey?: string;
  model?: string;
  tier?: GeminiDirectTier;
  systemPrompt?: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
}

export interface GeminiDirectCallResult {
  ok: boolean;
  text?: string;
  modelUsed: string;
  providerServed?: 'google-ai-studio-direct' | 'openrouter-google';
  keyIndexUsed?: number;
  keysTried?: number;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  latencyMs: number;
  httpStatus?: number;
  error?: string;
}

function shouldRotateKeyOnStatus(status: number): boolean {
  return status === 401 || status === 403 || status === 429 || status >= 500;
}

export async function callGeminiDirect(
  params: GeminiDirectCallParams
): Promise<GeminiDirectCallResult> {
  const started = Date.now();
  let modelUsed: string;
  try {
    modelUsed = normalizeGeminiDirectModel(params.model, params.tier ?? 'default');
  } catch (err) {
    return {
      ok: false,
      modelUsed: params.model || GEMINI_DIRECT_MODELS.default,
      latencyMs: Math.max(1, Date.now() - started),
      error: err instanceof Error ? err.message : 'Invalid Gemini model identifier.',
    };
  }

  const keys = getGeminiDirectApiKeys(params.apiKey);
  if (keys.length === 0) {
    return {
      ok: false,
      modelUsed,
      latencyMs: Math.max(1, Date.now() - started),
      error: 'GEMINI_API_KEY is not configured in environment.',
    };
  }

  const endpoint = `${GEMINI_DIRECT_BASE_URL}/${encodeURIComponent(modelUsed)}:generateContent`;
  const timeoutMs = Math.min(Math.max(params.timeoutMs ?? 16_000, 2_000), 16_000);

  const bodyPayload: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: params.userPrompt }],
      },
    ],
    generationConfig: {
      temperature: params.temperature ?? 0.2,
      maxOutputTokens: params.maxTokens ?? 1200,
      ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  if (params.systemPrompt?.trim()) {
    bodyPayload.systemInstruction = {
      parts: [{ text: params.systemPrompt.trim() }],
    };
  }

  let lastStatus: number | undefined;
  let lastError = 'Google AI Studio request failed.';

  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });

      if (!res.ok) {
        lastStatus = res.status;
        let detail = '';
        try {
          const errJson = (await res.json()) as { error?: { message?: string } };
          if (errJson.error?.message) {
            detail = ` (${errJson.error.message.slice(0, 160)})`;
          }
        } catch {
          // Ignore non-JSON error body
        }
        lastError = `Google AI Studio HTTP ${res.status}${detail}`;

        if (shouldRotateKeyOnStatus(res.status) && i < keys.length - 1) {
          continue;
        }
        return {
          ok: false,
          modelUsed,
          keysTried: i + 1,
          latencyMs: Math.max(1, Date.now() - started),
          httpStatus: res.status,
          error: lastError,
        };
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      };

      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const text = parts
        .map((p) => (typeof p.text === 'string' ? p.text : ''))
        .join('')
        .trim();

      if (!text) {
        lastError = 'Google AI Studio returned empty candidate text.';
        if (i < keys.length - 1) continue;
        return {
          ok: false,
          modelUsed,
          keysTried: i + 1,
          latencyMs: Math.max(1, Date.now() - started),
          httpStatus: res.status,
          error: lastError,
        };
      }

      const usage =
        typeof data.usageMetadata?.promptTokenCount === 'number' &&
        typeof data.usageMetadata?.candidatesTokenCount === 'number'
          ? {
              promptTokens: data.usageMetadata.promptTokenCount,
              completionTokens: data.usageMetadata.candidatesTokenCount,
              totalTokens:
                data.usageMetadata.totalTokenCount ??
                data.usageMetadata.promptTokenCount + data.usageMetadata.candidatesTokenCount,
            }
          : undefined;

      return {
        ok: true,
        text,
        modelUsed,
        providerServed: 'google-ai-studio-direct',
        keyIndexUsed: i,
        keysTried: i + 1,
        usage,
        latencyMs: Math.max(1, Date.now() - started),
        httpStatus: res.status,
      };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      lastError = isAbort
        ? `Google AI Studio request timed out after ${timeoutMs}ms.`
        : err instanceof Error
          ? err.message
          : 'Google AI Studio network failure.';
      if (i < keys.length - 1) {
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    modelUsed,
    keysTried: keys.length,
    latencyMs: Math.max(1, Date.now() - started),
    httpStatus: lastStatus,
    error: lastError,
  };
}

/**
 * Unified Google-only AI caller:
 * 1. Primary: Google AI Studio Direct (multi-key failover)
 * 2. Secondary: OpenRouter Google-only pinned gateway
 * 3. Returns ok:false so callers execute their deterministic local engine fallback.
 */
export async function callGoogleAiWithFallback(
  params: GeminiDirectCallParams & { openRouterApiKey?: string }
): Promise<GeminiDirectCallResult> {
  const hasDirect = getGeminiDirectApiKeys(params.apiKey).length > 0;
  let directErr: string | undefined;

  if (hasDirect) {
    const directRes = await callGeminiDirect(params);
    if (directRes.ok && directRes.text) {
      return directRes;
    }
    directErr = directRes.error;
  }

  const orKey =
    params.openRouterApiKey?.trim() ||
    (params.apiKey?.trim().startsWith('sk-or-') ? params.apiKey.trim() : undefined);

  if (orKey || isOpenRouterConfigured()) {
    let orModel: string | undefined;
    try {
      orModel = normalizeGoogleModelId(params.model, params.tier ?? 'default');
    } catch {
      orModel = undefined;
    }
    const orRes = await callGoogleViaOpenRouter({
      apiKey: orKey,
      model: orModel,
      tier: params.tier,
      systemPrompt: params.systemPrompt,
      userPrompt: params.userPrompt,
      temperature: params.temperature,
      maxTokens: params.maxTokens,
      jsonMode: params.jsonMode,
      timeoutMs: Math.min(params.timeoutMs ?? 15_000, 15_000),
    });

    if (orRes.ok && orRes.text) {
      return {
        ok: true,
        text: orRes.text,
        modelUsed: orRes.modelUsed,
        providerServed: 'openrouter-google',
        usage: orRes.usage,
        latencyMs: orRes.latencyMs,
        httpStatus: orRes.httpStatus,
      };
    }

    return {
      ok: false,
      modelUsed: orRes.modelUsed,
      latencyMs: orRes.latencyMs,
      httpStatus: orRes.httpStatus,
      error: directErr ? `${directErr}; OpenRouter secondary: ${orRes.error}` : orRes.error,
    };
  }

  return {
    ok: false,
    modelUsed: params.model || GEMINI_DIRECT_MODELS.default,
    latencyMs: 1,
    error: directErr || 'No Google AI Studio or OpenRouter API key configured.',
  };
}
