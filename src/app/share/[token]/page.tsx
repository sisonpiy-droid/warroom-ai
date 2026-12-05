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
import { CfoValuePaybackChart } from '@/components/WarRoomVisualsV5';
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
      return 'border-[#2F6B4F]/35 bg-[#EEF5F1] text-[#2F6B4F]';
    case 'independently_verified':
      return 'border-[#171614]/25 bg-[#EAE6DC] text-[#171614]';
    case 'seller_assumption':
      return 'border-[#9A6700]/35 bg-[#FDF8E8] text-[#9A6700]';
    case 'ai_hypothesis':
      return 'border-[#B84A27]/35 bg-[#FAF0EC] text-[#B84A27]';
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
      if (sc.prospectName) {
        setActorName((prev) => prev || sc.prospectName || '');
      }
    } catch {
      setErrorState({ message: 'Network error loading shared business case.' });
    } finally {
      setLoading(false);
    }
  }, [rawToken]);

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
      <div className="flex min-h-screen items-center justify-center bg-[#F5F3EC] px-4 py-16">
        <div className="w-full max-w-md rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-8 text-center">
          <Calculator className="mx-auto h-6 w-6 animate-pulse text-[#B84A27]" />
          <p className="mt-3 text-[13.5px] font-medium text-[#171614]">
            Verifying HMAC-signed collaborative business case memorandum...
          </p>
        </div>
      </div>
    );
  }

  if (errorState || !sharedCase || !liveReport || !draftInputs) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F3EC] px-4 py-16">
        <div className="w-full max-w-xl rounded-md border border-[#A62B2B]/30 bg-[#FCFBF8] p-8">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A62B2B]">
            <ShieldAlert className="h-4 w-4" />
            <span>{errorState?.code || 'ACCESS_UNAVAILABLE'}</span>
          </div>
          <h1 className="mt-2 font-serif text-[32px] font-normal leading-[1.12] text-[#171614]">
            Shared Business Case Link Unavailable
          </h1>
          <p className="mt-2 text-[14px] leading-[1.55] text-[#5A5852]">
            {errorState?.message || 'This expiring collaborative link is invalid, expired, or revoked.'}
          </p>
        </div>
      </div>
    );
  }

  const editableSet = new Set(PROSPECT_EDITABLE_BASELINE_KEYS);

  return (
    <div className="min-h-screen bg-[#F5F3EC] text-[#171614]">
      {/* Slim Boardroom Top Bar */}
      <div className="border-b border-[#E5E0D5] bg-[#FCFBF8]">
        <div className="mx-auto flex h-13 max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#B84A27]" />
            <span className="font-serif text-[20px] font-normal leading-none text-[#171614]">
              WarRoom AI
            </span>
            <span className="hidden border-l border-[#E5E0D5] pl-2.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#85827A] sm:inline">
              Collaborative CFO Memorandum
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#5A5852]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#85827A]" />
              Expires {new Date(sharedCase.expiresAt).toLocaleString()}
            </span>
            {sharedCase.allowProspectEdit ? (
              <span className="inline-flex items-center gap-1 rounded border border-[#2F6B4F]/30 bg-[#EEF5F1] px-2 py-0.5 text-[10px] font-medium text-[#2F6B4F]">
                <CheckCircle2 className="h-3 w-3" />
                Editable Baseline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded border border-[#E5E0D5] bg-[#EAE6DC] px-2 py-0.5 text-[10px] font-medium text-[#5A5852]">
                <Lock className="h-3 w-3" />
                View &amp; Comment Only
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1280px] space-y-7 px-4 py-8 sm:px-6">
        {/* Executive Dossier Masthead on Parchment */}
        <header className="border-b border-[#E5E0D5] pb-6">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
                <Building2 className="h-3.5 w-3.5 text-[#B84A27]" />
                <span>
                  Prepared for {sharedCase.accountName}
                  {sharedCase.companyDomain ? ` (${sharedCase.companyDomain})` : ''}
                </span>
                <span>·</span>
                <span>Revision v{sharedCase.version}</span>
              </div>
              <h1 className="mt-2 font-serif text-[36px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[42px]">
                {sharedCase.title}
              </h1>
              <p className="mt-1.5 text-[14px] text-[#5A5852]">
                Prepared by <strong className="font-medium text-[#171614]">{sharedCase.sellerOrgName}</strong> ·
                WACC {(liveReport.discountRateWacc * 100).toFixed(0)}% deterministic multi-scenario valuation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={actorName}
                onChange={(e) => setActorName(e.target.value)}
                placeholder="Your Name (e.g. CFO / VP Ops)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
              <input
                type="email"
                value={actorEmail}
                onChange={(e) => setActorEmail(e.target.value)}
                placeholder="Work Email (optional)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
            </div>
          </div>
        </header>

        {statusBanner && (
          <div
            className={`rounded-md border px-4 py-3 text-[13px] font-medium ${
              statusBanner.ok
                ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
            }`}
          >
            {statusBanner.text}
          </div>
        )}

        {/* Asymmetric 12-Col Boardroom Dossier: Financial Sheet (Left 8) + Provenance, Comments & Risks Rail (Right 4) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT 8 COLS: Financial Comparison Exhibit + Editable Operating Baseline + 2D Sensitivity */}
          <div className="min-w-0 space-y-6 lg:col-span-8">
            {/* Exhibit 01: Scenario Outcomes Financial Table */}
            <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                    Exhibit 01 · Multi-Scenario Valuation
                  </div>
                  <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
                    Conservative, Base &amp; Aggressive Financial Outcomes
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-[#85827A]">
                  WACC {(liveReport.discountRateWacc * 100).toFixed(0)}% · Deterministic
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                      <th className="px-5 py-3 font-medium">Metric</th>
                      <th className="px-4 py-3 text-right font-medium">Conservative</th>
                      <th className="bg-[#FAF0EC]/65 px-4 py-3 text-right font-semibold text-[#B84A27]">
                        Base Case
                      </th>
                      <th className="px-5 py-3 text-right font-medium">Aggressive</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9DF] text-[13.5px]">
                    <tr className="bg-[#FCFBF8]/50">
                      <td className="px-5 py-3.5 font-medium text-[#171614]">Net 3-Year Value</td>
                      {(
                        [
                          liveReport.scenarios.conservative,
                          liveReport.scenarios.base,
                          liveReport.scenarios.aggressive,
                        ] as const
                      ).map((sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3.5 text-right font-mono text-[16px] font-semibold tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          } ${sc.threeYearNetValueUsd >= 0 ? 'text-[#171614]' : 'text-[#A62B2B]'}`}
                        >
                          {formatUsd(sc.threeYearNetValueUsd)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-5 py-3 text-[#5A5852]">3-Year Net Present Value</td>
                      {(
                        [
                          liveReport.scenarios.conservative,
                          liveReport.scenarios.base,
                          liveReport.scenarios.aggressive,
                        ] as const
                      ).map((sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] font-medium text-[#171614] tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          }`}
                        >
                          {formatUsd(sc.threeYearNpvUsd)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-5 py-3 text-[#5A5852]">3-Year ROI %</td>
                      {(
                        [
                          liveReport.scenarios.conservative,
                          liveReport.scenarios.base,
                          liveReport.scenarios.aggressive,
                        ] as const
                      ).map((sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] font-medium tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          } ${sc.roiPct !== null && sc.roiPct > 0 ? 'text-[#2F6B4F]' : 'text-[#5A5852]'}`}
                        >
                          {sc.roiPct !== null ? `${sc.roiPct}%` : 'N/A'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-5 py-3 text-[#5A5852]">Payback Period</td>
                      {(
                        [
                          liveReport.scenarios.conservative,
                          liveReport.scenarios.base,
                          liveReport.scenarios.aggressive,
                        ] as const
                      ).map((sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] font-semibold tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45 text-[#B84A27]' : 'text-[#171614]'
                          }`}
                        >
                          {sc.paybackMonths !== null ? `${sc.paybackMonths} mo` : '>60 mo / N/A'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-5 py-3 text-[#5A5852]">3-Year Total Cost</td>
                      {(
                        [
                          liveReport.scenarios.conservative,
                          liveReport.scenarios.base,
                          liveReport.scenarios.aggressive,
                        ] as const
                      ).map((sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] text-[#5A5852] tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          }`}
                        >
                          {formatUsd(sc.threeYearTotalCostUsd)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-5 py-3 text-[#5A5852]">Hours Reclaimed / Year</td>
                      {(
                        [
                          liveReport.scenarios.conservative,
                          liveReport.scenarios.base,
                          liveReport.scenarios.aggressive,
                        ] as const
                      ).map((sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] text-[#5A5852] tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          }`}
                        >
                          {sc.annualEmployeeHoursRecovered.toLocaleString('en-US')} hrs
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Exhibit 01B: Interactive 4-Tier CFO Net Value & Payback Visualization */}
            <CfoValuePaybackChart report={liveReport} />

            {/* Exhibit 02: Editable Customer Operating Baseline & Cost Schedule */}
            <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                    Exhibit 02 · Interactive Operating Schedule
                  </div>
                  <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
                    Operating Baseline &amp; Cost Inputs
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[#5A5852]">
                    Adjust customer baseline figures below to recalculate scenarios instantly. Saved edits are tagged Customer-Provided.
                  </p>
                </div>
                {sharedCase.allowProspectEdit && (
                  <button
                    type="button"
                    disabled={saving || dirtyFields.size === 0}
                    onClick={() => void handleSaveBaselineUpdates()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-45"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : `Save Updates (${dirtyFields.size})`}
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#EDE9DF]">
                {LAB_FIELD_ORDER.map((key) => {
                  const item = draftInputs[key];
                  const canEdit = sharedCase.allowProspectEdit && editableSet.has(key);
                  return (
                    <div
                      key={key}
                      className="grid grid-cols-1 gap-3 px-5 py-3.5 sm:grid-cols-12 sm:items-center"
                    >
                      <div className="sm:col-span-6">
                        <label className="block text-[13px] font-medium text-[#171614]">
                          {item.label}{' '}
                          <span className="font-mono text-[10.5px] font-normal text-[#85827A]">
                            ({item.unit})
                          </span>
                        </label>
                        <p className="mt-0.5 text-[11.5px] text-[#85827A]">{item.sourceNote}</p>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          disabled={!canEdit}
                          value={item.value}
                          onChange={(e) => handleFieldValueChange(key, Number(e.target.value))}
                          className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-right font-mono text-[13px] font-medium text-[#171614] tabular-nums focus:border-[#B84A27] focus:outline-none disabled:border-[#EDE9DF] disabled:bg-[#F5F3EC] disabled:text-[#85827A]"
                        />
                      </div>
                      <div className="sm:col-span-3 flex sm:justify-end">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-medium ${tierBadgeStyle(item.epistemicTier)}`}
                        >
                          {EPISTEMIC_TIER_META[item.epistemicTier].label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Exhibit 03: 2D Sensitivity Matrix */}
            <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
              <div className="border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                  Exhibit 03 · Deterministic Perturbation Grid
                </div>
                <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
                  2D Sensitivity Matrix (Productivity Realization vs. Deployment Ramp)
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#5A5852]">
                  Cells show Net 3-Year Value and Payback Months under deterministic sensitivity perturbations.
                </p>
              </div>
              <div className="overflow-x-auto px-5 py-4">
                <table className="w-full border-collapse text-left font-mono text-[12px] tabular-nums">
                  <thead>
                    <tr className="border-b border-[#E5E0D5] text-[10.5px] uppercase text-[#85827A]">
                      <th className="py-2.5 pr-4 font-medium">Realization \ Ramp</th>
                      {liveReport.sensitivityMatrix.rampColumns.map((col) => (
                        <th key={col} className="px-3 py-2.5 text-right font-medium">
                          {col} mo ramp
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE9DF]">
                    {liveReport.sensitivityMatrix.rows.map((row) => (
                      <tr key={row.multiplierLabel} className="hover:bg-[#FCFBF8]">
                        <td className="py-2.5 pr-4 font-medium text-[#171614]">
                          {row.multiplierLabel}
                        </td>
                        {row.cells.map((cell) => (
                          <td
                            key={`${row.multiplierLabel}-${cell.rampMonths}`}
                            className="px-3 py-2.5 text-right"
                          >
                            <div
                              className={
                                cell.threeYearNetValueUsd >= 0
                                  ? 'font-semibold text-[#2F6B4F]'
                                  : 'font-semibold text-[#A62B2B]'
                              }
                            >
                              {formatUsd(cell.threeYearNetValueUsd)}
                            </div>
                            <div className="text-[10.5px] text-[#85827A]">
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
          </div>

          {/* RIGHT 4 COLS: Epistemic Audit, Review Comments & Risk Guardrails */}
          <aside className="min-w-0 space-y-6 lg:col-span-4">
            {/* 4-Tier Epistemic Provenance */}
            <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 space-y-4">
              <div className="border-b border-[#E5E0D5] pb-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                  Provenance Audit
                </div>
                <h2 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                  Epistemic Classification
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['customer_provided', 'independently_verified', 'seller_assumption', 'ai_hypothesis'] as EpistemicTier[]).map(
                  (tier) => (
                    <div
                      key={tier}
                      className={`rounded-md border px-3 py-2.5 ${tierBadgeStyle(tier)}`}
                    >
                      <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em]">
                        {EPISTEMIC_TIER_META[tier].label}
                      </div>
                      <div className="mt-1 font-mono text-[18px] font-semibold tabular-nums">
                        {liveReport.epistemicAudit.counts[tier]}
                        <span className="text-[12px] font-normal opacity-75">
                          /{liveReport.epistemicAudit.totalLineItems}
                        </span>
                      </div>
                    </div>
                  )
                )}
              </div>

              <div className="rounded-md border border-[#9A6700]/30 bg-[#FDF8E8] p-3 text-[12px] leading-[1.5] text-[#5A5852]">
                <strong className="font-medium text-[#9A6700]">Epistemic Disclosure:</strong>{' '}
                {liveReport.epistemicAudit.disclaimer}{' '}
                {liveReport.epistemicAudit.pilotHypothesisDisclosure}
              </div>
            </section>

            {/* Collaborative Review Comments */}
            <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-[#E5E0D5] pb-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                    Stakeholder Review
                  </div>
                  <h2 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                    CFO Comments ({sharedCase.comments.length})
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#2F6B4F]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Audit Logged
                </span>
              </div>

              <form onSubmit={handlePostComment} className="space-y-2.5">
                <select
                  value={commentField}
                  onChange={(e) => setCommentField(e.target.value)}
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                >
                  <option value="">General Business Case Comment</option>
                  {LAB_FIELD_ORDER.map((k) => (
                    <option key={k} value={k}>
                      Line Item: {draftInputs[k].label}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={3}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Share finance questions, baseline clarifications, or approval conditions..."
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] p-3 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={postingComment || commentBody.trim().length < 3}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#171614] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#33302B] disabled:opacity-45"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {postingComment ? 'Posting...' : 'Post Review Comment'}
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[#EDE9DF] border-t border-[#E5E0D5] pt-2">
                {sharedCase.comments.length === 0 ? (
                  <p className="py-2 text-[12px] text-[#85827A]">
                    No review comments posted yet. Add a question or baseline validation note above.
                  </p>
                ) : (
                  sharedCase.comments.map((c) => (
                    <div key={c.id} className="py-3 last:pb-0 text-[12.5px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-[#171614]">
                          {c.authorName}{' '}
                          <span className="ml-1 rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#B84A27]">
                            {c.authorRole}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-[#85827A]">
                          {new Date(c.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {c.fieldKey && (
                        <div className="mt-1 font-mono text-[10px] text-[#B84A27]">
                          Field: {c.fieldKey}
                        </div>
                      )}
                      <p className="mt-1.5 leading-[1.5] text-[#5A5852]">{c.body}</p>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Risk Assumptions Register */}
            <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
              <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                    Validation Guardrails
                  </div>
                  <h2 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                    Risk Assumptions
                  </h2>
                </div>
                <AlertTriangle className="h-4 w-4 text-[#9A6700]" />
              </div>
              <div className="divide-y divide-[#EDE9DF]">
                {liveReport.riskAssumptions.map((risk) => (
                  <div key={risk.id} className="py-3 last:pb-0 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#171614]">{risk.title}</span>
                      <span className="rounded border border-[#E5E0D5] bg-[#EAE6DC]/70 px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#5A5852]">
                        {risk.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] leading-[1.5] text-[#5A5852]">
                      {risk.assumptionDetail}
                    </p>
                    <p className="mt-1 text-[11.5px] font-medium text-[#2F6B4F]">
                      Mitigation: {risk.mitigation}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
