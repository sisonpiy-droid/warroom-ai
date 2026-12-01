'use client';

import { CheckCircle2, Loader2, Send, ShieldCheck, TestTube2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  RunResult,
  WebhookConfig,
  WebhookDeliveryLog,
  WebhookFormat,
} from '@/lib/agent/types';
import { buildWebhookPayload, validateWebhookUrl } from '@/lib/agent/webhook';

interface IntegrationsViewProps {
  config: WebhookConfig;
  onChangeConfig: (next: WebhookConfig) => void;
  logs: WebhookDeliveryLog[];
  onAppendLog: (log: WebhookDeliveryLog) => void;
  activeResult: RunResult | null;
}

export function IntegrationsView({
  config,
  onChangeConfig,
  logs,
  onAppendLog,
  activeResult,
}: IntegrationsViewProps) {
  const [dispatching, setDispatching] = useState<'dry' | 'live' | null>(null);
  const [lastBanner, setLastBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const ssrfCheck = useMemo(() => validateWebhookUrl(config.url), [config.url]);

  const previewPayload = useMemo(() => {
    if (activeResult) {
      return buildWebhookPayload(config.format, activeResult);
    }
    return {
      event: 'warroom.webhook.preview',
      format: config.format,
      note: 'Run an account in Workspace to populate live dossier fields.',
    };
  }, [activeResult, config.format]);

  const executeDispatch = async (dryRun: boolean) => {
    setDispatching(dryRun ? 'dry' : 'live');
    setLastBanner(null);
    try {
      const res = await fetch('/api/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: config.url,
          format: config.format,
          dryRun,
          run: activeResult || undefined,
        }),
      });
      const data = await res.json();
      const ok = Boolean(data.ok);
      const msg = data.message || data.error || 'Webhook call completed.';
      setLastBanner({ ok, text: msg });

      onAppendLog({
        id: `wh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: data.timestamp || new Date().toISOString(),
        format: config.format,
        url: config.url,
        accountName: activeResult?.input.companyName || 'Connectivity Ping',
        dryRun,
        ok,
        httpStatus: Number(data.httpStatus || res.status),
        latencyMs: Number(data.latencyMs || 0),
        message: msg,
      });
    } catch {
      setLastBanner({ ok: false, text: 'Network error contacting /api/webhook.' });
    } finally {
      setDispatching(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
        <h2 className="text-[15px] font-semibold text-[#f7f8f8]">
          Outbound Webhook Integrations
        </h2>
        <p className="mt-0.5 text-[12px] text-[#8a8f98]">
          Dispatch verified account dossiers to Slack Block Kit, HubSpot CRM, or Zapier webhooks with strict SSRF protection blocking private, loopback, and metadata IPs.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Configuration (6 cols) */}
        <div className="space-y-4 xl:col-span-6">
          <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[#8a8f98]">
                Payload Format
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'slack', label: 'Slack Block Kit' },
                    { id: 'hubspot', label: 'HubSpot Deal JSON' },
                    { id: 'zapier', label: 'Zapier / Generic' },
                  ] as Array<{ id: WebhookFormat; label: string }>
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, format: fmt.id })}
                    className={`rounded-md border px-3 py-2 text-[12px] font-medium transition ${
                      config.format === fmt.id
                        ? 'border-[#7170ff] bg-[#5e6ad2]/15 text-[#f7f8f8]'
                        : 'border-white/[0.07] bg-[#08090a] text-[#8a8f98] hover:text-[#d0d6e0]'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#8a8f98]">
                Destination Label
              </label>
              <input
                type="text"
                value={config.label}
                onChange={(e) => onChangeConfig({ ...config, label: e.target.value })}
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 text-[13px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#8a8f98]">
                  HTTPS Webhook Endpoint URL
                </label>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      ssrfCheck.safe ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                    }`}
                  />
                  <span className={ssrfCheck.safe ? 'text-[#8a8f98]' : 'text-[#ef4444]'}>
                    {ssrfCheck.safe ? `SSRF Safe (${ssrfCheck.hostname})` : 'Blocked by SSRF Guard'}
                  </span>
                </span>
              </div>
              <input
                type="url"
                value={config.url}
                onChange={(e) => onChangeConfig({ ...config, url: e.target.value })}
                placeholder="https://hooks.slack.com/services/..."
                className="w-full rounded-md border border-white/[0.08] bg-[#08090a] px-3 py-2 font-mono text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
              />
              {!ssrfCheck.safe && (
                <p className="mt-1.5 text-[11px] text-[#ef4444]">{ssrfCheck.reason}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={dispatching !== null}
                onClick={() => executeDispatch(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-[12px] font-medium text-[#f7f8f8] hover:bg-[#222428] disabled:opacity-50"
              >
                {dispatching === 'dry' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <TestTube2 className="h-3.5 w-3.5 text-[#7170ff]" />
                )}
                Dry-Run Test
              </button>

              <button
                type="button"
                disabled={dispatching !== null}
                onClick={() => executeDispatch(false)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#5e6ad2] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#7170ff] disabled:opacity-50"
              >
                {dispatching === 'live' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Dispatch Live Payload
              </button>
            </div>

            {lastBanner && (
              <div className="flex items-center gap-2 rounded-md border border-white/[0.07] bg-[#08090a] px-3 py-2 text-[12px] text-[#d0d6e0]">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    lastBanner.ok ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                  }`}
                />
                <span>{lastBanner.text}</span>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-md border border-white/[0.05] bg-[#08090a] p-3 text-[11px] text-[#8a8f98]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10b981]" />
              <span>
                Security policy: Enforces TLS-only HTTPS, rejects private RFC-1918, loopback, IPv6 ULA, cloud metadata (`169.254.169.254`), numeric IP obfuscation, and HTTP redirects.
              </span>
            </div>
          </div>
        </div>

        {/* Right: Live Payload Preview (6 cols) */}
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 xl:col-span-6">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#f7f8f8]">
              Compiled {config.format.toUpperCase()} Payload Preview
            </span>
            <span className="font-mono text-[10px] text-[#62666d]">
              {activeResult ? activeResult.input.companyName : 'No active dossier'}
            </span>
          </div>
          <pre className="max-h-[360px] overflow-auto rounded-md border border-white/[0.06] bg-[#08090a] p-3.5 font-mono text-[11px] leading-relaxed text-[#d0d6e0]">
            {JSON.stringify(previewPayload, null, 2)}
          </pre>
        </div>
      </div>

      {/* HTTP Delivery Log */}
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[13px] font-medium text-[#f7f8f8]">
            Webhook Delivery Log
          </span>
          <span className="font-mono text-[11px] text-[#62666d] tabular-nums">
            {logs.length} event(s)
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="py-6 text-center text-[12px] text-[#62666d]">
            No dispatches recorded yet. Run a Dry-Run Test or Live Dispatch above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-white/[0.07] font-mono text-[10px] uppercase text-[#62666d]">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Account</th>
                  <th className="py-2 pr-3">Format</th>
                  <th className="py-2 pr-3">Mode</th>
                  <th className="py-2 pr-3">HTTP</th>
                  <th className="py-2 pr-3">Latency</th>
                  <th className="py-2">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#62666d] tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 pr-3 font-medium text-[#f7f8f8]">{log.accountName}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] uppercase text-[#8a8f98]">
                      {log.format}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#8a8f98]">
                      {log.dryRun ? 'dry-run' : 'live'}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#d0d6e0]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            log.ok ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                          }`}
                        />
                        {log.httpStatus}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#8a8f98] tabular-nums">
                      {log.latencyMs}ms
                    </td>
                    <td className="py-2 text-[11px] text-[#8a8f98]">
                      <span className="inline-flex items-center gap-1">
                        {log.ok && <CheckCircle2 className="h-3 w-3 text-[#10b981]" />}
                        {log.message}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
