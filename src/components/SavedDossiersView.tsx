'use client';

import { ArrowRight, ExternalLink, Scale, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatUsd } from '@/lib/agent/exporter';
import type { RunResult } from '@/lib/agent/types';

interface SavedDossiersViewProps {
  dossiers: RunResult[];
  onOpenDossier: (run: RunResult) => void;
  onDeleteDossier: (runId: string) => void;
  onClearAll: () => void;
}

export function SavedDossiersView({
  dossiers,
  onOpenDossier,
  onDeleteDossier,
  onClearAll,
}: SavedDossiersViewProps) {
  const [query, setQuery] = useState('');
  const [compareMode, setCompareMode] = useState(false);
  const [runAId, setRunAId] = useState(dossiers[1]?.runId || dossiers[0]?.runId || '');
  const [runBId, setRunBId] = useState(dossiers[0]?.runId || '');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return dossiers;
    return dossiers.filter(
      (r) =>
        r.input.companyName.toLowerCase().includes(q) ||
        r.scout.domain.toLowerCase().includes(q) ||
        r.input.targetPersona.toLowerCase().includes(q) ||
        r.traceId.toLowerCase().includes(q)
    );
  }, [dossiers, query]);

  const domainMemory = useMemo(() => {
    const map = new Map<string, { domain: string; count: number; lastScore: number; lastRunAt: string }>();
    for (const d of dossiers) {
      const existing = map.get(d.scout.domain);
      if (!existing) {
        map.set(d.scout.domain, {
          domain: d.scout.domain,
          count: 1,
          lastScore: d.finalCritique.totalScore,
          lastRunAt: d.createdAt,
        });
      } else {
        existing.count += 1;
      }
    }
    return Array.from(map.values());
  }, [dossiers]);

  const runA = dossiers.find((d) => d.runId === runAId) ?? dossiers[1] ?? dossiers[0];
  const runB = dossiers.find((d) => d.runId === runBId) ?? dossiers[0];

  return (
    <div className="space-y-6 pb-10">
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Archive Ledger · Local Account Memory
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Saved Dossiers &amp; Account Memory
            </h1>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#5A5852]">
              Persisted locally in your workspace across reloads · {dossiers.length} dossier(s) across {domainMemory.length} unique domain(s).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#85827A]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter account or trace..."
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] py-1.5 pl-8 pr-3 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
            </div>

            {dossiers.length >= 2 && (
              <button
                type="button"
                onClick={() => setCompareMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12.5px] font-medium transition ${
                  compareMode
                    ? 'border-[#B84A27] bg-[#FAF0EC] text-[#B84A27]'
                    : 'border-[#E5E0D5] bg-[#EAE6DC] text-[#171614] hover:bg-[#E1DCCF]'
                }`}
              >
                <Scale className="h-3.5 w-3.5 text-[#B84A27]" />
                A/B Compare
              </button>
            )}

            {dossiers.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E0D5] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-medium text-[#5A5852] transition hover:border-[#A62B2B]/35 hover:bg-[#FDF2F2] hover:text-[#A62B2B]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear History
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Inline A/B Compare Drawer */}
      {compareMode && runA && runB && (
        <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
          <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                Baseline Run A
              </label>
              <select
                value={runA.runId}
                onChange={(e) => setRunAId(e.target.value)}
                className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              >
                {dossiers.map((r) => (
                  <option key={r.runId} value={r.runId}>
                    {r.input.companyName} · {r.finalCritique.totalScore}/100 · {formatUsd(r.input.dealSizeAcvUsd)} ({r.traceId.slice(-6)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                Candidate Run B
              </label>
              <select
                value={runB.runId}
                onChange={(e) => setRunBId(e.target.value)}
                className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              >
                {dossiers.map((r) => (
                  <option key={r.runId} value={r.runId}>
                    {r.input.companyName} · {r.finalCritique.totalScore}/100 · {formatUsd(r.input.dealSizeAcvUsd)} ({r.traceId.slice(-6)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FFFFFF] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-3.5 font-mono text-[12px] tabular-nums">
              <div className="text-[10px] uppercase text-[#85827A]">Critic Score</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#171614]">
                <span>{runA.finalCritique.totalScore}</span>
                <ArrowRight className="h-3 w-3 text-[#B84A27]" />
                <span>{runB.finalCritique.totalScore}</span>
              </div>
            </div>
            <div className="p-3.5 font-mono text-[12px] tabular-nums">
              <div className="text-[10px] uppercase text-[#85827A]">Annual Value</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#2F6B4F]">
                <span>{formatUsd(runA.strategist.roi.annualSavingsUsd)}</span>
                <ArrowRight className="h-3 w-3 text-[#85827A]" />
                <span>{formatUsd(runB.strategist.roi.annualSavingsUsd)}</span>
              </div>
            </div>
            <div className="p-3.5 font-mono text-[12px] tabular-nums">
              <div className="text-[10px] uppercase text-[#85827A]">Iterations</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#171614]">
                <span>{runA.totalIterations}</span>
                <ArrowRight className="h-3 w-3 text-[#B84A27]" />
                <span>{runB.totalIterations}</span>
              </div>
            </div>
            <div className="p-3.5 font-mono text-[12px] tabular-nums">
              <div className="text-[10px] uppercase text-[#85827A]">Est. Cost</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#171614]">
                <span>${runA.metrics.totalCostUsd.toFixed(4)}</span>
                <ArrowRight className="h-3 w-3 text-[#B84A27]" />
                <span>${runB.metrics.totalCostUsd.toFixed(4)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Memory Strip */}
      {domainMemory.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] px-4 py-3">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
            Account Memory:
          </span>
          {domainMemory.map((m) => (
            <span
              key={m.domain}
              className="rounded border border-[#E5E0D5] bg-[#FFFFFF] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#171614] tabular-nums"
            >
              {m.domain} · {m.count} run{m.count > 1 ? 's' : ''} · {m.lastScore}/100
            </span>
          ))}
        </div>
      )}

      {/* Dossiers Table */}
      <div className="overflow-x-auto rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
        {filtered.length === 0 ? (
          <div className="px-4 py-14 text-center text-[13px] text-[#85827A]">
            No saved dossiers yet. Run an intelligence loop in Workspace or Batch Queue to persist account dossiers.
          </div>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                <th className="px-5 py-3 font-medium">Account &amp; Trace</th>
                <th className="px-4 py-3 font-medium">Persona</th>
                <th className="px-4 py-3 font-medium">Critic</th>
                <th className="px-4 py-3 font-medium">ROI</th>
                <th className="px-4 py-3 font-medium">Live HTML</th>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-5 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9DF]">
              {filtered.map((r) => (
                <tr key={r.runId} className="transition hover:bg-[#FCFBF8]">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-[#171614]">{r.input.companyName}</div>
                    <div className="font-mono text-[10.5px] text-[#85827A]">
                      {r.scout.domain} · {r.traceId}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#5A5852]">{r.input.targetPersona}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        r.converged
                          ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                          : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          r.converged ? 'bg-[#2F6B4F]' : 'bg-[#9A6700]'
                        }`}
                      />
                      {r.finalCritique.totalScore}/100
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-medium text-[#2F6B4F] tabular-nums">
                    {formatUsd(r.strategist.roi.annualSavingsUsd)}/yr
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#5A5852]">
                    {r.scout.liveFetch.reachable
                      ? `HTTP ${r.scout.liveFetch.httpStatus} (${r.scout.liveFetch.extractedQuotes.length}q)`
                      : r.scout.liveFetch.status}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#85827A] tabular-nums">
                    {new Date(r.createdAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDossier(r)}
                        className="inline-flex items-center gap-1 rounded border border-[#B84A27]/35 bg-[#FAF0EC] px-2.5 py-1 text-[11.5px] font-medium text-[#B84A27] transition hover:bg-[#B84A27] hover:text-[#FCFBF8]"
                      >
                        Open
                        <ExternalLink className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDossier(r.runId)}
                        className="rounded p-1.5 text-[#85827A] transition hover:bg-[#FDF2F2] hover:text-[#A62B2B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
