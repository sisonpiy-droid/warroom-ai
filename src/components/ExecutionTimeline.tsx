'use client';

import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  Cpu,
  FileOutput,
  FileText,
  RefreshCw,
  Search,
  ShieldAlert,
  Target,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AgentName, RunResult, TraceEvent } from '@/lib/agent/types';

interface ExecutionTimelineProps {
  result: RunResult;
}

const AGENT_STYLES: Record<
  AgentName,
  { badge: string; dot: string; icon: typeof Cpu }
> = {
  Orchestrator: {
    badge: 'border-slate-600/60 bg-slate-800/80 text-slate-200',
    dot: 'bg-slate-400',
    icon: Cpu,
  },
  Scout: {
    badge: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
    dot: 'bg-cyan-400',
    icon: Search,
  },
  Strategist: {
    badge: 'border-violet-500/40 bg-violet-500/10 text-violet-300',
    dot: 'bg-violet-400',
    icon: Target,
  },
  Quantifier: {
    badge: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
    icon: Calculator,
  },
  Writer: {
    badge: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    dot: 'bg-sky-400',
    icon: FileText,
  },
  Critic: {
    badge: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    dot: 'bg-rose-400',
    icon: ShieldAlert,
  },
  Exporter: {
    badge: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
    icon: FileOutput,
  },
};

function ScoreGauge({
  score,
  threshold,
  passed,
}: {
  score: number;
  threshold: number;
  passed: boolean;
}) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;
  const strokeColor = passed
    ? '#34d399'
    : score >= 70
      ? '#fbbf24'
      : '#fb7185';

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 84 84">
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke="#1e293b"
          strokeWidth="6"
        />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-xl font-bold text-white">{score}</span>
        <span className="font-mono text-[9px] text-slate-400">
          GATE {threshold}
        </span>
      </div>
    </div>
  );
}

export function ExecutionTimeline({ result }: ExecutionTimelineProps) {
  const [visibleSteps, setVisibleSteps] = useState(result.trace.length);

  useEffect(() => {
    setVisibleSteps(1);
    const interval = setInterval(() => {
      setVisibleSteps((prev) => {
        if (prev >= result.trace.length) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 95);
    return () => clearInterval(interval);
  }, [result.runId, result.trace.length]);

  const statusBadge = (ev: TraceEvent) => {
    if (ev.status === 'retry') {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
          <RefreshCw className="h-2.5 w-2.5" />
          RETRY LOOP
        </span>
      );
    }
    if (ev.status === 'warning') {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300">
          <AlertTriangle className="h-2.5 w-2.5" />
          GUARDRAIL
        </span>
      );
    }
    if (ev.status === 'fallback') {
      return (
        <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
          FALLBACK
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
        <CheckCircle2 className="h-2.5 w-2.5" />
        OK
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Score Progression & Telemetry Card */}
      <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                Critic Convergence
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  result.converged
                    ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                {result.converged ? 'CONVERGED' : 'MAX BOUND HIT'}
              </span>
            </div>

            {/* V1 -> V2 -> V3 Score Progression */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {result.scoreProgression.map((sc, idx) => {
                const passed = sc >= result.input.criticThreshold && result.iterations[idx]?.critique.passed;
                return (
                  <div key={idx} className="flex items-center gap-1.5">
                    <div
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
                        passed
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      V{idx + 1}: {sc}
                    </div>
                    {idx < result.scoreProgression.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="rounded border border-slate-800 bg-[#070B14] px-2.5 py-1.5">
                <span className="text-slate-500">GAIN </span>
                <span className="font-semibold text-emerald-300">
                  +{result.metrics.scoreGain} pts
                </span>
              </div>
              <div className="rounded border border-slate-800 bg-[#070B14] px-2.5 py-1.5">
                <span className="text-slate-500">LATENCY </span>
                <span className="font-semibold text-cyan-300">
                  {result.metrics.totalLatencyMs}ms
                </span>
              </div>
              <div className="rounded border border-slate-800 bg-[#070B14] px-2.5 py-1.5">
                <span className="text-slate-500">FLUFF CUT </span>
                <span className="font-semibold text-amber-300">
                  {result.metrics.buzzwordsEliminated}
                </span>
              </div>
              <div className="rounded border border-slate-800 bg-[#070B14] px-2.5 py-1.5">
                <span className="text-slate-500">HALLUC. BLOCKED </span>
                <span className="font-semibold text-rose-300">
                  {result.metrics.hallucinationsBlocked}
                </span>
              </div>
            </div>
          </div>

          <ScoreGauge
            score={result.finalCritique.totalScore}
            threshold={result.input.criticThreshold}
            passed={result.converged}
          />
        </div>

        {result.fallbackReason && (
          <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-2 font-mono text-[11px] text-amber-200">
            {result.fallbackReason}
          </div>
        )}
      </div>

      {/* Step-by-Step Agent Trace Timeline */}
      <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Agent Loop Trace Timeline
          </h3>
          <span className="font-mono text-[10px] text-slate-500">
            RUN {result.runId}
          </span>
        </div>

        <ol className="relative space-y-3 border-l border-slate-800 pl-4">
          {result.trace.slice(0, visibleSteps).map((ev) => {
            const style = AGENT_STYLES[ev.agent];
            const Icon = style.icon;
            return (
              <li
                key={ev.id}
                className="animate-step relative rounded-lg border border-slate-800/90 bg-[#070B14]/85 p-3"
              >
                <span
                  className={`absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-[#0F172A] ${style.dot}`}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${style.badge}`}
                    >
                      <Icon className="h-3 w-3" />
                      {ev.agent}
                    </span>
                    {statusBadge(ev)}
                  </div>

                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                    <Clock className="h-2.5 w-2.5" />
                    {ev.latencyMs}ms · ${ev.costUsd.toFixed(5)}
                  </span>
                </div>

                <p className="mt-1.5 text-xs font-semibold text-slate-100">
                  {ev.action}
                </p>
                <p className="mt-1 font-mono text-[11px] leading-relaxed text-slate-400">
                  {ev.detail}
                </p>

                {ev.evidenceIds && ev.evidenceIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {ev.evidenceIds.map((id) => (
                      <span
                        key={id}
                        className="rounded border border-cyan-500/30 bg-cyan-950/40 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300"
                      >
                        [{id}]
                      </span>
                    ))}
                  </div>
                )}

                {ev.toolCalls && ev.toolCalls.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-slate-800/80 pt-2">
                    {ev.toolCalls.map((tc, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]"
                      >
                        <span className="text-cyan-400">
                          fn:{tc.tool}
                          <span className="text-slate-500">({tc.input.slice(0, 32)})</span>
                        </span>
                        <span
                          className={
                            tc.status === 'ok'
                              ? 'text-emerald-400'
                              : tc.status === 'blocked'
                                ? 'text-rose-400'
                                : 'text-amber-400'
                          }
                        >
                          {tc.status.toUpperCase()} · {tc.latencyMs}ms
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
