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
    <div className="space-y-5">
      {/* Interactive 7-Node DAG */}
      <div className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                playing ? 'bg-[#B84A27]' : result.converged ? 'bg-[#2F6B4F]' : 'bg-[#9A6700]'
              }`}
            />
            <span className="font-serif text-[21px] font-normal leading-tight text-[#171614]">
              7-Node Execution DAG
            </span>
            <span className="rounded border border-[#E5E0D5] bg-[#F5F3EC] px-2 py-0.5 font-mono text-[10.5px] text-[#5A5852] tabular-nums">
              {result.traceId}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-[12px] text-[#85827A] md:inline">
              {stage.label}
            </span>
            {playing ? (
              <button
                type="button"
                onClick={() => {
                  setStageIdx(STAGES.length - 1);
                  setPlaying(false);
                }}
                className="inline-flex items-center gap-1 rounded border border-[#E5E0D5] bg-[#EAE6DC] px-2.5 py-1 text-[11.5px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
              >
                <FastForward className="h-3 w-3 text-[#B84A27]" />
                Skip
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startPlayback()}
                className="inline-flex items-center gap-1 rounded border border-[#E5E0D5] bg-[#EAE6DC] px-2.5 py-1 text-[11.5px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
              >
                <RotateCcw className="h-3 w-3 text-[#B84A27]" />
                Replay
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto bg-[#F5F3EC]/60 px-4 py-4">
          <svg
            viewBox="0 0 1120 250"
            className="block w-full min-w-[860px]"
            role="img"
            aria-label="WarRoom V3 7-Node Multi-Agent DAG"
          >
            <defs>
              <marker id="v3-arr" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 7 3, 0 6" fill="#85827A" />
              </marker>
              <marker id="v3-arr-active" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 7 3, 0 6" fill="#B84A27" />
              </marker>
              <marker id="v3-arr-warn" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
                <polygon points="0 0, 7 3, 0 6" fill="#9A6700" />
              </marker>
            </defs>

            {/* Parallel branch subtle frame */}
            <rect
              x="378"
              y="12"
              width="186"
              height="214"
              rx="6"
              fill="#FAF0EC"
              fillOpacity="0.65"
              stroke="#B84A27"
              strokeOpacity="0.3"
              strokeDasharray="4,4"
            />
            <text x="471" y="24" fill="#B84A27" fontSize="9" fontWeight="600" fontFamily="var(--font-ibm-plex-mono), monospace" textAnchor="middle">
              PARALLEL (Promise.all)
            </text>

            {/* Edges */}
            <line x1="164" y1="122" x2="196" y2="122" stroke="#85827A" strokeWidth="1.5" markerEnd="url(#v3-arr)" />
            <path d="M 354 108 C 372 108, 372 60, 392 60" fill="none" stroke="#85827A" strokeWidth="1.5" markerEnd="url(#v3-arr)" />
            <path d="M 354 136 C 372 136, 372 180, 392 180" fill="none" stroke="#85827A" strokeWidth="1.5" markerEnd="url(#v3-arr)" />
            <path d="M 550 60 C 570 60, 570 108, 588 108" fill="none" stroke="#85827A" strokeWidth="1.5" markerEnd="url(#v3-arr)" />
            <path d="M 550 180 C 570 180, 570 134, 588 134" fill="none" stroke="#85827A" strokeWidth="1.5" markerEnd="url(#v3-arr)" />
            <line x1="736" y1="122" x2="772" y2="122" stroke="#B84A27" strokeWidth="1.8" markerEnd="url(#v3-arr-active)" />
            <line x1="928" y1="122" x2="964" y2="122" stroke="#85827A" strokeWidth="1.5" markerEnd="url(#v3-arr)" />

            {/* Bounded Critic Retry Arc */}
            <path
              d="M 850 158 L 850 212 Q 850 222 840 222 L 672 222 Q 662 222 662 212 L 662 158"
              fill="none"
              stroke={stage.retryEdge || hasRetry ? '#9A6700' : '#DDD8CC'}
              strokeWidth={stage.retryEdge ? '2' : '1.4'}
              strokeDasharray="4,3"
              markerEnd={stage.retryEdge || hasRetry ? 'url(#v3-arr-warn)' : 'url(#v3-arr)'}
            />
            <text
              x="756"
              y="238"
              fill={hasRetry ? '#9A6700' : '#85827A'}
              fontSize="9.5"
              fontWeight="600"
              fontFamily="var(--font-ibm-plex-mono), monospace"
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
                  ? '#9A6700'
                  : isActive
                    ? '#B84A27'
                    : isDone
                      ? '#2F6B4F'
                      : '#85827A';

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
                    rx="6"
                    fill={isSelected ? '#FAF0EC' : '#FFFFFF'}
                    stroke={
                      isSelected
                        ? '#B84A27'
                        : isActive
                          ? '#B84A27'
                          : '#DDD8CC'
                    }
                    strokeWidth={isSelected || isActive ? '1.8' : '1.1'}
                  />
                  <circle cx={n.x + 13} cy={n.y + 17} r="3.5" fill={statusDot} />
                  <text
                    x={n.x + 23}
                    y={n.y + 20}
                    fill="#171614"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="var(--font-source-sans), sans-serif"
                  >
                    {n.title}
                  </text>
                  <text
                    x={n.x + 13}
                    y={n.y + 37}
                    fill="#5A5852"
                    fontSize="9.5"
                    fontFamily="var(--font-source-sans), sans-serif"
                  >
                    {n.subtitle}
                  </text>
                  <text
                    x={n.x + 13}
                    y={n.y + n.h - 11}
                    fill="#85827A"
                    fontSize="9.5"
                    fontFamily="var(--font-ibm-plex-mono), monospace"
                  >
                    {tel
                      ? `${tel.latencyMs}ms · ${(tel.tokensIn + tel.tokensOut).toLocaleString('en-US')}t`
                      : '—'}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* OpenTelemetry Span Waterfall + Selected Node JSON Payload Inspector */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* OTel Span Waterfall (7 cols) */}
        <div className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Play className="h-3.5 w-3.5 fill-[#B84A27] text-[#B84A27]" />
              <span className="font-serif text-[20px] font-normal leading-tight text-[#171614]">
                OpenTelemetry Span Waterfall
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px] text-[#5A5852] tabular-nums">
              <span>{otelSpans.length} spans</span>
              <span>{result.metrics.totalLatencyMs}ms total</span>
              <span>{totalTokens.toLocaleString('en-US')} tok</span>
              <span className="font-semibold text-[#171614]">
                ${result.metrics.totalCostUsd.toFixed(4)}
              </span>
            </div>
          </div>

          <div className="divide-y divide-[#EDE9DF]">
            {otelSpans.map((sp) => {
              const leftPct = Math.min(92, (sp.startOffsetMs / totalSpanWindow) * 100);
              const widthPct = Math.max(4, Math.min(100 - leftPct, (sp.latencyMs / totalSpanWindow) * 100));
              const isSelected = selectedNodeId === sp.nodeId && !sp.id.startsWith('tool-');
              const dotColor =
                sp.status === 'blocked' || sp.status === 'warning'
                  ? 'bg-[#9A6700]'
                  : sp.status === 'skipped' || sp.status === 'fallback'
                    ? 'bg-[#85827A]'
                    : 'bg-[#2F6B4F]';

              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedNodeId(sp.nodeId)}
                  className={`grid w-full grid-cols-12 items-center gap-2 px-4 py-2.5 text-left transition hover:bg-[#FCFBF8] ${
                    isSelected ? 'bg-[#FAF0EC]/60' : ''
                  }`}
                >
                  <div
                    className="col-span-5 flex items-center gap-2 truncate"
                    style={{ paddingLeft: `${sp.depth * 14}px` }}
                  >
                    <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
                    <span className="truncate font-mono text-[11.5px] font-medium text-[#171614]">
                      {sp.name}
                    </span>
                  </div>

                  <div className="col-span-4">
                    <div className="relative h-2 w-full rounded-full bg-[#EAE6DC]">
                      <div
                        className="absolute top-0 h-2 rounded-full bg-[#B84A27]"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          opacity: sp.id.startsWith('tool-') ? 0.6 : 0.92,
                        }}
                      />
                    </div>
                  </div>

                  <div className="col-span-3 flex items-center justify-end gap-2 font-mono text-[10.5px] text-[#5A5852] tabular-nums">
                    <span className="font-medium text-[#171614]">{sp.latencyMs}ms</span>
                    <span className="text-[#85827A]">{sp.tokens}t</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Node Inspector & Cost Pareto (5 cols) */}
        <div className="space-y-5 xl:col-span-5">
          {selectedNode && (
            <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
              <div className="flex items-center justify-between border-b border-[#E5E0D5] px-4 py-3">
                <div>
                  <div className="text-[13.5px] font-semibold text-[#171614]">
                    {selectedNode.label}
                  </div>
                  <div className="font-mono text-[10.5px] text-[#85827A] tabular-nums">
                    {selectedNode.spanId}
                    {selectedNode.parentSpanId ? ` ← ${selectedNode.parentSpanId}` : ' (root)'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyPayload(selectedNode.payload)}
                    className="inline-flex items-center gap-1 rounded border border-[#E5E0D5] bg-[#EAE6DC] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
                  >
                    {copiedJson ? <Check className="h-3 w-3 text-[#2F6B4F]" /> : <Copy className="h-3 w-3 text-[#5A5852]" />}
                    {copiedJson ? 'Copied' : 'JSON'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    className="rounded p-1 text-[#85827A] transition hover:bg-[#EAE6DC] hover:text-[#171614]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="p-4">
                <p className="mb-3 text-[12.5px] text-[#5A5852]">{selectedNode.summary}</p>
                <div className="mb-3 grid grid-cols-3 divide-x divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FFFFFF] font-mono text-[11px] tabular-nums">
                  <div className="px-2.5 py-2">
                    <div className="text-[9.5px] uppercase text-[#85827A]">Latency</div>
                    <div className="mt-0.5 font-semibold text-[#171614]">{selectedNode.latencyMs}ms</div>
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="text-[9.5px] uppercase text-[#85827A]">Tokens</div>
                    <div className="mt-0.5 font-semibold text-[#171614]">
                      {(selectedNode.tokensIn + selectedNode.tokensOut).toLocaleString('en-US')}
                    </div>
                  </div>
                  <div className="px-2.5 py-2">
                    <div className="text-[9.5px] uppercase text-[#85827A]">Est. Cost</div>
                    <div className="mt-0.5 font-semibold text-[#171614]">${selectedNode.costUsd.toFixed(5)}</div>
                  </div>
                </div>
                <pre className="code-surface max-h-56 overflow-auto rounded-md border border-[#2C2925] bg-[#1C1A17] p-3.5 font-mono text-[11px] leading-relaxed text-[#E9E4D8]">
                  {JSON.stringify(selectedNode.payload, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* Token & Cost Pareto Breakdown */}
          <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="mb-3 flex items-center justify-between border-b border-[#E5E0D5] pb-2.5">
              <span className="font-serif text-[19px] font-normal leading-tight text-[#171614]">
                Token &amp; Cost Pareto by Agent
              </span>
              <span className="font-mono text-[11.5px] font-semibold text-[#171614] tabular-nums">
                ${result.metrics.totalCostUsd.toFixed(4)}
              </span>
            </div>
            <div className="space-y-2.5">
              {[...result.dagNodes]
                .sort((a, b) => b.tokensIn + b.tokensOut - (a.tokensIn + a.tokensOut))
                .map((n) => {
                  const pct = Math.round(((n.tokensIn + n.tokensOut) / totalTokens) * 100);
                  return (
                    <div key={n.nodeId} className="space-y-1">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-medium text-[#171614]">{n.agent}</span>
                        <span className="font-mono text-[#85827A] tabular-nums">
                          {pct}% · {(n.tokensIn + n.tokensOut).toLocaleString('en-US')}t · ${n.costUsd.toFixed(4)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE6DC]">
                        <div
                          className="h-full rounded-full bg-[#B84A27]"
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
