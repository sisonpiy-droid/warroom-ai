'use client';

import {
  Activity,
  AlertOctagon,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Layers,
  Mail,
  MessageSquare,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { ExecutionTimeline } from '@/components/ExecutionTimeline';
import { RunComparisonView } from '@/components/RunComparisonView';
import { formatUsd } from '@/lib/agent/exporter';
import type { EvidenceItem, RunResult } from '@/lib/agent/types';

export type WorkspaceLens = 'executive' | 'telemetry';
export type DeepSubTab = 'claim-audit' | 'committee-roi' | 'waterfall' | 'exports' | 'compare';
type ArtifactChannel = 'email' | 'linkedin' | 'memo' | 'battlecard';
type ExportFormat = 'hubspot' | 'csv' | 'markdown' | 'raw-json';

interface ResultsWorkspaceProps {
  result: RunResult;
  runHistory: RunResult[];
  lens: WorkspaceLens;
  onLensChange: (lens: WorkspaceLens) => void;
  deepTab: DeepSubTab;
  onDeepTabChange: (tab: DeepSubTab) => void;
  compareRunAId: string;
  compareRunBId: string;
  onSelectCompareA: (id: string) => void;
  onSelectCompareB: (id: string) => void;
}

function CitedText({
  text,
  validIds,
  selectedId,
  onSelectEvidence,
}: {
  text: string;
  validIds: Set<string>;
  selectedId: string | null;
  onSelectEvidence: (id: string) => void;
}) {
  const parts = text.split(/(\[E\d+\])/g);
  return (
    <>
      {parts.map((part, idx) => {
        const match = part.match(/^\[(E\d+)\]$/);
        if (!match) return <span key={idx}>{part}</span>;
        const id = match[1];
        const isValid = validIds.has(id);
        const active = selectedId === id;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => isValid && onSelectEvidence(id)}
            title={isValid ? `Inspect Scout evidence ${id}` : 'Invalid citation'}
            className={`mx-0.5 inline-flex items-center rounded px-1 py-0.2 font-mono text-[11px] font-semibold transition ${
              !isValid
                ? 'border border-rose-500/60 bg-rose-500/20 text-rose-300'
                : active
                  ? 'border border-cyan-300 bg-cyan-400 text-slate-950'
                  : 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30'
            }`}
          >
            [{id}]
          </button>
        );
      })}
    </>
  );
}

