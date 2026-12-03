'use client';

import {
  CheckCircle2,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  Send,
  ShieldCheck,
  TestTube2,
  Unplug,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  RunResult,
  WebhookConfig,
  WebhookDeliveryLog,
  WebhookFormat,
} from '@/lib/agent/types';
import { buildWebhookPayload, validateWebhookUrl } from '@/lib/agent/webhook';
import type { IntegrationConnection } from '@/lib/platform/types';

type WarRoomConnectorItem = IntegrationConnection & {
  docsNote: string;
  requiredCredentialKeys: string[];
};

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
  const [connectors, setConnectors] = useState<WarRoomConnectorItem[]>([]);
  const [loadingConnectors, setLoadingConnectors] = useState(true);
  const [editingProvider, setEditingProvider] = useState<string | null>(null);
  const [credDraft, setCredDraft] = useState<Record<string, string>>({});
  const [connectorNotice, setConnectorNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingConnector, setSavingConnector] = useState(false);

  const [dispatching, setDispatching] = useState<'dry' | 'live' | null>(null);
  const [lastBanner, setLastBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const loadConnectors = useCallback(async () => {
    setLoadingConnectors(true);
    try {
      const res = await fetch('/api/connectors');
      if (!res.ok) return;
      const data = await res.json();
      setConnectors(data.connectors ?? []);
    } finally {
      setLoadingConnectors(false);
    }
  }, []);

  useEffect(() => {
    void loadConnectors();
  }, [loadConnectors]);

  const handleSaveConnector = async (provider: string) => {
    setSavingConnector(true);
    setConnectorNotice(null);
    try {
      const res = await fetch('/api/connectors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, credentials: credDraft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConnectorNotice({ ok: false, text: data.error || 'Failed to verify connector.' });
        return;
      }
      const c = data.connector as IntegrationConnection;
      setConnectorNotice({
        ok: c.status === 'connected',
        text:
          c.status === 'connected'
            ? `${c.displayName} verified live and credentials encrypted with AES-256-GCM.`
            : `${c.displayName} status: ${c.status.toUpperCase()} — ${c.lastError || 'Verification did not pass.'}`,
      });
      setEditingProvider(null);
      setCredDraft({});
      await loadConnectors();
    } catch {
      setConnectorNotice({ ok: false, text: 'Network error configuring connector.' });
    } finally {
      setSavingConnector(false);
    }
  };

  const handleDisconnectConnector = async (provider: string) => {
    setSavingConnector(true);
    setConnectorNotice(null);
    try {
      const res = await fetch('/api/connectors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, disconnect: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConnectorNotice({ ok: false, text: data.error || 'Disconnect failed.' });
        return;
      }
      setConnectorNotice({ ok: true, text: `Disconnected ${provider} and purged stored encrypted credentials.` });
      await loadConnectors();
    } finally {
      setSavingConnector(false);
    }
  };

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
    <div className="space-y-6 pb-20">
      {/* CRM, Calendar & Enrichment Connectors Vault */}
      <section className="exec-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECEAE3] pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
              <PlugZap className="h-3 w-3" />
              CRM, Calendar &amp; Enrichment Connectors Vault
            </span>
            <h1 className="mt-2 font-serif text-3xl text-[#111318]">
              Salesforce, HubSpot, Google/Outlook Calendar &amp; Apollo Enrichment
            </h1>
            <p className="mt-1 text-xs text-[#4B5563]">
              Every connector reports honest <code className="font-mono">unconnected</code> status
              until live vendor credentials pass verification. Stored credentials are encrypted at
              rest using AES-256-GCM per organisation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadConnectors()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#374151] hover:bg-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Status
          </button>
        </div>

        {connectorNotice && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              connectorNotice.ok
                ? 'border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]'
                : 'border-[#D97706]/35 bg-[#FFFBEB] text-[#92400E]'
            }`}
          >
            {connectorNotice.text}
          </div>
        )}

        {loadingConnectors ? (
          <div className="py-4 text-center text-xs text-[#6B7280]">
            Loading connector vault status...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {connectors.map((c) => (
              <div
                key={c.provider}
                className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#111318]">{c.displayName}</div>
                    <div className="font-mono text-[10px] uppercase text-[#6B7280]">
                      {c.category} · {c.authType}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase ${
                      c.status === 'connected'
                        ? 'bg-[#ECFDF5] text-[#065F46]'
                        : c.status === 'auth_error'
                          ? 'bg-[#FEE2E2] text-[#991B1B]'
                          : 'bg-[#E5E7EB] text-[#374151]'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>

                <p className="text-[11.5px] leading-relaxed text-[#4B5563]">{c.docsNote}</p>

                {c.lastError && (
                  <p className="rounded-lg bg-white px-2.5 py-1.5 font-mono text-[10px] text-[#9A3412]">
                    {c.lastError}
                  </p>
                )}

                {editingProvider === c.provider ? (
                  <div className="space-y-2 rounded-lg border border-[#2563EB]/25 bg-white p-3">
                    {c.requiredCredentialKeys.map((key) => (
                      <input
                        key={key}
                        type={key.toLowerCase().includes('url') ? 'url' : 'password'}
                        value={credDraft[key] || ''}
                        onChange={(e) =>
                          setCredDraft((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder={`Enter ${key}`}
                        className="w-full rounded-lg border border-[#D5D2C8] px-2.5 py-1.5 font-mono text-[11px]"
                      />
                    ))}
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProvider(null);
                          setCredDraft({});
                        }}
                        className="rounded-lg border border-[#E5E3DC] px-2.5 py-1 text-[11px]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingConnector}
                        onClick={() => void handleSaveConnector(c.provider)}
                        className="rounded-lg bg-[#2563EB] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                      >
                        {savingConnector ? 'Verifying...' : 'Encrypt & Verify Live'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProvider(c.provider);
                        setCredDraft({});
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                    >
                      <KeyRound className="h-3 w-3" />
                      {c.hasCredentials ? 'Update Credentials' : 'Connect'}
                    </button>
                    {c.hasCredentials && (
                      <button
                        type="button"
                        disabled={savingConnector}
                        onClick={() => void handleDisconnectConnector(c.provider)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DC2626]/30 bg-white px-2.5 py-1 text-[11px] font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Unplug className="h-3 w-3" />
                        Disconnect
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
        <h2 className="text-[15px] font-semibold text-[#111318]">
          Outbound Webhook Integrations
        </h2>
        <p className="mt-0.5 text-[12px] text-[#4B5563]">
          Dispatch verified account dossiers to Slack Block Kit, HubSpot CRM, or Zapier webhooks with strict SSRF protection blocking private, loopback, and metadata IPs.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Configuration (6 cols) */}
        <div className="space-y-4 xl:col-span-6">
          <div className="rounded-lg border border-[#E5E3DC] bg-white p-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-[#4B5563]">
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
                        ? 'border-[#7170ff] bg-[#2563EB]/15 text-white'
                        : 'border-[#E5E3DC] bg-[#F7F6F2] text-[#4B5563] hover:text-[#374151]'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-[#4B5563]">
                Destination Label
              </label>
              <input
                type="text"
                value={config.label}
                onChange={(e) => onChangeConfig({ ...config, label: e.target.value })}
                className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 text-[13px] text-[#111318] focus:border-[#7170ff] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-medium text-[#4B5563]">
                  HTTPS Webhook Endpoint URL
                </label>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      ssrfCheck.safe ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                    }`}
                  />
                  <span className={ssrfCheck.safe ? 'text-[#4B5563]' : 'text-[#ef4444]'}>
                    {ssrfCheck.safe ? `SSRF Safe (${ssrfCheck.hostname})` : 'Blocked by SSRF Guard'}
                  </span>
                </span>
              </div>
              <input
                type="url"
                value={config.url}
                onChange={(e) => onChangeConfig({ ...config, url: e.target.value })}
                placeholder="https://hooks.slack.com/services/..."
                className="w-full rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 font-mono text-[12px] text-[#111318] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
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
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-[#F3F1EA] px-3.5 py-2 text-[12px] font-medium text-[#111318] hover:bg-[#EFECE4] disabled:opacity-50"
              >
                {dispatching === 'dry' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <TestTube2 className="h-3.5 w-3.5 text-[#2563EB]" />
                )}
                Dry-Run Test
              </button>

              <button
                type="button"
                disabled={dispatching !== null}
                onClick={() => executeDispatch(false)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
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
              <div className="flex items-center gap-2 rounded-md border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2 text-[12px] text-[#374151]">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    lastBanner.ok ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                  }`}
                />
                <span>{lastBanner.text}</span>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-md border border-[#ECEAE3] bg-[#F7F6F2] p-3 text-[11px] text-[#4B5563]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10b981]" />
              <span>
                Security policy: Enforces TLS-only HTTPS, rejects private RFC-1918, loopback, IPv6 ULA, cloud metadata (`169.254.169.254`), numeric IP obfuscation, and HTTP redirects.
              </span>
            </div>
          </div>
        </div>

        {/* Right: Live Payload Preview (6 cols) */}
        <div className="rounded-lg border border-[#E5E3DC] bg-white p-4 xl:col-span-6">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#111318]">
              Compiled {config.format.toUpperCase()} Payload Preview
            </span>
            <span className="font-mono text-[10px] text-[#6B7280]">
              {activeResult ? activeResult.input.companyName : 'No active dossier'}
            </span>
          </div>
          <pre className="!bg-[#111827] !text-[#E5E7EB] !border-[#1F2937] max-h-[360px] overflow-auto rounded-md border border-[#ECEAE3] bg-[#F7F6F2] p-3.5 font-mono text-[11px] leading-relaxed text-[#374151]">
            {JSON.stringify(previewPayload, null, 2)}
          </pre>
        </div>
      </div>

      {/* HTTP Delivery Log */}
      <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[13px] font-medium text-[#111318]">
            Webhook Delivery Log
          </span>
          <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
            {logs.length} event(s)
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="py-6 text-center text-[12px] text-[#6B7280]">
            No dispatches recorded yet. Run a Dry-Run Test or Live Dispatch above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#E5E3DC] font-mono text-[10px] uppercase text-[#6B7280]">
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
                  <tr key={log.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#6B7280] tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 pr-3 font-medium text-[#111318]">{log.accountName}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] uppercase text-[#4B5563]">
                      {log.format}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#4B5563]">
                      {log.dryRun ? 'dry-run' : 'live'}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#374151]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            log.ok ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                          }`}
                        />
                        {log.httpStatus}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#4B5563] tabular-nums">
                      {log.latencyMs}ms
                    </td>
                    <td className="py-2 text-[11px] text-[#4B5563]">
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
