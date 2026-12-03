'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Clock, Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import type { ImpactSummary } from '@/lib/platform/outcomes';
import type { MetricBasis, OutcomeRecord } from '@/lib/platform/types';

export function BusinessImpactCard() {
  const [outcomes, setOutcomes] = useState<OutcomeRecord[]>([]);
  const [summary, setSummary] = useState<ImpactSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLogForm, setShowLogForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [category, setCategory] = useState('meeting-prep-pilot');
  const [metricBasis, setMetricBasis] = useState<MetricBasis>('measured');
  const [baselineMinutes, setBaselineMinutes] = useState('');
  const [actualMinutes, setActualMinutes] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [actualOutcome, setActualOutcome] = useState('');

  const loadOutcomes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/outcomes');
      if (!res.ok) return;
      const data = (await res.json()) as { outcomes: OutcomeRecord[]; summary: ImpactSummary };
      setOutcomes(data.outcomes ?? []);
      setSummary(data.summary ?? null);
    } catch {
      // Preserve honest empty state on network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOutcomes();
  }, [loadOutcomes]);

  const handleLogOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expectedOutcome.trim() || !actualOutcome.trim()) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/outcomes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          metricBasis,
          recommendationAccepted: true,
          baselineMinutes: baselineMinutes ? Number(baselineMinutes) : undefined,
          actualMinutes: actualMinutes ? Number(actualMinutes) : undefined,
          expectedOutcome: expectedOutcome.trim(),
          actualOutcome: actualOutcome.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ ok: false, text: data.error || 'Failed to log outcome.' });
        return;
      }
      setExpectedOutcome('');
      setActualOutcome('');
      setBaselineMinutes('');
      setActualMinutes('');
      setShowLogForm(false);
      setNotice({ ok: true, text: `Logged ${metricBasis.toUpperCase()} outcome to Outcome Ledger.` });
      await loadOutcomes();
    } catch {
      setNotice({ ok: false, text: 'Network error recording outcome.' });
    } finally {
      setSubmitting(false);
    }
  };

  const totalLogged = summary?.totalOutcomesLogged ?? 0;

  return (
    <section data-gsap-card className="exec-card rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEAE3] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
            <ClipboardCheck className="h-3 w-3" />
            Measured Business Impact Ledger (Loop E)
          </span>
          <h2 className="mt-2 font-serif text-2xl text-[#111318]">
            Empirical Outcome Tracking — Zero Manufactured Savings
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-[#4B5563]">
            Pulls real logged outcomes from <code className="font-mono">/api/outcomes</code>.
            Meeting-prep time reduction (e.g. 2h → 15m) is strictly a{' '}
            <strong>pilot hypothesis</strong> to validate empirically via real logged outcomes, never a fabricated guarantee.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOutcomes()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowLogForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Measured Outcome
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            notice.ok
              ? 'border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {showLogForm && (
        <form
          onSubmit={handleLogOutcome}
          className="space-y-3 rounded-xl border border-[#2563EB]/25 bg-[#F8FAFF] p-4"
        >
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
            Record Empirical Pilot or Deal Outcome
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="meeting-prep-pilot">Meeting Prep Time Pilot</option>
              <option value="business-case-cfo-review">CFO Business Case Review</option>
              <option value="account-research-cycle">Account Research Cycle</option>
              <option value="deal-outcome">Deal Outcome</option>
            </select>
            <select
              value={metricBasis}
              onChange={(e) => setMetricBasis(e.target.value as MetricBasis)}
              className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="measured">Basis: Measured</option>
              <option value="user_reported">Basis: User-Reported</option>
              <option value="estimated">Basis: Estimated</option>
              <option value="hypothetical">Basis: Hypothetical</option>
            </select>
            <input
              type="number"
              min={0}
              value={baselineMinutes}
              onChange={(e) => setBaselineMinutes(e.target.value)}
              placeholder="Baseline minutes (optional)"
              className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 font-mono text-xs"
            />
            <input
              type="number"
              min={0}
              value={actualMinutes}
              onChange={(e) => setActualMinutes(e.target.value)}
              placeholder="Actual minutes (optional)"
              className="rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1.5 font-mono text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              required
              value={expectedOutcome}
              onChange={(e) => setExpectedOutcome(e.target.value)}
              placeholder="Expected outcome / pilot hypothesis tested..."
              className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={actualOutcome}
              onChange={(e) => setActualOutcome(e.target.value)}
              placeholder="Actual verified outcome observed..."
              className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLogForm(false)}
              className="rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs text-[#4B5563]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {submitting ? 'Logging...' : 'Save to Outcome Ledger'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-6 text-center text-xs text-[#6B7280]">
          Loading verified outcome telemetry from /api/outcomes...
        </div>
      ) : totalLogged === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D5D2C8] bg-[#FAF9F6] p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#2563EB]" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-[#111318]">
                No Measured Outcomes Logged Yet (Empty Workspace)
              </div>
              <p className="text-xs leading-relaxed text-[#4B5563]">
                WarRoom AI refuses to manufacture customer savings, pipeline lift, or prep-time ROI.
                Once your team researches real accounts, generates pre-meeting briefs, and records
                baseline vs. assisted minutes, empirical results will populate here.
              </p>
              <div className="pt-1 font-mono text-[10.5px] text-[#6B7280]">
                Measured: 0 · User-Reported: 0 · Estimated: 0 · Measured Capacity Recovered: 0 min
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                Measured Time Recovered
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-[#111318] tabular-nums">
                {summary?.measuredMinutesRecovered ?? 0} min
              </div>
              <p className="mt-1 text-[11px] text-[#4B5563]">
                Across {summary?.measuredCount ?? 0} measured log(s). Capacity recovered != direct cash savings.
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                Acceptance Rate
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-[#059669] tabular-nums">
                {summary?.acceptanceRatePct !== null && summary?.acceptanceRatePct !== undefined
                  ? `${summary.acceptanceRatePct}%`
                  : 'N/A'}
              </div>
              <p className="mt-1 text-[11px] text-[#4B5563]">
                {summary?.acceptedRecommendations ?? 0} accepted / {summary?.rejectedRecommendations ?? 0} rejected recommendations.
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#D97706]" />
                Epistemic Breakdown
              </div>
              <div className="mt-2 font-mono text-sm font-bold text-[#111318] tabular-nums">
                {summary?.measuredCount ?? 0}M · {summary?.userReportedCount ?? 0}U · {summary?.estimatedCount ?? 0}E · {summary?.hypotheticalCount ?? 0}H
              </div>
              <p className="mt-1 text-[11px] text-[#4B5563]">
                {summary?.policyDisclosure}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            {outcomes.slice(0, 5).map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#ECEAE3] bg-[#FAF9F6] px-3 py-2 text-xs"
              >
                <div>
                  <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#2563EB]">
                    {o.metricBasis}
                  </span>{' '}
                  <span className="font-semibold text-[#111318]">{o.category}</span> —{' '}
                  <span className="text-[#4B5563]">{o.actualOutcome}</span>
                </div>
                <span className="font-mono text-[10px] text-[#6B7280]">
                  {o.createdAt.slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
