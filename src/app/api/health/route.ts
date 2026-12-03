import { NextResponse } from 'next/server';
import { resolveLlmRuntime } from '@/lib/agent/llm';
import { isAuthSecretConfigured } from '@/lib/platform/auth';
import { listRegisteredStepHandlers } from '@/lib/platform/controlPlane';
import { SCHEMA_VERSION } from '@/lib/platform/db';
import { isOpenRouterConfigured, VERIFIED_GOOGLE_MODELS } from '@/lib/platform/openrouter';
import { getDbStatusSummary, getStorageMode, loadPlatformState } from '@/lib/platform/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const runtimeInfo = resolveLlmRuntime();
  const databaseStatus = getDbStatusSummary();
  let schemaVersion = SCHEMA_VERSION;
  try {
    const state = await loadPlatformState();
    schemaVersion = state.schemaVersion || SCHEMA_VERSION;
  } catch {
    // Preserve normalized V3 schemaVersion on transient probe error
  }

  return NextResponse.json({
    status: 'ok',
    service: 'warroom-ai',
    version: '3.0.0',
    dagNodes: 7,
    llmPolicy: 'google-only-openrouter',
    openRouterConfigured: isOpenRouterConfigured(),
    verifiedGoogleModels: VERIFIED_GOOGLE_MODELS,
    supportedProviders: ['gemini', 'none'],
    defaultMode: runtimeInfo ? 'live-llm' : 'hybrid-deterministic',
    defaultProvider: runtimeInfo ? runtimeInfo.provider : 'none',
    defaultModel: runtimeInfo ? runtimeInfo.model : 'warroom-v3-deterministic-runtime',
    storageMode: getStorageMode(),
    schemaVersion,
    databaseStatus,
    registeredHandlers: listRegisteredStepHandlers(),
    authSecretConfigured: isAuthSecretConfigured(),
    timestamp: new Date().toISOString(),
  });
}
