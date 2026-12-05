'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { BusinessImpactCard } from '@/components/BusinessImpactCard';
import { WinLossAccountReadinessChart } from '@/components/WarRoomVisualsV5';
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
    <div className="space-y-7 pb-10">
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Deal Intelligence · Win-Loss Learning Loop
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Documented Win-Loss Retrospectives &amp; Empirical Outcomes
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-[1.55] text-[#5A5852]">
              Capture incorrect initial hypotheses, missing stakeholders, recurring objections,
              effective discovery questions, and unsupported business-case assumptions. Generates
              retrospective learning briefs for{' '}
              <span className="font-medium text-[#171614]">human review</span> — scoring models are
              never auto-mutated without offline evaluation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[13px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Documented Deal Outcome
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-md border border-[#2F6B4F]/30 bg-[#EEF5F1] px-4 py-3 text-[12.5px] leading-[1.5] text-[#2F6B4F]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Governance Invariant:</strong>{' '}
            {brief?.governanceInvariant ||
              'Human review and offline evaluation are required before updating scoring rubrics or prompts. Scoring models are NEVER auto-mutated.'}
          </span>
        </div>

        <div className="mt-5">
          <WinLossAccountReadinessChart
            winLossBreakdown={brief?.breakdown ?? null}
            accounts={accounts}
          />
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mt-5 space-y-3 rounded-md border border-[#B84A27]/35 bg-[#FCFBF8] p-5"
          >
            <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#B84A27]">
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
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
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
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
              <select
                value={dealStatus}
                onChange={(e) => setDealStatus(e.target.value as WinLossDealStatus)}
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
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
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] tabular-nums placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <textarea
                rows={2}
                value={incorrectHypothesesText}
                onChange={(e) => setIncorrectHypothesesText(e.target.value)}
                placeholder="1. Incorrect initial hypotheses (one per line)..."
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] p-2.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={missingStakeholderTitle}
                    onChange={(e) => setMissingStakeholderTitle(e.target.value)}
                    placeholder="2. Missing stakeholder title (e.g. CISO)"
                    className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                  />
                  <select
                    value={missingStakeholderRole}
                    onChange={(e) => setMissingStakeholderRole(e.target.value as StakeholderRole)}
                    className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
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
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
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
                  className="flex-1 rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
                <select
                  value={objectionOutcome}
                  onChange={(e) =>
                    setObjectionOutcome(e.target.value as 'overcome' | 'unresolved')
                  }
                  className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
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
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <select
                value={unsupportedField}
                onChange={(e) => setUnsupportedField(e.target.value)}
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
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
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] sm:col-span-2 focus:border-[#B84A27] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-1.5 text-[12.5px] font-medium text-[#171614] hover:bg-[#E1DCCF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-[#B84A27] px-4 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-50"
              >
                {busy ? 'Recording...' : 'Save Documented Outcome'}
              </button>
            </div>
          </form>
        )}
      </header>

      {banner && (
        <div
          className={`rounded-md border px-4 py-3 text-[13px] font-medium ${
            banner.ok
              ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
              : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Asymmetric 8/4 Retrospective & Proposals Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 cols: Logged Win-Loss Outcomes */}
        <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] lg:col-span-8">
          <div className="border-b border-[#E5E0D5] px-5 py-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
              Deal Retrospective Register
            </div>
            <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
              Documented Win-Loss Outcomes ({records.length})
            </h2>
          </div>

          <div className="bg-[#FFFFFF]">
            {loading ? (
              <p className="p-5 text-[13px] text-[#85827A]">Loading win-loss records...</p>
            ) : records.length === 0 ? (
              <p className="p-6 text-[13px] text-[#5A5852]">
                No documented deal outcomes recorded yet in this organisation.
              </p>
            ) : (
              <div className="divide-y divide-[#EDE9DF]">
                {records.map((rec) => (
                  <div key={rec.id} className="space-y-2 px-5 py-4 text-[13px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#171614]">{rec.companyName}</span>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase ${
                            rec.dealStatus === 'won'
                              ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                              : rec.dealStatus === 'lost'
                                ? 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                                : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                          }`}
                        >
                          {rec.dealStatus.replace(/_/g, ' ')}
                        </span>
                        <span className="rounded border border-[#E5E0D5] bg-[#F5F3EC] px-2 py-0.5 font-mono text-[10px] text-[#5A5852]">
                          {rec.reviewStatus.replace(/_/g, ' ')}
                        </span>
                      </div>
                      {rec.reviewStatus === 'pending_human_review' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReviewDecision(rec.id, 'reviewed_approved')}
                          className="inline-flex items-center gap-1 rounded-md bg-[#2F6B4F] px-2.5 py-1 text-[11.5px] font-medium text-[#FCFBF8] hover:bg-[#24553E]"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Mark Reviewed
                        </button>
                      )}
                    </div>

                    {rec.incorrectInitialHypotheses.length > 0 && (
                      <p className="text-[12.5px] text-[#5A5852]">
                        <strong className="font-medium text-[#171614]">Incorrect Hypotheses:</strong>{' '}
                        {rec.incorrectInitialHypotheses.join(' · ')}
                      </p>
                    )}
                    {rec.missingStakeholders.length > 0 && (
                      <p className="text-[12.5px] text-[#5A5852]">
                        <strong className="font-medium text-[#171614]">Missing Stakeholders:</strong>{' '}
                        {rec.missingStakeholders.map((m) => `${m.title} (${m.role})`).join(', ')}
                      </p>
                    )}
                    {rec.recurringObjections.length > 0 && (
                      <p className="text-[12.5px] text-[#5A5852]">
                        <strong className="font-medium text-[#171614]">Objections:</strong>{' '}
                        {rec.recurringObjections
                          .map((o) => `${o.objection} [${o.resolutionOutcome}]`)
                          .join(' · ')}
                      </p>
                    )}
                    {rec.unsupportedBusinessCaseAssumptions.length > 0 && (
                      <p className="text-[12.5px] text-[#5A5852]">
                        <strong className="font-medium text-[#171614]">Unsupported BC Assumptions:</strong>{' '}
                        {rec.unsupportedBusinessCaseAssumptions
                          .map((u) => `${u.fieldKey}: ${u.actualFinding}`)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right 4 cols: Retrospective Learning Brief & Proposals Rail */}
        <aside className="min-w-0 lg:col-span-4">
          {brief && (
            <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 space-y-4">
              <div className="border-b border-[#E5E0D5] pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                    Human Review Brief
                  </span>
                  <span className="font-mono text-[10px] text-[#2F6B4F]">
                    autoMutated: false
                  </span>
                </div>
                <h2 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                  Retrospective Synthesis ({brief.totalDealsAnalyzed} Deal(s))
                </h2>
              </div>

              <p className="text-[13px] leading-[1.55] text-[#5A5852]">{brief.executiveSummary}</p>

              {brief.proposalsForHumanReview.length > 0 && (
                <div className="border-t border-[#E5E0D5] pt-3">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                    Proposals Awaiting Human Review
                  </div>
                  <div className="mt-2 divide-y divide-[#EDE9DF]">
                    {brief.proposalsForHumanReview.map((p) => (
                      <div key={p.id} className="py-2.5 last:pb-0 text-[12.5px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold uppercase text-[#B84A27]">
                            {p.area.replace(/_/g, ' ')}
                          </span>
                          <span className="rounded border border-[#9A6700]/30 bg-[#FDF8E8] px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[#9A6700]">
                            {p.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="mt-1 leading-[1.5] text-[#171614]">{p.recommendation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </aside>
      </div>

      {/* Honest Empirical Outcomes Ledger Card */}
      <BusinessImpactCard />
    </div>
  );
}
