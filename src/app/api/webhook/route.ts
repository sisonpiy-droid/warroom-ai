import { NextResponse } from 'next/server';
import type { RunResult, WebhookFormat } from '@/lib/agent/types';
import { buildWebhookPayload, validateWebhookUrl } from '@/lib/agent/webhook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface WebhookRequestBody {
  url?: string;
  format?: WebhookFormat;
  dryRun?: boolean;
  run?: RunResult;
  customPayload?: Record<string, unknown>;
}

export async function POST(request: Request) {
  const started = performance.now();
  try {
    const body = (await request.json().catch(() => null)) as WebhookRequestBody | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { ok: false, error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const format: WebhookFormat =
      body.format === 'slack' || body.format === 'hubspot' || body.format === 'zapier'
        ? body.format
        : 'slack';
    const dryRun = Boolean(body.dryRun);
    const rawUrl = (body.url || '').trim();

    const validation = validateWebhookUrl(rawUrl);
    if (!validation.safe) {
      return NextResponse.json(
        {
          ok: false,
          ssrfBlocked: true,
          dryRun,
          httpStatus: 400,
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
          error: validation.reason || 'Webhook URL blocked by SSRF security policy.',
          timestamp: new Date().toISOString(),
        },
        { status: 400 }
      );
    }

    const payload =
      body.customPayload ||
      (body.run
        ? buildWebhookPayload(format, body.run)
        : {
            event: 'warroom.webhook.ping',
            version: '3.0.0',
            format,
            timestamp: new Date().toISOString(),
            message: 'WarRoom AI v3.0 webhook connectivity test.',
          });

    if (dryRun) {
      return NextResponse.json(
        {
          ok: true,
          dryRun: true,
          ssrfPassed: true,
          httpStatus: 200,
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
          format,
          targetHost: validation.hostname,
          payload,
          message: `Dry-run verified HTTPS endpoint (${validation.hostname}) & compiled ${format.toUpperCase()} payload.`,
          timestamp: new Date().toISOString(),
        },
        { status: 200 }
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      // Disallow redirects on outbound webhooks to eliminate redirect-based SSRF
      const res = await fetch(validation.normalizedUrl, {
        method: 'POST',
        redirect: 'error',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'WarRoomAI-Webhook/3.0',
        },
        body: JSON.stringify(payload),
      });
      clearTimeout(timer);
      const latencyMs = Math.max(1, Math.round(performance.now() - started));
      const responseSnippet = (await res.text().catch(() => '')).slice(0, 240);

      return NextResponse.json(
        {
          ok: res.ok,
          dryRun: false,
          ssrfPassed: true,
          httpStatus: res.status,
          latencyMs,
          format,
          targetHost: validation.hostname,
          responseSnippet,
          message: res.ok
            ? `Delivered ${format.toUpperCase()} payload to ${validation.hostname} (HTTP ${res.status}, ${latencyMs}ms).`
            : `Target ${validation.hostname} rejected payload with HTTP ${res.status}.`,
          timestamp: new Date().toISOString(),
        },
        { status: 200 }
      );
    } catch (err) {
      clearTimeout(timer);
      const latencyMs = Math.max(1, Math.round(performance.now() - started));
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return NextResponse.json(
        {
          ok: false,
          dryRun: false,
          ssrfPassed: true,
          httpStatus: isAbort ? 408 : 502,
          latencyMs,
          format,
          targetHost: validation.hostname,
          message: isAbort
            ? `Webhook request to ${validation.hostname} timed out after 5000ms.`
            : `Failed to connect to ${validation.hostname} (network error or blocked redirect).`,
          timestamp: new Date().toISOString(),
        },
        { status: 200 }
      );
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Internal error processing webhook request.' },
      { status: 500 }
    );
  }
}
