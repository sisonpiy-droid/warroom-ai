import {
  GEMINI_DIRECT_MODELS,
  callGeminiDirect,
  callGoogleAiWithFallback,
  getGeminiDirectApiKeys,
  isGeminiDirectConfigured,
  normalizeGeminiDirectModel,
} from '../platform/geminiDirect';
import {
  VERIFIED_GOOGLE_MODELS,
  callGoogleViaOpenRouter,
  getOpenRouterApiKey,
  isOpenRouterConfigured,
  normalizeGoogleModelId,
} from '../platform/openrouter';
import { DEFAULT_AGENT_PROMPTS } from './prompts.ts';
import type {
  CriticEvaluation,
  DraftArtifacts,
  LlmConfig,
  LlmProvider,
  ScoutOutput,
  StrategistOutput,
  ValidatedRunInput,
} from './types.ts';

export const DEFAULT_MODELS: Record<LlmProvider, string> = {
  gemini: GEMINI_DIRECT_MODELS.default,
  openai: GEMINI_DIRECT_MODELS.default,
  anthropic: GEMINI_DIRECT_MODELS.default,
  none: 'warroom-v3-heuristic-dag',
};

export interface ResolvedLlmRuntime {
  provider: LlmProvider;
  transport: 'gemini-direct' | 'openrouter';
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export function resolveLlmRuntime(requestConfig?: LlmConfig): ResolvedLlmRuntime | null {
  if (requestConfig?.provider === 'none') {
    return null;
  }

  if (requestConfig?.provider === 'openai' || requestConfig?.provider === 'anthropic') {
    return null;
  }

  const explicitKey = requestConfig?.apiKey?.trim() || '';
  const explicitIsOpenRouter = explicitKey.startsWith('sk-or-');

  // 1. Primary: Google AI Studio Direct (explicit non-OpenRouter key OR GEMINI_API_KEY*)
  const directKeys = explicitIsOpenRouter ? [] : getGeminiDirectApiKeys(explicitKey || undefined);
  if (directKeys.length > 0) {
    let model: string = GEMINI_DIRECT_MODELS.default;
    try {
      model = normalizeGeminiDirectModel(requestConfig?.model, 'default');
    } catch {
      model = GEMINI_DIRECT_MODELS.default;
    }
    return {
      provider: 'gemini',
      transport: 'gemini-direct',
      apiKey: directKeys[0],
      model,
    };
  }

  // 2. Secondary: OpenRouter Google-only gateway
  const orKey = explicitIsOpenRouter ? explicitKey : getOpenRouterApiKey();
  if (!orKey) return null;

  let model: string = VERIFIED_GOOGLE_MODELS.default;
  try {
    model = normalizeGoogleModelId(requestConfig?.model, 'default');
  } catch {
    model = VERIFIED_GOOGLE_MODELS.default;
  }

  return {
    provider: 'gemini',
    transport: 'openrouter',
    apiKey: orKey,
    model,
  };
}

function sanitizeProviderError(err: unknown, status?: number): string {
  if (status === 401 || status === 403) {
    return 'LLM provider rejected API key (auth error); automatically fell back to Local Heuristic Engine.';
  }
  if (status === 429) {
    return 'LLM provider rate-limited request (429); automatically fell back to Local Heuristic Engine.';
  }
  if (status && status >= 500) {
    return 'LLM provider upstream error (5xx); automatically fell back to Local Heuristic Engine.';
  }
  if (err instanceof Error && err.name === 'AbortError') {
    return 'LLM request timed out; automatically fell back to Local Heuristic Engine.';
  }
  return 'Live LLM call failed; automatically fell back to Local Heuristic Engine.';
}

function parseJsonResponse<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate) as T;
}

async function callStructuredJsonLlm<T>(
  runtime: ResolvedLlmRuntime,
  systemPrompt: string,
  userPrompt: string,
  timeoutMs = 16000
): Promise<T> {
  const res =
    runtime.transport === 'gemini-direct'
      ? await callGoogleAiWithFallback({
          apiKey: runtime.apiKey,
          model: runtime.model,
          tier: 'default',
          systemPrompt,
          userPrompt,
          temperature: 0.3,
          maxTokens: 2400,
          jsonMode: true,
          timeoutMs,
        })
      : await callGoogleViaOpenRouter({
          apiKey: runtime.apiKey,
          model: runtime.model,
          systemPrompt,
          userPrompt,
          temperature: 0.3,
          maxTokens: 2400,
          jsonMode: true,
          timeoutMs,
        });

  if (!res.ok || !res.text) {
    throw new Error(res.error || sanitizeProviderError(null, res.httpStatus));
  }

  return parseJsonResponse<T>(res.text);
}

