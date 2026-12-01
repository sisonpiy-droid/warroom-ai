'use client';

import { Check, Copy, FastForward, Play, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { DagNodeId, NodeTelemetry, RunResult } from '@/lib/agent/types';

interface TraceWaterfallDagProps {
  result: RunResult;
}

interface NodePos {
  id: DagNodeId;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  subtitle: string;
}

const NODE_LAYOUT: NodePos[] = [
  { id: 'orchestrator', x: 20, y: 88, w: 144, h: 68, title: '1. Orchestrator', subtitle: 'Memory & Guardrails' },
  { id: 'scout', x: 196, y: 82, w: 158, h: 80, title: '2. Parallel Scout', subtitle: '4-Tool Fan-Out' },
  { id: 'strategist', x: 392, y: 26, w: 158, h: 68, title: '3A. Strategist', subtitle: 'Committee & Trees' },
  { id: 'quantifier', x: 392, y: 146, w: 158, h: 68, title: '3B. Quantifier', subtitle: 'ROI & Inaction Math' },
  { id: 'writer', x: 588, y: 86, w: 148, h: 72, title: '5. Writer', subtitle: '4 Grounded Artifacts' },
  { id: 'critic', x: 772, y: 86, w: 156, h: 72, title: '6. Red-Team Critic', subtitle: 'Policy & Claim Gate' },
  { id: 'exporter', x: 964, y: 88, w: 136, h: 68, title: '7. Exporter', subtitle: 'CRM · CSV · Brief' },
];

const STAGES: Array<{
  label: string;
  active: DagNodeId[];
  done: DagNodeId[];
  retryEdge: boolean;
}> = [
  { label: 'Root span initialized · recalling Account Memory', active: ['orchestrator'], done: [], retryEdge: false },
  { label: 'Parallel 4-tool Scout executing (Live HTML, Hiring, Tech, Funding)', active: ['scout'], done: ['orchestrator'], retryEdge: false },
  { label: 'Parallel branch executing: Buying Committee || ROI Quantifier', active: ['strategist', 'quantifier'], done: ['orchestrator', 'scout'], retryEdge: false },
  { label: 'Writer synthesizing Day-1 Email, Day-3 DM, Day-7 Memo & Battlecard', active: ['writer'], done: ['orchestrator', 'scout', 'strategist', 'quantifier'], retryEdge: false },
  { label: 'Red-Team Critic quarantined V1 violations — firing bounded retry arc', active: ['critic'], done: ['orchestrator', 'scout', 'strategist', 'quantifier', 'writer'], retryEdge: true },
  { label: 'Writer remediated claims -> Critic passed policy threshold', active: ['writer', 'critic'], done: ['orchestrator', 'scout', 'strategist', 'quantifier'], retryEdge: false },
  { label: 'Exporter compiling HubSpot Deal JSON, Sequence CSV & Markdown Brief', active: ['exporter'], done: ['orchestrator', 'scout', 'strategist', 'quantifier', 'writer', 'critic'], retryEdge: false },
  { label: '7-node trace complete — click any node or span row to inspect JSON payload', active: [], done: ['orchestrator', 'scout', 'strategist', 'quantifier', 'writer', 'critic', 'exporter'], retryEdge: false },
];

export function TraceWaterfallDag({ result }: TraceWaterfallDagProps) {
  const [stageIdx, setStageIdx] = useState(STAGES.length - 1);
  const [playing, setPlaying] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<DagNodeId | null>('scout');
  const [copiedJson, setCopiedJson] = useState(false);

  const hasRetry = result.totalIterations > 1;

  const startPlayback = () => {
    setStageIdx(0);
    setPlaying(true);
    let idx = 0;
    const interval = setInterval(() => {
      idx += 1;
      if (!hasRetry && idx === 4) idx = 6;
      if (idx >= STAGES.length - 1) {
        setStageIdx(STAGES.length - 1);
        setPlaying(false);
        clearInterval(interval);
      } else {
        setStageIdx(idx);
      }
    }, 280);
    return interval;
  };

  useEffect(() => {
    const timer = startPlayback();
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.runId]);

  const nodeMap = useMemo(() => {
    const map = new Map<DagNodeId, NodeTelemetry>();
    for (const n of result.dagNodes) map.set(n.nodeId, n);
    return map;
  }, [result.dagNodes]);

  const stage = STAGES[stageIdx];
  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;

  // Build hierarchical OpenTelemetry spans (root + nodes + Scout child tool spans)
  const otelSpans = useMemo(() => {
    const rows: Array<{
      id: string;
      spanId: string;
      parentSpanId?: string;
      depth: number;
      name: string;
      nodeId: DagNodeId;
      status: string;
      startOffsetMs: number;
      latencyMs: number;
      tokens: number;
      costUsd: number;
      detail: string;
    }> = [];

    for (const node of result.dagNodes) {
      const depth =
        node.nodeId === 'orchestrator'
          ? 0
          : node.nodeId === 'scout'
            ? 1
            : node.nodeId === 'strategist' || node.nodeId === 'quantifier'
              ? 2
              : node.nodeId === 'writer'
                ? 2
                : node.nodeId === 'critic'
                  ? 3
                  : 2;

      rows.push({
        id: node.nodeId,
        spanId: node.spanId,
        parentSpanId: node.parentSpanId,
        depth,
        name: `${node.agent.toLowerCase()}.${node.nodeId}`,
        nodeId: node.nodeId,
        status: node.status,
        startOffsetMs: node.startOffsetMs,
        latencyMs: node.latencyMs,
        tokens: node.tokensIn + node.tokensOut,
        costUsd: node.costUsd,
        detail: node.summary,
      });

      if (node.nodeId === 'scout') {
        for (const tc of result.scout.toolCalls) {
          rows.push({
            id: `tool-${tc.tool}`,
            spanId: tc.spanId,
            parentSpanId: tc.parentSpanId,
            depth: 2,
            name: `tool.${tc.tool}`,
            nodeId: 'scout',
            status: tc.status,
            startOffsetMs: tc.startOffsetMs,
            latencyMs: tc.latencyMs,
            tokens: tc.tokensIn + tc.tokensOut,
            costUsd: tc.costUsd,
            detail: tc.summary,
          });
        }
      }
    }
    return rows;
  }, [result.dagNodes, result.scout.toolCalls]);

  const totalSpanWindow = Math.max(
    1,
    result.metrics.totalLatencyMs,
    ...otelSpans.map((s) => s.startOffsetMs + s.latencyMs)
  );
  const totalTokens = Math.max(1, result.metrics.totalTokensIn + result.metrics.totalTokensOut);

  const handleCopyPayload = async (payload: unknown) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1400);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-4">
      {/* Interactive 7-Node DAG */}
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2 w-2 rounded-full ${
                playing ? 'bg-[#7170ff]' : result.converged ? 'bg-[#10b981]' : 'bg-[#f59e0b]'
              }`}
            />
            <span className="text-[13px] font-medium text-[#f7f8f8]">
              7-Node Execution DAG
            </span>
            <span className="font-mono text-[11px] text-[#62666d] tabular-nums">
              {result.traceId}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-[12px] text-[#8a8f98] md:inline">
              {stage.label}
            </span>
            {playing ? (
              <button
                type="button"
                onClick={() => {
                  setStageIdx(STAGES.length - 1);
                  setPlaying(false);
                }}
                className="inline-flex items-center gap-1 rounded border border-white/[0.07] bg-white/[0.02] px-2 py-1 text-[11px] text-[#d0d6e0] hover:bg-[#222428]"
              >
                <FastForward className="h-3 w-3" />
                Skip
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startPlayback()}
                className="inline-flex items-center gap-1 rounded border border-white/[0.07] bg-white/[0.02] px-2 py-1 text-[11px] text-[#d0d6e0] hover:bg-[#222428]"
              >
                <RotateCcw className="h-3 w-3" />
                Replay
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto px-4 py-3">
          <svg
            viewBox="0 0 1120 250"
            className="block w-full min-w-[860px]"
            role="img"
            aria-label="WarRoom V3 7-Node Multi-Agent DAG"
          >
            <defs>
              <marker id="v3-arr" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 7 3, 0 6" fill="rgba(255,255,255,0.28)" />
              </marker>
              <marker id="v3-arr-active" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 7 3, 0 6" fill="#7170ff" />
              </marker>
              <marker id="v3-arr-warn" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 7 3, 0 6" fill="#f59e0b" />
              </marker>
            </defs>

            {/* Parallel branch subtle frame */}
            <rect
              x="378"
              y="12"
              width="186"
              height="214"
              rx="8"
              fill="rgba(255,255,255,0.015)"
              stroke="rgba(255,255,255,0.07)"
              strokeDasharray="4,4"
            />
            <text x="471" y="24" fill="#62666d" fontSize="9" fontFamily="monospace" textAnchor="middle">
              PARALLEL (Promise.all)
            </text>

            {/* Edges */}
            <line x1="164" y1="122" x2="196" y2="122" stroke="rgba(255,255,255,0.2)" strokeWidth="1.3" markerEnd="url(#v3-arr)" />
            <path d="M 354 108 C 372 108, 372 60, 392 60" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.3" markerEnd="url(#v3-arr)" />
            <path d="M 354 136 C 372 136, 372 180, 392 180" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.3" markerEnd="url(#v3-arr)" />
            <path d="M 550 60 C 570 60, 570 108, 588 108" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.3" markerEnd="url(#v3-arr)" />
            <path d="M 550 180 C 570 180, 570 134, 588 134" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.3" markerEnd="url(#v3-arr)" />
            <line x1="736" y1="122" x2="772" y2="122" stroke="#7170ff" strokeWidth="1.5" markerEnd="url(#v3-arr-active)" />
            <line x1="928" y1="122" x2="964" y2="122" stroke="rgba(255,255,255,0.2)" strokeWidth="1.3" markerEnd="url(#v3-arr)" />

            {/* Bounded Critic Retry Arc */}
            <path
              d="M 850 158 L 850 212 Q 850 222 840 222 L 672 222 Q 662 222 662 212 L 662 158"
              fill="none"
              stroke={stage.retryEdge || hasRetry ? '#f59e0b' : 'rgba(255,255,255,0.12)'}
              strokeWidth={stage.retryEdge ? '1.8' : '1.2'}
              strokeDasharray="4,3"
              markerEnd={stage.retryEdge || hasRetry ? 'url(#v3-arr-warn)' : 'url(#v3-arr)'}
            />
            <text
              x="756"
              y="236"
              fill={hasRetry ? '#f59e0b' : '#62666d'}
              fontSize="9"
              fontFamily="monospace"
              textAnchor="middle"
            >
              {hasRetry
                ? `BOUNDED RETRY LOOP (${result.scoreProgression.join(' → ')})`
                : 'BOUNDED RETRY (0 RETRIES)'}
            </text>

            {/* Nodes */}
            {NODE_LAYOUT.map((n) => {
              const tel = nodeMap.get(n.id);
              const isSelected = selectedNodeId === n.id;
              const isActive = stage.active.includes(n.id);
              const isDone = stage.done.includes(n.id);
              const statusDot =
                tel?.status === 'warning'
                  ? '#f59e0b'
                  : isActive
                    ? '#7170ff'
                    : isDone
                      ? '#10b981'
                      : '#62666d';

              return (
                <g
                  key={n.id}
                  onClick={() => setSelectedNodeId(n.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x={n.x}
                    y={n.y}
                    width={n.w}
                    height={n.h}
                    rx="7"
                    fill={isSelected ? '#191a1b' : '#111214'}
                    stroke={
                      isSelected
                        ? '#7170ff'
                        : isActive
                          ? 'rgba(113,112,255,0.65)'
                          : 'rgba(255,255,255,0.08)'
                    }
                    strokeWidth={isSelected || isActive ? '1.4' : '1'}
                  />
                  <circle cx={n.x + 12} cy={n.y + 16} r="3" fill={statusDot} />
                  <text
                    x={n.x + 21}
                    y={n.y + 19}
                    fill="#f7f8f8"
                    fontSize="11"
                    fontWeight="500"
                    fontFamily="Inter, system-ui, sans-serif"
                  >
                    {n.title}
                  </text>
                  <text
                    x={n.x + 12}
                    y={n.y + 36}
                    fill="#8a8f98"
                    fontSize="9.5"
                    fontFamily="Inter, system-ui, sans-serif"
                  >
                    {n.subtitle}
                  </text>
                  <text
                    x={n.x + 12}
                    y={n.y + n.h - 11}
                    fill="#62666d"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {tel
                      ? `${tel.latencyMs}ms · ${(tel.tokensIn + tel.tokensOut).toLocaleString()}t`
                      : '—'}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* OpenTelemetry Span Waterfall + Selected Node JSON Payload Inspector */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* OTel Span Waterfall (7 cols) */}
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] px-4 py-3">
            <div className="flex items-center gap-2">
              <Play className="h-3.5 w-3.5 text-[#7170ff]" />
              <span className="text-[13px] font-medium text-[#f7f8f8]">
                OpenTelemetry Span Waterfall
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px] text-[#8a8f98] tabular-nums">
              <span>{otelSpans.length} spans</span>
              <span>{result.metrics.totalLatencyMs}ms total</span>
              <span>{totalTokens.toLocaleString()} tok</span>
              <span>${result.metrics.totalCostUsd.toFixed(4)}</span>
            </div>
          </div>

          <div className="divide-y divide-white/[0.05]">
            {otelSpans.map((sp) => {
              const leftPct = Math.min(92, (sp.startOffsetMs / totalSpanWindow) * 100);
              const widthPct = Math.max(4, Math.min(100 - leftPct, (sp.latencyMs / totalSpanWindow) * 100));
              const isSelected = selectedNodeId === sp.nodeId && !sp.id.startsWith('tool-');
              const dotColor =
                sp.status === 'blocked' || sp.status === 'warning'
                  ? 'bg-[#f59e0b]'
                  : sp.status === 'skipped' || sp.status === 'fallback'
                    ? 'bg-[#8a8f98]'
                    : 'bg-[#10b981]';

              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedNodeId(sp.nodeId)}
                  className={`grid w-full grid-cols-12 items-center gap-2 px-4 py-2 text-left transition hover:bg-[#222428]/60 ${
                    isSelected ? 'bg-white/[0.03]' : ''
                  }`}
                >
                  <div
                    className="col-span-5 flex items-center gap-2 truncate"
                    style={{ paddingLeft: `${sp.depth * 14}px` }}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
                    <span className="truncate font-mono text-[11px] text-[#d0d6e0]">
                      {sp.name}
                    </span>
                  </div>

                  <div className="col-span-4">
                    <div className="relative h-2 w-full rounded bg-white/[0.04]">
                      <div
                        className="absolute top-0 h-2 rounded bg-[#5e6ad2]"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          opacity: sp.id.startsWith('tool-') ? 0.65 : 0.95,
                        }}
                      />
                    </div>
                  </div>

                  <div className="col-span-3 flex items-center justify-end gap-2 font-mono text-[10px] text-[#8a8f98] tabular-nums">
                    <span>{sp.latencyMs}ms</span>
                    <span className="text-[#62666d]">{sp.tokens}t</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Node Inspector & Cost Pareto (5 cols) */}
        <div className="space-y-4 xl:col-span-5">
          {selectedNode && (
            <div className="rounded-lg border border-white/[0.07] bg-[#0f1011]">
              <div className="flex items-center justify-between border-b border-white/[0.05] px-4 py-3">
                <div>
                  <div className="text-[13px] font-medium text-[#f7f8f8]">
                    {selectedNode.label}
                  </div>
                  <div className="font-mono text-[10px] text-[#62666d] tabular-nums">
                    {selectedNode.spanId}
                    {selectedNode.parentSpanId ? ` ← ${selectedNode.parentSpanId}` : ' (root)'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyPayload(selectedNode.payload)}
                    className="inline-flex items-center gap-1 rounded border border-white/[0.07] bg-white/[0.02] px-2 py-1 font-mono text-[10px] text-[#d0d6e0] hover:bg-[#222428]"
                  >
                    {copiedJson ? <Check className="h-3 w-3 text-[#10b981]" /> : <Copy className="h-3 w-3" />}
                    {copiedJson ? 'Copied' : 'JSON'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    className="rounded p-1 text-[#62666d] hover:bg-[#222428] hover:text-[#d0d6e0]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="p-4">
                <p className="mb-3 text-[12px] text-[#8a8f98]">{selectedNode.summary}</p>
                <div className="mb-3 grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                  <div className="rounded border border-white/[0.05] bg-[#08090a] px-2.5 py-1.5">
                    <div className="text-[9px] uppercase text-[#62666d]">Latency</div>
                    <div className="text-[#f7f8f8]">{selectedNode.latencyMs}ms</div>
                  </div>
                  <div className="rounded border border-white/[0.05] bg-[#08090a] px-2.5 py-1.5">
                    <div className="text-[9px] uppercase text-[#62666d]">Tokens</div>
                    <div className="text-[#f7f8f8]">
                      {(selectedNode.tokensIn + selectedNode.tokensOut).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded border border-white/[0.05] bg-[#08090a] px-2.5 py-1.5">
                    <div className="text-[9px] uppercase text-[#62666d]">Est. Cost</div>
                    <div className="text-[#f7f8f8]">${selectedNode.costUsd.toFixed(5)}</div>
                  </div>
                </div>
                <pre className="max-h-56 overflow-auto rounded border border-white/[0.05] bg-[#08090a] p-3 font-mono text-[11px] leading-relaxed text-[#d0d6e0]">
                  {JSON.stringify(selectedNode.payload, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* Token & Cost Pareto Breakdown */}
          <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#f7f8f8]">
                Token &amp; Cost Pareto by Agent
              </span>
              <span className="font-mono text-[11px] text-[#8a8f98] tabular-nums">
                ${result.metrics.totalCostUsd.toFixed(4)}
              </span>
            </div>
            <div className="space-y-2">
              {[...result.dagNodes]
                .sort((a, b) => b.tokensIn + b.tokensOut - (a.tokensIn + a.tokensOut))
                .map((n) => {
                  const pct = Math.round(((n.tokensIn + n.tokensOut) / totalTokens) * 100);
                  return (
                    <div key={n.nodeId} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#d0d6e0]">{n.agent}</span>
                        <span className="font-mono text-[#8a8f98] tabular-nums">
                          {pct}% · {(n.tokensIn + n.tokensOut).toLocaleString()}t · ${n.costUsd.toFixed(4)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className="h-full rounded-full bg-[#5e6ad2]"
                          style={{ width: `${Math.max(3, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
