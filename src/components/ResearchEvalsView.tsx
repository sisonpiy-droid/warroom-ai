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
    { key: 'groundingRatePct', label: 'Claim Grounding Rate (%)', color: '#B84A27' },
    { key: 'meanQualityScore', label: 'Mean Critic Quality Score (/100)', color: '#2F6B4F' },
    { key: 'hallucinationLeakagePct', label: 'Hallucination Leakage (%)', color: '#A62B2B' },
  ] as const;

  return (
    <div className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
            Exhibit 01 · Comparative Ablation
          </div>
          <h3 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
            Reproducible 3-Arm Ablation Study ({arms[0]?.evaluatedCases ?? 22} Benchmark Tasks)
          </h3>
          <p className="mt-0.5 text-[12.5px] text-[#5A5852]">
            Executed via <code className="font-mono text-[#171614]">npm run eval</code> comparing identical Scout evidence registries across 3 actual code paths.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#5A5852]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#B84A27]" />
            Grounding %
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#2F6B4F]" />
            Quality /100
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#A62B2B]" />
            Hallucination Leakage %
          </span>
        </div>
      </div>

      <div className="overflow-x-auto px-5 py-4">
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
                  stroke="#E5E0D5"
                  strokeWidth="1"
                />
                <text
                  x="36"
                  y={y + 3}
                  fill="#85827A"
                  fontSize="9.5"
                  fontFamily="var(--font-ibm-plex-mono), monospace"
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
                        rx="2"
                        fill={m.color}
                        fillOpacity={armIdx === 2 && m.key !== 'hallucinationLeakagePct' ? 0.95 : 0.72}
                      />
                      <text
                        x={bx + barW / 2}
                        y={by - 6}
                        fill="#171614"
                        fontSize="10"
                        fontFamily="var(--font-ibm-plex-mono), monospace"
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
                  fill="#171614"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="var(--font-source-sans), sans-serif"
                  textAnchor="middle"
                >
                  {arm.shortLabel}
                </text>
                <text
                  x={groupX + (barW * 3 + gap * 2) / 2}
                  y="234"
                  fill="#85827A"
                  fontSize="9.5"
                  fontFamily="var(--font-ibm-plex-mono), monospace"
                  textAnchor="middle"
                >
                  {arm.avgIterations} avg iters · {arm.avgLatencyMs}ms
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="overflow-x-auto border-t border-[#E5E0D5]">
        <table className="w-full min-w-[640px] border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
              <th className="px-5 py-2.5 font-medium">Architecture Arm</th>
              <th className="px-3 py-2.5 font-medium">Grounding Rate</th>
              <th className="px-3 py-2.5 font-medium">Hallucination Leakage</th>
              <th className="px-3 py-2.5 font-medium">Mean Score</th>
              <th className="px-3 py-2.5 font-medium">Convergence</th>
              <th className="px-3 py-2.5 font-medium">Avg Iters</th>
              <th className="px-5 py-2.5 font-medium">Avg Latency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE9DF] font-mono text-[11.5px] tabular-nums">
            {arms.map((a) => (
              <tr
                key={a.id}
                className={a.id === 'bounded-dag' ? 'bg-[#FAF0EC]/55' : 'hover:bg-[#FCFBF8]'}
              >
                <td className="px-5 py-2.5 font-sans font-medium text-[#171614]">{a.label}</td>
                <td className="px-3 py-2.5 text-[#171614]">{a.groundingRatePct}%</td>
                <td className="px-3 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[#171614]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        a.hallucinationLeakagePct === 0
                          ? 'bg-[#2F6B4F]'
                          : a.hallucinationLeakagePct < 50
                            ? 'bg-[#9A6700]'
                            : 'bg-[#A62B2B]'
                      }`}
                    />
                    {a.hallucinationLeakagePct}%
                  </span>
                </td>
                <td className="px-3 py-2.5 font-semibold text-[#171614]">{a.meanQualityScore}/100</td>
                <td className="px-3 py-2.5 text-[#171614]">{a.convergenceRatePct}%</td>
                <td className="px-3 py-2.5 text-[#5A5852]">{a.avgIterations}</td>
                <td className="px-5 py-2.5 text-[#5A5852]">{a.avgLatencyMs}ms</td>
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
    <div className="space-y-6 pb-10">
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Empirical Verification · Reproducible Harness
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Research Benchmarks &amp; Ablation Study
            </h1>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#5A5852]">
              Reproducible outputs generated by{' '}
              <code className="rounded bg-[#EAE6DC] px-1.5 py-0.5 font-mono text-[12px] text-[#171614]">
                npm run eval
              </code>{' '}
              → <code className="font-mono text-[12px] text-[#171614]">src/data/eval-results.json</code> &amp;{' '}
              <code className="font-mono text-[12px] text-[#171614]">docs/EVALUATION_REPORT.md</code>
            </p>
          </div>
          <span className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-2.5 py-1 font-mono text-[11px] text-[#5A5852] tabular-nums">
            Generated {new Date(evalData.generatedAt).toLocaleString()}
          </span>
        </div>

        {/* Hairline 5-Column Benchmark Register */}
        <div className="mt-5 grid grid-cols-2 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FCFBF8] lg:grid-cols-5 lg:divide-x lg:divide-y-0">
          <div className="p-4">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
              <span>Suite Pass Rate</span>
              <span className="h-2 w-2 rounded-full bg-[#2F6B4F]" />
            </div>
            <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#171614] tabular-nums">
              {evalData.summary.passRatePct}%
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#85827A] tabular-nums">
              {evalData.summary.passedCases}/{evalData.summary.totalCases} cases
            </div>
          </div>

          <div className="p-4">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
              <span>Hallucination Catch</span>
              <span className="h-2 w-2 rounded-full bg-[#2F6B4F]" />
            </div>
            <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#2F6B4F] tabular-nums">
              {evalData.summary.hallucinationCatchRatePct}%
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#85827A] tabular-nums">
              {evalData.summary.hallucinationCaughtCount}/{evalData.summary.hallucinationInjectedCount} adversarial traps
            </div>
          </div>

          <div className="p-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">Mean Quality Lift</div>
            <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#B84A27] tabular-nums">
              +{evalData.summary.avgScoreGain}
              <span className="ml-1 text-[12px] font-normal text-[#85827A]">pts</span>
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#85827A]">V1 draft → V3 final</div>
          </div>

          <div className="p-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">Avg Convergence</div>
            <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#171614] tabular-nums">
              {evalData.summary.avgRetryConvergence}
              <span className="ml-1 text-[12px] font-normal text-[#85827A]">iters</span>
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#85827A]">Bounded max 3 passes</div>
          </div>

          <div className="p-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">Avg Offline Latency</div>
            <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#171614] tabular-nums">
              {evalData.summary.avgLatencyMs}
              <span className="ml-1 text-[12px] font-normal text-[#85827A]">ms</span>
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#85827A]">Local heuristic DAG</div>
          </div>
        </div>
      </header>

      {ablationStudy.length > 0 && <AblationBarChartSvg arms={ablationStudy} />}

      {failureTaxonomy.length > 0 && (
        <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                Exhibit 02 · Guardrail Taxonomy
              </div>
              <h3 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                Failure-Mode Taxonomy (V1 Unfiltered vs WarRoom V3 Final)
              </h3>
            </div>
            <span className="font-mono text-[11px] text-[#85827A]">
              Measured across 22 valid tasks
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                  <th className="px-5 py-2.5 font-medium">Failure Category</th>
                  <th className="px-3 py-2.5 font-medium">V1 Detections</th>
                  <th className="px-3 py-2.5 font-medium">Final Leakage</th>
                  <th className="px-5 py-2.5 font-medium">Remediation Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE9DF]">
                {failureTaxonomy.map((row) => (
                  <tr key={row.key} className="hover:bg-[#FCFBF8]">
                    <td className="px-5 py-2.5 font-medium text-[#171614]">{row.label}</td>
                    <td className="px-3 py-2.5 font-mono text-[#9A6700] tabular-nums">
                      {row.v1Incidence}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[#2F6B4F] tabular-nums">
                      {row.finalLeakage}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-[#171614] tabular-nums">
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#EAE6DC]">
                          <div
                            className="h-full rounded-full bg-[#2F6B4F]"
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
        </section>
      )}

      <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
              Exhibit 03 · Case Ledger
            </div>
            <h3 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
              Per-Case Benchmark Audit ({evalData.summary.totalCases} Cases)
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded border px-2.5 py-1 font-mono text-[10.5px] transition ${
                  filter === key
                    ? 'border-[#B84A27] bg-[#FAF0EC] font-medium text-[#B84A27]'
                    : 'border-[#E5E0D5] bg-[#FFFFFF] text-[#5A5852] hover:border-[#CFC8B8] hover:text-[#171614]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10px] uppercase tracking-[0.08em] text-[#85827A]">
                <th className="px-5 py-2.5 font-medium">ID</th>
                <th className="px-3 py-2.5 font-medium">Case</th>
                <th className="px-3 py-2.5 font-medium">Category</th>
                <th className="px-3 py-2.5 font-medium">V1 → Final</th>
                <th className="px-3 py-2.5 font-medium">Iters</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 font-medium">Diagnostic Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE9DF]">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#FCFBF8]">
                  <td className="px-5 py-2.5 font-mono text-[11px] text-[#85827A]">{row.id}</td>
                  <td className="px-3 py-2.5 font-medium text-[#171614]">{row.name}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded border border-[#E5E0D5] bg-[#F5F3EC] px-1.5 py-0.5 font-mono text-[10px] text-[#5A5852]">
                      {row.category}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11.5px] tabular-nums">
                    {row.initialScore !== null ? (
                      <span className="text-[#5A5852]">
                        {row.initialScore} → <strong className="font-semibold text-[#171614]">{row.finalScore}</strong>
                      </span>
                    ) : (
                      <span className="text-[#85827A]">N/A</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11.5px] text-[#5A5852] tabular-nums">
                    {row.iterations}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-[#171614]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          row.passed ? 'bg-[#2F6B4F]' : 'bg-[#A62B2B]'
                        }`}
                      />
                      {row.status}
                    </span>
                  </td>
                  <td className="px-5 py-2.5 font-mono text-[11px] text-[#5A5852]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
