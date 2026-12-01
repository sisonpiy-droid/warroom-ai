'use client';

import {
  AlertOctagon,
  Check,
  Code2,
  Copy,
  Download,
  FileCheck2,
  GitCompare,
  Mail,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type { EvidenceItem, RunResult } from '@/lib/agent/types';

type WorkspaceSubTab = 'deliverables' | 'critic-diff' | 'intel' | 'json';

interface ResultsWorkspaceProps {
  result: RunResult;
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

export function ResultsWorkspace({ result }: ResultsWorkspaceProps) {
  const [subTab, setSubTab] = useState<WorkspaceSubTab>('deliverables');
  const [selectedVersion, setSelectedVersion] = useState<number>(
    result.iterations.length
  );
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(
    result.scout.evidence[0]?.id ?? null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const validEvidenceIds = new Set(result.scout.evidence.map((e) => e.id));
  const selectedEvidence: EvidenceItem | undefined = result.scout.evidence.find(
    (e) => e.id === selectedEvidenceId
  );

  // Guard selectedVersion when switching between runs with fewer iterations
  const safeVersionIdx = Math.min(
    Math.max(0, selectedVersion - 1),
    result.iterations.length - 1
  );
  const activeIteration = result.iterations[safeVersionIdx];
  const firstIteration = result.iterations[0];
  const lastIteration = result.iterations[result.iterations.length - 1];

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `warroom-${result.scout.domain}-${result.runId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const battlecardTextExport = [
    `# ${result.input.companyName} — WarRoom AI Battlecard`,
    `Product: ${result.input.sellerProduct}`,
    `Executive Summary: ${result.finalDraft.battlecard.executiveSummary}`,
    `Why Now: ${result.finalDraft.battlecard.whyNow}`,
    `Competitive Trap: ${result.finalDraft.battlecard.competitiveTrap}`,
    `ROI Proof: ${result.finalDraft.battlecard.roiProof}`,
    'Objection Handlers:',
    ...result.finalDraft.battlecard.objectionHandlers.map(
      (o) => `- ${o.objection} -> ${o.counter}`
    ),
    'Discovery Questions:',
    ...result.finalDraft.battlecard.discoveryQuestions.map((q) => `- ${q}`),
  ].join('\n');

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0F172A]">
      {/* Workspace Sub-Tab Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setSubTab('deliverables')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              subTab === 'deliverables'
                ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                : 'border border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Outreach &amp; Battlecard
          </button>
          <button
            type="button"
            onClick={() => setSubTab('critic-diff')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              subTab === 'critic-diff'
                ? 'border border-rose-500/40 bg-rose-500/15 text-rose-200'
                : 'border border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <GitCompare className="h-3.5 w-3.5" />
            Critic Rubric &amp; V1→V{result.totalIterations} Diff
          </button>
          <button
            type="button"
            onClick={() => setSubTab('intel')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              subTab === 'intel'
                ? 'border border-violet-500/40 bg-violet-500/15 text-violet-200'
                : 'border border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Evidence &amp; Buying Committee
          </button>
          <button
            type="button"
            onClick={() => setSubTab('json')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              subTab === 'json'
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'border border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            JSON Export
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownloadJson}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
        >
          <Download className="h-3.5 w-3.5" />
          Export JSON
        </button>
      </div>

      {/* TAB 1: OUTREACH & BATTLECARD */}
      {subTab === 'deliverables' && (
        <div className="space-y-4 p-4 sm:p-5">
          {/* Interactive Citation Inspector Strip */}
          {selectedEvidence && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/30 bg-cyan-950/20 px-3.5 py-2.5 text-xs">
              <div className="flex items-start gap-2">
                <span className="rounded bg-cyan-400 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-950">
                  [{selectedEvidence.id}]
                </span>
                <div>
                  <p className="text-slate-100">{selectedEvidence.claim}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-cyan-300/80">
                    Source: {selectedEvidence.source} · Confidence:{' '}
                    {Math.round(selectedEvidence.confidence * 100)}%
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                Click any [E#] tag below to inspect source
              </span>
            </div>
          )}

          {/* Cold Email + LinkedIn DM */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Cold Email */}
            <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4 xl:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                    Verified Cold Email (V{result.finalDraft.version})
                  </h3>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {result.finalDraft.wordCounts.coldEmail} words
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'email',
                      `Subject: ${result.finalDraft.coldEmail.subject}\n\n${result.finalDraft.coldEmail.body}`
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
                >
                  {copiedKey === 'email' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>

              <div className="mb-3 rounded border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs">
                <span className="font-mono text-[11px] text-slate-400">
                  SUBJECT:{' '}
                </span>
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

            {/* LinkedIn DM */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#070B14] p-4 xl:col-span-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-emerald-400" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                      LinkedIn DM
                    </h3>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {result.finalDraft.wordCounts.linkedinDm} words
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('dm', result.finalDraft.linkedinDm)
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-200"
                  >
                    {copiedKey === 'dm' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>

                <p className="text-sm leading-relaxed text-slate-200">
                  <CitedText
                    text={result.finalDraft.linkedinDm}
                    validIds={validEvidenceIds}
                    selectedId={selectedEvidenceId}
                    onSelectEvidence={setSelectedEvidenceId}
                  />
                </p>
              </div>

              <div className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                  Quantified ROI Headline
                </div>
                <p className="mt-1 text-xs font-semibold text-white">
                  {result.strategist.roi.headlineMetric}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                  Payback: {result.strategist.roi.paybackPeriod}
                </p>
              </div>
            </div>
          </div>

          {/* 1-Page Sales Battlecard */}
          <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-violet-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                  1-Page Account Sales Battlecard
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('battlecard', battlecardTextExport)}
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[11px] text-slate-300 hover:border-violet-500/40 hover:text-violet-200"
              >
                {copiedKey === 'battlecard' ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy Battlecard
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3">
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

              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3">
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

              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3">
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

              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3">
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

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3">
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

              <div className="rounded-lg border border-slate-800 bg-[#0F172A]/70 p-3">
                <div className="mb-2 font-mono text-[10px] uppercase text-cyan-400">
                  Discovery Questions
                </div>
                <ul className="space-y-2 text-xs text-slate-300">
                  {result.finalDraft.battlecard.discoveryQuestions.map((q, i) => (
                    <li
                      key={i}
                      className="rounded border border-slate-800 bg-[#070B14] p-2.5 leading-relaxed"
                    >
                      <span className="mr-1.5 font-mono text-cyan-400">
                        Q{i + 1}.
                      </span>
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
        </div>
      )}

      {/* TAB 2: CRITIC RUBRIC & V1 -> FINAL DIFF */}
      {subTab === 'critic-diff' && (
        <div className="space-y-4 p-4 sm:p-5">
          {/* Version Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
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
              Threshold &ge; {result.input.criticThreshold}/100
            </span>
          </div>

          {/* 5-Dimension Rubric Bars */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-[#070B14] p-4 lg:col-span-6">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                5-Dimension Critic Rubric · V{activeIteration.version}
              </h3>
              {activeIteration.critique.dimensions.map((dim) => {
                const pct = Math.round((dim.score / dim.maxScore) * 100);
                const barColor =
                  pct >= 85
                    ? 'bg-emerald-400'
                    : pct >= 60
                      ? 'bg-amber-400'
                      : 'bg-rose-400';
                return (
                  <div key={dim.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">
                        {dim.name}
                      </span>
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
                    <p className="mt-1 font-mono text-[10px] text-slate-400">
                      {dim.notes}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Diagnostics & Violations */}
            <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4 lg:col-span-6">
              <h3 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-white">
                Red-Team Diagnostics · V{activeIteration.version}
              </h3>
              {activeIteration.critique.diagnostics.length === 0 ? (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-4 text-xs text-emerald-200">
                  <p className="font-semibold">
                    Zero violations detected on V{activeIteration.version}.
                  </p>
                  <p className="mt-1 text-emerald-300/80">
                    All claims are grounded in verified Scout IDs with zero
                    banned buzzwords and a crisp executive CTA.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeIteration.critique.diagnostics.map((d, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg border p-3 text-xs ${
                        d.severity === 'critical'
                          ? 'border-rose-500/40 bg-rose-950/25'
                          : 'border-amber-500/40 bg-amber-950/20'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <AlertOctagon
                          className={`h-3.5 w-3.5 ${
                            d.severity === 'critical'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                          }`}
                        />
                        <span className="font-mono text-[10px] font-bold uppercase text-white">
                          {d.code}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          · {d.category}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-200">{d.message}</p>
                      <p className="mt-1 font-mono text-[10px] text-cyan-300">
                        Fix: {d.requiredFix}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* V1 vs Final Diff Viewer */}
          <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitCompare className="h-4 w-4 text-cyan-400" />
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                  V1 ({firstIteration.critique.totalScore}/100) → Final V
                  {lastIteration.version} ({lastIteration.critique.totalScore}/100)
                  Diff Viewer
                </h3>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="rounded bg-rose-500/15 px-2 py-0.5 text-rose-300">
                  - {firstIteration.critique.bannedBuzzwordsFound.length} fluff /{' '}
                  {firstIteration.critique.ungroundedClaims.length +
                    firstIteration.critique.invalidCitations.length}{' '}
                  unverified
                </span>
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                  + {lastIteration.draft.citedEvidenceIds.length} verified cites
                </span>
              </div>
            </div>

            {result.iterations.length === 1 ? (
              <p className="font-mono text-xs text-slate-400">
                Only 1 iteration executed (maxRetries=1 or passed immediately).
                Increase Max Retries to inspect revision diff.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {/* V1 Rejected Draft */}
                <div className="rounded-lg border border-rose-500/30 bg-rose-950/10 p-3">
                  <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-rose-300">
                      BEFORE · V1 Draft (REJECTED {firstIteration.critique.totalScore}/100)
                    </span>
                  </div>
                  <div className="mb-2 rounded bg-rose-950/40 px-2.5 py-1.5 font-mono text-xs text-rose-200 line-through decoration-rose-400/70">
                    Subject: {firstIteration.draft.coldEmail.subject}
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-rose-200/90">
                    {firstIteration.draft.coldEmail.body}
                  </pre>
                  <div className="mt-3 border-t border-rose-500/20 pt-2 font-mono text-[11px] text-rose-300/80">
                    <span className="font-semibold">LinkedIn DM: </span>
                    {firstIteration.draft.linkedinDm}
                  </div>
                </div>

                {/* Final Passing Draft */}
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/10 p-3">
                  <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-emerald-300">
                      AFTER · V{lastIteration.version} Draft (
                      {lastIteration.critique.passed ? 'PASSED' : 'FINAL'}{' '}
                      {lastIteration.critique.totalScore}/100)
                    </span>
                  </div>
                  <div className="mb-2 rounded bg-emerald-950/40 px-2.5 py-1.5 font-mono text-xs text-emerald-200">
                    Subject: {lastIteration.draft.coldEmail.subject}
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-emerald-100/95">
                    {lastIteration.draft.coldEmail.body}
                  </pre>
                  <div className="mt-3 border-t border-emerald-500/20 pt-2 font-mono text-[11px] text-emerald-200/90">
                    <span className="font-semibold">LinkedIn DM: </span>
                    {lastIteration.draft.linkedinDm}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SCOUT EVIDENCE & BUYING COMMITTEE */}
      {subTab === 'intel' && (
        <div className="space-y-4 p-4 sm:p-5">
          {/* Scout Evidence Registry */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Scout Agent · Cited Evidence Registry ({result.scout.evidence.length})
              </h3>
              <span className="rounded border border-slate-700 bg-[#070B14] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                Live Web Fetch: {result.scout.liveFetch.status.toUpperCase()} (
                {result.scout.liveFetch.latencyMs}ms)
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {result.scout.evidence.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg border border-slate-800 bg-[#070B14] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-xs font-bold text-cyan-300">
                        [{ev.id}]
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                        {ev.category}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-emerald-400">
                      {Math.round(ev.confidence * 100)}% conf
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-200">
                    {ev.claim}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-slate-500">
                    {ev.source}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Buying Committee Personas */}
          <div>
            <h3 className="mb-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-violet-300">
              Strategist Agent · Buying Committee Personas &amp; ROI Math
            </h3>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {result.strategist.personas.map((p) => (
                <div
                  key={p.role}
                  className="rounded-lg border border-slate-800 bg-[#070B14] p-3.5"
                >
                  <div className="flex items-center justify-between">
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
                    <div className="flex gap-1">
                      {p.citedEvidenceIds.map((id) => (
                        <span
                          key={id}
                          className="font-mono text-[10px] text-cyan-400"
                        >
                          [{id}]
                        </span>
                      ))}
                    </div>
                  </div>
                  <h4 className="mt-2 text-sm font-semibold text-white">
                    {p.title}
                  </h4>
                  <ul className="mt-2 space-y-1 text-xs text-slate-300">
                    {p.painPoints.map((pt, i) => (
                      <li key={i}>• {pt}</li>
                    ))}
                  </ul>
                  <div className="mt-2.5 border-t border-slate-800 pt-2 text-[11px]">
                    <p className="text-rose-300">
                      <strong>Objection:</strong> {p.likelyObjection}
                    </p>
                    <p className="mt-1 text-emerald-300">
                      <strong>Win Theme:</strong> {p.winTheme}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-3.5 text-xs">
              <div className="font-mono text-[10px] uppercase text-emerald-400">
                Quantified ROI Model
              </div>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <span className="text-slate-400">Baseline: </span>
                  <span className="text-slate-100">
                    {result.strategist.roi.baselineAssumption}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Projected Impact: </span>
                  <span className="font-semibold text-emerald-300">
                    {result.strategist.roi.projectedAnnualImpact}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Payback Period: </span>
                  <span className="font-mono font-semibold text-cyan-300">
                    {result.strategist.roi.paybackPeriod}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: JSON EXPORT */}
      {subTab === 'json' && (
        <div className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-xs text-slate-400">
              Complete Run Telemetry, Citations, Critic Scores &amp; Trace Payload
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopy('json', JSON.stringify(result, null, 2))
                }
                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 font-mono text-xs text-slate-200 hover:border-cyan-500/40"
              >
                {copiedKey === 'json' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy JSON
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1 rounded bg-cyan-500 px-2.5 py-1 font-mono text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Download className="h-3.5 w-3.5" /> Download .json
              </button>
            </div>
          </div>
          <pre className="max-h-[540px] overflow-auto rounded-lg border border-slate-800 bg-[#070B14] p-4 font-mono text-[11px] leading-relaxed text-cyan-100/90">
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
