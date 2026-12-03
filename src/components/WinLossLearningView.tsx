'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { BusinessImpactCard } from '@/components/BusinessImpactCard';
import type { AccountDigitalTwinView, StakeholderRole } from '@/lib/agent/businessCaseModel';
import type {
  RetrospectiveLearningBrief,
  WinLossDealStatus,
  WinLossLearningRecord,
} from '@/lib/agent/winLossLearning';

export function WinLossLearningView() {
  const [records, setRecords] = useState<WinLossLearningRecord[]>([]);
  const [brief, setBrief] = useState<RetrospectiveLearningBrief | null>(null);
  const [accounts, setAccounts] = useState<AccountDigitalTwinView[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Structured Win-Loss form
  const [accountId, setAccountId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [dealStatus, setDealStatus] = useState<WinLossDealStatus>('lost');
  const [actualAcvUsd, setActualAcvUsd] = useState('');
  const [competitorInvolved, setCompetitorInvolved] = useState('');
  const [incorrectHypothesesText, setIncorrectHypothesesText] = useState('');
  const [missingStakeholderTitle, setMissingStakeholderTitle] = useState('');
  const [missingStakeholderRole, setMissingStakeholderRole] =
    useState<StakeholderRole>('economic_buyer');
  const [missingStakeholderImpact, setMissingStakeholderImpact] = useState('');
  const [objectionText, setObjectionText] = useState('');
  const [objectionOutcome, setObjectionOutcome] = useState<'overcome' | 'unresolved'>('unresolved');
  const [discoveryQuestion, setDiscoveryQuestion] = useState('');
  const [unsupportedField, setUnsupportedField] = useState('productivityImprovementPct');
  const [unsupportedFinding, setUnsupportedFinding] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wlRes, accRes] = await Promise.all([
        fetch('/api/winloss-learning'),
        fetch('/api/accounts'),
      ]);
      if (wlRes.ok) {
        const wlData = await wlRes.json();
        setRecords(wlData.records ?? []);
        setBrief(wlData.brief ?? null);
      }
      if (accRes.ok) {
        const accData = await accRes.json();
        setAccounts(accData.accounts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedAcc = accounts.find((a) => a.id === accountId);
    const resolvedCompany = companyName.trim() || selectedAcc?.companyName || '';
    if (!resolvedCompany) return;

    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch('/api/winloss-learning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: accountId || undefined,
          companyName: resolvedCompany,
          dealStatus,
          actualAcvUsd: actualAcvUsd ? Number(actualAcvUsd) : undefined,
          competitorInvolved: competitorInvolved.trim() || undefined,
          incorrectInitialHypotheses: incorrectHypothesesText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          missingStakeholders: missingStakeholderTitle.trim()
            ? [
                {
                  title: missingStakeholderTitle.trim(),
                  role: missingStakeholderRole,
                  impactNote:
                    missingStakeholderImpact.trim() || 'Identified late in evaluation cycle.',
                },
              ]
            : [],
          recurringObjections: objectionText.trim()
            ? [
                {
                  objection: objectionText.trim(),
                  resolutionOutcome: objectionOutcome,
                },
              ]
            : [],
          effectiveDiscoveryQuestions: discoveryQuestion.trim() ? [discoveryQuestion.trim()] : [],
          unsupportedBusinessCaseAssumptions: unsupportedFinding.trim()
            ? [
                {
                  fieldKey: unsupportedField,
                  actualFinding: unsupportedFinding.trim(),
                },
              ]
            : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || 'Failed to record win-loss outcome.' });
        return;
      }
      setCompanyName('');
      setActualAcvUsd('');
      setCompetitorInvolved('');
      setIncorrectHypothesesText('');
      setMissingStakeholderTitle('');
      setMissingStakeholderImpact('');
      setObjectionText('');
      setDiscoveryQuestion('');
      setUnsupportedFinding('');
      setShowForm(false);
      setBanner({
        ok: true,
        text: `Recorded Win-Loss Learning (${data.record.id}) for human review. Scoring models were NOT auto-mutated.`,
      });
      await loadData();
    } catch {
      setBanner({ ok: false, text: 'Network error recording win-loss learning.' });
    } finally {
      setBusy(false);
    }
  };

  const handleReviewDecision = async (
    learningId: string,
    decision: 'reviewed_approved' | 'archived'
  ) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch('/api/winloss-learning', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learningId, decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || 'Review action requires Partner/Admin role.' });
        return;
      }
      setBanner({ ok: true, text: `Updated ${learningId} -> ${decision.replace(/_/g, ' ')}.` });
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <section className="exec-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
              <Trophy className="h-3 w-3" />
              Deal Intelligence &amp; Win-Loss Learning Loop
            </span>
            <h1 className="mt-2 font-serif text-3xl text-[#111318]">
              Documented Win-Loss Retrospectives &amp; Empirical Outcomes
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
              Capture incorrect initial hypotheses, missing stakeholders, recurring objections,
              effective discovery questions, and unsupported business-case assumptions. Generates
              retrospective learning briefs for <strong>human review</strong> — scoring models are
              never auto-mutated without offline evaluation.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#374151] hover:bg-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Documented Deal Outcome
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#059669]/30 bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#065F46]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            <strong>Governance Invariant:</strong>{' '}
            {brief?.governanceInvariant ||
              'Human review and offline evaluation are required before updating scoring rubrics or prompts. Scoring models are NEVER auto-mutated.'}
          </span>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mt-4 space-y-3 rounded-xl border border-[#2563EB]/25 bg-[#F8FAFF] p-4"
          >
            <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#2563EB]">
              Record Documented Win-Loss Learning (5 Diagnostic Dimensions)
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <select
                value={accountId}
                onChange={(e) => {
                  setAccountId(e.target.value);
                  const found = accounts.find((a) => a.id === e.target.value);
                  if (found) setCompanyName(found.companyName);
                }}
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
              >
                <option value="">Select Account (or enter below)</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.companyName}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Account Company Name"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
              />
              <select
                value={dealStatus}
                onChange={(e) => setDealStatus(e.target.value as WinLossDealStatus)}
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
              >
                <option value="won">Closed Won</option>
                <option value="lost">Closed Lost</option>
                <option value="no_decision">No Decision</option>
                <option value="stalled">Stalled</option>
              </select>
              <input
                type="number"
                value={actualAcvUsd}
                onChange={(e) => setActualAcvUsd(e.target.value)}
                placeholder="Actual ACV USD (optional)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <textarea
                rows={2}
                value={incorrectHypothesesText}
                onChange={(e) => setIncorrectHypothesesText(e.target.value)}
                placeholder="1. Incorrect initial hypotheses (one per line)..."
                className="rounded-lg border border-[#D5D2C8] bg-white p-2.5 text-xs"
              />
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={missingStakeholderTitle}
                    onChange={(e) => setMissingStakeholderTitle(e.target.value)}
                    placeholder="2. Missing stakeholder title (e.g. CISO)"
                    className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={missingStakeholderRole}
                    onChange={(e) => setMissingStakeholderRole(e.target.value as StakeholderRole)}
                    className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="economic_buyer">Economic Buyer</option>
                    <option value="blocker">Blocker</option>
                    <option value="technical_evaluator">Technical Evaluator</option>
                    <option value="champion">Champion</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={missingStakeholderImpact}
                  onChange={(e) => setMissingStakeholderImpact(e.target.value)}
                  placeholder="Impact of missing this stakeholder..."
                  className="w-full rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={objectionText}
                  onChange={(e) => setObjectionText(e.target.value)}
                  placeholder="3. Recurring objection encountered..."
                  className="flex-1 rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
                />
                <select
                  value={objectionOutcome}
                  onChange={(e) =>
                    setObjectionOutcome(e.target.value as 'overcome' | 'unresolved')
                  }
                  className="rounded-lg border border-[#D5D2C8] bg-white px-2 py-1.5 text-xs"
                >
                  <option value="unresolved">Unresolved</option>
                  <option value="overcome">Overcome</option>
                </select>
              </div>
              <input
                type="text"
                value={discoveryQuestion}
                onChange={(e) => setDiscoveryQuestion(e.target.value)}
                placeholder="4. Effective discovery question that surfaced real truth..."
                className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <select
                value={unsupportedField}
                onChange={(e) => setUnsupportedField(e.target.value)}
                className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="currentAnnualOperatingCostUsd">5. BC Field: Annual Operating Cost</option>
                <option value="productivityImprovementPct">5. BC Field: Productivity Improvement %</option>
                <option value="rampMonths">5. BC Field: Deployment Ramp Months</option>
                <option value="monthlyProcessVolume">5. BC Field: Monthly Volume</option>
                <option value="implementationCostUsd">5. BC Field: Implementation Cost</option>
              </select>
              <input
                type="text"
                value={unsupportedFinding}
                onChange={(e) => setUnsupportedFinding(e.target.value)}
                placeholder="Why business-case assumption proved unsupported..."
                className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs text-[#4B5563]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {busy ? 'Recording...' : 'Save Documented Outcome'}
              </button>
            </div>
          </form>
        )}
      </section>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.ok
              ? 'border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Retrospective Learning Brief */}
      {brief && (
        <section className="exec-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE3] pb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[#2563EB]" />
              <h2 className="text-sm font-semibold text-[#111318]">
                Retrospective Learning Brief for Human Review ({brief.totalDealsAnalyzed} Deal(s))
              </h2>
            </div>
            <span className="font-mono text-[10px] text-[#059669]">
              autoMutatedScoringModels: false
            </span>
          </div>

          <p className="text-xs leading-relaxed text-[#374151]">{brief.executiveSummary}</p>

          {brief.proposalsForHumanReview.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Proposals Awaiting Human Review (Zero Auto-Applied Changes)
              </div>
              {brief.proposalsForHumanReview.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase text-[#2563EB]">
                      {p.area.replace(/_/g, ' ')}
                    </span>
                    <span className="rounded-full bg-[#FFFBEB] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#92400E]">
                      {p.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-[#111318]">{p.recommendation}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Logged Win-Loss Records */}
      <section className="exec-card rounded-2xl p-6 space-y-3">
        <h2 className="text-sm font-semibold text-[#111318]">
          Documented Win-Loss Outcomes ({records.length})
        </h2>
        {loading ? (
          <p className="text-xs text-[#6B7280]">Loading win-loss records...</p>
        ) : records.length === 0 ? (
          <p className="text-xs text-[#6B7280]">
            No documented deal outcomes recorded yet in this organisation.
          </p>
        ) : (
          <div className="space-y-3">
            {records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-4 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#111318]">{rec.companyName}</span>
                    <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#2563EB]">
                      {rec.dealStatus.replace(/_/g, ' ')}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] text-[#4B5563]">
                      {rec.reviewStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  {rec.reviewStatus === 'pending_human_review' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReviewDecision(rec.id, 'reviewed_approved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#047857]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Mark Reviewed
                      </button>
                    </div>
                  )}
                </div>

                {rec.incorrectInitialHypotheses.length > 0 && (
                  <p className="text-[#4B5563]">
                    <strong>Incorrect Hypotheses:</strong> {rec.incorrectInitialHypotheses.join(' · ')}
                  </p>
                )}
                {rec.missingStakeholders.length > 0 && (
                  <p className="text-[#4B5563]">
                    <strong>Missing Stakeholders:</strong>{' '}
                    {rec.missingStakeholders.map((m) => `${m.title} (${m.role})`).join(', ')}
                  </p>
                )}
                {rec.recurringObjections.length > 0 && (
                  <p className="text-[#4B5563]">
                    <strong>Objections:</strong>{' '}
                    {rec.recurringObjections
                      .map((o) => `${o.objection} [${o.resolutionOutcome}]`)
                      .join(' · ')}
                  </p>
                )}
                {rec.unsupportedBusinessCaseAssumptions.length > 0 && (
                  <p className="text-[#4B5563]">
                    <strong>Unsupported BC Assumptions:</strong>{' '}
                    {rec.unsupportedBusinessCaseAssumptions
                      .map((u) => `${u.fieldKey}: ${u.actualFinding}`)
                      .join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Honest Empirical Outcomes Ledger Card */}
      <BusinessImpactCard />
    </div>
  );
}
