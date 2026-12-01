'use client';

import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  DollarSign,
  FastForward,
  Layers,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { DagNodeId, NodeTelemetry, RunResult } from '@/lib/agent/types';

interface LiveDagCanvasProps {
  result: RunResult;
  onInspectNode?: (nodeId: DagNodeId) => void;
}

const PLAYBACK_STAGES: Array<{
  label: string;
  activeNodes: DagNodeId[];
  doneNodes: DagNodeId[];
  retryPulse: boolean;
}> = [
  {
    label: 'Node 1 · Orchestrator recalling Account Memory & validating guardrails...',
    activeNodes: ['orchestrator'],
    doneNodes: [],
    retryPulse: false,
  },
  {
    label: 'Node 2 · Scout parallel 4-tool fan-out (Web · Hiring · Stack · Funding)...',
    activeNodes: ['scout'],
    doneNodes: ['orchestrator'],
    retryPulse: false,
  },
  {
    label: 'Nodes 3 & 4 · Parallel branch: Buying Committee Matrix || ROI Quantifier...',
    activeNodes: ['strategist', 'quantifier'],
    doneNodes: ['orchestrator', 'scout'],
    retryPulse: false,
  },
  {
    label: 'Node 5 · Writer drafting 4 coordinated artifacts (V1)...',
    activeNodes: ['writer'],
    doneNodes: ['orchestrator', 'scout', 'strategist', 'quantifier'],
    retryPulse: false,
  },
  {
    label: 'Node 6 · Red-Team Critic auditing claims — V1 rejected, firing retry arc!',
    activeNodes: ['critic'],
    doneNodes: ['orchestrator', 'scout', 'strategist', 'quantifier', 'writer'],
    retryPulse: true,
  },
  {
    label: 'Nodes 5 ⇄ 6 · Writer remediating quarantined claims -> Critic PASS...',
    activeNodes: ['writer', 'critic'],
    doneNodes: ['orchestrator', 'scout', 'strategist', 'quantifier'],
    retryPulse: false,
  },
  {
    label: 'Node 7 · Compiling HubSpot Deal JSON, Sequence CSV & Exec Brief...',
    activeNodes: ['exporter'],
    doneNodes: ['orchestrator', 'scout', 'strategist', 'quantifier', 'writer', 'critic'],
    retryPulse: false,
  },
  {
    label: '7-Node Parallel Multi-Agent DAG converged — click any node to inspect payload.',
    activeNodes: [],
    doneNodes: ['orchestrator', 'scout', 'strategist', 'quantifier', 'writer', 'critic', 'exporter'],
    retryPulse: false,
  },
];

interface NodePosition {
  id: DagNodeId;
  x: number;
  y: number;
  w: number;
  h: number;
  shortTitle: string;
  subtitle: string;
  accent: string;
}

const NODE_LAYOUT: NodePosition[] = [
  {
    id: 'orchestrator',
    x: 24,
    y: 96,
    w: 142,
    h: 72,
    shortTitle: '1. Orchestrator',
    subtitle: 'Memory & Guardrails',
    accent: '#94a3b8',
  },
  {
    id: 'scout',
    x: 202,
    y: 88,
    w: 162,
    h: 88,
    shortTitle: '2. Parallel Scout',
    subtitle: '4-Tool Fan-Out',
    accent: '#22d3ee',
  },
  {
    id: 'strategist',
    x: 404,
    y: 34,
    w: 160,
    h: 72,
    shortTitle: '3A. Strategist',
    subtitle: 'Committee & Trees',
    accent: '#a78bfa',
  },
  {
    id: 'quantifier',
    x: 404,
    y: 154,
    w: 160,
    h: 72,
    shortTitle: '3B. Quantifier',
    subtitle: 'ROI & Inaction Math',
    accent: '#34d399',
  },
  {
    id: 'writer',
    x: 604,
    y: 94,
    w: 152,
    h: 76,
    shortTitle: '5. Writer Agent',
    subtitle: '4 Grounded Artifacts',
    accent: '#38bdf8',
  },
  {
    id: 'critic',
    x: 794,
    y: 94,
    w: 156,
    h: 76,
    shortTitle: '6. Red-Team Critic',
    subtitle: 'Claim Audit Gate',
    accent: '#fb7185',
  },
  {
    id: 'exporter',
    x: 986,
    y: 96,
    w: 136,
    h: 72,
    shortTitle: '7. CRM Exporter',
    subtitle: 'HubSpot · CSV · MD',
    accent: '#fbbf24',
  },
];

