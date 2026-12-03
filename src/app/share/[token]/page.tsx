'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  calculateCfoBusinessCase,
  EPISTEMIC_TIER_META,
  LAB_FIELD_ORDER,
  PROSPECT_EDITABLE_BASELINE_KEYS,
  type BusinessCaseLabFieldKey,
  type BusinessCaseLabInputs,
  type EpistemicTier,
} from '@/lib/agent/businessCaseLab';
import type { PublicSharedBusinessCaseView } from '@/lib/agent/businessCaseShare';

function formatUsd(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

function tierBadgeStyle(tier: EpistemicTier): string {
  switch (tier) {
    case 'customer_provided':
      return 'border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]';
    case 'independently_verified':
      return 'border-[#2563EB]/30 bg-[#EFF6FF] text-[#1D4ED8]';
    case 'seller_assumption':
      return 'border-[#D97706]/35 bg-[#FFFBEB] text-[#92400E]';
    case 'ai_hypothesis':
      return 'border-[#7C3AED]/30 bg-[#F5F3FF] text-[#5B21B6]';
  }
}

export default function SharedProspectBusinessCasePage() {
  const params = useParams<{ token: string }>();
  const rawToken = typeof params?.token === 'string' ? params.token : '';

  const [sharedCase, setSharedCase] = useState<PublicSharedBusinessCaseView | null>(null);
  const [draftInputs, setDraftInputs] = useState<BusinessCaseLabInputs | null>(null);
  const [dirtyFields, setDirtyFields] = useState<Set<BusinessCaseLabFieldKey>>(new Set());
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ code?: string; message: string } | null>(null);

  const [actorName, setActorName] = useState('');
  const [actorEmail, setActorEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const [commentBody, setCommentBody] = useState('');
  const [commentField, setCommentField] = useState<string>('');
  const [postingComment, setPostingComment] = useState(false);

  const loadSharedCase = useCallback(async () => {
    if (!rawToken) return;
    setLoading(true);
    setErrorState(null);
    try {
      const res = await fetch(`/api/business-cases/share/${encodeURIComponent(rawToken)}`);
      const data = await res.json();
      if (!res.ok) {
        setErrorState({ code: data.code, message: data.error || 'Unable to open shared link.' });
        setSharedCase(null);
        return;
      }
      const sc = data.sharedCase as PublicSharedBusinessCaseView;
      setSharedCase(sc);
      setDraftInputs(sc.report.inputs);
      setDirtyFields(new Set());
      if (sc.prospectName && !actorName) {
        setActorName(sc.prospectName);
      }
    } catch {
      setErrorState({ message: 'Network error loading shared business case.' });
    } finally {
      setLoading(false);
    }
  }, [rawToken, actorName]);

  useEffect(() => {
    void loadSharedCase();
  }, [loadSharedCase]);

  const liveReport = useMemo(() => {
    if (!draftInputs || !sharedCase) return null;
    return calculateCfoBusinessCase({
      ...draftInputs,
      discountRateWacc: sharedCase.report.discountRateWacc,
    });
  }, [draftInputs, sharedCase]);

  const handleFieldValueChange = (key: BusinessCaseLabFieldKey, nextVal: number) => {
    if (!draftInputs || !sharedCase?.allowProspectEdit) return;
    setDraftInputs((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [key]: {
          ...prev[key],
          value: Number.isFinite(nextVal) ? nextVal : 0,
          epistemicTier: 'customer_provided',
          sourceNote: `Edited live by ${actorName.trim() || 'Prospect Reviewer'} (pending save).`,
        },
      };
    });
    setDirtyFields((prev) => new Set(prev).add(key));
  };

  const handleSaveBaselineUpdates = async () => {
    if (!draftInputs || !sharedCase || dirtyFields.size === 0) return;
    setSaving(true);
    setStatusBanner(null);
    try {
      const updates: Record<string, { value: number; sourceNote: string }> = {};
      for (const key of dirtyFields) {
        updates[key] = {
          value: draftInputs[key].value,
          sourceNote: `Customer-provided operating baseline updated by ${actorName.trim() || 'Prospect Reviewer'}.`,
        };
      }
      const res = await fetch(`/api/business-cases/share/${encodeURIComponent(rawToken)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorName: actorName.trim() || 'Prospect Reviewer',
          actorEmail: actorEmail.trim() || undefined,
          updates,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusBanner({ ok: false, text: data.error || 'Failed to save updates.' });
        return;
      }
      const updated = data.sharedCase as PublicSharedBusinessCaseView;
      setSharedCase(updated);
      setDraftInputs(updated.report.inputs);
      setDirtyFields(new Set());
      setStatusBanner({
        ok: true,
        text: `Saved ${Object.keys(updates).length} customer-provided baseline adjustment(s) (Model v${updated.version}) and logged to audit trail.`,
      });
    } catch {
      setStatusBanner({ ok: false, text: 'Network error saving baseline adjustments.' });
    } finally {
      setSaving(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim() || !sharedCase) return;
    setPostingComment(true);
    setStatusBanner(null);
    try {
      const res = await fetch(`/api/business-cases/share/${encodeURIComponent(rawToken)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: actorName.trim() || 'Prospect Reviewer',
          authorEmail: actorEmail.trim() || undefined,
          fieldKey: commentField || undefined,
          body: commentBody.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusBanner({ ok: false, text: data.error || 'Failed to submit comment.' });
        return;
      }
      setSharedCase(data.sharedCase as PublicSharedBusinessCaseView);
      setCommentBody('');
      setCommentField('');
      setStatusBanner({ ok: true, text: 'Review comment recorded in shared audit trail.' });
    } catch {
      setStatusBanner({ ok: false, text: 'Network error posting review comment.' });
    } finally {
      setPostingComment(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <div className="exec-card mx-auto max-w-md rounded-2xl p-8">
          <Calculator className="mx-auto h-7 w-7 animate-pulse text-[#2563EB]" />
          <p className="mt-3 text-sm font-medium text-[#111318]">
            Verifying HMAC-signed collaborative business case link...
          </p>
        </div>
      </div>
    );
  }

  if (errorState || !sharedCase || !liveReport || !draftInputs) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="exec-card rounded-2xl border-[#DC2626]/30 p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#DC2626]" />
          <div className="mt-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#DC2626]">
            {errorState?.code || 'ACCESS_UNAVAILABLE'}
          </div>
          <h1 className="mt-2 font-serif text-3xl text-[#111318]">
            Shared Business Case Link Unavailable
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[#4B5563]">
            {errorState?.message || 'This expiring collaborative link is invalid, expired, or revoked.'}
          </p>
        </div>
      </div>
    );
  }

  const editableSet = new Set(PROSPECT_EDITABLE_BASELINE_KEYS);

  return (
    <div className="min-h-screen bg-[#F7F6F2] px-4 py-8 text-[#111318]">
      <div className="mx-auto max-w-[1220px] space-y-6">
        {/* Executive Header */}
        <header className="exec-card rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-semibold text-[#2563EB]">
                  <Building2 className="h-3 w-3" />
                  WarRoom AI · Collaborative CFO Business Case
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-0.5 text-[#4B5563]">
                  <Clock className="h-3 w-3" />
                  Expires {new Date(sharedCase.expiresAt).toLocaleString()}
                </span>
                {sharedCase.allowProspectEdit ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#065F46]">
                    <CheckCircle2 className="h-3 w-3" />
                    Interactive Baseline Editing Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] px-2.5 py-0.5 font-semibold text-[#4B5563]">
                    <Lock className="h-3 w-3" />
                    View &amp; Comment Only
                  </span>
                )}
              </div>
              <h1 className="font-serif text-3xl text-[#111318]">{sharedCase.title}</h1>
              <p className="text-xs text-[#4B5563]">
                Prepared for <strong>{sharedCase.accountName}</strong>
                {sharedCase.companyDomain ? ` (${sharedCase.companyDomain})` : ''} by{' '}
                <strong>{sharedCase.sellerOrgName}</strong> · Revision v{sharedCase.version}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={actorName}
                onChange={(e) => setActorName(e.target.value)}
                placeholder="Your Name (e.g. CFO / VP Ops)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs"
              />
              <input
                type="email"
                value={actorEmail}
                onChange={(e) => setActorEmail(e.target.value)}
                placeholder="Work Email (optional)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* 4-Tier Epistemic Provenance Legend & Audit Strip */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#ECEAE3] pt-4 sm:grid-cols-4">
            {(['customer_provided', 'independently_verified', 'seller_assumption', 'ai_hypothesis'] as EpistemicTier[]).map(
              (tier) => (
                <div
                  key={tier}
                  className={`rounded-xl border px-3 py-2 text-xs ${tierBadgeStyle(tier)}`}
                >
                  <div className="font-mono text-[10px] font-bold uppercase">
                    {EPISTEMIC_TIER_META[tier].label}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold tabular-nums">
                    {liveReport.epistemicAudit.counts[tier]} / {liveReport.epistemicAudit.totalLineItems}
                  </div>
                </div>
              )
            )}
          </div>

          <div className="mt-3 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
            <strong>Epistemic Disclosure:</strong> {liveReport.epistemicAudit.disclaimer}{' '}
            {liveReport.epistemicAudit.pilotHypothesisDisclosure}
          </div>
        </header>

        {statusBanner && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-medium ${
              statusBanner.ok
                ? 'border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]'
                : 'border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {statusBanner.text}
          </div>
        )}

        {/* Main 12-Col Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 5 cols: Four-Tier Line Items (Editable Customer Operating Baseline) */}
          <section className="exec-card rounded-2xl p-5 space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111318]">
                  Operating Baseline &amp; Cost Inputs
                </h2>
                <p className="text-[11.5px] text-[#6B7280]">
                  Adjust customer baseline figures below to recalculate scenarios instantly. Saved edits are tagged Customer-Provided.
                </p>
              </div>
              {sharedCase.allowProspectEdit && (
                <button
                  type="button"
                  disabled={saving || dirtyFields.size === 0}
                  onClick={() => void handleSaveBaselineUpdates()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-45"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : `Save (${dirtyFields.size})`}
                </button>
              )}
            </div>

            <div className="space-y-3">
              {LAB_FIELD_ORDER.map((key) => {
                const item = draftInputs[key];
                const canEdit = sharedCase.allowProspectEdit && editableSet.has(key);
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[#111318]">
                        {item.label}{' '}
                        <span className="font-mono text-[10px] font-normal text-[#6B7280]">
                          ({item.unit})
                        </span>
                      </label>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${tierBadgeStyle(item.epistemicTier)}`}
                      >
                        {EPISTEMIC_TIER_META[item.epistemicTier].label}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        disabled={!canEdit}
                        value={item.value}
                        onChange={(e) => handleFieldValueChange(key, Number(e.target.value))}
                        className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 font-mono text-xs text-[#111318] disabled:bg-[#F3F4F6] disabled:text-[#6B7280]"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#6B7280]">{item.sourceNote}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right 7 cols: Conservative / Base / Aggressive Scenarios + 2D Sensitivity + Risk + Comments */}
          <div className="space-y-6 lg:col-span-7">
            {/* Scenario Outcomes */}
            <section className="exec-card rounded-2xl p-5">
              <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-3">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="text-sm font-semibold text-[#111318]">
                    Conservative / Base / Aggressive Financial Outcomes
                  </h2>
                </div>
                <span className="font-mono text-[10.5px] text-[#6B7280]">
                  WACC {(liveReport.discountRateWacc * 100).toFixed(0)}% · Deterministic
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(
                  [
                    liveReport.scenarios.conservative,
                    liveReport.scenarios.base,
                    liveReport.scenarios.aggressive,
                  ] as const
                ).map((sc) => (
                  <div
                    key={sc.scenario}
                    className={`rounded-xl border p-4 ${
                      sc.scenario === 'base'
                        ? 'border-[#2563EB]/40 bg-[#F8FAFF]'
                        : 'border-[#ECEAE3] bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4B5563]">
                      {sc.scenario}
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#111318] tabular-nums">
                      {formatUsd(sc.threeYearNetValueUsd)}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">Net 3-Year Value</div>
                    <dl className="mt-3 space-y-1 border-t border-[#ECEAE3] pt-2 font-mono text-[11px] tabular-nums">
                      <div className="flex justify-between">
                        <dt className="text-[#6B7280]">3Y ROI %</dt>
                        <dd className="font-semibold text-[#111318]">
                          {sc.roiPct !== null ? `${sc.roiPct}%` : 'N/A'}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#6B7280]">Payback</dt>
                        <dd className="font-semibold text-[#2563EB]">
                          {sc.paybackMonths !== null ? `${sc.paybackMonths} mo` : '>60 mo / N/A'}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#6B7280]">3Y NPV</dt>
                        <dd className="font-semibold">{formatUsd(sc.threeYearNpvUsd)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#6B7280]">3Y Total Cost</dt>
                        <dd>{formatUsd(sc.threeYearTotalCostUsd)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#6B7280]">Hours Reclaimed/yr</dt>
                        <dd>{sc.annualEmployeeHoursRecovered.toLocaleString('en-US')} hrs</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            </section>

            {/* 2D Sensitivity Matrix */}
            <section className="exec-card rounded-2xl p-5">
              <h2 className="text-sm font-semibold text-[#111318]">
                2D Sensitivity Matrix (Productivity Realization vs. Deployment Ramp)
              </h2>
              <p className="mt-0.5 text-[11.5px] text-[#6B7280]">
                Cells show Net 3-Year Value and Payback Months under deterministic sensitivity perturbations.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
                  <thead>
                    <tr className="border-b border-[#E5E3DC] text-[#6B7280]">
                      <th className="py-2 pr-3">Realization \ Ramp</th>
                      {liveReport.sensitivityMatrix.rampColumns.map((col) => (
                        <th key={col} className="px-2 py-2 text-right">
                          {col} mo ramp
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEAE3]">
                    {liveReport.sensitivityMatrix.rows.map((row) => (
                      <tr key={row.multiplierLabel}>
                        <td className="py-2 pr-3 font-semibold text-[#111318]">
                          {row.multiplierLabel}
                        </td>
                        {row.cells.map((cell) => (
                          <td key={`${row.multiplierLabel}-${cell.rampMonths}`} className="px-2 py-2 text-right">
                            <div
                              className={
                                cell.threeYearNetValueUsd >= 0
                                  ? 'font-semibold text-[#059669]'
                                  : 'font-semibold text-[#DC2626]'
                              }
                            >
                              {formatUsd(cell.threeYearNetValueUsd)}
                            </div>
                            <div className="text-[10px] text-[#6B7280]">
                              {cell.paybackMonths !== null ? `${cell.paybackMonths}m` : 'N/A'}
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Risk Assumptions Register */}
            <section className="exec-card rounded-2xl p-5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#EA580C]" />
                <h2 className="text-sm font-semibold text-[#111318]">
                  Risk Assumptions &amp; Validation Guardrails
                </h2>
              </div>
              <div className="mt-3 space-y-2">
                {liveReport.riskAssumptions.map((risk) => (
                  <div
                    key={risk.id}
                    className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111318]">{risk.title}</span>
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-[9.5px] uppercase text-[#4B5563]">
                        {risk.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-[#4B5563]">{risk.assumptionDetail}</p>
                    <p className="mt-1 text-[11px] font-medium text-[#2563EB]">
                      Mitigation: {risk.mitigation}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Collaborative Review Comments */}
            <section className="exec-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#ECEAE3] pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#2563EB]" />
                  <h2 className="text-sm font-semibold text-[#111318]">
                    CFO &amp; Stakeholder Review Comments ({sharedCase.comments.length})
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#059669]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Audit Logged
                </span>
              </div>

              <form onSubmit={handlePostComment} className="space-y-2.5">
                <div className="flex flex-wrap gap-2">
                  <select
                    value={commentField}
                    onChange={(e) => setCommentField(e.target.value)}
                    className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs text-[#111318]"
                  >
                    <option value="">General Business Case Comment</option>
                    {LAB_FIELD_ORDER.map((k) => (
                      <option key={k} value={k}>
                        Line Item: {draftInputs[k].label}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Share finance questions, baseline clarifications, or approval conditions..."
                  className="w-full rounded-xl border border-[#D5D2C8] bg-white p-3 text-xs text-[#111318]"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={postingComment || commentBody.trim().length < 3}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F2937] disabled:opacity-45"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {postingComment ? 'Posting...' : 'Post Review Comment'}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {sharedCase.comments.length === 0 ? (
                  <p className="text-xs text-[#6B7280]">
                    No review comments posted yet. Add a question or baseline validation note above.
                  </p>
                ) : (
                  sharedCase.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#111318]">
                          {c.authorName}{' '}
                          <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#2563EB]">
                            {c.authorRole}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-[#6B7280]">
                          {new Date(c.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {c.fieldKey && (
                        <div className="mt-1 font-mono text-[10px] text-[#2563EB]">
                          Field: {c.fieldKey}
                        </div>
                      )}
                      <p className="mt-1.5 text-[#374151]">{c.body}</p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
