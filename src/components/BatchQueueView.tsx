'use client';

import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Play,
  Plus,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  buildBatchHubSpotJson,
  buildBatchOutreachCsv,
  formatUsd,
} from '@/lib/agent/exporter';
import type { BatchAccountRow, RunResult } from '@/lib/agent/types';

interface BatchQueueViewProps {
  rows: BatchAccountRow[];
  onChangeRows: (rows: BatchAccountRow[]) => void;
  onRunSingleRow: (row: BatchAccountRow) => Promise<RunResult>;
  onOpenDossier: (run: RunResult) => void;
  onBatchActivity?: () => void;
  defaultPersona: string;
  defaultAcvUsd: number;
  sellerConfigured?: boolean;
  onConfigureSeller?: () => void;
}

const CSV_PLACEHOLDER = `company,domain,persona,acv
Acme Corp,acme.example,VP of Engineering,150000`;

function parseCsvAccounts(
  rawText: string,
  defaultPersona: string,
  defaultAcvUsd: number
): BatchAccountRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstLower = lines[0].toLowerCase();
  const startIdx =
    firstLower.includes('company') || firstLower.includes('domain') ? 1 : 0;

  const parsed: BatchAccountRow[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
    const companyName = parts[0] || '';
    const domain = parts[1] || '';
    if (!companyName && !domain) continue;
    const inferredName =
      companyName ||
      domain
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .split('.')[0];
    const companyUrl = domain
      ? /^https?:\/\//i.test(domain)
        ? domain
        : `https://${domain}`
      : `https://${inferredName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
    const targetPersona = parts[2] || defaultPersona;
    const rawAcv = Number((parts[3] || '').replace(/[^0-9.]/g, ''));
    const dealSizeAcvUsd =
      Number.isFinite(rawAcv) && rawAcv >= 15000 ? rawAcv : defaultAcvUsd;

    parsed.push({
      id: `batch_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      companyName: inferredName.charAt(0).toUpperCase() + inferredName.slice(1),
      companyUrl,
      targetPersona,
      dealSizeAcvUsd,
      status: 'queued',
    });
  }
  return parsed;
}

