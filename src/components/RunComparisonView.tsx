'use client';

import { ArrowRight, GitCompare, Scale, TrendingUp } from 'lucide-react';
import { formatUsd } from '@/lib/agent/exporter';
import type { RunResult } from '@/lib/agent/types';

interface RunComparisonViewProps {
  history: RunResult[];
  runAId: string;
  runBId: string;
  onSelectRunA: (id: string) => void;
  onSelectRunB: (id: string) => void;
}

export function RunComparisonView({
  history,
  runAId,
  runBId,
  onSelectRunA,
  onSelectRunB,
}: RunComparisonViewProps) {
  if (history.length < 2) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#070B14] p-6 text-center">
        <Scale className="mx-auto mb-2 h-6 w-6 text-cyan-400" />
        <h3 className="text-sm font-semibold text-white">
          A/B Run Comparison Needs 2+ Session Runs
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
          Launch a second preset, raise the Critic Gate to 92+, change Deal Size ACV, or toggle{' '}
          <code className="text-rose-300">Red-Team Inject [E99]</code> to compare two runs side by
          side.
        </p>
      </div>
    );
  }

  const runA = history.find((r) => r.runId === runAId) ?? history[1] ?? history[0];
  const runB = history.find((r) => r.runId === runBId) ?? history[0];

  const rows: Array<{
    label: string;
    aVal: string;
    bVal: string;
    delta: string;
    highlight?: 'positive' | 'neutral';
  }> = [
    {
      label: 'Target Account',
      aVal: runA.input.companyName,
      bVal: runB.input.companyName,
      delta: runA.input.domain === runB.input.domain ? 'Same Account' : 'Cross-Account',
    },
    {
      label: 'Critic Gate / Max Retries',
      aVal: `>=${runA.input.criticThreshold} (max ${runA.input.maxRetries})`,
      bVal: `>=${runB.input.criticThreshold} (max ${runB.input.maxRetries})`,
      delta: `${runB.input.criticThreshold - runA.input.criticThreshold >= 0 ? '+' : ''}${
        runB.input.criticThreshold - runA.input.criticThreshold
      } gate`,
    },
    {
      label: 'Score Progression',
      aVal: `${runA.scoreProgression.join(' → ')} (${runA.totalIterations} iters)`,
      bVal: `${runB.scoreProgression.join(' → ')} (${runB.totalIterations} iters)`,
      delta: `${runB.finalCritique.totalScore - runA.finalCritique.totalScore >= 0 ? '+' : ''}${
        runB.finalCritique.totalScore - runA.finalCritique.totalScore
      } pts final`,
      highlight: 'positive',
    },
    {
      label: 'Deal ACV -> Annual Savings',
      aVal: `${formatUsd(runA.strategist.roi.dealSizeAcvUsd)} → ${formatUsd(runA.strategist.roi.annualSavingsUsd)}/yr`,
      bVal: `${formatUsd(runB.strategist.roi.dealSizeAcvUsd)} → ${formatUsd(runB.strategist.roi.annualSavingsUsd)}/yr`,
      delta: `${formatUsd(Math.abs(runB.strategist.roi.annualSavingsUsd - runA.strategist.roi.annualSavingsUsd))} diff`,
      highlight: 'positive',
    },
    {
      label: 'Payback & Monthly Inaction',
      aVal: `${runA.strategist.roi.paybackMonths}mo · ${formatUsd(runA.strategist.roi.monthlyCostOfInactionUsd)}/mo`,
      bVal: `${runB.strategist.roi.paybackMonths}mo · ${formatUsd(runB.strategist.roi.monthlyCostOfInactionUsd)}/mo`,
      delta: `${(runB.strategist.roi.paybackMonths - runA.strategist.roi.paybackMonths).toFixed(1)}mo`,
    },
    {
      label: 'V1 Quarantined -> Final Verified',
      aVal: `${runA.metrics.claimsQuarantinedV1} quar. → ${runA.metrics.claimsVerifiedFinal}/${runA.metrics.claimsAudited} verified`,
      bVal: `${runB.metrics.claimsQuarantinedV1} quar. → ${runB.metrics.claimsVerifiedFinal}/${runB.metrics.claimsAudited} verified`,
      delta: `${runB.metrics.hallucinationsBlocked} hallucinations blocked`,
    },
    {
      label: 'Tokens & Est. Cost',
      aVal: `${(runA.metrics.totalTokensIn + runA.metrics.totalTokensOut).toLocaleString()} tok · $${runA.metrics.totalCostUsd.toFixed(4)}`,
      bVal: `${(runB.metrics.totalTokensIn + runB.metrics.totalTokensOut).toLocaleString()} tok · $${runB.metrics.totalCostUsd.toFixed(4)}`,
      delta: `${runB.metrics.totalLatencyMs}ms vs ${runA.metrics.totalLatencyMs}ms`,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Run Selectors */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-cyan-500/30 bg-[#070B14] p-3">
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-cyan-400">
            Baseline Run A
          </label>
          <select
            value={runA.runId}
            onChange={(e) => onSelectRunA(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
          >
            {history.map((r, idx) => (
              <option key={r.runId} value={r.runId}>
                #{history.length - idx} · {r.input.companyName} (Gate {r.input.criticThreshold} · Final{' '}
                {r.finalCritique.totalScore}/100 · {formatUsd(r.input.dealSizeAcvUsd)})
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-violet-500/30 bg-[#070B14] p-3">
          <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-violet-400">
            Candidate Run B
          </label>
          <select
            value={runB.runId}
            onChange={(e) => onSelectRunB(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-white focus:border-violet-400 focus:outline-none"
          >
            {history.map((r, idx) => (
              <option key={r.runId} value={r.runId}>
                #{history.length - idx} · {r.input.companyName} (Gate {r.input.criticThreshold} · Final{' '}
                {r.finalCritique.totalScore}/100 · {formatUsd(r.input.dealSizeAcvUsd)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#070B14]">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              <th className="px-4 py-2.5">Dimension</th>
              <th className="px-4 py-2.5 text-cyan-300">Run A ({runA.runId.slice(-5)})</th>
              <th className="px-4 py-2.5 text-violet-300">Run B ({runB.runId.slice(-5)})</th>
              <th className="px-4 py-2.5 text-emerald-300">Delta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rows.map((row) => (
              <tr key={row.label} className="hover:bg-slate-900/40">
                <td className="px-4 py-2.5 font-medium text-slate-300">{row.label}</td>
                <td className="px-4 py-2.5 font-mono text-slate-100">{row.aVal}</td>
                <td className="px-4 py-2.5 font-mono text-slate-100">{row.bVal}</td>
                <td className="px-4 py-2.5 font-mono text-emerald-300">{row.delta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 5-Dimension Rubric Side-by-Side */}
      <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4">
        <div className="mb-3 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-white">
          <GitCompare className="h-4 w-4 text-cyan-400" />
          Final 5-Dimension Critic Rubric Comparison
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {runA.finalCritique.dimensions.map((dimA) => {
            const dimB = runB.finalCritique.dimensions.find((d) => d.key === dimA.key);
            const diff = (dimB?.score ?? 0) - dimA.score;
            return (
              <div
                key={dimA.key}
                className="rounded-lg border border-slate-800 bg-[#0F172A] p-3"
              >
                <div className="text-[11px] font-medium text-slate-300">{dimA.name}</div>
                <div className="mt-2 flex items-center gap-1.5 font-mono text-xs">
                  <span className="text-cyan-300">{dimA.score}</span>
                  <ArrowRight className="h-3 w-3 text-slate-500" />
                  <span className="font-bold text-violet-300">{dimB?.score ?? 0}</span>
                  <span className="text-[10px] text-slate-500">/{dimA.maxScore}</span>
                </div>
                <div className="mt-1 flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                  <TrendingUp className="h-3 w-3" />
                  {diff === 0 ? 'Parity' : `${diff > 0 ? '+' : ''}${diff} pts`}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