function PowerInterestMatrixSvg({ result }: { result: RunResult }) {
  const roleColors: Record<string, { fill: string; stroke: string; short: string }> = {
    Champion: { fill: '#34d399', stroke: '#10b981', short: 'CH' },
    'Economic Buyer': { fill: '#fbbf24', stroke: '#f59e0b', short: 'EB' },
    'Technical Blocker': { fill: '#fb7185', stroke: '#f43f5e', short: 'TB' },
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-violet-300">
          Buying Committee Power / Interest 2×2 Matrix
        </span>
        <span className="font-mono text-[10px] text-slate-500">
          X = Interest · Y = Buying Power
        </span>
      </div>
      <svg viewBox="0 0 420 250" className="w-full max-w-[460px] font-mono">
        {/* Quadrant backgrounds */}
        <rect x="44" y="16" width="176" height="96" fill="rgba(251, 191, 36, 0.05)" stroke="#1e293b" />
        <rect x="220" y="16" width="176" height="96" fill="rgba(52, 211, 153, 0.08)" stroke="#1e293b" />
        <rect x="44" y="112" width="176" height="96" fill="rgba(30, 41, 59, 0.25)" stroke="#1e293b" />
        <rect x="220" y="112" width="176" height="96" fill="rgba(34, 211, 238, 0.05)" stroke="#1e293b" />

        {/* Quadrant labels */}
        <text x="52" y="30" fill="#fbbf24" fontSize="8">KEEP SATISFIED (High Power)</text>
        <text x="228" y="30" fill="#34d399" fontSize="8">MANAGE CLOSELY (Key Win)</text>
        <text x="52" y="198" fill="#64748b" fontSize="8">MONITOR</text>
        <text x="228" y="198" fill="#38bdf8" fontSize="8">KEEP INFORMED (Mobilize)</text>

        {/* Axes */}
        <text x="220" y="232" fill="#94a3b8" fontSize="9" textAnchor="middle">
          BUYER INTEREST &amp; PAIN URGENCY (0 → 100)
        </text>
        <text
          x="14"
          y="112"
          fill="#94a3b8"
          fontSize="9"
          textAnchor="middle"
          transform="rotate(-90 14 112)"
        >
          POWER (0 → 100)
        </text>

        {/* Plot Personas */}
        {result.strategist.personas.map((p) => {
          const cx = 44 + (Math.min(98, Math.max(5, p.interestScore)) / 100) * 352;
          const cy = 208 - (Math.min(98, Math.max(5, p.powerScore)) / 100) * 192;
          const style = roleColors[p.role] || { fill: '#22d3ee', stroke: '#06b6d4', short: 'P' };
          return (
            <g key={p.role}>
              <circle cx={cx} cy={cy} r="16" fill={style.fill} fillOpacity="0.18" stroke={style.stroke} strokeWidth="1.5" />
              <circle cx={cx} cy={cy} r="6" fill={style.fill} />
              <text x={cx} y={cy - 19} fill="#f8fafc" fontSize="8.5" fontWeight="700" textAnchor="middle">
                {p.role} ({p.powerScore}/{p.interestScore})
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ResultsWorkspace({
  result,
  runHistory,
  lens,
  onLensChange,
  deepTab,
  onDeepTabChange,
  compareRunAId,
  compareRunBId,
  onSelectCompareA,
  onSelectCompareB,
}: ResultsWorkspaceProps) {
  const [artifactTab, setArtifactTab] = useState<ArtifactChannel>('email');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('hubspot');
  const [selectedVersion, setSelectedVersion] = useState<number>(result.iterations.length);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(
    result.scout.evidence[0]?.id ?? null
  );
  const [expandedPersona, setExpandedPersona] = useState<string | null>('Champion');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const validEvidenceIds = new Set(result.scout.evidence.map((e) => e.id));
  const selectedEvidence: EvidenceItem | undefined = result.scout.evidence.find(
    (e) => e.id === selectedEvidenceId
  );

  const safeVersionIdx = Math.min(
    Math.max(0, selectedVersion - 1),
    result.iterations.length - 1
  );
  const activeIteration = result.iterations[safeVersionIdx];
  const firstIteration = result.iterations[0];
  const lastIteration = result.iterations[result.iterations.length - 1];
  const roi = result.strategist.roi;

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hubspotJsonStr = JSON.stringify(result.exports.hubspotDealPayload, null, 2);
  const csvStr = result.exports.outreachSequenceCsv;
  const markdownStr = result.exports.executiveMarkdownBrief;
  const rawJsonStr = JSON.stringify(result, null, 2);

  const battlecardTextExport = [
    `# ${result.input.companyName} — WarRoom AI Battlecard`,
    `Product: ${result.input.sellerProduct}`,
    `Executive Summary: ${result.finalDraft.battlecard.executiveSummary}`,
    `Why Now: ${result.finalDraft.battlecard.whyNow}`,
    `Competitive Trap: ${result.finalDraft.battlecard.competitiveTrap}`,
    `ROI Proof: ${result.finalDraft.battlecard.roiProof}`,
    'Objection Handlers:',
    ...result.finalDraft.battlecard.objectionHandlers.map((o) => `- ${o.objection} -> ${o.counter}`),
    'Discovery Questions:',
    ...result.finalDraft.battlecard.discoveryQuestions.map((q) => `- ${q}`),
  ].join('\n');

  const maxNodeLatency = Math.max(1, ...result.dagNodes.map((n) => n.latencyMs));

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-[#0F172A]">
      {/* Top Progressive Disclosure Lens Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3.5 sm:px-5">
        <div className="inline-flex items-center rounded-xl border border-slate-800 bg-[#070B14] p-1">
          <button
            type="button"
            onClick={() => onLensChange('executive')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              lens === 'executive'
                ? 'bg-gradient-to-r from-cyan-500/25 to-emerald-500/20 text-white border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            Executive Summary
          </button>
          <button
            type="button"
            onClick={() => onLensChange('telemetry')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              lens === 'telemetry'
                ? 'bg-violet-500/20 text-violet-100 border border-violet-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-violet-400" />
            Deep Telemetry
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              Audit · Matrix · Diff · A/B
            </span>
          </button>
        </div>

        {/* Quick 1-Click CRM Export Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleCopy('quick-hubspot', hubspotJsonStr)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-amber-500/40 hover:text-amber-200"
          >
            {copiedKey === 'quick-hubspot' ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Code2 className="h-3 w-3 text-amber-400" />
            )}
            HubSpot JSON
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                `warroom-sequence-${result.scout.domain}.csv`,
                csvStr,
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-200"
          >
            <FileSpreadsheet className="h-3 w-3 text-emerald-400" />
            Sequence CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                `warroom-brief-${result.scout.domain}.md`,
                markdownStr,
                'text/markdown;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
          >
            <Download className="h-3 w-3 text-cyan-400" />
            Exec Brief .md
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* VIEW 1: EXECUTIVE SUMMARY (5-Second Clarity)                          */}
      {/* ===================================================================== */}
      {lens === 'executive' && (
        <div className="space-y-5 p-4 sm:p-5">
          {/* 4 Executive Hero Metric Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-emerald-500/30 bg-[#070B14] p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Projected Annual Value</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-300">
                {formatUsd(roi.annualSavingsUsd)}
                <span className="ml-1 text-xs font-normal text-slate-400">/yr</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {roi.roiMultiple.toFixed(1)}x ROI on {formatUsd(roi.dealSizeAcvUsd)} ACV
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-[#070B14] p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Payback &amp; Cost of Inaction</span>
                <Briefcase className="h-4 w-4 text-amber-400" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-amber-300">
                {roi.paybackMonths} <span className="text-sm font-normal">months</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-rose-300">
                Delay costs {formatUsd(roi.monthlyCostOfInactionUsd)}/mo
              </div>
            </div>

            <div className="rounded-xl border border-cyan-500/30 bg-[#070B14] p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Red-Team Critic Lift</span>
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono">
                <span className="text-2xl font-bold text-white">
                  {result.finalCritique.totalScore}/100
                </span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-xs font-semibold text-emerald-300">
                  +{result.metrics.scoreGain} pts
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {result.scoreProgression.join(' → ')} · {result.converged ? 'CONVERGED' : 'MAX BOUND'}
              </div>
            </div>

            <div className="rounded-xl border border-violet-500/30 bg-[#070B14] p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Claim Grounding Audit</span>
                <CheckCircle2 className="h-4 w-4 text-violet-400" />
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-violet-200">
                {result.finalCritique.verifiedClaimCount}/{result.finalCritique.totalAuditedClaims}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {result.metrics.claimsQuarantinedV1} V1 claims quarantined → 0 final
              </div>
            </div>
          </div>

          {/* Interactive Evidence Verification Strip */}
          {selectedEvidence && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-950/20 px-4 py-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                <span className="rounded bg-cyan-400 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-950">
                  [{selectedEvidence.id}]
                </span>
                <div>
                  <p className="text-slate-100">{selectedEvidence.claim}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-cyan-300/80">
                    Tool: {selectedEvidence.toolName} · Source: {selectedEvidence.source} · Confidence:{' '}
                    {Math.round(selectedEvidence.confidence * 100)}%
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                Click any [E#] tag below to verify
              </span>
            </div>
          )}

          {/* Coordinated 4-Artifact Outreach Deck */}
          <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'email', label: 'Day-1 Cold Email', icon: Mail, meta: `${result.finalDraft.wordCounts.coldEmail}w` },
                  { id: 'linkedin', label: 'Day-3 LinkedIn DM', icon: MessageSquare, meta: `${result.finalDraft.wordCounts.linkedinDm}w` },
                  { id: 'memo', label: 'Day-7 Executive Memo', icon: FileText, meta: `${result.finalDraft.wordCounts.executiveMemo}w` },
                  { id: 'battlecard', label: '1-Page Battlecard', icon: ShieldCheck, meta: 'Sales' },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = artifactTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setArtifactTab(tab.id as ArtifactChannel)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0F172A]/70 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                      <span className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] text-slate-300">
                        {tab.meta}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (artifactTab === 'email') {
                    handleCopy(
                      'artifact',
                      `Subject: ${result.finalDraft.coldEmail.subject}\n\n${result.finalDraft.coldEmail.body}`
                    );
                  } else if (artifactTab === 'linkedin') {
                    handleCopy('artifact', result.finalDraft.linkedinDm);
                  } else if (artifactTab === 'memo') {
                    handleCopy(
                      'artifact',
                      `${result.finalDraft.executiveMemo.title}\nTo: ${result.finalDraft.executiveMemo.recipient}\n\n${result.finalDraft.executiveMemo.body}`
                    );
                  } else {
                    handleCopy('artifact', battlecardTextExport);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 font-mono text-[11px] text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200"
              >
                {copiedKey === 'artifact' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Artifact
                  </>
                )}
              </button>
            </div>

            {artifactTab === 'email' && (
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-800 bg-[#0F172A]/80 px-3.5 py-2.5 text-xs">
                  <span className="font-mono text-[11px] text-slate-400">SUBJECT: </span>
                  <span className="font-semibold text-white">
                    {result.finalDraft.coldEmail.subject}
                  </span>
                </div>
                <div className="whitespace-pre-line text-sm leading-relaxed text-slate-200">
                  <CitedText
                    text={result.finalDraft.coldEmail.body}
                    validIds={validEvidenceIds}
                    selectedId={selectedEvidenceId}
                    onSelectEvidence={setSelectedEvidenceId}
                  />
                </div>
              </div>
            )}

            {artifactTab === 'linkedin' && (
              <div className="space-y-4">
                <p className="text-sm leading-relaxed text-slate-200">
                  <CitedText
                    text={result.finalDraft.linkedinDm}
                    validIds={validEvidenceIds}
                    selectedId={selectedEvidenceId}
                    onSelectEvidence={setSelectedEvidenceId}
                  />
                </p>
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-3 text-xs">
                  <span className="font-mono text-[10px] uppercase text-emerald-400">
                    Sequence Context · Day 3 Follow-Up
                  </span>
                  <p className="mt-1 text-slate-300">
                    Coordinated directly with Day-1 Cold Email and targets {result.input.targetPersona} with a crisp{' '}
                    {result.finalDraft.wordCounts.linkedinDm}-word mobile-scannable ask.
                  </p>
                </div>
              </div>
            )}

            {artifactTab === 'memo' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-500/30 bg-violet-950/20 px-4 py-3">
                  <div>
                    <div className="font-mono text-[10px] uppercase text-violet-300">
                      Day-7 Executive Sponsor Memo · To: {result.finalDraft.executiveMemo.recipient}
                    </div>
                    <h4 className="mt-0.5 text-sm font-bold text-white">
                      {result.finalDraft.executiveMemo.title}
                    </h4>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {result.finalDraft.executiveMemo.keyMetrics.map((km, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-2 font-mono text-[11px] text-emerald-300"
                    >
                      {km}
                    </div>
                  ))}
                </div>

                <div className="whitespace-pre-line text-sm leading-relaxed text-slate-200">
                  <CitedText
                    text={result.finalDraft.executiveMemo.body}
                    validIds={validEvidenceIds}
                    selectedId={selectedEvidenceId}
                    onSelectEvidence={setSelectedEvidenceId}
                  />
                </div>
              </div>
            )}

            {artifactTab === 'battlecard' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3.5">
                    <div className="font-mono text-[10px] uppercase text-cyan-400">
                      Executive Summary
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      <CitedText
                        text={result.finalDraft.battlecard.executiveSummary}
                        validIds={validEvidenceIds}
                        selectedId={selectedEvidenceId}
                        onSelectEvidence={setSelectedEvidenceId}
                      />
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3.5">
                    <div className="font-mono text-[10px] uppercase text-amber-400">
                      Why Now (Trigger Convergence)
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      <CitedText
                        text={result.finalDraft.battlecard.whyNow}
                        validIds={validEvidenceIds}
                        selectedId={selectedEvidenceId}
                        onSelectEvidence={setSelectedEvidenceId}
                      />
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3.5">
                    <div className="font-mono text-[10px] uppercase text-rose-400">
                      Competitive Landmine / Trap
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      <CitedText
                        text={result.finalDraft.battlecard.competitiveTrap}
                        validIds={validEvidenceIds}
                        selectedId={selectedEvidenceId}
                        onSelectEvidence={setSelectedEvidenceId}
                      />
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3.5">
                    <div className="font-mono text-[10px] uppercase text-emerald-400">
                      Grounded ROI Proof
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      <CitedText
                        text={result.finalDraft.battlecard.roiProof}
                        validIds={validEvidenceIds}
                        selectedId={selectedEvidenceId}
                        onSelectEvidence={setSelectedEvidenceId}
                      />
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3.5">
                    <div className="mb-2 font-mono text-[10px] uppercase text-violet-400">
                      Buying Committee Objection Handlers
                    </div>
                    <div className="space-y-2">
                      {result.finalDraft.battlecard.objectionHandlers.map((o, i) => (
                        <div
                          key={i}
                          className="rounded border border-slate-800 bg-[#070B14] p-2.5 text-xs"
                        >
                          <p className="font-medium text-rose-300">{o.objection}</p>
                          <p className="mt-1 text-slate-300">
                            <CitedText
                              text={o.counter}
                              validIds={validEvidenceIds}
                              selectedId={selectedEvidenceId}
                              onSelectEvidence={setSelectedEvidenceId}
                            />
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3.5">
                    <div className="mb-2 font-mono text-[10px] uppercase text-cyan-400">
                      Discovery Questions
                    </div>
                    <ul className="space-y-2 text-xs text-slate-300">
                      {result.finalDraft.battlecard.discoveryQuestions.map((q, i) => (
                        <li
                          key={i}
                          className="rounded border border-slate-800 bg-[#070B14] p-2.5 leading-relaxed"
                        >
                          <span className="mr-1.5 font-mono text-cyan-400">Q{i + 1}.</span>
                          <CitedText
                            text={q}
                            validIds={validEvidenceIds}
                            selectedId={selectedEvidenceId}
                            onSelectEvidence={setSelectedEvidenceId}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Subtle Bridge CTA to Deep Telemetry */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#070B14]/70 px-4 py-3 text-xs">
            <span className="text-slate-400">
              Want to audit every sentence-level claim, Power/Interest matrix, objection tree, token waterfall, or A/B run diff?
            </span>
            <button
              type="button"
              onClick={() => onLensChange('telemetry')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25"
            >
              <Layers className="h-3.5 w-3.5" />
              Open Deep Telemetry
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: DEEP TELEMETRY (Technical Reviewer Inspection Suite)          */}
      {/* ===================================================================== */}
      {lens === 'telemetry' && (
        <div>
          {/* Deep Sub-Tabs */}
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-800 bg-[#0B1222] px-4 py-2.5">
            {[
              { id: 'claim-audit', label: `Claim Audit & V1→V${result.totalIterations} Diff`, icon: ShieldAlert },
              { id: 'committee-roi', label: 'Buying Committee & ROI Math', icon: Users },
              { id: 'waterfall', label: 'Token Waterfall & Trace', icon: Activity },
              { id: 'exports', label: 'CRM & Sequence Exporter', icon: FileCheck2 },
              { id: 'compare', label: `A/B Compare (${runHistory.length})`, icon: Scale },
            ].map((t) => {
              const Icon = t.icon;
              const active = deepTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onDeepTabChange(t.id as DeepSubTab)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                      : 'border border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5">
            {/* DEEP TAB 1: CLAIM AUDIT MATRIX, QUARANTINE LOG, RUBRIC & DIFF */}
            {deepTab === 'claim-audit' && (
              <div className="space-y-5">
                {/* Iteration Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] text-slate-400">
                      INSPECT ITERATION:
                    </span>
                    {result.iterations.map((it) => (
                      <button
                        key={it.version}
                        type="button"
                        onClick={() => setSelectedVersion(it.version)}
                        className={`rounded-lg border px-3 py-1 font-mono text-xs font-semibold transition ${
                          activeIteration.version === it.version
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700 bg-[#070B14] text-slate-400 hover:text-white'
                        }`}
                      >
                        V{it.version} · {it.critique.totalScore}/100{' '}
                        {it.critique.passed ? '✓' : '✗'}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {activeIteration.critique.verifiedClaimCount}/
                    {activeIteration.critique.totalAuditedClaims} claims VERIFIED ·{' '}
                    {activeIteration.critique.quarantinedClaims.length} quarantined
                  </span>
                </div>

                {/* Sentence-Level Claim-to-Evidence Audit Matrix */}
                <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                      Sentence-Level Claim-to-Evidence Audit Matrix · V{activeIteration.version}
                    </h3>
                    <span className="font-mono text-[10px] text-slate-400">
                      Every sentence verified against Scout [E1..E{result.scout.evidence.length}] + ROI registry
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                          <th className="py-2 pr-3">ID</th>
                          <th className="py-2 pr-3">Channel</th>
                          <th className="py-2 pr-3">Audited Claim / Sentence</th>
                          <th className="py-2 pr-3">Evidence</th>
                          <th className="py-2 pr-3">Verdict</th>
                          <th className="py-2">Critic Audit Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {activeIteration.critique.claimAudit.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-900/40">
                            <td className="py-2 pr-3 font-mono text-[11px] text-cyan-300">
                              {row.id}
                            </td>
                            <td className="py-2 pr-3 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                              {row.channel}
                            </td>
                            <td className="py-2 pr-3 text-slate-200 max-w-md">
                              {row.claimText}
                            </td>
                            <td className="py-2 pr-3 font-mono text-[10px] whitespace-nowrap">
                              {row.citedEvidenceIds.length > 0 ? (
                                row.citedEvidenceIds.map((cid) => (
                                  <span
                                    key={cid}
                                    className={`mr-1 rounded px-1 py-0.5 ${
                                      validEvidenceIds.has(cid)
                                        ? 'bg-cyan-500/15 text-cyan-300'
                                        : 'bg-rose-500/20 text-rose-300'
                                    }`}
                                  >
                                    [{cid}]
                                  </span>
                                ))
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                            <td className="py-2 pr-3 whitespace-nowrap">
                              <span
                                className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                                  row.verdict === 'VERIFIED'
                                    ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                    : row.verdict === 'BUZZWORD'
                                      ? 'border border-amber-500/30 bg-amber-500/15 text-amber-300'
                                      : 'border border-rose-500/40 bg-rose-500/15 text-rose-300'
                                }`}
                              >
                                {row.verdict}
                              </span>
                            </td>
                            <td className="py-2 font-mono text-[10px] text-slate-400">
                              {row.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Quarantined Claims Log (shows V1 quarantines & remediation status) */}
                {firstIteration.critique.quarantinedClaims.length > 0 && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-950/15 p-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase text-rose-300">
                        <AlertOctagon className="h-4 w-4" />
                        Quarantined Claims Remediation Log ({firstIteration.critique.quarantinedClaims.length} caught in V1)
                      </div>
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                        {lastIteration.critique.quarantinedClaims.length === 0
                          ? 'ALL REMEDIATED BY FINAL'
                          : `${lastIteration.critique.quarantinedClaims.length} REMAINING`}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {firstIteration.critique.quarantinedClaims.map((q) => (
                        <div
                          key={`${q.version}-${q.id}`}
                          className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-rose-500/20 bg-[#070B14] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="mr-2 font-mono text-[10px] font-bold text-rose-400">
                              [{q.violationType}] {q.channel}
                            </span>
                            <p className="mt-0.5 text-slate-200 line-through decoration-rose-400/60">
                              {q.claimText}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                              {q.reason}
                            </p>
                          </div>
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              q.disposition === 'REMEDIATED'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {q.disposition}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5-Dimension Rubric + Diagnostics */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="space-y-3 rounded-xl border border-slate-800 bg-[#070B14] p-4 lg:col-span-6">
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                      5-Dimension Critic Rubric · V{activeIteration.version}
                    </h3>
                    {activeIteration.critique.dimensions.map((dim) => {
                      const pct = Math.round((dim.score / dim.maxScore) * 100);
                      const barColor =
                        pct >= 85 ? 'bg-emerald-400' : pct >= 60 ? 'bg-amber-400' : 'bg-rose-400';
                      return (
                        <div key={dim.key}>
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-200">{dim.name}</span>
                            <span className="font-mono font-semibold text-white">
                              {dim.score}/{dim.maxScore}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="mt-1 font-mono text-[10px] text-slate-400">{dim.notes}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Side-by-Side V1 -> Final Diff */}
                  <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4 lg:col-span-6">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-white">
                        <GitCompare className="h-4 w-4 text-cyan-400" />
                        V1 ({firstIteration.critique.totalScore}) → V{lastIteration.version} (
                        {lastIteration.critique.totalScore}) Diff
                      </h3>
                    </div>
                    {result.iterations.length === 1 ? (
                      <p className="font-mono text-xs text-slate-400">
                        Only 1 iteration executed (maxRetries=1 or passed on V1).
                      </p>
                    ) : (
                      <div className="space-y-3">
                        <div className="rounded-lg border border-rose-500/30 bg-rose-950/15 p-3">
                          <div className="mb-1 font-mono text-[10px] font-bold text-rose-300">
                            BEFORE · V1 REJECTED ({firstIteration.critique.totalScore}/100)
                          </div>
                          <div className="mb-1.5 font-mono text-[11px] text-rose-200 line-through decoration-rose-400/70">
                            Subject: {firstIteration.draft.coldEmail.subject}
                          </div>
                          <pre className="whitespace-pre-wrap font-mono text-[10.5px] leading-relaxed text-rose-200/85">
                            {firstIteration.draft.coldEmail.body}
                          </pre>
                        </div>
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-3">
                          <div className="mb-1 font-mono text-[10px] font-bold text-emerald-300">
                            AFTER · V{lastIteration.version}{' '}
                            {lastIteration.critique.passed ? 'PASSED' : 'FINAL'} (
                            {lastIteration.critique.totalScore}/100)
                          </div>
                          <div className="mb-1.5 font-mono text-[11px] text-emerald-200">
                            Subject: {lastIteration.draft.coldEmail.subject}
                          </div>
                          <pre className="whitespace-pre-wrap font-mono text-[10.5px] leading-relaxed text-emerald-100/95">
                            {lastIteration.draft.coldEmail.body}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* DEEP TAB 2: BUYING COMMITTEE POWER/INTEREST MATRIX, OBJECTION TREES, ROI & EVIDENCE */}
            {deepTab === 'committee-roi' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Power/Interest 2x2 Matrix SVG */}
                  <div className="lg:col-span-6">
                    <PowerInterestMatrixSvg result={result} />
                  </div>

                  {/* Interactive ROI & Cost-of-Inaction Quantifier Breakdown */}
                  <div className="rounded-xl border border-emerald-500/30 bg-[#070B14] p-4 lg:col-span-6">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                        ROI &amp; Business-Case Quantifier ({roi.confidenceBand} Band)
                      </span>
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        {roi.roiMultiple.toFixed(1)}x ROI
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-2.5">
                        <div className="font-mono text-[9px] uppercase text-slate-400">Deal ACV</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-white">
                          {formatUsd(roi.dealSizeAcvUsd)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-2.5">
                        <div className="font-mono text-[9px] uppercase text-slate-400">Annual Savings</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-emerald-300">
                          {formatUsd(roi.annualSavingsUsd)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-2.5">
                        <div className="font-mono text-[9px] uppercase text-slate-400">Payback</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-cyan-300">
                          {roi.paybackMonths} mo
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-2.5">
                        <div className="font-mono text-[9px] uppercase text-slate-400">Monthly Inaction</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-rose-300">
                          {formatUsd(roi.monthlyCostOfInactionUsd)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-2.5">
                        <div className="font-mono text-[9px] uppercase text-slate-400">Quarterly Inaction</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-amber-300">
                          {formatUsd(roi.quarterlyCostOfInactionUsd)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-2.5">
                        <div className="font-mono text-[9px] uppercase text-slate-400">3-Year Net Value</div>
                        <div className="mt-0.5 font-mono text-sm font-bold text-emerald-200">
                          {formatUsd(roi.threeYearNpvUsd)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-3">
                      {roi.assumptions.map((a, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 font-mono text-[10px]"
                        >
                          <span className="text-slate-400">{a.label}</span>
                          <span className="text-slate-200">
                            {a.value}{' '}
                            <span className="text-cyan-400">[{a.sourceEvidenceId}]</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Buying Committee Personas + Interactive Objection Trees */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                  {result.strategist.personas.map((p) => {
                    const isOpen = expandedPersona === p.role;
                    return (
                      <div
                        key={p.role}
                        className="rounded-xl border border-slate-800 bg-[#070B14] p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              p.role === 'Champion'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : p.role === 'Economic Buyer'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {p.role}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            P:{p.powerScore} · I:{p.interestScore} · {p.stance}
                          </span>
                        </div>

                        <h4 className="mt-2 text-sm font-semibold text-white">{p.title}</h4>
                        <p className="mt-1.5 text-xs text-emerald-300/90">{p.winTheme}</p>

                        <button
                          type="button"
                          onClick={() => setExpandedPersona(isOpen ? null : p.role)}
                          className="mt-3 flex w-full items-center justify-between rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 font-mono text-[10px] text-cyan-300 hover:border-cyan-500/40"
                        >
                          <span>Objection Tree ({p.objectionTree.length} branches)</span>
                          {isOpen ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>

                        {isOpen && (
                          <div className="mt-2.5 space-y-2">
                            {p.objectionTree.map((branch, idx) => (
                              <div
                                key={idx}
                                className="rounded-lg border border-slate-800 bg-[#0B1222] p-2.5 text-[11px]"
                              >
                                <div className="font-mono text-[9px] uppercase text-amber-400">
                                  Trigger: {branch.trigger}
                                </div>
                                <p className="mt-1 font-semibold text-rose-300">
                                  &ldquo;{branch.objection}&rdquo;
                                </p>
                                <p className="mt-1 text-slate-400">
                                  <strong className="text-slate-300">Root Cause:</strong>{' '}
                                  {branch.rootCause}
                                </p>
                                <p className="mt-1 text-emerald-300">
                                  <strong>Rebuttal:</strong> {branch.rebuttal}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Scout Evidence Registry */}
                <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                      Scout Verified Evidence Registry ({result.scout.evidence.length} records · 4 Parallel Tools)
                    </h3>
                    <span className="font-mono text-[10px] text-slate-400">
                      Parallel Wall Time: {result.scout.parallelWallTimeMs}ms · Web Fetch:{' '}
                      {result.scout.liveFetch.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {result.scout.evidence.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-xs font-bold text-cyan-300">
                              [{ev.id}]
                            </span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                              {ev.toolName}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-emerald-400">
                            {Math.round(ev.confidence * 100)}% conf
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-200">{ev.claim}</p>
                        <p className="mt-1 font-mono text-[10px] text-slate-500">{ev.source}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* DEEP TAB 3: TOKEN & LATENCY WATERFALL + AGENT TRACE */}
            {deepTab === 'waterfall' && (
              <div className="space-y-5">
                {/* 7-Node Cost & Latency Waterfall Table */}
                <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                      7-Node DAG Latency, Token &amp; Cost Waterfall
                    </h3>
                    <span className="font-mono text-[11px] text-emerald-300">
                      Total: {result.metrics.totalLatencyMs}ms ·{' '}
                      {(result.metrics.totalTokensIn + result.metrics.totalTokensOut).toLocaleString()}{' '}
                      tokens · ${result.metrics.totalCostUsd.toFixed(5)} ({result.metrics.billingMode})
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {result.dagNodes.map((node) => {
                      const pct = Math.max(8, Math.round((node.latencyMs / maxNodeLatency) * 100));
                      return (
                        <div
                          key={node.nodeId}
                          className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-800/80 bg-[#0F172A]/60 px-3 py-2 font-mono text-[11px]"
                        >
                          <div className="col-span-3 truncate font-semibold text-white">
                            {node.label}
                          </div>
                          <div className="col-span-4">
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                          <div className="col-span-2 text-right text-cyan-300">
                            {node.latencyMs}ms
                          </div>
                          <div className="col-span-2 text-right text-slate-300">
                            {node.tokensIn}→{node.tokensOut}
                          </div>
                          <div className="col-span-1 text-right text-emerald-300">
                            ${node.costUsd.toFixed(4)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Full Execution Timeline */}
                <ExecutionTimeline result={result} />
              </div>
            )}

            {/* DEEP TAB 4: CRM & SEQUENCE EXPORTER */}
            {deepTab === 'exports' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'hubspot', label: 'HubSpot Deal Payload JSON' },
                      { id: 'csv', label: 'Outreach Sequence CSV' },
                      { id: 'markdown', label: 'Executive Markdown Brief' },
                      { id: 'raw-json', label: 'Full Run Telemetry JSON' },
                    ].map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setExportFormat(fmt.id as ExportFormat)}
                        className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] font-medium transition ${
                          exportFormat === fmt.id
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                            : 'border-slate-700 bg-[#070B14] text-slate-400 hover:text-white'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const content =
                          exportFormat === 'hubspot'
                            ? hubspotJsonStr
                            : exportFormat === 'csv'
                              ? csvStr
                              : exportFormat === 'markdown'
                                ? markdownStr
                                : rawJsonStr;
                        handleCopy(`exp-${exportFormat}`, content);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-cyan-500/40"
                    >
                      {copiedKey === `exp-${exportFormat}` ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (exportFormat === 'hubspot') {
                          downloadFile(
                            `hubspot-deal-${result.scout.domain}.json`,
                            hubspotJsonStr,
                            'application/json'
                          );
                        } else if (exportFormat === 'csv') {
                          downloadFile(
                            `warroom-sequence-${result.scout.domain}.csv`,
                            csvStr,
                            'text/csv;charset=utf-8'
                          );
                        } else if (exportFormat === 'markdown') {
                          downloadFile(
                            `warroom-brief-${result.scout.domain}.md`,
                            markdownStr,
                            'text/markdown;charset=utf-8'
                          );
                        } else {
                          downloadFile(
                            `warroom-${result.scout.domain}-${result.runId}.json`,
                            rawJsonStr,
                            'application/json'
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 font-mono text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </button>
                  </div>
                </div>

                <pre className="max-h-[520px] overflow-auto rounded-xl border border-slate-800 bg-[#070B14] p-4 font-mono text-[11px] leading-relaxed text-cyan-100/90">
                  {exportFormat === 'hubspot'
                    ? hubspotJsonStr
                    : exportFormat === 'csv'
                      ? csvStr
                      : exportFormat === 'markdown'
                        ? markdownStr
                        : rawJsonStr}
                </pre>
              </div>
            )}

            {/* DEEP TAB 5: A/B RUN COMPARISON */}
            {deepTab === 'compare' && (
              <RunComparisonView
                history={runHistory}
                runAId={compareRunAId}
                runBId={compareRunBId}
                onSelectRunA={onSelectCompareA}
                onSelectRunB={onSelectCompareB}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
