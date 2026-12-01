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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#f7f8f8]">
            Saved Dossiers &amp; Account Memory
          </h2>
          <p className="mt-0.5 text-[12px] text-[#8a8f98]">
            Persisted locally in your workspace across reloads · {dossiers.length} dossier(s) across {domainMemory.length} unique domain(s).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#62666d]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter account or trace..."
              className="rounded-md border border-white/[0.08] bg-[#08090a] py-1.5 pl-8 pr-3 text-[12px] text-[#f7f8f8] placeholder-[#62666d] focus:border-[#7170ff] focus:outline-none"
            />
          </div>

          {dossiers.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12px] font-medium transition ${
                compareMode
                  ? 'border-[#7170ff] bg-[#5e6ad2]/20 text-[#f7f8f8]'
                  : 'border-white/[0.08] bg-white/[0.02] text-[#d0d6e0] hover:bg-[#222428]'
              }`}
            >
              <Scale className="h-3.5 w-3.5 text-[#7170ff]" />
              A/B Compare
            </button>
          )}

          {dossiers.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.07] px-2.5 py-1.5 text-[12px] text-[#8a8f98] hover:text-[#ef4444]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear History
            </button>
          )}
        </div>
      </div>

      {/* Inline A/B Compare Drawer */}
      {compareMode && runA && runB && (
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
          <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-[#8a8f98]">
                Baseline Run A
              </label>
              <select
                value={runA.runId}
                onChange={(e) => setRunAId(e.target.value)}
                className="w-full rounded border border-white/[0.08] bg-[#08090a] px-2.5 py-1.5 font-mono text-[12px] text-[#f7f8f8]"
              >
                {dossiers.map((r) => (
                  <option key={r.runId} value={r.runId}>
                    {r.input.companyName} · {r.finalCritique.totalScore}/100 · {formatUsd(r.input.dealSizeAcvUsd)} ({r.traceId.slice(-6)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-[#8a8f98]">
                Candidate Run B
              </label>
              <select
                value={runB.runId}
                onChange={(e) => setRunBId(e.target.value)}
                className="w-full rounded border border-white/[0.08] bg-[#08090a] px-2.5 py-1.5 font-mono text-[12px] text-[#f7f8f8]"
              >
                {dossiers.map((r) => (
                  <option key={r.runId} value={r.runId}>
                    {r.input.companyName} · {r.finalCritique.totalScore}/100 · {formatUsd(r.input.dealSizeAcvUsd)} ({r.traceId.slice(-6)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded border border-white/[0.05] bg-[#08090a] p-3 font-mono text-[11px] tabular-nums">
              <div className="text-[#62666d]">Critic Score</div>
              <div className="mt-1 flex items-center gap-1.5 text-[#f7f8f8]">
                <span>{runA.finalCritique.totalScore}</span>
                <ArrowRight className="h-3 w-3 text-[#62666d]" />
                <span>{runB.finalCritique.totalScore}</span>
              </div>
            </div>
            <div className="rounded border border-white/[0.05] bg-[#08090a] p-3 font-mono text-[11px] tabular-nums">
              <div className="text-[#62666d]">Annual Value</div>
              <div className="mt-1 flex items-center gap-1.5 text-[#f7f8f8]">
                <span>{formatUsd(runA.strategist.roi.annualSavingsUsd)}</span>
                <ArrowRight className="h-3 w-3 text-[#62666d]" />
                <span>{formatUsd(runB.strategist.roi.annualSavingsUsd)}</span>
              </div>
            </div>
            <div className="rounded border border-white/[0.05] bg-[#08090a] p-3 font-mono text-[11px] tabular-nums">
              <div className="text-[#62666d]">Iterations</div>
              <div className="mt-1 flex items-center gap-1.5 text-[#f7f8f8]">
                <span>{runA.totalIterations}</span>
                <ArrowRight className="h-3 w-3 text-[#62666d]" />
                <span>{runB.totalIterations}</span>
              </div>
            </div>
            <div className="rounded border border-white/[0.05] bg-[#08090a] p-3 font-mono text-[11px] tabular-nums">
              <div className="text-[#62666d]">Est. Cost</div>
              <div className="mt-1 flex items-center gap-1.5 text-[#f7f8f8]">
                <span>${runA.metrics.totalCostUsd.toFixed(4)}</span>
                <ArrowRight className="h-3 w-3 text-[#62666d]" />
                <span>${runB.metrics.totalCostUsd.toFixed(4)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Memory Pills */}
      {domainMemory.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.07] bg-[#0f1011] px-4 py-2.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
            Account Memory:
          </span>
          {domainMemory.map((m) => (
            <span
              key={m.domain}
              className="rounded border border-white/[0.07] bg-[#08090a] px-2 py-0.5 font-mono text-[11px] text-[#d0d6e0] tabular-nums"
            >
              {m.domain} · {m.count} run{m.count > 1 ? 's' : ''} · {m.lastScore}/100
            </span>
          ))}
        </div>
      )}

      {/* Dossiers Table */}
      <div className="overflow-x-auto rounded-lg border border-white/[0.07] bg-[#0f1011]">
        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center text-[13px] text-[#62666d]">
            No saved dossiers yet. Run an intelligence loop in Workspace or Batch Queue to persist account dossiers.
          </div>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-white/[0.07] font-mono text-[10px] uppercase tracking-wider text-[#62666d]">
                <th className="px-4 py-2.5">Account &amp; Trace</th>
                <th className="px-4 py-2.5">Persona</th>
                <th className="px-4 py-2.5">Critic</th>
                <th className="px-4 py-2.5">ROI</th>
                <th className="px-4 py-2.5">Live HTML</th>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filtered.map((r) => (
                <tr key={r.runId} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-[#f7f8f8]">{r.input.companyName}</div>
                    <div className="font-mono text-[10px] text-[#62666d]">
                      {r.scout.domain} · {r.traceId}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-[#d0d6e0]">{r.input.targetPersona}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1.5 text-[#f7f8f8]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          r.converged ? 'bg-[#10b981]' : 'bg-[#f59e0b]'
                        }`}
                      />
                      {r.finalCritique.totalScore}/100
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#d0d6e0] tabular-nums">
                    {formatUsd(r.strategist.roi.annualSavingsUsd)}/yr
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#8a8f98]">
                    {r.scout.liveFetch.reachable
                      ? `HTTP ${r.scout.liveFetch.httpStatus} (${r.scout.liveFetch.extractedQuotes.length}q)`
                      : r.scout.liveFetch.status}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#62666d] tabular-nums">
                    {new Date(r.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDossier(r)}
                        className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#f7f8f8] hover:bg-[#222428]"
                      >
                        Open
                        <ExternalLink className="h-3 w-3 text-[#7170ff]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDossier(r.runId)}
                        className="rounded p-1 text-[#62666d] hover:text-[#ef4444]"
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
