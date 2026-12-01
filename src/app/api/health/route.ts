import { NextResponse } from 'next/server';
import { resolveLlmRuntime } from '@/lib/agent/llm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const runtimeInfo = resolveLlmRuntime();
  return NextResponse.json({
    status: 'ok',
    service: 'warroom-ai',
    version: '2.0.0',
    dagNodes: 7,
    defaultMode: runtimeInfo ? 'live-llm' : 'hybrid-deterministic',
    defaultProvider: runtimeInfo ? runtimeInfo.provider : 'none',
    defaultModel: runtimeInfo ? runtimeInfo.model : 'warroom-v2-dag-state-machine',
    timestamp: new Date().toISOString(),
  });
}
