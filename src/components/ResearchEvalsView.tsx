'use client';

import { useState } from 'react';
import evalData from '@/data/eval-results.json';

interface EvalCaseRow {
  id: string;
  name: string;
  category: string;
  passed: boolean;
  status: string;
  initialScore: number | null;
  finalScore: number | null;
  scoreProgression?: number[];
  iterations: number;
  latencyMs: number;
  violationsCaught: number;
  notes: string;
}

interface AblationArm {
  id: string;
  label: string;
  shortLabel: string;
  evaluatedCases: number;
  groundingRatePct: number;
  hallucinationLeakagePct: number;
  meanQualityScore: number;
  convergenceRatePct: number;
  avgIterations: number;
  avgLatencyMs: number;
}

interface FailureModeRow {
  key: string;
  label: string;
  v1Incidence: number;
  finalLeakage: number;
  remediationRatePct: number;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: `All (${evalData.summary.totalCases})`,
  'flagship-preset': 'Presets',
  'custom-account': 'Custom',
  'adversarial-hallucination': 'Adversarial',
  'generic-fluff-trap': 'Fluff Traps',
  'missing-evidence': 'Missing Cite',
  'boundary-malformed': 'Boundary / SSRF',
  'v2-multi-agent': 'Multi-Agent',
};

function AblationBarChartSvg({ arms }: { arms: AblationArm[] }) {
  const metrics = [
    { key: 'groundingRatePct', label: 'Claim Grounding Rate (%)', color: '#2563EB' },
    { key: 'meanQualityScore', label: 'Mean Critic Quality Score (/100)', color: '#10b981' },
    { key: 'hallucinationLeakagePct', label: 'Hallucination Leakage (%)', color: '#ef4444' },
  ] as const;

  return (
    <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[13px] font-medium text-[#111318]">
            Reproducible 3-Arm Ablation Study ({arms[0]?.evaluatedCases ?? 22} Benchmark Tasks)
          </h3>
          <p className="mt-0.5 text-[11.5px] text-[#4B5563]">
            Executed via <code className="font-mono text-[#374151]">npm run eval</code> comparing identical Scout evidence registries across 3 actual code paths.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#4B5563]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#2563EB]" />
            Grounding %
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#10b981]" />
            Quality /100
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#ef4444]" />
            Hallucination Leakage %
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 820 250"
          className="block w-full min-w-[640px]"
          role="img"
          aria-label="3-Arm Ablation Comparison Bar Chart"
        >
          {[0, 25, 50, 75, 100].map((val) => {
            const y = 195 - (val / 100) * 165;
            return (
              <g key={val}>
                <line
                  x1="44"
                  y1={y}
                  x2="796"
                  y2={y}
                  stroke="#E5E3DC"
                  strokeWidth="1"
                />
                <text
                  x="36"
                  y={y + 3}
                  fill="#62666d"
                  fontSize="9.5"
                  fontFamily="monospace"
                  textAnchor="end"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {arms.map((arm, armIdx) => {
            const groupX = 88 + armIdx * 246;
            const barW = 46;
            const gap = 12;

            return (
              <g key={arm.id}>
                {metrics.map((m, mIdx) => {
                  const val = arm[m.key];
                  const barH = Math.max(2, (val / 100) * 165);
                  const bx = groupX + mIdx * (barW + gap);
                  const by = 195 - barH;
                  return (
                    <g key={m.key}>
                      <rect
                        x={bx}
                        y={by}
                        width={barW}
                        height={barH}
                        rx="3"
                        fill={m.color}
                        fillOpacity={armIdx === 2 && m.key !== 'hallucinationLeakagePct' ? 0.95 : 0.72}
                      />
                      <text
                        x={bx + barW / 2}
                        y={by - 6}
                        fill="#111318"
                        fontSize="10"
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        {m.key === 'meanQualityScore' ? `${val}` : `${val}%`}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={groupX + (barW * 3 + gap * 2) / 2}
                  y="218"
                  fill="#111318"
                  fontSize="11"
                  fontWeight="500"
                  fontFamily="Inter, system-ui, sans-serif"
                  textAnchor="middle"
                >
                  {arm.shortLabel}
                </text>
                <text
                  x={groupX + (barW * 3 + gap * 2) / 2}
                  y="234"
                  fill="#62666d"
                  fontSize="9.5"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {arm.avgIterations} avg iters · {arm.avgLatencyMs}ms
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 overflow-x-auto border-t border-[#ECEAE3] pt-3">
        <table className="w-full min-w-[640px] border-collapse text-left text-[12px]">
          <thead>
            <tr className="border-b border-[#E5E3DC] font-mono text-[10px] uppercase text-[#6B7280]">
              <th className="py-2 pr-3">Architecture Arm</th>
              <th className="py-2 pr-3">Grounding Rate</th>
              <th className="py-2 pr-3">Hallucination Leakage</th>
              <th className="py-2 pr-3">Mean Score</th>
              <th className="py-2 pr-3">Convergence</th>
              <th className="py-2 pr-3">Avg Iters</th>
              <th className="py-2">Avg Latency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] font-mono text-[11.5px] tabular-nums">
            {arms.map((a) => (
              <tr
                key={a.id}
                className={a.id === 'bounded-dag' ? 'bg-[#F3F1EA]' : 'hover:bg-white/[0.015]'}
              >
                <td className="py-2.5 pr-3 font-sans font-medium text-[#111318]">{a.label}</td>
                <td className="py-2.5 pr-3 text-[#374151]">{a.groundingRatePct}%</td>
                <td className="py-2.5 pr-3">
                  <span className="inline-flex items-center gap-1.5 text-[#374151]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        a.hallucinationLeakagePct === 0
                          ? 'bg-[#10b981]'
                          : a.hallucinationLeakagePct < 50
                            ? 'bg-[#f59e0b]'
                            : 'bg-[#ef4444]'
                      }`}
                    />
                    {a.hallucinationLeakagePct}%
                  </span>
                </td>
                <td className="py-2.5 pr-3 text-[#111318]">{a.meanQualityScore}/100</td>
                <td className="py-2.5 pr-3 text-[#374151]">{a.convergenceRatePct}%</td>
                <td className="py-2.5 pr-3 text-[#4B5563]">{a.avgIterations}</td>
                <td className="py-2.5 text-[#4B5563]">{a.avgLatencyMs}ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ResearchEvalsView() {
  const [filter, setFilter] = useState<string>('all');
  const cases = evalData.cases as EvalCaseRow[];
  const ablationStudy = (evalData.ablationStudy || []) as AblationArm[];
  const failureTaxonomy = (evalData.failureModeTaxonomy || []) as FailureModeRow[];

  const filtered =
    filter === 'all' ? cases : cases.filter((c) => c.category === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E3DC] bg-white p-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#111318]">
            Research Benchmarks &amp; Ablation Study
          </h2>
          <p className="mt-0.5 text-[12px] text-[#4B5563]">
            Reproducible outputs generated by{' '}
            <code className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-[#374151]">
              npm run eval
            </code>{' '}
            → <code className="font-mono text-[11px] text-[#374151]">src/data/eval-results.json</code> &amp;{' '}
            <code className="font-mono text-[11px] text-[#374151]">docs/EVALUATION_REPORT.md</code>
          </p>
        </div>
        <span className="rounded border border-[#E5E3DC] bg-[#F7F6F2] px-2.5 py-1 font-mono text-[11px] text-[#4B5563] tabular-nums">
          Generated {new Date(evalData.generatedAt).toLocaleString()}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-[#4B5563]">
            <span>Suite Pass Rate</span>
            <span className="h-2 w-2 rounded-full bg-[#10b981]" />
          </div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#111318] tabular-nums">
            {evalData.summary.passRatePct}%
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#6B7280] tabular-nums">
            {evalData.summary.passedCases}/{evalData.summary.totalCases} cases
          </div>
        </div>

        <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-[#4B5563]">
            <span>Hallucination Catch</span>
            <span className="h-2 w-2 rounded-full bg-[#10b981]" />
          </div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#111318] tabular-nums">
            {evalData.summary.hallucinationCatchRatePct}%
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#6B7280] tabular-nums">
            {evalData.summary.hallucinationCaughtCount}/{evalData.summary.hallucinationInjectedCount} adversarial traps
          </div>
        </div>

        <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
          <div className="text-[11px] text-[#4B5563]">Mean Quality Lift</div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#111318] tabular-nums">
            +{evalData.summary.avgScoreGain}
            <span className="ml-1 text-[12px] font-normal text-[#4B5563]">pts</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#6B7280]">V1 draft → V3 final</div>
        </div>

        <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
          <div className="text-[11px] text-[#4B5563]">Avg Convergence</div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#111318] tabular-nums">
            {evalData.summary.avgRetryConvergence}
            <span className="ml-1 text-[12px] font-normal text-[#4B5563]">iters</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#6B7280]">Bounded max 3 passes</div>
        </div>

        <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
          <div className="text-[11px] text-[#4B5563]">Avg Offline Latency</div>
          <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#111318] tabular-nums">
            {evalData.summary.avgLatencyMs}
            <span className="ml-1 text-[12px] font-normal text-[#4B5563]">ms</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-[#6B7280]">Local heuristic DAG</div>
        </div>
      </div>

      {ablationStudy.length > 0 && <AblationBarChartSvg arms={ablationStudy} />}

      {failureTaxonomy.length > 0 && (
        <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-medium text-[#111318]">
              Failure-Mode Taxonomy (V1 Unfiltered Drafts vs WarRoom V3 Final)
            </h3>
            <span className="font-mono text-[11px] text-[#6B7280]">
              Measured across 22 valid tasks
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#E5E3DC] font-mono text-[10px] uppercase text-[#6B7280]">
                  <th className="py-2 pr-3">Failure Category</th>
                  <th className="py-2 pr-3">V1 Detections</th>
                  <th className="py-2 pr-3">Final Leakage</th>
                  <th className="py-2">Remediation Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {failureTaxonomy.map((row) => (
                  <tr key={row.key} className="hover:bg-[#FAF9F6]">
                    <td className="py-2.5 pr-3 text-[#374151]">{row.label}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#f59e0b] tabular-nums">
                      {row.v1Incidence}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#10b981] tabular-nums">
                      {row.finalLeakage}
                    </td>
                    <td className="py-2.5 font-mono text-[#111318] tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-[#10b981]"
                            style={{ width: `${row.remediationRatePct}%` }}
                          />
                        </div>
                        <span>{row.remediationRatePct}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-[#E5E3DC] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13px] font-medium text-[#111318]">
            Per-Case Benchmark Audit ({evalData.summary.totalCases} Cases)
          </h3>
          <div className="flex flex-wrap gap-1">
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded border px-2.5 py-1 font-mono text-[10.5px] transition ${
                  filter === key
                    ? 'border-[#7170ff]/60 bg-[#2563EB]/15 text-white'
                    : 'border-[#ECEAE3] bg-[#F7F6F2] text-[#4B5563] hover:text-[#374151]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-[#E5E3DC] font-mono text-[10px] uppercase text-[#6B7280]">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Case</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">V1 → Final</th>
                <th className="py-2 pr-3">Iters</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Diagnostic Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#FAF9F6]">
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-[#4B5563]">{row.id}</td>
                  <td className="py-2.5 pr-3 font-medium text-[#111318]">{row.name}</td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded border border-[#ECEAE3] bg-[#F7F6F2] px-1.5 py-0.5 font-mono text-[10px] text-[#4B5563]">
                      {row.category}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] tabular-nums">
                    {row.initialScore !== null ? (
                      <span className="text-[#374151]">
                        {row.initialScore} → <strong className="text-[#111318]">{row.finalScore}</strong>
                      </span>
                    ) : (
                      <span className="text-[#6B7280]">N/A</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-[#4B5563] tabular-nums">
                    {row.iterations}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#374151]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          row.passed ? 'bg-[#10b981]' : 'bg-[#ef4444]'
                        }`}
                      />
                      {row.status}
                    </span>
                  </td>
                  <td className="py-2.5 font-mono text-[11px] text-[#4B5563]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
