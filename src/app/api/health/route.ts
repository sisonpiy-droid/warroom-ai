import { NextResponse } from 'next/server';
import { resolveLlmRuntime } from '@/lib/agent/llm';
import { isAuthSecretConfigured } from '@/lib/platform/auth';
import { listRegisteredStepHandlers } from '@/lib/platform/controlPlane';
import { SCHEMA_VERSION } from '@/lib/platform/db';
import {
  GEMINI_DIRECT_MODELS,
  isGeminiDirectConfigured,
} from '@/lib/platform/geminiDirect';
import { isOpenRouterConfigured, VERIFIED_GOOGLE_MODELS } from '@/lib/platform/openrouter';
import { getDbStatusSummary, getStorageMode, loadPlatformState } from '@/lib/platform/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const runtimeInfo = resolveLlmRuntime();
  const databaseStatus = getDbStatusSummary();
  const geminiDirectConfigured = isGeminiDirectConfigured();
  const openRouterConfigured = isOpenRouterConfigured();
  const exaConfigured = Boolean(process.env.EXA_API_KEY?.trim());
  const firecrawlConfigured = Boolean(process.env.FIRECRAWL_API_KEY?.trim());
  const aiProviderActive = geminiDirectConfigured
    ? 'google-ai-studio-direct'
    : openRouterConfigured
      ? 'openrouter-google'
      : 'deterministic-local';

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
    llmPolicy: 'google-ai-studio-primary-openrouter-secondary',
    geminiDirectConfigured,
    openRouterConfigured,
    exaConfigured,
    firecrawlConfigured,
    aiProviderActive,
    geminiDirectModels: GEMINI_DIRECT_MODELS,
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