export function LiveDagCanvas({ result, onInspectNode }: LiveDagCanvasProps) {
  const [stageIdx, setStageIdx] = useState(PLAYBACK_STAGES.length - 1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<DagNodeId | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const hasRetryLoop = result.totalIterations > 1;

  // Run ~2.5s smooth progressive playback whenever a new runId arrives
  useEffect(() => {
    setStageIdx(0);
    setIsPlaying(true);

    const stepMs = hasRetryLoop ? 340 : 300;
    let current = 0;
    const timer = setInterval(() => {
      current += 1;
      // Skip retry stage cleanly if only 1 iteration ran
      if (!hasRetryLoop && current === 4) {
        current = 6;
      }
      if (current >= PLAYBACK_STAGES.length - 1) {
        setStageIdx(PLAYBACK_STAGES.length - 1);
        setIsPlaying(false);
        clearInterval(timer);
      } else {
        setStageIdx(current);
      }
    }, stepMs);

    return () => clearInterval(timer);
  }, [result.runId, hasRetryLoop]);

  const handleReplay = () => {
    setStageIdx(0);
    setIsPlaying(true);
    const stepMs = hasRetryLoop ? 340 : 300;
    let current = 0;
    const timer = setInterval(() => {
      current += 1;
      if (!hasRetryLoop && current === 4) {
        current = 6;
      }
      if (current >= PLAYBACK_STAGES.length - 1) {
        setStageIdx(PLAYBACK_STAGES.length - 1);
        setIsPlaying(false);
        clearInterval(timer);
      } else {
        setStageIdx(current);
      }
    }, stepMs);
  };

  const handleSkip = () => {
    setStageIdx(PLAYBACK_STAGES.length - 1);
    setIsPlaying(false);
  };

  const nodeMap = useMemo(() => {
    const map = new Map<DagNodeId, NodeTelemetry>();
    for (const n of result.dagNodes) {
      map.set(n.nodeId, n);
    }
    return map;
  }, [result.dagNodes]);

  const currentStage = PLAYBACK_STAGES[stageIdx];
  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const maxNodeLatency = Math.max(1, ...result.dagNodes.map((n) => n.latencyMs));

  const getNodeState = (id: DagNodeId): 'idle' | 'active' | 'done' => {
    if (currentStage.activeNodes.includes(id)) return 'active';
    if (currentStage.doneNodes.includes(id)) return 'done';
    return 'idle';
  };

  const handleCopyPayload = async (payload: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const progressPct = Math.round((stageIdx / (PLAYBACK_STAGES.length - 1)) * 100);

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-[#0B1222] p-4 shadow-[0_0_40px_rgba(15,23,42,0.55)]">
      {/* Header & Playback Controls */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300">
            <Layers className="h-3.5 w-3.5" />
            <span>7-Node Multi-Agent DAG</span>
          </div>
          <span className="font-mono text-[11px] text-slate-300">
            {currentStage.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Aggregate Telemetry Pills */}
          <div className="hidden items-center gap-2 font-mono text-[11px] sm:flex">
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#070B14] px-2 py-1 text-cyan-300">
              <Clock className="h-3 w-3" />
              {result.metrics.totalLatencyMs}ms
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#070B14] px-2 py-1 text-violet-300">
              <Cpu className="h-3 w-3" />
              {(result.metrics.totalTokensIn + result.metrics.totalTokensOut).toLocaleString()} tok
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#070B14] px-2 py-1 text-emerald-300">
              <DollarSign className="h-3 w-3" />
              {result.metrics.totalCostUsd.toFixed(4)}
            </span>
          </div>

          {isPlaying ? (
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
            >
              <FastForward className="h-3 w-3" />
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
            >
              <RotateCcw className="h-3 w-3" />
              Replay DAG
            </button>
          )}
        </div>
      </div>

      {/* Slim Animated Progress Bar */}
      <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-slate-800/80">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            currentStage.retryPulse
              ? 'bg-gradient-to-r from-rose-500 to-amber-400'
              : 'bg-gradient-to-r from-cyan-400 via-violet-400 to-emerald-400'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Interactive SVG DAG */}
      <div className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#060A14] p-2">
        <svg
          viewBox="0 0 1146 270"
          className="block w-full min-w-[880px] select-none font-mono"
          role="img"
          aria-label="Interactive 7-Node Multi-Agent DAG"
        >
          <defs>
            <marker id="dag-arr-muted" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="#475569" />
            </marker>
            <marker id="dag-arr-cyan" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="#22d3ee" />
            </marker>
            <marker id="dag-arr-emerald" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="#34d399" />
            </marker>
            <marker id="dag-arr-rose" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <polygon points="0 0, 8 3, 0 6" fill="#fb7185" />
            </marker>
            <filter id="glow-active" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Parallel Branch Backdrop Frame */}
          <rect
            x="388"
            y="16"
            width="192"
            height="226"
            rx="10"
            fill="rgba(167, 139, 250, 0.04)"
            stroke="#334155"
            strokeDasharray="4,4"
            strokeWidth="1"
          />
          <text x="484" y="29" fill="#94a3b8" fontSize="8" textAnchor="middle">
            PARALLEL BRANCH (Promise.all)
          </text>

          {/* Edges */}
          {/* Orchestrator -> Scout */}
          <line
            x1="166"
            y1="132"
            x2="200"
            y2="132"
            stroke={getNodeState('scout') !== 'idle' ? '#22d3ee' : '#334155'}
            strokeWidth="2"
            markerEnd={getNodeState('scout') !== 'idle' ? 'url(#dag-arr-cyan)' : 'url(#dag-arr-muted)'}
          />

          {/* Scout -> Strategist (top parallel branch) */}
          <path
            d="M 364 116 C 382 116, 384 70, 402 70"
            fill="none"
            stroke={getNodeState('strategist') !== 'idle' ? '#22d3ee' : '#334155'}
            strokeWidth="1.8"
            markerEnd={getNodeState('strategist') !== 'idle' ? 'url(#dag-arr-cyan)' : 'url(#dag-arr-muted)'}
          />

          {/* Scout -> Quantifier (bottom parallel branch) */}
          <path
            d="M 364 148 C 382 148, 384 190, 402 190"
            fill="none"
            stroke={getNodeState('quantifier') !== 'idle' ? '#34d399' : '#334155'}
            strokeWidth="1.8"
            markerEnd={getNodeState('quantifier') !== 'idle' ? 'url(#dag-arr-emerald)' : 'url(#dag-arr-muted)'}
          />

          {/* Strategist -> Writer */}
          <path
            d="M 564 70 C 584 70, 584 118, 602 118"
            fill="none"
            stroke={getNodeState('writer') !== 'idle' ? '#22d3ee' : '#334155'}
            strokeWidth="1.8"
            markerEnd={getNodeState('writer') !== 'idle' ? 'url(#dag-arr-cyan)' : 'url(#dag-arr-muted)'}
          />

          {/* Quantifier -> Writer */}
          <path
            d="M 564 190 C 584 190, 584 146, 602 146"
            fill="none"
            stroke={getNodeState('writer') !== 'idle' ? '#34d399' : '#334155'}
            strokeWidth="1.8"
            markerEnd={getNodeState('writer') !== 'idle' ? 'url(#dag-arr-emerald)' : 'url(#dag-arr-muted)'}
          />

          {/* Writer -> Critic */}
          <line
            x1="756"
            y1="132"
            x2="792"
            y2="132"
            stroke={getNodeState('critic') !== 'idle' ? '#22d3ee' : '#334155'}
            strokeWidth="2"
            markerEnd={getNodeState('critic') !== 'idle' ? 'url(#dag-arr-cyan)' : 'url(#dag-arr-muted)'}
          />

          {/* Retry Arc: Critic -> Writer (pulses rose/amber when Critic rejects V1) */}
          <path
            d="M 872 170 L 872 224 Q 872 238 858 238 L 694 238 Q 680 238 680 224 L 680 172"
            fill="none"
            stroke={
              currentStage.retryPulse
                ? '#fb7185'
                : hasRetryLoop && stageIdx >= 4
                  ? '#f59e0b'
                  : '#334155'
            }
            strokeWidth={currentStage.retryPulse ? '2.8' : '1.6'}
            strokeDasharray="6,4"
            className={currentStage.retryPulse ? 'animate-pulse' : ''}
            markerEnd={
              currentStage.retryPulse || (hasRetryLoop && stageIdx >= 4)
                ? 'url(#dag-arr-rose)'
                : 'url(#dag-arr-muted)'
            }
          />
          <rect
            x="706"
            y="224"
            width="140"
            height="24"
            rx="12"
            fill={currentStage.retryPulse ? '#4c0519' : '#0f172a'}
            stroke={currentStage.retryPulse ? '#fb7185' : hasRetryLoop ? '#f59e0b' : '#334155'}
            strokeWidth="1"
          />
          <text
            x="776"
            y="239"
            fill={currentStage.retryPulse ? '#fda4af' : hasRetryLoop ? '#fcd34d' : '#64748b'}
            fontSize="8.5"
            fontWeight="700"
            textAnchor="middle"
          >
            {hasRetryLoop
              ? `RETRY ARC · ${result.scoreProgression.join('→')}`
              : 'PASS GATE (1 PASS)'}
          </text>

          {/* Critic -> Exporter */}
          <line
            x1="950"
            y1="132"
            x2="984"
            y2="132"
            stroke={getNodeState('exporter') !== 'idle' ? '#34d399' : '#334155'}
            strokeWidth="2"
            markerEnd={getNodeState('exporter') !== 'idle' ? 'url(#dag-arr-emerald)' : 'url(#dag-arr-muted)'}
          />

          {/* Scout 4 Parallel Tool Badges Below Scout Node */}
          {(['live_web_fetch', 'hiring_signal_scanner', 'tech_stack_detector', 'funding_news_monitor'] as const).map(
            (tool, idx) => {
              const shortNames = ['web_fetch', 'hiring_scan', 'stack_det', 'funding_mon'];
              const tc = result.scout.toolCalls.find((t) => t.tool === tool);
              const scoutActiveOrDone = getNodeState('scout') !== 'idle';
              const bx = 196 + (idx % 2) * 88;
              const by = 188 + Math.floor(idx / 2) * 24;
              return (
                <g
                  key={tool}
                  onClick={() => {
                    setSelectedNodeId('scout');
                    onInspectNode?.('scout');
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    x={bx}
                    y={by}
                    width="84"
                    height="19"
                    rx="4"
                    fill={scoutActiveOrDone ? '#082f49' : '#0f172a'}
                    stroke={
                      !scoutActiveOrDone
                        ? '#1e293b'
                        : tc?.status === 'blocked'
                          ? '#fb7185'
                          : '#22d3ee'
                    }
                    strokeWidth="0.9"
                  />
                  <text
                    x={bx + 42}
                    y={by + 12.5}
                    fill={scoutActiveOrDone ? '#67e8f9' : '#64748b'}
                    fontSize="7.5"
                    textAnchor="middle"
                  >
                    {shortNames[idx]} {tc ? `${tc.latencyMs}ms` : ''}
                  </text>
                </g>
              );
            }
          )}

          {/* Render All 7 Interactive DAG Nodes */}
          {NODE_LAYOUT.map((node) => {
            const telemetry = nodeMap.get(node.id);
            const state = getNodeState(node.id);
            const isSelected = selectedNodeId === node.id;
            const strokeColor = isSelected
              ? '#ffffff'
              : state === 'active'
                ? node.accent
                : state === 'done'
                  ? '#34d399'
                  : '#1e293b';

            return (
              <g
                key={node.id}
                onClick={() => {
                  setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
                  onInspectNode?.(node.id);
                }}
                className="cursor-pointer transition-opacity"
                filter={state === 'active' ? 'url(#glow-active)' : undefined}
              >
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx="10"
                  fill={
                    isSelected
                      ? '#172554'
                      : state === 'active'
                        ? '#0f2942'
                        : state === 'done'
                          ? '#0b1c26'
                          : '#0b1120'
                  }
                  stroke={strokeColor}
                  strokeWidth={isSelected || state === 'active' ? '2' : '1.2'}
                />

                {/* Status Indicator Dot */}
                <circle
                  cx={node.x + node.w - 13}
                  cy={node.y + 13}
                  r="4"
                  fill={
                    state === 'active'
                      ? node.accent
                      : state === 'done'
                        ? '#34d399'
                        : '#334155'
                  }
                  className={state === 'active' ? 'animate-pulse' : ''}
                />

                <text
                  x={node.x + 12}
                  y={node.y + 23}
                  fill={state === 'idle' ? '#94a3b8' : '#f8fafc'}
                  fontSize="10.5"
                  fontWeight="700"
                >
                  {node.shortTitle}
                </text>
                <text
                  x={node.x + 12}
                  y={node.y + 39}
                  fill="#94a3b8"
                  fontSize="8.5"
                >
                  {node.subtitle}
                </text>

                {/* Bottom Telemetry Row inside Node */}
                {telemetry && (
                  <>
                    <text
                      x={node.x + 12}
                      y={node.y + node.h - 11}
                      fill={state === 'idle' ? '#475569' : node.accent}
                      fontSize="8.5"
                      fontWeight="600"
                    >
                      {telemetry.latencyMs}ms · ${telemetry.costUsd.toFixed(4)}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Click-to-Inspect Node Telemetry & Payload Drawer */}
      {selectedNode ? (
        <div className="mt-3 rounded-xl border border-cyan-500/35 bg-[#070B14] p-4 animate-step">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-cyan-300">
                {selectedNode.agent}
              </span>
              <h3 className="text-xs font-semibold text-white">
                {selectedNode.label} — Node Telemetry &amp; Raw Payload
              </h3>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                {selectedNode.latencyMs}ms · {(selectedNode.tokensIn + selectedNode.tokensOut).toLocaleString()} tok · ${selectedNode.costUsd.toFixed(5)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopyPayload(selectedNode.payload)}
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
              >
                {copiedPayload ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy Payload
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close node inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Node Summary + Waterfall */}
            <div className="space-y-3 lg:col-span-5">
              <p className="text-xs text-slate-300">{selectedNode.summary}</p>

              {/* Scout Parallel Tool Breakdown if Scout node selected */}
              {selectedNode.nodeId === 'scout' && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                    Parallel 4-Tool Fan-Out Telemetry
                  </div>
                  {result.scout.toolCalls.map((tc) => (
                    <div
                      key={tc.tool}
                      className="rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-2 font-mono text-[10px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-cyan-300">{tc.tool}</span>
                        <span className="text-emerald-300">
                          {tc.status.toUpperCase()} · {tc.latencyMs}ms · ${tc.costUsd.toFixed(5)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-400">{tc.summary}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Compact 7-Node Latency & Token Waterfall */}
              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3">
                <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  7-Node Latency &amp; Cost Waterfall
                </div>
                <div className="space-y-1.5">
                  {result.dagNodes.map((n) => {
                    const widthPct = Math.max(8, Math.round((n.latencyMs / maxNodeLatency) * 100));
                    const active = n.nodeId === selectedNode.nodeId;
                    return (
                      <button
                        key={n.nodeId}
                        type="button"
                        onClick={() => setSelectedNodeId(n.nodeId)}
                        className={`flex w-full items-center gap-2 rounded px-1.5 py-1 text-left font-mono text-[10px] transition ${
                          active ? 'bg-cyan-500/15 text-white' : 'hover:bg-slate-800/60 text-slate-400'
                        }`}
                      >
                        <span className="w-20 shrink-0 truncate font-semibold">{n.agent}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${active ? 'bg-cyan-400' : 'bg-emerald-500/70'}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <span className="w-12 shrink-0 text-right">{n.latencyMs}ms</span>
                        <span className="w-16 shrink-0 text-right text-emerald-300">
                          ${n.costUsd.toFixed(4)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Raw Node JSON Payload */}
            <div className="lg:col-span-7">
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Raw Tool / Node JSON Payload
              </div>
              <pre className="max-h-64 overflow-auto rounded-lg border border-slate-800 bg-[#04070F] p-3 font-mono text-[11px] leading-relaxed text-cyan-100/90">
                {JSON.stringify(selectedNode.payload, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            Click any node above to inspect its raw JSON payload, tool calls, and token/cost waterfall.
          </span>
          <div className="flex items-center gap-3 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Converged: {result.converged ? 'YES' : 'BOUND HIT'}
            </span>
            <span className="inline-flex items-center gap-1 text-amber-300">
              <RefreshCw className="h-3 w-3" /> Passes: {result.totalIterations}/{result.input.maxRetries}
            </span>
            <span className="inline-flex items-center gap-1 text-cyan-300">
              <Play className="h-3 w-3" /> 4 Parallel Scout Tools
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
