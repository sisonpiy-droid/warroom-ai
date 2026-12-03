'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Lock,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  calculateCfoBusinessCase,
  createEmptyBusinessCaseLabInputs,
  EPISTEMIC_TIER_META,
  LAB_FIELD_ORDER,
  type BusinessCaseLabFieldKey,
  type BusinessCaseLabInputs,
  type EpistemicTier,
} from '@/lib/agent/businessCaseLab';
import type { AccountDigitalTwinView } from '@/lib/agent/businessCaseModel';
import type { OrgShareLinkSummary } from '@/lib/agent/businessCaseShare';

function formatUsd(val: number): string {
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

function tierBadgeClass(tier: EpistemicTier): string {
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

interface BusinessCaseLabViewProps {
  onNavigateToAccounts?: () => void;
}

export function BusinessCaseLabView({ onNavigateToAccounts }: BusinessCaseLabViewProps) {
  const [accounts, setAccounts] = useState<AccountDigitalTwinView[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [inputs, setInputs] = useState<BusinessCaseLabInputs>(() =>
    createEmptyBusinessCaseLabInputs()
  );
  const [waccPct, setWaccPct] = useState<number>(10);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Share link state
  const [shareLinks, setShareLinks] = useState<OrgShareLinkSummary[]>([]);
  const [prospectName, setProspectName] = useState('');
  const [prospectEmail, setProspectEmail] = useState('');
  const [expiresInHours, setExpiresInHours] = useState(168);
  const [allowProspectEdit, setAllowProspectEdit] = useState(true);
  const [creatingShare, setCreatingShare] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) ?? accounts[0] ?? null,
    [accounts, selectedAccountId]
  );

  const report = useMemo(
    () =>
      calculateCfoBusinessCase({
        ...inputs,
        discountRateWacc: waccPct / 100,
      }),
    [inputs, waccPct]
  );

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/accounts');
      if (!res.ok) return;
      const data = (await res.json()) as { accounts: AccountDigitalTwinView[] };
      const list = data.accounts ?? [];
      setAccounts(list);
      setSelectedAccountId((prev) =>
        prev && list.some((a) => a.id === prev) ? prev : list[0]?.id ?? ''
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAccountCaseAndShares = useCallback(async (accountId: string) => {
    if (!accountId) {
      setInputs(createEmptyBusinessCaseLabInputs());
      setShareLinks([]);
      return;
    }
    try {
      const [caseRes, shareRes] = await Promise.all([
        fetch(`/api/business-cases?accountId=${encodeURIComponent(accountId)}`),
        fetch(`/api/business-cases/share?accountId=${encodeURIComponent(accountId)}`),
      ]);
      if (caseRes.ok) {
        const cData = await caseRes.json();
        if (cData.record?.inputs) {
          setInputs(cData.record.inputs);
          setWaccPct(Math.round((cData.record.discountRateWacc ?? 0.1) * 100));
        } else {
          setInputs(createEmptyBusinessCaseLabInputs());
          setWaccPct(10);
        }
        setDirty(false);
      }
      if (shareRes.ok) {
        const sData = await shareRes.json();
        setShareLinks(sData.links ?? []);
      }
    } catch {
      // Keep clean state
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  useEffect(() => {
    if (selectedAccount?.id) {
      void loadAccountCaseAndShares(selectedAccount.id);
    }
  }, [selectedAccount?.id, loadAccountCaseAndShares]);

  const updateLineItem = (
    key: BusinessCaseLabFieldKey,
    patch: Partial<{ value: number; epistemicTier: EpistemicTier; sourceNote: string }>
  ) => {
    setInputs((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        ...patch,
      },
    }));
    setDirty(true);
  };

  const handleSave = async () => {
    if (!selectedAccount) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/business-cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: selectedAccount.id,
          accountName: selectedAccount.companyName,
          companyDomain: selectedAccount.domain,
          inputsPatch: inputs,
          discountRateWacc: waccPct / 100,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || 'Failed to save CFO business case.' });
        return;
      }
      setDirty(false);
      setBanner({
        ok: true,
        text: `Saved 4-tier CFO Business Case for ${selectedAccount.companyName} (${data.report.epistemicAudit.cfoTrustedCount}/${data.report.epistemicAudit.totalLineItems} Customer/Verified).`,
      });
    } catch {
      setBanner({ ok: false, text: 'Network error saving business case.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateShareLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    setCreatingShare(true);
    setBanner(null);
    try {
      const res = await fetch('/api/business-cases/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: selectedAccount.id,
          accountName: selectedAccount.companyName,
          companyDomain: selectedAccount.domain,
          prospectName: prospectName.trim() || undefined,
          prospectEmail: prospectEmail.trim() || undefined,
          expiresInHours,
          allowProspectEdit,
          inputs,
          discountRateWacc: waccPct / 100,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || 'Unable to generate expiring share link.' });
        return;
      }
      setProspectName('');
      setProspectEmail('');
      setBanner({
        ok: true,
        text: `Generated HMAC-signed expiring prospect link (${data.sharePath}) expiring ${new Date(data.expiresAt).toLocaleString()}.`,
      });
      await loadAccountCaseAndShares(selectedAccount.id);
    } catch {
      setBanner({ ok: false, text: 'Network error generating share link.' });
    } finally {
      setCreatingShare(false);
    }
  };

  const handleRevokeShare = async (shareId: string) => {
    if (!selectedAccount) return;
    setBanner(null);
    try {
      const res = await fetch('/api/business-cases/share', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke', shareId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || 'Failed to revoke share link.' });
        return;
      }
      setBanner({ ok: true, text: `Revoked share link ${shareId}. Prospects can no longer access it.` });
      await loadAccountCaseAndShares(selectedAccount.id);
    } catch {
      setBanner({ ok: false, text: 'Network error revoking share link.' });
    }
  };

  const handleCopyLink = (link: OrgShareLinkSummary) => {
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${link.sharePath}`
        : link.sharePath;
    navigator.clipboard?.writeText(fullUrl).catch(() => {});
    setCopiedId(link.shareId);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const sections: Array<{
    id: 'operating_baseline' | 'productivity_value' | 'implementation_operating_costs';
    title: string;
    subtitle: string;
  }> = [
    {
      id: 'operating_baseline',
      title: '1. Customer Operating Baseline',
      subtitle: 'Zero fabricated costs: leave $0 until prospect supplies real spend or employee hours.',
    },
    {
      id: 'productivity_value',
      title: '2. Productivity & Value Hypotheses',
      subtitle: 'Capped deterministically by headroom (100 - baseline efficiency). Never guaranteed.',
    },
    {
      id: 'implementation_operating_costs',
      title: '3. Implementation & Ongoing Operating Costs',
      subtitle: 'Include Year-1 onboarding plus annual subscription & internal governance spend.',
    },
  ];

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <section className="exec-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
              <Calculator className="h-3 w-3" />
              CFO-Ready Business Case Laboratory · 4-Tier Epistemic Separation
            </span>
            <h1 className="mt-2 font-serif text-3xl text-[#111318]">
              Deterministic Customer ROI, Sensitivity &amp; Collaborative Prospect Share Links
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
              Every figure is strictly labeled as <strong>Customer-Provided</strong>,{' '}
              <strong>Independently Verified</strong>, <strong>Seller-Provided Assumption</strong>,
              or <strong>AI-Generated Hypothesis</strong>. Blank models start at $0 savings until real
              customer baseline data is supplied.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedAccount && (
              <button
                type="button"
                disabled={saving || !dirty}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : dirty ? 'Save 4-Tier Model' : 'Saved'}
              </button>
            )}
          </div>
        </div>

        {/* Account Selector */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ECEAE3] pt-4">
          <span className="font-mono text-[10.5px] uppercase text-[#6B7280]">Account:</span>
          {accounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => setSelectedAccountId(acc.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                selectedAccount?.id === acc.id
                  ? 'border-[#2563EB] bg-[#2563EB] text-white'
                  : 'border-[#E5E3DC] bg-[#FAF9F6] text-[#111318] hover:bg-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              {acc.companyName}
            </button>
          ))}
          {!loading && accounts.length === 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#4B5563]">
              <span>No accounts in this workspace yet. Add a real company URL/domain first.</span>
              {onNavigateToAccounts && (
                <button
                  type="button"
                  onClick={onNavigateToAccounts}
                  className="rounded-lg bg-[#2563EB] px-3 py-1 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Go to Accounts
                </button>
              )}
            </div>
          )}
        </div>

        {/* 4-Tier Epistemic Counter Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(
            [
              'customer_provided',
              'independently_verified',
              'seller_assumption',
              'ai_hypothesis',
            ] as EpistemicTier[]
          ).map((tier) => (
            <div
              key={tier}
              className={`rounded-xl border px-3 py-2 text-xs ${tierBadgeClass(tier)}`}
            >
              <div className="font-mono text-[10px] font-bold uppercase">
                {EPISTEMIC_TIER_META[tier].label}
              </div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums">
                {report.epistemicAudit.counts[tier]} / {report.epistemicAudit.totalLineItems}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
          <strong>CFO Readiness ({report.epistemicAudit.cfoReadinessGrade.replace(/_/g, ' ').toUpperCase()}):</strong>{' '}
          {report.epistemicAudit.disclaimer}
        </div>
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

      {/* Main 12-Col Lab Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 5 cols: Editable 4-tier line items */}
        <div className="space-y-5 lg:col-span-5">
          {sections.map((sec) => {
            const fields = LAB_FIELD_ORDER.filter((k) => inputs[k].section === sec.id);
            return (
              <section key={sec.id} className="exec-card rounded-2xl p-5 space-y-3.5">
                <div className="border-b border-[#ECEAE3] pb-2.5">
                  <h2 className="text-sm font-semibold text-[#111318]">{sec.title}</h2>
                  <p className="text-[11px] text-[#6B7280]">{sec.subtitle}</p>
                </div>
                <div className="space-y-3">
                  {fields.map((key) => {
                    const item = inputs[key];
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-[#111318]">
                            {item.label}{' '}
                            <span className="font-mono text-[10px] font-normal text-[#6B7280]">
                              ({item.unit})
                            </span>
                          </label>
                          <select
                            value={item.epistemicTier}
                            onChange={(e) =>
                              updateLineItem(key, {
                                epistemicTier: e.target.value as EpistemicTier,
                              })
                            }
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${tierBadgeClass(item.epistemicTier)}`}
                          >
                            <option value="customer_provided">Customer-Provided</option>
                            <option value="independently_verified">Independently Verified</option>
                            <option value="seller_assumption">Seller Assumption</option>
                            <option value="ai_hypothesis">AI Hypothesis</option>
                          </select>
                        </div>

                        <input
                          type="number"
                          min={0}
                          value={item.value}
                          onChange={(e) =>
                            updateLineItem(key, { value: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 font-mono text-xs text-[#111318]"
                        />

                        <input
                          type="text"
                          value={item.sourceNote}
                          onChange={(e) => updateLineItem(key, { sourceNote: e.target.value })}
                          placeholder="Provenance note / evidence citation..."
                          className="w-full rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1 text-[11px] text-[#4B5563]"
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <div className="exec-card rounded-2xl p-4 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#111318]">Discount Rate (WACC %)</span>
            <input
              type="number"
              min={0}
              max={35}
              value={waccPct}
              onChange={(e) => {
                setWaccPct(Number(e.target.value) || 0);
                setDirty(true);
              }}
              className="w-24 rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1 font-mono text-xs text-right"
            />
          </div>
        </div>

        {/* Right 7 cols: Scenarios, 2D Sensitivity, Risk Assumptions, Shareable Prospect Workspace */}
        <div className="space-y-6 lg:col-span-7">
          {/* Conservative / Base / Aggressive Outcomes */}
          <section className="exec-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE3] pb-3">
              <h2 className="text-sm font-semibold text-[#111318]">
                Conservative / Base / Aggressive Scenarios
              </h2>
              <span className="font-mono text-[10.5px] text-[#6B7280]">
                Cost Base: {formatUsd(report.baselineSummary.addressableCostBaseUsd)}/yr (
                {report.baselineSummary.costBaseMethod.replace(/_/g, ' ')})
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  report.scenarios.conservative,
                  report.scenarios.base,
                  report.scenarios.aggressive,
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
                  <div className="font-mono text-[10px] font-bold uppercase text-[#4B5563]">
                    {sc.scenario} ({sc.effectiveImprovementPct}%)
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#111318] tabular-nums">
                    {formatUsd(sc.threeYearNetValueUsd)}
                  </div>
                  <div className="text-[11px] text-[#6B7280]">Net 3-Year Value</div>
                  <dl className="mt-3 space-y-1 border-t border-[#ECEAE3] pt-2 font-mono text-[11px] tabular-nums">
                    <div className="flex justify-between">
                      <dt className="text-[#6B7280]">3Y ROI %</dt>
                      <dd className="font-semibold">
                        {sc.roiPct !== null ? `${sc.roiPct}%` : 'N/A'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#6B7280]">Payback</dt>
                      <dd className="font-semibold text-[#2563EB]">
                        {sc.paybackMonths !== null ? `${sc.paybackMonths} mo` : 'N/A'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#6B7280]">3Y NPV</dt>
                      <dd className="font-semibold">{formatUsd(sc.threeYearNpvUsd)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#6B7280]">3Y Cost</dt>
                      <dd>{formatUsd(sc.threeYearTotalCostUsd)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#6B7280]">Capacity hrs/yr</dt>
                      <dd>{sc.annualEmployeeHoursRecovered.toLocaleString('en-US')}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </section>

          {/* 2D Sensitivity Matrix */}
          <section className="exec-card rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-[#111318]">
              2D Sensitivity Matrix (Productivity Realization × Deployment Ramp)
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-[#E5E3DC] text-[#6B7280]">
                    <th className="py-2 pr-3">Realization \ Ramp</th>
                    {report.sensitivityMatrix.rampColumns.map((col) => (
                      <th key={col} className="px-2 py-2 text-right">
                        {col} mo
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE3]">
                  {report.sensitivityMatrix.rows.map((row) => (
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

          {/* Generate Expiring Prospect Share Link */}
          <section className="exec-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE3] pb-3">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#2563EB]" />
                <h2 className="text-sm font-semibold text-[#111318]">
                  Expiring Prospect Collaborative Business-Case Links
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#059669]">
                <Lock className="h-3 w-3" />
                HMAC-SHA256 Signed · Revocable
              </span>
            </div>

            {selectedAccount ? (
              <form onSubmit={handleCreateShareLink} className="space-y-3 rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-4">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={prospectName}
                    onChange={(e) => setProspectName(e.target.value)}
                    placeholder="Prospect Name (optional)"
                    className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="email"
                    value={prospectEmail}
                    onChange={(e) => setProspectEmail(e.target.value)}
                    placeholder="Prospect Email (optional)"
                    className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs"
                  />
                  <select
                    value={expiresInHours}
                    onChange={(e) => setExpiresInHours(Number(e.target.value))}
                    className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-1.5 text-xs"
                  >
                    <option value={24}>Expires in 24 hours</option>
                    <option value={72}>Expires in 3 days</option>
                    <option value={168}>Expires in 7 days</option>
                    <option value={336}>Expires in 14 days</option>
                    <option value={720}>Expires in 30 days</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#111318]">
                    <input
                      type="checkbox"
                      checked={allowProspectEdit}
                      onChange={(e) => setAllowProspectEdit(e.target.checked)}
                      className="accent-[#2563EB]"
                    />
                    <span>Allow prospect to edit customer-provided operating baseline figures</span>
                  </label>
                  <button
                    type="submit"
                    disabled={creatingShare}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {creatingShare ? 'Signing Link...' : 'Generate Expiring Share Link'}
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-[#6B7280]">
                Select or create an account first to issue expiring prospect share links.
              </p>
            )}

            <div className="space-y-2">
              {shareLinks.length === 0 ? (
                <p className="text-xs text-[#6B7280]">
                  No prospect share links generated for this account yet.
                </p>
              ) : (
                shareLinks.map((link) => (
                  <div
                    key={link.shareId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#111318]">
                          {link.prospectName || link.prospectEmail || link.shareId}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase ${
                            link.status === 'active'
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : 'bg-[#FEE2E2] text-[#991B1B]'
                          }`}
                        >
                          {link.status}
                        </span>
                        <span className="font-mono text-[10px] text-[#6B7280]">
                          {link.allowProspectEdit ? 'Editable Baseline' : 'View Only'} ·{' '}
                          {link.commentsCount} comment(s) · {link.revisionsCount} edit(s)
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#6B7280]">
                        Expires {new Date(link.expiresAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {link.status === 'active' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(link)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111318] hover:bg-[#F7F6F2]"
                          >
                            {copiedId === link.shareId ? (
                              <Check className="h-3 w-3 text-[#059669]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            {copiedId === link.shareId ? 'Copied' : 'Copy Link'}
                          </button>
                          <a
                            href={link.sharePath}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-[#DBEAFE]"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Open
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleRevokeShare(link.shareId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-medium text-[#DC2626] hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="h-3 w-3" />
                            Revoke
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Risk Assumptions & Pilot Hypothesis Disclosure */}
          <section className="exec-card rounded-2xl p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#EA580C]" />
              <h2 className="text-sm font-semibold text-[#111318]">
                Risk Assumptions &amp; Pilot Hypothesis Disclosure
              </h2>
            </div>
            <div className="mt-3 space-y-2">
              {report.riskAssumptions.map((risk) => (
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
        </div>
      </div>
    </div>
  );
}
