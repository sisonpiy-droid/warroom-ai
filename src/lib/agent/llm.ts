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
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-haiku-latest',
  none: 'warroom-v3-heuristic-dag',
};

export interface ResolvedLlmRuntime {
  provider: LlmProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export function resolveLlmRuntime(requestConfig?: LlmConfig): ResolvedLlmRuntime | null {
  if (requestConfig?.provider === 'none') {
    return null;
  }

  if (requestConfig?.provider && requestConfig.apiKey?.trim()) {
    const provider = requestConfig.provider;
    return {
      provider,
      apiKey: requestConfig.apiKey.trim(),
      model: requestConfig.model?.trim() || DEFAULT_MODELS[provider],
      baseUrl: requestConfig.baseUrl?.trim() || process.env.OPENAI_BASE_URL || undefined,
    };
  }

  const geminiEnv = process.env.GEMINI_API_KEY?.trim();
  if (geminiEnv) {
    return {
      provider: 'gemini',
      apiKey: geminiEnv,
      model: DEFAULT_MODELS.gemini,
    };
  }

  const openaiEnv = process.env.OPENAI_API_KEY?.trim();
  if (openaiEnv) {
    return {
      provider: 'openai',
      apiKey: openaiEnv,
      model: DEFAULT_MODELS.openai,
      baseUrl: process.env.OPENAI_BASE_URL?.trim() || undefined,
    };
  }

  const anthropicEnv = process.env.ANTHROPIC_API_KEY?.trim();
  if (anthropicEnv) {
    return {
      provider: 'anthropic',
      apiKey: anthropicEnv,
      model: DEFAULT_MODELS.anthropic,
    };
  }

  return null;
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
  timeoutMs = 15000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (runtime.provider === 'gemini') {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        runtime.model
      )}:generateContent?key=${encodeURIComponent(runtime.apiKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.35,
            responseMimeType: 'application/json',
          },
        }),
      });

      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(sanitizeProviderError(null, res.status));
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error('Empty JSON response from Gemini.');
      }
      return parseJsonResponse<T>(rawText);
    }

    if (runtime.provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': runtime.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: runtime.model,
          max_tokens: 2400,
          temperature: 0.35,
          system: systemPrompt,
          messages: [
            {
              role: 'user',
              content: `${userPrompt}\n\nRespond with valid raw JSON only.`,
            },
          ],
        }),
      });

      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(sanitizeProviderError(null, res.status));
      }

      const data = (await res.json()) as {
        content?: Array<{ type?: string; text?: string }>;
      };
      const rawText = data.content?.find((b) => b.type === 'text')?.text;
      if (!rawText) {
        throw new Error('Empty JSON response from Anthropic.');
      }
      return parseJsonResponse<T>(rawText);
    }

    // OpenAI / OpenAI-compatible path
    const baseUrl = (runtime.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${runtime.apiKey}`,
      },
      body: JSON.stringify({
        model: runtime.model,
        temperature: 0.35,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    clearTimeout(timer);
    if (!res.ok) {
      throw new Error(sanitizeProviderError(null, res.status));
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content;
    if (!rawText) {
      throw new Error('Empty JSON response from OpenAI.');
    }
    return parseJsonResponse<T>(rawText);
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.message.includes('automatically fell back')) {
      throw err;
    }
    throw new Error(sanitizeProviderError(err));
  }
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

  const apiKey = config?.apiKey?.trim();
  if (!apiKey) {
    return {
      ok: false,
      provider,
      model,
      latencyMs: Math.max(1, Math.round(performance.now() - started)),
      httpStatus: 400,
      message: `API key required to test ${provider} (${model}) connectivity.`,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    let res: Response;
    if (provider === 'gemini') {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      res = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }],
          generationConfig: { maxOutputTokens: 8, temperature: 0 },
        }),
      });
    } else if (provider === 'anthropic') {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 8,
          messages: [{ role: 'user', content: 'Reply with OK.' }],
        }),
      });
    } else {
      const baseUrl = (config?.baseUrl?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
      res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: 8,
          temperature: 0,
          messages: [{ role: 'user', content: 'Reply with OK.' }],
        }),
      });
    }

    clearTimeout(timer);
    const latencyMs = Math.max(1, Math.round(performance.now() - started));

    if (!res.ok) {
      const reason =
        res.status === 401 || res.status === 403
          ? 'Authentication failed (invalid or unauthorized API key).'
          : res.status === 404
            ? `Model "${model}" not found on ${provider}.`
            : res.status === 429
              ? 'Rate limit or quota exceeded (HTTP 429).'
              : `Upstream provider returned HTTP ${res.status}.`;
      return {
        ok: false,
        provider,
        model,
        latencyMs,
        httpStatus: res.status,
        message: reason,
      };
    }

    return {
      ok: true,
      provider,
      model,
      latencyMs,
      httpStatus: res.status,
      message: `Connected to ${provider} (${model}) in ${latencyMs}ms.`,
    };
  } catch (err) {
    clearTimeout(timer);
    const latencyMs = Math.max(1, Math.round(performance.now() - started));
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      provider,
      model,
      latencyMs,
      httpStatus: isAbort ? 408 : 503,
      message: isAbort
        ? `Connectivity probe timed out after 8000ms.`
        : `Unable to reach ${provider} endpoint in current network.`,
    };
  }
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