export function BatchQueueView({
  rows,
  onChangeRows,
  onRunSingleRow,
  onOpenDossier,
  onBatchActivity,
  defaultPersona,
  defaultAcvUsd,
  sellerConfigured = true,
  onConfigureSeller,
}: BatchQueueViewProps) {
  const [csvText, setCsvText] = useState('');
  const [showCsvImport, setShowCsvImport] = useState(rows.length === 0);
  const [newCompany, setNewCompany] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newPersona, setNewPersona] = useState(defaultPersona);
  const [newAcv, setNewAcv] = useState(defaultAcvUsd);
  const [runningBatch, setRunningBatch] = useState(false);
  const abortRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const completedRuns = rows
    .filter((r) => r.status === 'completed' && r.result)
    .map((r) => r.result as RunResult);

  const handleImportCsv = () => {
    const imported = parseCsvAccounts(csvText, defaultPersona, defaultAcvUsd);
    if (imported.length === 0) return;
    onChangeRows([...rows, ...imported]);
    onBatchActivity?.();
    setShowCsvImport(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setCsvText(content);
      const imported = parseCsvAccounts(content, defaultPersona, defaultAcvUsd);
      if (imported.length > 0) {
        onChangeRows([...rows, ...imported]);
        onBatchActivity?.();
        setShowCsvImport(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.trim() && !newDomain.trim()) return;
    const parsed = parseCsvAccounts(
      `${newCompany.trim()},${newDomain.trim()},${newPersona.trim()},${newAcv}`,
      defaultPersona,
      defaultAcvUsd
    );
    if (parsed.length > 0) {
      onChangeRows([...rows, ...parsed]);
      onBatchActivity?.();
      setNewCompany('');
      setNewDomain('');
    }
  };

  const handleRunBatch = async () => {
    if (runningBatch || rows.length === 0) return;
    abortRef.current = false;
    setRunningBatch(true);
    onBatchActivity?.();

    let working = [...rows];
    for (let i = 0; i < working.length; i++) {
      if (abortRef.current) break;
      const row = working[i];
      if (row.status === 'completed') continue;

      working = working.map((item, idx) =>
        idx === i ? { ...item, status: 'running', error: undefined } : item
      );
      onChangeRows(working);

      try {
        const result = await onRunSingleRow(row);
        working = working.map((item, idx) =>
          idx === i ? { ...item, status: 'completed', result } : item
        );
        onChangeRows(working);
      } catch (err) {
        working = working.map((item, idx) =>
          idx === i
            ? {
                ...item,
                status: 'failed',
                error: err instanceof Error ? err.message : 'Execution failed',
              }
            : item
        );
        onChangeRows(working);
      }
    }

    setRunningBatch(false);
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const progressPct =
    rows.length > 0
      ? Math.round(
          (rows.filter((r) => r.status === 'completed' || r.status === 'failed').length /
            rows.length) *
            100
        )
      : 0;

  return (
    <div className="space-y-6 pb-10">
      {/* Editorial Masthead */}
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Territory Pipeline · Sequential Execution
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Batch Account Prospecting Queue
            </h1>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#5A5852]">
              Run the 7-node live HTML + Red-Team Critic pipeline sequentially across an account list and export combined outreach.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[12.5px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
            >
              <Upload className="h-3.5 w-3.5 text-[#5A5852]" />
              Upload CSV
            </button>
            <button
              type="button"
              onClick={() => setShowCsvImport((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[12.5px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#5A5852]" />
              Paste CSV
            </button>

            {runningBatch ? (
              <button
                type="button"
                onClick={() => {
                  abortRef.current = true;
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#A62B2B]/35 bg-[#FDF2F2] px-3.5 py-2 text-[12.5px] font-medium text-[#A62B2B] transition hover:bg-[#A62B2B] hover:text-[#FCFBF8]"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop Queue
              </button>
            ) : (
              <button
                type="button"
                disabled={rows.length === 0}
                onClick={handleRunBatch}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Run Batch ({rows.filter((r) => r.status !== 'completed').length})
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Seller Setup Guard Banner */}
      {!sellerConfigured && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#9A6700]/30 bg-[#FDF8E8] px-4 py-3 text-[12.5px] text-[#7A5200]">
          <span>
            Configure your Seller Product &amp; Value Proposition in Settings before running batch
            outreach loops.
          </span>
          {onConfigureSeller && (
            <button
              type="button"
              onClick={onConfigureSeller}
              className="rounded-md bg-[#B84A27] px-3 py-1.5 text-[12px] font-medium text-[#FCFBF8] hover:bg-[#9B3B1D]"
            >
              Configure Seller Pitch
            </button>
          )}
        </div>
      )}

      {/* Paste CSV Drawer */}
      {showCsvImport && (
        <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono text-[11px] font-medium text-[#5A5852]">
              CSV Format: company,domain,persona,acv (paste your real target accounts)
            </span>
          </div>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={CSV_PLACEHOLDER}
            className="code-surface w-full rounded-md border border-[#2C2925] bg-[#1C1A17] p-3.5 font-mono text-[12px] leading-relaxed text-[#E9E4D8] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
          />
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCsvImport(false)}
              className="rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-1.5 text-[12.5px] font-medium text-[#171614] hover:bg-[#E1DCCF]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImportCsv}
              className="rounded-md bg-[#B84A27] px-4 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
            >
              Add Accounts to Queue
            </button>
          </div>
        </div>
      )}

      {/* Quick Manual Add Bar */}
      <form
        onSubmit={handleAddRow}
        className="grid grid-cols-1 gap-2.5 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-4 sm:grid-cols-12"
      >
        <input
          type="text"
          placeholder="Company name"
          value={newCompany}
          onChange={(e) => setNewCompany(e.target.value)}
          className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none sm:col-span-3"
        />
        <input
          type="text"
          placeholder="domain.com"
          value={newDomain}
          onChange={(e) => setNewDomain(e.target.value)}
          className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none sm:col-span-3"
        />
        <input
          type="text"
          placeholder="Target persona"
          value={newPersona}
          onChange={(e) => setNewPersona(e.target.value)}
          className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none sm:col-span-3"
        />
        <input
          type="number"
          min={0}
          step={5000}
          value={newAcv}
          onChange={(e) => setNewAcv(Math.max(0, Number(e.target.value) || 0))}
          placeholder="ACV ($)"
          className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12px] text-[#171614] tabular-nums focus:border-[#B84A27] focus:outline-none sm:col-span-2"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1 rounded-md border border-[#B84A27]/35 bg-[#FAF0EC] px-3 py-2 text-[12.5px] font-medium text-[#B84A27] transition hover:bg-[#B84A27] hover:text-[#FCFBF8] sm:col-span-1"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {/* Progress & Bulk Export Strip */}
      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] px-4 py-3.5">
          <div className="flex min-w-[220px] flex-1 items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EAE6DC]">
              <div
                className="h-full rounded-full bg-[#B84A27] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-[11.5px] font-medium text-[#5A5852] tabular-nums">
              {completedRuns.length}/{rows.length} completed ({progressPct}%)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={completedRuns.length === 0}
              onClick={() =>
                downloadFile(
                  `warroom-batch-outreach-${completedRuns.length}-accounts.csv`,
                  buildBatchOutreachCsv(completedRuns),
                  'text/csv'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12px] font-medium text-[#171614] transition hover:bg-[#E1DCCF] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-[#B84A27]" />
              Export Combined CSV
            </button>
            <button
              type="button"
              disabled={completedRuns.length === 0}
              onClick={() =>
                downloadFile(
                  `warroom-batch-hubspot-${completedRuns.length}-deals.json`,
                  JSON.stringify(buildBatchHubSpotJson(completedRuns), null, 2),
                  'application/json'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12px] font-medium text-[#171614] transition hover:bg-[#E1DCCF] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-[#B84A27]" />
              HubSpot Bulk JSON
            </button>
            <button
              type="button"
              disabled={runningBatch}
              onClick={() => onChangeRows([])}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[12px] font-medium text-[#85827A] transition hover:bg-[#FDF2F2] hover:text-[#A62B2B] disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Queue Table */}
      <div className="overflow-x-auto rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
        {rows.length === 0 ? (
          <div className="px-4 py-14 text-center text-[13px] text-[#85827A]">
            Queue is empty. Paste or upload a CSV above to prospect multiple target accounts.
          </div>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                <th className="px-5 py-3 font-medium">Account</th>
                <th className="px-4 py-3 font-medium">Persona</th>
                <th className="px-4 py-3 font-medium">ACV</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Critic Score</th>
                <th className="px-4 py-3 font-medium">Annual ROI</th>
                <th className="px-5 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9DF]">
              {rows.map((row) => (
                <tr key={row.id} className="transition hover:bg-[#FCFBF8]">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-[#171614]">{row.companyName}</div>
                    <div className="font-mono text-[10.5px] text-[#85827A]">
                      {row.companyUrl.replace(/^https?:\/\//, '')}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#5A5852]">{row.targetPersona}</td>
                  <td className="px-4 py-3 font-mono font-medium text-[#171614] tabular-nums">
                    {formatUsd(row.dealSizeAcvUsd)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase ${
                        row.status === 'completed'
                          ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                          : row.status === 'failed'
                            ? 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                            : row.status === 'running'
                              ? 'border-[#B84A27]/30 bg-[#FAF0EC] text-[#B84A27]'
                              : 'border-[#E5E0D5] bg-[#F5F3EC] text-[#5A5852]'
                      }`}
                    >
                      {row.status === 'running' ? (
                        <Loader2 className="h-3 w-3 animate-spin text-[#B84A27]" />
                      ) : (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            row.status === 'completed'
                              ? 'bg-[#2F6B4F]'
                              : row.status === 'failed'
                                ? 'bg-[#A62B2B]'
                                : 'bg-[#85827A]'
                          }`}
                        />
                      )}
                      {row.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {row.result ? (
                      <span className="font-semibold text-[#171614]">
                        {row.result.finalCritique.totalScore}/100{' '}
                        <span className="text-[10.5px] font-normal text-[#85827A]">
                          ({row.result.scoreProgression.join('→')})
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#85827A]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-medium text-[#2F6B4F] tabular-nums">
                    {row.result
                      ? `${formatUsd(row.result.strategist.roi.annualSavingsUsd)}/yr`
                      : '—'}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {row.result && (
                        <button
                          type="button"
                          onClick={() => onOpenDossier(row.result as RunResult)}
                          className="inline-flex items-center gap-1 rounded border border-[#B84A27]/35 bg-[#FAF0EC] px-2.5 py-1 text-[11.5px] font-medium text-[#B84A27] transition hover:bg-[#B84A27] hover:text-[#FCFBF8]"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      )}
                      {!runningBatch && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeRows(rows.filter((r) => r.id !== row.id))
                          }
                          className="rounded p-1.5 text-[#85827A] transition hover:bg-[#FDF2F2] hover:text-[#A62B2B]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