export interface ModelConnectivityResult {
  ok: boolean;
  provider: LlmProvider;
  model: string;
  latencyMs: number;
  httpStatus: number;
  message: string;
}

export async function testLlmConnectivity(
  config?: LlmConfig
): Promise<ModelConnectivityResult> {
  const started = performance.now();
  const provider: LlmProvider = config?.provider || 'none';
  const model = config?.model?.trim() || DEFAULT_MODELS[provider];

  if (provider === 'none') {
    return {
      ok: true,
      provider: 'none',
      model,
      latencyMs: Math.max(1, Math.round(performance.now() - started + 2)),
      httpStatus: 200,
      message:
        'Local Heuristic Engine ready (sub-10ms deterministic DAG with active Red-Team Critic).',
    };
  }

  if (provider === 'openai' || provider === 'anthropic') {
    return {
      ok: false,
      provider,
      model,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      httpStatus: 400,
      message: 'POLICY_BLOCKED: Only Google models ("google/...") via OpenRouter are permitted.',
    };
  }

  const explicitKey = config?.apiKey?.trim() || '';
  const explicitIsOpenRouter = explicitKey.startsWith('sk-or-');
  const directKeys = explicitIsOpenRouter ? [] : getGeminiDirectApiKeys(explicitKey || undefined);

  if (directKeys.length > 0) {
    let directModel: string = GEMINI_DIRECT_MODELS.default;
    try {
      directModel = normalizeGeminiDirectModel(model, 'default');
    } catch (err) {
      return {
        ok: false,
        provider,
        model,
        latencyMs: Math.max(1, Math.round(performance.now() - started)),
        httpStatus: 400,
        message: err instanceof Error ? err.message : 'Non-Google model blocked.',
      };
    }

    const probe = await callGeminiDirect({
      apiKey: explicitKey || undefined,
      model: directModel,
      userPrompt: 'Reply with OK.',
      maxTokens: 16,
      temperature: 0,
      timeoutMs: 8000,
    });

    if (probe.ok) {
      return {
        ok: true,
        provider,
        model: probe.modelUsed,
        latencyMs: probe.latencyMs,
        httpStatus: 200,
        message: `Connected to Google AI Studio Direct (${probe.modelUsed}) in ${probe.latencyMs}ms.`,
      };
    }

    if (!isOpenRouterConfigured()) {
      return {
        ok: false,
        provider,
        model: directModel,
        latencyMs: probe.latencyMs,
        httpStatus: probe.httpStatus ?? 503,
        message: probe.error || 'Google AI Studio Direct connectivity check failed.',
      };
    }
  }

  const apiKey = explicitIsOpenRouter ? explicitKey : getOpenRouterApiKey();
  if (!apiKey) {
    return {
      ok: false,
      provider,
      model,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      httpStatus: 400,
      message: 'GEMINI_API_KEY or OPENROUTER_API_KEY required to test Google AI connectivity.',
    };
  }

  let googleModel: string = VERIFIED_GOOGLE_MODELS.default;
  try {
    googleModel = normalizeGoogleModelId(model, 'default');
  } catch (err) {
    return {
      ok: false,
      provider,
      model,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      httpStatus: 400,
      message: err instanceof Error ? err.message : 'Non-Google model blocked.',
    };
  }

  const probe = await callGoogleViaOpenRouter({
    apiKey,
    model: googleModel,
    userPrompt: 'Reply with OK.',
    maxTokens: 12,
    temperature: 0,
    timeoutMs: 8000,
  });

  if (!probe.ok) {
    return {
      ok: false,
      provider,
      model: googleModel,
      latencyMs: probe.latencyMs,
      httpStatus: probe.httpStatus ?? 503,
      message: probe.error || 'OpenRouter Google check failed.',
    };
  }

  return {
    ok: true,
    provider,
    model: probe.modelUsed,
    latencyMs: probe.latencyMs,
    httpStatus: 200,
    message: `Connected to Google via OpenRouter (${probe.modelUsed}) in ${probe.latencyMs}ms.`,
  };
}

