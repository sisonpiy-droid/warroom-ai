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
    <div className="space-y-5 pb-10">
      <div className="exec-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <h2 className="font-serif text-[26px] leading-tight text-[#111318]">
            Saved Dossiers &amp; Account Memory
          </h2>
          <p className="mt-1 text-[13px] text-[#6B7280]">
            Persisted locally in your workspace across reloads · {dossiers.length} dossier(s) across {domainMemory.length} unique domain(s).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#6B7280]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter account or trace..."
              className="rounded-lg border border-[#D5D2C8] bg-white py-1.5 pl-8 pr-3 text-[12.5px] text-[#111318] placeholder-[#9CA3AF] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>

          {dossiers.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition ${
                compareMode
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                  : 'border-[#E5E3DC] bg-[#F7F6F2] text-[#111318] hover:border-[#D5D2C8] hover:bg-[#ECEAE3]'
              }`}
            >
              <Scale className="h-3.5 w-3.5 text-[#2563EB]" />
              A/B Compare
            </button>
          )}

          {dossiers.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#6B7280] transition hover:border-[#DC2626]/30 hover:bg-[#FEF2F2] hover:text-[#DC2626]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear History
            </button>
          )}
        </div>
      </div>

      {/* Inline A/B Compare Drawer */}
      {compareMode && runA && runB && (
        <div className="exec-card rounded-xl p-5">
          <div className="mb-3.5 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Baseline Run A
              </label>
              <select
                value={runA.runId}
                onChange={(e) => setRunAId(e.target.value)}
                className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 font-mono text-[12px] text-[#111318] focus:border-[#2563EB] focus:outline-none"
              >
                {dossiers.map((r) => (
                  <option key={r.runId} value={r.runId}>
                    {r.input.companyName} · {r.finalCritique.totalScore}/100 · {formatUsd(r.input.dealSizeAcvUsd)} ({r.traceId.slice(-6)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Candidate Run B
              </label>
              <select
                value={runB.runId}
                onChange={(e) => setRunBId(e.target.value)}
                className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 font-mono text-[12px] text-[#111318] focus:border-[#2563EB] focus:outline-none"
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
            <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-3 font-mono text-[11.5px] tabular-nums">
              <div className="text-[10px] uppercase text-[#6B7280]">Critic Score</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#111318]">
                <span>{runA.finalCritique.totalScore}</span>
                <ArrowRight className="h-3 w-3 text-[#2563EB]" />
                <span>{runB.finalCritique.totalScore}</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-3 font-mono text-[11.5px] tabular-nums">
              <div className="text-[10px] uppercase text-[#6B7280]">Annual Value</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#059669]">
                <span>{formatUsd(runA.strategist.roi.annualSavingsUsd)}</span>
                <ArrowRight className="h-3 w-3 text-[#6B7280]" />
                <span>{formatUsd(runB.strategist.roi.annualSavingsUsd)}</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-3 font-mono text-[11.5px] tabular-nums">
              <div className="text-[10px] uppercase text-[#6B7280]">Iterations</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#111318]">
                <span>{runA.totalIterations}</span>
                <ArrowRight className="h-3 w-3 text-[#2563EB]" />
                <span>{runB.totalIterations}</span>
              </div>
            </div>
            <div className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F2] p-3 font-mono text-[11.5px] tabular-nums">
              <div className="text-[10px] uppercase text-[#6B7280]">Est. Cost</div>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#111318]">
                <span>${runA.metrics.totalCostUsd.toFixed(4)}</span>
                <ArrowRight className="h-3 w-3 text-[#2563EB]" />
                <span>${runB.metrics.totalCostUsd.toFixed(4)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Memory Pills */}
      {domainMemory.length > 0 && (
        <div className="exec-card flex flex-wrap items-center gap-2 rounded-xl px-4 py-3">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Account Memory:
          </span>
          {domainMemory.map((m) => (
            <span
              key={m.domain}
              className="rounded-full border border-[#E5E3DC] bg-[#F7F6F2] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#111318] tabular-nums"
            >
              {m.domain} · {m.count} run{m.count > 1 ? 's' : ''} · {m.lastScore}/100
            </span>
          ))}
        </div>
      )}

      {/* Dossiers Table */}
      <div className="exec-card overflow-x-auto rounded-xl">
        {filtered.length === 0 ? (
          <div className="px-4 py-14 text-center text-[13px] text-[#6B7280]">
            No saved dossiers yet. Run an intelligence loop in Workspace or Batch Queue to persist account dossiers.
          </div>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#E5E3DC] bg-[#F7F6F2] font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                <th className="px-4 py-3">Account &amp; Trace</th>
                <th className="px-4 py-3">Persona</th>
                <th className="px-4 py-3">Critic</th>
                <th className="px-4 py-3">ROI</th>
                <th className="px-4 py-3">Live HTML</th>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE3]">
              {filtered.map((r) => (
                <tr key={r.runId} className="transition hover:bg-[#F7F6F2]/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#111318]">{r.input.companyName}</div>
                    <div className="font-mono text-[10.5px] text-[#6B7280]">
                      {r.scout.domain} · {r.traceId}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#4B5563]">{r.input.targetPersona}</td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        r.converged
                          ? 'border-[#059669]/25 bg-[#ECFDF5] text-[#059669]'
                          : 'border-[#EA580C]/25 bg-[#FFF7ED] text-[#EA580C]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          r.converged ? 'bg-[#059669]' : 'bg-[#EA580C]'
                        }`}
                      />
                      {r.finalCritique.totalScore}/100
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-medium text-[#059669] tabular-nums">
                    {formatUsd(r.strategist.roi.annualSavingsUsd)}/yr
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#4B5563]">
                    {r.scout.liveFetch.reachable
                      ? `HTTP ${r.scout.liveFetch.httpStatus} (${r.scout.liveFetch.extractedQuotes.length}q)`
                      : r.scout.liveFetch.status}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#6B7280] tabular-nums">
                    {new Date(r.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenDossier(r)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/25 bg-[#EFF6FF] px-2.5 py-1 text-[11.5px] font-medium text-[#2563EB] transition hover:bg-[#2563EB] hover:text-white"
                      >
                        Open
                        <ExternalLink className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDossier(r.runId)}
                        className="rounded-lg p-1.5 text-[#6B7280] transition hover:bg-[#FEF2F2] hover:text-[#DC2626]"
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
