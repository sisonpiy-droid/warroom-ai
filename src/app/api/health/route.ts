import { NextResponse } from 'next/server';
import { resolveLlmRuntime } from '@/lib/agent/llm';
import { isAuthSecretConfigured } from '@/lib/platform/auth';
import { getStorageMode, loadPlatformState } from '@/lib/platform/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const runtimeInfo = resolveLlmRuntime();
  let schemaVersion = '0001_ascension_core';
  try {
    const state = await loadPlatformState();
    schemaVersion = state.schemaVersion || '0001_ascension_core';
  } catch {
    // Preserve default schemaVersion on transient probe error
  }

  return NextResponse.json({
    status: 'ok',
    service: 'warroom-ai',
    version: '3.0.0',
    dagNodes: 7,
    supportedProviders: ['gemini', 'openai', 'anthropic', 'none'],
    defaultMode: runtimeInfo ? 'live-llm' : 'hybrid-deterministic',
    defaultProvider: runtimeInfo ? runtimeInfo.provider : 'none',
    defaultModel: runtimeInfo ? runtimeInfo.model : 'warroom-v3-heuristic-dag',
    storageMode: getStorageMode(),
    schemaVersion,
    authSecretConfigured: isAuthSecretConfigured(),
    timestamp: new Date().toISOString(),
  });
}
