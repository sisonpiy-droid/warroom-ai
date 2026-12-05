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
    <div className="space-y-7 pb-10">
      {/* CRM, Calendar & Enrichment Connectors Vault */}
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Integrations · CRM, Calendar &amp; Enrichment Vault
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Salesforce, HubSpot, Calendar &amp; Enrichment Connectors
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-[1.55] text-[#5A5852]">
              Every connector reports honest <code className="font-mono text-[12.5px]">unconnected</code> status
              until live vendor credentials pass verification. Stored credentials are encrypted at
              rest using AES-256-GCM per organisation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadConnectors()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[13px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Status
          </button>
        </div>
      </header>

      {connectorNotice && (
        <div
          className={`rounded-md border px-4 py-3 text-[13px] font-medium ${
            connectorNotice.ok
              ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
              : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
          }`}
        >
          {connectorNotice.text}
        </div>
      )}

      {/* Connectors Ledger */}
      <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
        <div className="flex items-center justify-between border-b border-[#E5E0D5] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <PlugZap className="h-4 w-4 text-[#B84A27]" />
            <h2 className="font-serif text-[22px] font-normal text-[#171614]">
              Encrypted Provider Connections
            </h2>
          </div>
          <span className="font-mono text-[10.5px] text-[#85827A]">AES-256-GCM Vault</span>
        </div>

        {loadingConnectors ? (
          <div className="p-8 text-center text-[13px] text-[#85827A]">
            Loading connector vault status...
          </div>
        ) : (
          <div className="grid grid-cols-1 divide-y divide-[#EDE9DF] bg-[#FFFFFF] md:grid-cols-2 md:divide-y-0">
            {connectors.map((c) => (
              <div
                key={c.provider}
                className="flex flex-col justify-between space-y-3 border-b border-[#EDE9DF] p-5 md:odd:border-r"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[14px] font-semibold text-[#171614]">{c.displayName}</div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#85827A]">
                        {c.category} · {c.authType}
                      </div>
                    </div>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[9.5px] font-medium uppercase ${
                        c.status === 'connected'
                          ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                          : c.status === 'auth_error'
                            ? 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                            : 'border-[#E5E0D5] bg-[#F5F3EC] text-[#5A5852]'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>

                  <p className="text-[12.5px] leading-[1.55] text-[#5A5852]">{c.docsNote}</p>

                  {c.lastError && (
                    <p className="rounded border border-[#A62B2B]/25 bg-[#FDF2F2] px-2.5 py-1.5 font-mono text-[10.5px] text-[#A62B2B]">
                      {c.lastError}
                    </p>
                  )}
                </div>

                {editingProvider === c.provider ? (
                  <div className="space-y-2 rounded-md border border-[#B84A27]/35 bg-[#FCFBF8] p-3">
                    {c.requiredCredentialKeys.map((key) => (
                      <input
                        key={key}
                        type={key.toLowerCase().includes('url') ? 'url' : 'password'}
                        value={credDraft[key] || ''}
                        onChange={(e) =>
                          setCredDraft((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder={`Enter ${key}`}
                        className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[11.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                      />
                    ))}
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProvider(null);
                          setCredDraft({});
                        }}
                        className="rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-2.5 py-1 text-[11.5px] font-medium text-[#171614]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingConnector}
                        onClick={() => void handleSaveConnector(c.provider)}
                        className="rounded-md bg-[#B84A27] px-3 py-1 text-[11.5px] font-medium text-[#FCFBF8] hover:bg-[#9B3B1D] disabled:opacity-50"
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
                      className="inline-flex items-center gap-1 rounded-md border border-[#B84A27]/35 bg-[#FAF0EC] px-3 py-1.5 text-[12px] font-medium text-[#B84A27] transition hover:bg-[#B84A27] hover:text-[#FCFBF8]"
                    >
                      <KeyRound className="h-3 w-3" />
                      {c.hasCredentials ? 'Update Credentials' : 'Connect'}
                    </button>
                    {c.hasCredentials && (
                      <button
                        type="button"
                        disabled={savingConnector}
                        onClick={() => void handleDisconnectConnector(c.provider)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#A62B2B]/30 bg-[#FDF2F2] px-3 py-1.5 text-[12px] font-medium text-[#A62B2B] transition hover:bg-[#A62B2B] hover:text-[#FCFBF8]"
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

      {/* Outbound Webhooks Section */}
      <section className="space-y-4">
        <div className="border-b border-[#E5E0D5] pb-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
            Outbound Event Dispatch
          </div>
          <h2 className="mt-1 font-serif text-[26px] font-normal text-[#171614]">
            Outbound Webhook Integrations
          </h2>
          <p className="mt-1 text-[13px] text-[#5A5852]">
            Dispatch verified account dossiers to Slack Block Kit, HubSpot CRM, or Zapier webhooks with strict SSRF protection blocking private, loopback, and metadata IPs.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left: Configuration (7 cols) */}
          <div className="space-y-4 xl:col-span-7">
            <div className="space-y-4 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
              <div>
                <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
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
                      className={`rounded-md border px-3 py-2 text-[12.5px] font-medium transition ${
                        config.format === fmt.id
                          ? 'border-[#B84A27] bg-[#FAF0EC] text-[#B84A27]'
                          : 'border-[#E5E0D5] bg-[#FFFFFF] text-[#5A5852] hover:border-[#CFC8B8] hover:text-[#171614]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                  Destination Label
                </label>
                <input
                  type="text"
                  value={config.label}
                  onChange={(e) => onChangeConfig({ ...config, label: e.target.value })}
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                    HTTPS Webhook Endpoint URL
                  </label>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        !config.url.trim()
                          ? 'bg-[#85827A]'
                          : ssrfCheck.safe
                            ? 'bg-[#2F6B4F]'
                            : 'bg-[#A62B2B]'
                      }`}
                    />
                    <span
                      className={
                        !config.url.trim()
                          ? 'text-[#85827A]'
                          : ssrfCheck.safe
                            ? 'text-[#2F6B4F]'
                            : 'text-[#A62B2B]'
                      }
                    >
                      {!config.url.trim()
                        ? 'Enter HTTPS URL to validate'
                        : ssrfCheck.safe
                          ? `SSRF Safe (${ssrfCheck.hostname})`
                          : 'Blocked by SSRF Guard'}
                    </span>
                  </span>
                </div>
                <input
                  type="url"
                  value={config.url}
                  onChange={(e) => onChangeConfig({ ...config, url: e.target.value })}
                  placeholder="https://hooks.slack.com/services/..."
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
                {config.url.trim() && !ssrfCheck.safe && (
                  <p className="mt-1.5 text-[11.5px] text-[#A62B2B]">{ssrfCheck.reason}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={dispatching !== null}
                  onClick={() => executeDispatch(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[12.5px] font-medium text-[#171614] hover:bg-[#E1DCCF] disabled:opacity-50"
                >
                  {dispatching === 'dry' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <TestTube2 className="h-3.5 w-3.5 text-[#B84A27]" />
                  )}
                  Dry-Run Test
                </button>

                <button
                  type="button"
                  disabled={dispatching !== null}
                  onClick={() => executeDispatch(false)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] hover:bg-[#9B3B1D] disabled:opacity-50"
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
                <div
                  className={`flex items-center gap-2 rounded-md border px-3 py-2 text-[12.5px] ${
                    lastBanner.ok
                      ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                      : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                  }`}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      lastBanner.ok ? 'bg-[#2F6B4F]' : 'bg-[#A62B2B]'
                    }`}
                  />
                  <span>{lastBanner.text}</span>
                </div>
              )}

              <div className="flex items-start gap-2 rounded-md border border-[#E5E0D5] bg-[#FFFFFF] p-3 text-[12px] leading-[1.5] text-[#5A5852]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6B4F]" />
                <span>
                  Security policy: Enforces TLS-only HTTPS, rejects private RFC-1918, loopback, IPv6 ULA, cloud metadata (`169.254.169.254`), numeric IP obfuscation, and HTTP redirects.
                </span>
              </div>
            </div>
          </div>

          {/* Right: Live Payload Preview (5 cols) */}
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 xl:col-span-5">
            <div className="mb-3 flex items-center justify-between border-b border-[#E5E0D5] pb-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#171614]">
                Compiled {config.format.toUpperCase()} Payload
              </span>
              <span className="font-mono text-[10.5px] text-[#85827A]">
                {activeResult ? activeResult.input.companyName : 'No active dossier'}
              </span>
            </div>
            <pre className="code-surface max-h-[360px] overflow-auto rounded-md border border-[#2C2925] bg-[#1C1A17] p-3.5 font-mono text-[11px] leading-relaxed text-[#E9E4D8]">
              {JSON.stringify(previewPayload, null, 2)}
            </pre>
          </div>
        </div>
      </section>

      {/* HTTP Delivery Log */}
      <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
        <div className="flex items-center justify-between border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-3.5">
          <span className="font-serif text-[20px] font-normal text-[#171614]">
            Webhook Delivery Log
          </span>
          <span className="font-mono text-[11px] text-[#85827A] tabular-nums">
            {logs.length} event(s)
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="p-6 text-center text-[12.5px] text-[#85827A]">
            No dispatches recorded yet. Run a Dry-Run Test or Live Dispatch above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                  <th className="px-5 py-2.5 font-medium">Time</th>
                  <th className="px-3 py-2.5 font-medium">Account</th>
                  <th className="px-3 py-2.5 font-medium">Format</th>
                  <th className="px-3 py-2.5 font-medium">Mode</th>
                  <th className="px-3 py-2.5 font-medium">HTTP</th>
                  <th className="px-3 py-2.5 font-medium">Latency</th>
                  <th className="px-5 py-2.5 font-medium">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9DF]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FCFBF8]">
                    <td className="px-5 py-2.5 font-mono text-[11px] text-[#85827A] tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-[#171614]">{log.accountName}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] uppercase text-[#5A5852]">
                      {log.format}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#5A5852]">
                      {log.dryRun ? 'dry-run' : 'live'}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#171614]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            log.ok ? 'bg-[#2F6B4F]' : 'bg-[#A62B2B]'
                          }`}
                        />
                        {log.httpStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#5A5852] tabular-nums">
                      {log.latencyMs}ms
                    </td>
                    <td className="px-5 py-2.5 text-[12px] text-[#5A5852]">
                      <span className="inline-flex items-center gap-1">
                        {log.ok && <CheckCircle2 className="h-3 w-3 text-[#2F6B4F]" />}
                        {log.message}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
