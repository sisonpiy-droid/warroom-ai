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
  defaultPersona: string;
  defaultAcvUsd: number;
}

const SAMPLE_CSV = `company,domain,persona,acv
Stripe,stripe.com,VP of Platform Engineering,260000
Notion,notion.so,Head of AI Engineering,180000
Figma,figma.com,VP of Design Systems,210000
Razorpay,razorpay.com,VP of Payments Infrastructure,190000`;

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
  defaultPersona,
  defaultAcvUsd,
}: BatchQueueViewProps) {
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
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
      setNewCompany('');
      setNewDomain('');
    }
  };

  const handleRunBatch = async () => {
    if (runningBatch || rows.length === 0) return;
    abortRef.current = false;
    setRunningBatch(true);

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
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#f7f8f8]">
            Batch Account Prospecting Queue
          </h2>
          <p className="mt-0.5 text-[12px] text-[#8a8f98]">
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
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[12px] text-[#d0d6e0] hover:bg-[#222428]"
          >
            <Upload className="h-3.5 w-3.5 text-[#8a8f98]" />
            Upload CSV
          </button>
          <button
            type="button"
            onClick={() => setShowCsvImport((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[12px] text-[#d0d6e0] hover:bg-[#222428]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#8a8f98]" />
            Paste CSV
          </button>

          {runningBatch ? (
            <button
              type="button"
              onClick={() => {
                abortRef.current = true;
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#ef4444]/40 bg-[#ef4444]/15 px-3 py-1.5 text-[12px] font-medium text-[#f7f8f8]"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop Queue
            </button>
          ) : (
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handleRunBatch}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#5e6ad2] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#7170ff] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Run Batch ({rows.filter((r) => r.status !== 'completed').length})
            </button>
          )}
        </div>
      </div>

      {/* Paste CSV Drawer */}
      {showCsvImport && (
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[11px] text-[#8a8f98]">
              CSV Format: company,domain,persona,acv
            </span>
            <button
              type="button"
              onClick={() => setCsvText(SAMPLE_CSV)}
              className="text-[11px] text-[#7170ff] hover:underline"
            >
              Load 4-account SaaS sample
            </button>
          </div>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-md border border-white/[0.08] bg-[#08090a] p-3 font-mono text-[12px] text-[#d0d6e0] focus:border-[#7170ff] focus:outline-none"
          />
          <div className="mt-2.5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCsvImport(false)}
              className="rounded-md border border-white/[0.07] px-3 py-1.5 text-[12px] text-[#8a8f98] hover:text-[#f7f8f8]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImportCsv}
              className="rounded-md bg-[#5e6ad2] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#7170ff]"
            >
              Add Accounts to Queue
            </button>
          </div>
        </div>
      )}

      {/* Quick Manual Add Bar */}
      <form
        onSubmit={handleAddRow}
        className="grid grid-cols-1 gap-2 rounded-lg border border-white/[0.07] bg-[#0f1011] p-3 sm:grid-cols-12"
      >
        <input
          type="text"
          placeholder="Company name"
          value={newCompany}
          onChange={(e) => setNewCompany(e.target.value)}
          className="rounded border border-white/[0.08] bg-[#08090a] px-2.5 py-1.5 text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none sm:col-span-3"
        />
        <input
          type="text"
          placeholder="domain.com"
          value={newDomain}
          onChange={(e) => setNewDomain(e.target.value)}
          className="rounded border border-white/[0.08] bg-[#08090a] px-2.5 py-1.5 font-mono text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none sm:col-span-3"
        />
        <input
          type="text"
          placeholder="Target persona"
          value={newPersona}
          onChange={(e) => setNewPersona(e.target.value)}
          className="rounded border border-white/[0.08] bg-[#08090a] px-2.5 py-1.5 text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none sm:col-span-3"
        />
        <input
          type="number"
          min={15000}
          step={10000}
          value={newAcv}
          onChange={(e) => setNewAcv(Number(e.target.value) || defaultAcvUsd)}
          className="rounded border border-white/[0.08] bg-[#08090a] px-2.5 py-1.5 font-mono text-[12px] text-[#f7f8f8] focus:border-[#7170ff] focus:outline-none sm:col-span-2"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1 rounded border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-[12px] font-medium text-[#f7f8f8] hover:bg-[#222428] sm:col-span-1"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {/* Progress & Bulk Export Strip */}
      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0f1011] px-4 py-3">
          <div className="flex min-w-[220px] flex-1 items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-[#5e6ad2] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] text-[#8a8f98] tabular-nums">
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
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[12px] text-[#d0d6e0] hover:bg-[#222428] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-[#8a8f98]" />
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
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.02] px-2.5 py-1 text-[12px] text-[#d0d6e0] hover:bg-[#222428] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5 text-[#8a8f98]" />
              HubSpot Bulk JSON
            </button>
            <button
              type="button"
              disabled={runningBatch}
              onClick={() => onChangeRows([])}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] text-[#62666d] hover:text-[#ef4444] disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Queue Table */}
      <div className="overflow-x-auto rounded-lg border border-white/[0.07] bg-[#0f1011]">
        {rows.length === 0 ? (
          <div className="px-4 py-12 text-center text-[13px] text-[#62666d]">
            Queue is empty. Paste or upload a CSV above to prospect multiple target accounts.
          </div>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-white/[0.07] font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
                <th className="px-4 py-2.5">Account</th>
                <th className="px-4 py-2.5">Persona</th>
                <th className="px-4 py-2.5">ACV</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Critic Score</th>
                <th className="px-4 py-2.5">Annual ROI</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-[#f7f8f8]">{row.companyName}</div>
                    <div className="font-mono text-[10px] text-[#62666d]">
                      {row.companyUrl.replace(/^https?:\/\//, '')}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-[#d0d6e0]">{row.targetPersona}</td>
                  <td className="px-4 py-2.5 font-mono text-[#d0d6e0] tabular-nums">
                    {formatUsd(row.dealSizeAcvUsd)}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#d0d6e0]">
                      {row.status === 'running' ? (
                        <Loader2 className="h-3 w-3 animate-spin text-[#7170ff]" />
                      ) : (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            row.status === 'completed'
                              ? 'bg-[#10b981]'
                              : row.status === 'failed'
                                ? 'bg-[#ef4444]'
                                : 'bg-[#62666d]'
                          }`}
                        />
                      )}
                      {row.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">
                    {row.result ? (
                      <span className="text-[#f7f8f8]">
                        {row.result.finalCritique.totalScore}/100{' '}
                        <span className="text-[10px] text-[#62666d]">
                          ({row.result.scoreProgression.join('→')})
                        </span>
                      </span>
                    ) : (
                      <span className="text-[#62666d]">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#d0d6e0] tabular-nums">
                    {row.result
                      ? `${formatUsd(row.result.strategist.roi.annualSavingsUsd)}/yr`
                      : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      {row.result && (
                        <button
                          type="button"
                          onClick={() => onOpenDossier(row.result as RunResult)}
                          className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-[#f7f8f8] hover:bg-[#222428]"
                        >
                          Open
                          <ExternalLink className="h-3 w-3 text-[#7170ff]" />
                        </button>
                      )}
                      {!runningBatch && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeRows(rows.filter((r) => r.id !== row.id))
                          }
                          className="rounded p-1 text-[#62666d] hover:text-[#ef4444]"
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
