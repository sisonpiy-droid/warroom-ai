import { NextResponse } from 'next/server';
import { testLlmConnectivity } from '@/lib/agent/llm';
import type { LlmConfig, LlmProvider } from '@/lib/agent/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Partial<LlmConfig> | null;
    const headerProvider = request.headers.get('x-llm-provider')?.toLowerCase() as
      | LlmProvider
      | undefined;
    const headerApiKey = request.headers.get('x-llm-api-key')?.trim();
    const headerModel = request.headers.get('x-llm-model')?.trim();
    const headerBaseUrl = request.headers.get('x-llm-base-url')?.trim();

    const provider: LlmProvider =
      body?.provider ||
      (headerProvider && ['gemini', 'openai', 'anthropic', 'none'].includes(headerProvider)
        ? headerProvider
        : 'none');

    const config: LlmConfig = {
      provider,
      apiKey: body?.apiKey?.trim() || headerApiKey || undefined,
      model: body?.model?.trim() || headerModel || undefined,
      baseUrl: body?.baseUrl?.trim() || headerBaseUrl || undefined,
    };

    const result = await testLlmConnectivity(config);
    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        provider: 'none',
        model: 'unknown',
        latencyMs: 0,
        httpStatus: 500,
        message: 'Internal error while verifying model connectivity.',
      },
      { status: 500 }
    );
  }
}
