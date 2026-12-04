'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, ShieldCheck } from 'lucide-react';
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
    <section data-gsap-card className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E0D5] px-5 py-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
            Measured Business Impact Ledger · Loop E
          </div>
          <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
            Empirical Outcome Tracking — Zero Manufactured Savings
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-[1.55] text-[#5A5852]">
            Pulls real logged outcomes from <code className="font-mono text-[12px]">/api/outcomes</code>.
            Meeting-prep time reduction (e.g. 2h → 15m) is strictly a{' '}
            <strong className="font-medium text-[#171614]">pilot hypothesis</strong> to validate empirically via real logged outcomes, never a fabricated guarantee.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOutcomes()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12.5px] font-medium text-[#171614] hover:bg-[#E1DCCF]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowLogForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-3.5 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] hover:bg-[#9B3B1D]"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Measured Outcome
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {notice && (
          <div
            className={`rounded-md border px-3.5 py-2.5 text-[12.5px] font-medium ${
              notice.ok
                ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {showLogForm && (
          <form
            onSubmit={handleLogOutcome}
            className="space-y-3 rounded-md border border-[#B84A27]/35 bg-[#FFFFFF] p-4"
          >
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#B84A27]">
              Record Empirical Pilot or Deal Outcome
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              >
                <option value="meeting-prep-pilot">Meeting Prep Time Pilot</option>
                <option value="business-case-cfo-review">CFO Business Case Review</option>
                <option value="account-research-cycle">Account Research Cycle</option>
                <option value="deal-outcome">Deal Outcome</option>
              </select>
              <select
                value={metricBasis}
                onChange={(e) => setMetricBasis(e.target.value as MetricBasis)}
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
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
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={actualMinutes}
                onChange={(e) => setActualMinutes(e.target.value)}
                placeholder="Actual minutes (optional)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                required
                value={expectedOutcome}
                onChange={(e) => setExpectedOutcome(e.target.value)}
                placeholder="Expected outcome / pilot hypothesis tested..."
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              />
              <input
                type="text"
                required
                value={actualOutcome}
                onChange={(e) => setActualOutcome(e.target.value)}
                placeholder="Actual verified outcome observed..."
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLogForm(false)}
                className="rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3 py-1.5 text-[12.5px] text-[#171614]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-[#B84A27] px-4 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] hover:bg-[#9B3B1D] disabled:opacity-50"
              >
                {submitting ? 'Logging...' : 'Save to Outcome Ledger'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="py-5 text-center text-[12.5px] text-[#85827A]">
            Loading verified outcome telemetry from /api/outcomes...
          </div>
        ) : totalLogged === 0 ? (
          <div className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF] p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6B4F]" />
              <div className="space-y-1">
                <div className="text-[13.5px] font-semibold text-[#171614]">
                  No Measured Outcomes Logged Yet (Empty Workspace)
                </div>
                <p className="text-[12.5px] leading-[1.55] text-[#5A5852]">
                  WarRoom AI refuses to manufacture customer savings, pipeline lift, or prep-time ROI.
                  Once your team researches real accounts, generates pre-meeting briefs, and records
                  baseline vs. assisted minutes, empirical results will populate here.
                </p>
                <div className="pt-1 font-mono text-[11px] text-[#85827A]">
                  Measured: 0 · User-Reported: 0 · Estimated: 0 · Measured Capacity Recovered: 0 min
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Hairline 3-Column Financial Register (No Icon-Topped SaaS Cards) */}
            <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FFFFFF] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                  Measured Time Recovered
                </div>
                <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#171614] tabular-nums">
                  {summary?.measuredMinutesRecovered ?? 0} min
                </div>
                <p className="mt-1 text-[11.5px] text-[#5A5852]">
                  Across {summary?.measuredCount ?? 0} measured log(s). Capacity recovered != direct cash savings.
                </p>
              </div>

              <div className="p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                  Acceptance Rate
                </div>
                <div className="mt-1.5 font-mono text-[22px] font-semibold text-[#2F6B4F] tabular-nums">
                  {summary?.acceptanceRatePct !== null && summary?.acceptanceRatePct !== undefined
                    ? `${summary.acceptanceRatePct}%`
                    : 'N/A'}
                </div>
                <p className="mt-1 text-[11.5px] text-[#5A5852]">
                  {summary?.acceptedRecommendations ?? 0} accepted / {summary?.rejectedRecommendations ?? 0} rejected recommendations.
                </p>
              </div>

              <div className="p-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">
                  Epistemic Breakdown
                </div>
                <div className="mt-1.5 font-mono text-[15px] font-semibold text-[#171614] tabular-nums">
                  {summary?.measuredCount ?? 0}M · {summary?.userReportedCount ?? 0}U · {summary?.estimatedCount ?? 0}E · {summary?.hypotheticalCount ?? 0}H
                </div>
                <p className="mt-1 text-[11.5px] text-[#5A5852]">
                  {summary?.policyDisclosure}
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#EDE9DF] rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
              {outcomes.slice(0, 5).map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12.5px]"
                >
                  <div>
                    <span className="rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#B84A27]">
                      {o.metricBasis}
                    </span>{' '}
                    <span className="font-medium text-[#171614]">{o.category}</span> —{' '}
                    <span className="text-[#5A5852]">{o.actualOutcome}</span>
                  </div>
                  <span className="font-mono text-[10.5px] text-[#85827A]">
                    {o.createdAt.slice(0, 10)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