export async function generateStrategistWithLlm(
  runtime: ResolvedLlmRuntime,
  input: ValidatedRunInput,
  scout: ScoutOutput
): Promise<StrategistOutput> {
  const systemPrompt =
    input.promptOverrides?.strategist?.trim() ||
    DEFAULT_AGENT_PROMPTS.strategist.defaultSystemPrompt;

  const userPrompt = JSON.stringify({
    task: 'Map a 3-persona B2B buying committee (Champion, Economic Buyer, Technical Blocker), 3 GTM hypotheses, and a quantified ROI model.',
    targetAccount: input.companyName,
    targetPersona: input.targetPersona,
    sellerProduct: input.sellerProduct,
    sellerValueProp: input.sellerValueProp,
    scoutEvidence: scout.evidence,
    requiredJsonSchema: {
      targetAngle: 'string (1-2 sentences)',
      personas: [
        {
          role: 'Champion | Economic Buyer | Technical Blocker',
          title: 'string',
          painPoints: ['string', 'string'],
          likelyObjection: 'string',
          winTheme: 'string',
          citedEvidenceIds: ['E1', 'E2'],
        },
      ],
      hypotheses: ['string with [E#] citation', 'string', 'string'],
      roi: {
        baselineAssumption: 'string',
        projectedAnnualImpact: 'string',
        paybackPeriod: 'string',
        headlineMetric: 'string',
        allowedNumbers: ['string'],
        citedEvidenceIds: ['E1', 'E4'],
      },
    },
  });

  const parsed = await callStructuredJsonLlm<StrategistOutput>(runtime, systemPrompt, userPrompt);
  if (!parsed || !Array.isArray(parsed.personas) || parsed.personas.length < 3 || !parsed.roi) {
    throw new Error('Malformed strategist JSON from LLM.');
  }
  // Ensure V2 fields exist on LLM-generated personas & ROI
  const normalizedPersonas = parsed.personas.map((p, idx) => ({
    ...p,
    powerScore: typeof p.powerScore === 'number' ? p.powerScore : idx === 1 ? 94 : idx === 2 ? 78 : 74,
    interestScore: typeof p.interestScore === 'number' ? p.interestScore : idx === 0 ? 92 : idx === 1 ? 76 : 64,
    stance: p.stance || (idx === 0 ? 'Advocate' : idx === 1 ? 'Neutral' : 'Skeptical'),
    objectionTree: Array.isArray(p.objectionTree) && p.objectionTree.length > 0
      ? p.objectionTree
      : [
          {
            trigger: 'Initial Discovery',
            objection: p.likelyObjection,
            rootCause: 'Implementation bandwidth & risk aversion',
            rebuttal: p.winTheme,
            proofEvidenceIds: p.citedEvidenceIds?.length ? p.citedEvidenceIds : ['E3', 'E4'],
          },
        ],
  }));
  const dealAcv = input.dealSizeAcvUsd;
  const annualSavingsUsd = typeof parsed.roi.annualSavingsUsd === 'number' ? parsed.roi.annualSavingsUsd : Math.round(dealAcv * 4.5);
  const paybackMonths = typeof parsed.roi.paybackMonths === 'number' ? parsed.roi.paybackMonths : Number(((dealAcv / annualSavingsUsd) * 12).toFixed(1));
  const monthlyCostOfInactionUsd = typeof parsed.roi.monthlyCostOfInactionUsd === 'number' ? parsed.roi.monthlyCostOfInactionUsd : Math.round(annualSavingsUsd / 12);

  return {
    ...parsed,
    personas: normalizedPersonas,
    roi: {
      ...parsed.roi,
      dealSizeAcvUsd: dealAcv,
      annualSavingsUsd,
      threeYearNpvUsd: typeof parsed.roi.threeYearNpvUsd === 'number' ? parsed.roi.threeYearNpvUsd : Math.round(annualSavingsUsd * 3 - dealAcv * 3),
      roiMultiple: typeof parsed.roi.roiMultiple === 'number' ? parsed.roi.roiMultiple : Number((annualSavingsUsd / dealAcv).toFixed(1)),
      paybackMonths,
      monthlyCostOfInactionUsd,
      quarterlyCostOfInactionUsd: monthlyCostOfInactionUsd * 3,
      confidenceBand: parsed.roi.confidenceBand || 'Base',
      assumptions: Array.isArray(parsed.roi.assumptions) ? parsed.roi.assumptions : [],
    },
  };
}

