import type {
  CriticEvaluation,
  DraftArtifacts,
  LlmConfig,
  LlmProvider,
  ScoutOutput,
  StrategistOutput,
  ValidatedRunInput,
} from './types.ts';

export interface ResolvedLlmRuntime {
  provider: LlmProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export function resolveLlmRuntime(requestConfig?: LlmConfig): ResolvedLlmRuntime | null {
  if (requestConfig?.provider && requestConfig.provider !== 'none' && requestConfig.apiKey?.trim()) {
    const provider = requestConfig.provider;
    return {
      provider,
      apiKey: requestConfig.apiKey.trim(),
      model:
        requestConfig.model?.trim() ||
        (provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini'),
      baseUrl: requestConfig.baseUrl?.trim() || process.env.OPENAI_BASE_URL || undefined,
    };
  }

  const geminiEnv = process.env.GEMINI_API_KEY?.trim();
  if (geminiEnv) {
    return {
      provider: 'gemini',
      apiKey: geminiEnv,
      model: 'gemini-2.0-flash',
    };
  }

  const openaiEnv = process.env.OPENAI_API_KEY?.trim();
  if (openaiEnv) {
    return {
      provider: 'openai',
      apiKey: openaiEnv,
      model: 'gpt-4o-mini',
      baseUrl: process.env.OPENAI_BASE_URL?.trim() || undefined,
    };
  }

  return null;
}

function sanitizeProviderError(err: unknown, status?: number): string {
  if (status === 401 || status === 403) {
    return 'LLM provider rejected API key (auth error); automatically fell back to Hybrid Deterministic engine.';
  }
  if (status === 429) {
    return 'LLM provider rate-limited request (429); automatically fell back to Hybrid Deterministic engine.';
  }
  if (status && status >= 500) {
    return 'LLM provider upstream error (5xx); automatically fell back to Hybrid Deterministic engine.';
  }
  if (err instanceof Error && err.name === 'AbortError') {
    return 'LLM request timed out; automatically fell back to Hybrid Deterministic engine.';
  }
  return 'Live LLM call failed; automatically fell back to Hybrid Deterministic engine.';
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
      return JSON.parse(rawText) as T;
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
    return JSON.parse(rawText) as T;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.message.includes('automatically fell back')) {
      throw err;
    }
    throw new Error(sanitizeProviderError(err));
  }
}

export async function generateStrategistWithLlm(
  runtime: ResolvedLlmRuntime,
  input: ValidatedRunInput,
  scout: ScoutOutput
): Promise<StrategistOutput> {
  const systemPrompt =
    'You are the Strategist Agent in WarRoom AI. Return ONLY valid JSON matching the exact requested schema. Ground every persona and ROI assumption strictly in the provided Scout evidence IDs [E1]-[E6]. Never invent external statistics.';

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
  return parsed;
}

export async function generateWriterWithLlm(
  runtime: ResolvedLlmRuntime,
  version: number,
  input: ValidatedRunInput,
  scout: ScoutOutput,
  strategist: StrategistOutput,
  previousCritique?: CriticEvaluation
): Promise<DraftArtifacts> {
  const systemPrompt = `You are the Writer Agent in WarRoom AI.
Rules:
1. Return ONLY valid JSON matching the exact schema.
2. Cite ONLY verified Scout evidence IDs in square brackets like [E1], [E2], [E3], [E4]. NEVER invent IDs beyond [E${scout.evidence.length}].
3. Zero generic B2B buzzwords (no game-changer, synergy, revolutionary, best-in-class, cutting-edge, world-class, seamless integration, touch base, circle back, hope this finds you well, supercharge).
4. Zero unverified stats or guarantees ("guaranteed", "100%", "#1 in the world", "Fortune 500"). Use only numbers from the seller pitch, Scout evidence, or Strategist ROI model.
5. Cold email: 90-145 words, concrete 12-min or 15-min CTA ending in a question. LinkedIn DM: <= 55 words with at least one [E#] citation.`;

  const userPrompt = JSON.stringify({
    version,
    targetAccount: input.companyName,
    targetPersona: input.targetPersona,
    sellerProduct: input.sellerProduct,
    sellerValueProp: input.sellerValueProp,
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
    battlecard: DraftArtifacts['battlecard'];
  }>(runtime, systemPrompt, userPrompt);

  if (!parsed?.coldEmail?.subject || !parsed?.coldEmail?.body || !parsed?.linkedinDm || !parsed?.battlecard) {
    throw new Error('Malformed writer JSON from LLM.');
  }

  const allText = `${parsed.coldEmail.subject} ${parsed.coldEmail.body} ${parsed.linkedinDm} ${JSON.stringify(
    parsed.battlecard
  )}`;
  const citedEvidenceIds = Array.from(new Set([...allText.matchAll(/\[(E\d+)\]/g)].map((m) => m[1])));

  return {
    version,
    coldEmail: parsed.coldEmail,
    linkedinDm: parsed.linkedinDm,
    battlecard: parsed.battlecard,
    citedEvidenceIds,
    wordCounts: {
      coldEmail: parsed.coldEmail.body.trim().split(/\s+/).filter(Boolean).length,
      linkedinDm: parsed.linkedinDm.trim().split(/\s+/).filter(Boolean).length,
    },
  };
}
