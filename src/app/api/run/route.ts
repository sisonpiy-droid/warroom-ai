import { NextResponse } from 'next/server';
import { InputValidationError, runWarRoomPipeline } from '@/lib/agent/engine';
import type { LlmProvider, RunRequest } from '@/lib/agent/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as RunRequest | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        {
          error: 'Invalid JSON request body.',
          details: ['Request body must be a valid JSON object.'],
        },
        { status: 400 }
      );
    }

    // Support BYOK via request headers OR request body (never logged or persisted)
    const headerProvider = request.headers.get('x-llm-provider')?.toLowerCase() as
      | LlmProvider
      | undefined;
    const headerApiKey = request.headers.get('x-llm-api-key')?.trim();
    const headerModel = request.headers.get('x-llm-model')?.trim();
    const headerBaseUrl = request.headers.get('x-llm-base-url')?.trim();

    const validHeaderProvider =
      headerProvider === 'gemini' ||
      headerProvider === 'openai' ||
      headerProvider === 'anthropic';

    const mergedRequest: RunRequest = {
      ...body,
      llmConfig:
        body.llmConfig?.apiKey?.trim() || body.llmConfig?.provider === 'none'
          ? body.llmConfig
          : headerApiKey && validHeaderProvider
            ? {
                provider: headerProvider,
                apiKey: headerApiKey,
                model: headerModel || undefined,
                baseUrl: headerBaseUrl || undefined,
              }
            : body.llmConfig,
    };

    const result = await runWarRoomPipeline(mergedRequest);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof InputValidationError) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: err.fieldErrors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error: 'Internal execution error while running WarRoom agentic pipeline.',
      },
      { status: 500 }
    );
  }
}