export async function generateWriterWithLlm(
  runtime: ResolvedLlmRuntime,
  version: number,
  input: ValidatedRunInput,
  scout: ScoutOutput,
  strategist: StrategistOutput,
  previousCritique?: CriticEvaluation
): Promise<DraftArtifacts> {
  const basePrompt =
    input.promptOverrides?.writer?.trim() ||
    DEFAULT_AGENT_PROMPTS.writer.defaultSystemPrompt;
  const systemPrompt = `${basePrompt}\n\nVerified Evidence Range for this account: [E1]-[E${scout.evidence.length}].`;

  const userPrompt = JSON.stringify({
    version,
    targetAccount: input.companyName,
    targetPersona: input.targetPersona,
    sellerCompanyName: input.sellerCompanyName,
    sellerProduct: input.sellerProduct,
    sellerValueProp: input.sellerValueProp,
    outreachTone: input.outreachTone,
    scoutEvidence: scout.evidence,
    strategist,
    priorCriticFeedback: previousCritique
      ? {
          score: previousCritique.totalScore,
          requiredFixes: previousCritique.requiredFixes,
          bannedBuzzwordsFound: previousCritique.bannedBuzzwordsFound,
          ungroundedClaims: previousCritique.ungroundedClaims,
          invalidCitations: previousCritique.invalidCitations,
        }
      : null,
    requiredJsonSchema: {
      coldEmail: { subject: 'string (<=60 chars)', body: 'string (90-145 words with [E1].. citations)' },
      linkedinDm: 'string (<=55 words with [E#] citation)',
      battlecard: {
        executiveSummary: 'string with [E#]',
        whyNow: 'string with [E#]',
        competitiveTrap: 'string',
        objectionHandlers: [
          { objection: 'string', counter: 'string with [E#]' },
          { objection: 'string', counter: 'string with [E#]' },
        ],
        discoveryQuestions: ['string', 'string', 'string'],
        roiProof: 'string with [E#]',
      },
    },
  });

  const parsed = await callStructuredJsonLlm<{
    coldEmail: { subject: string; body: string };
    linkedinDm: string;
    executiveMemo?: { title: string; recipient: string; body: string; keyMetrics?: string[] };
    battlecard: DraftArtifacts['battlecard'];
  }>(runtime, systemPrompt, userPrompt);

  if (!parsed?.coldEmail?.subject || !parsed?.coldEmail?.body || !parsed?.linkedinDm || !parsed?.battlecard) {
    throw new Error('Malformed writer JSON from LLM.');
  }

  const executiveMemo = {
    day: 7,
    title:
      parsed.executiveMemo?.title ||
      `${input.companyName} Executive Business Case: ${input.sellerProduct}`,
    recipient:
      parsed.executiveMemo?.recipient ||
      strategist.personas.find((p) => p.role === 'Economic Buyer')?.title ||
      'CFO / Executive Sponsor',
    body:
      parsed.executiveMemo?.body ||
      `Executive Brief for ${input.companyName}: Addressing ${scout.recentTriggers[0]} [E4] across ${scout.techStack[0] || scout.domain} [E3] yields ${strategist.roi.headlineMetric} with payback in ${strategist.roi.paybackPeriod} [E1].`,
    keyMetrics:
      parsed.executiveMemo?.keyMetrics && parsed.executiveMemo.keyMetrics.length > 0
        ? parsed.executiveMemo.keyMetrics
        : [
            `Projected Annual Savings: $${Math.round(strategist.roi.annualSavingsUsd / 1000)}K`,
            `Payback: ${strategist.roi.paybackMonths} months`,
            `Cost of Inaction: $${Math.round(strategist.roi.monthlyCostOfInactionUsd / 1000)}K/mo`,
          ],
  };

  const allText = `${parsed.coldEmail.subject} ${parsed.coldEmail.body} ${parsed.linkedinDm} ${executiveMemo.title} ${executiveMemo.body} ${JSON.stringify(
    parsed.battlecard
  )}`;
  const citedEvidenceIds = Array.from(new Set([...allText.matchAll(/\[(E\d+)\]/g)].map((m) => m[1])));

  return {
    version,
    coldEmail: {
      day: 1,
      subject: parsed.coldEmail.subject,
      body: parsed.coldEmail.body,
    },
    linkedinDm: parsed.linkedinDm,
    linkedinDay: 3,
    executiveMemo,
    battlecard: parsed.battlecard,
    citedEvidenceIds,
    wordCounts: {
      coldEmail: parsed.coldEmail.body.trim().split(/\s+/).filter(Boolean).length,
      linkedinDm: parsed.linkedinDm.trim().split(/\s+/).filter(Boolean).length,
      executiveMemo: executiveMemo.body.trim().split(/\s+/).filter(Boolean).length,
    },
  };
}
