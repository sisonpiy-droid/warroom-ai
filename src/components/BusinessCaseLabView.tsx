'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Lock,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { CfoValuePaybackChart } from '@/components/WarRoomVisualsV5';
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
      return 'border-[#2F6B4F]/35 bg-[#EEF5F1] text-[#2F6B4F]';
    case 'independently_verified':
      return 'border-[#171614]/25 bg-[#EAE6DC] text-[#171614]';
    case 'seller_assumption':
      return 'border-[#9A6700]/35 bg-[#FDF8E8] text-[#9A6700]';
    case 'ai_hypothesis':
      return 'border-[#B84A27]/35 bg-[#FAF0EC] text-[#B84A27]';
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

  const refreshShareLinksOnly = useCallback(async (accountId: string) => {
    if (!accountId) return;
    try {
      const shareRes = await fetch(
        `/api/business-cases/share?accountId=${encodeURIComponent(accountId)}`
      );
      if (shareRes.ok) {
        const sData = await shareRes.json();
        setShareLinks(sData.links ?? []);
      }
    } catch {
      // Keep current share links
    }
  }, []);

  const handleCreateShareLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    setCreatingShare(true);
    setBanner(null);
    try {
      // Auto-persist unsaved model edits so saved org case and generated share link match 1:1
      if (dirty) {
        const saveRes = await fetch('/api/business-cases', {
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
        if (saveRes.ok) {
          setDirty(false);
        }
      }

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
      await refreshShareLinksOnly(selectedAccount.id);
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
      await refreshShareLinksOnly(selectedAccount.id);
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

  const handleExportBoardMemo = () => {
    const accountLabel = selectedAccount?.companyName || 'Target Enterprise Account';
    const domainLabel = selectedAccount?.domain || 'unspecified-domain';
    const dateIso = new Date().toISOString().slice(0, 10);
    const { conservative, base, aggressive } = report.scenarios;
    const ea = report.epistemicAudit;

    const mdLines = [
      `# CFO Boardroom Business Case Memorandum — ${accountLabel}`,
      '',
      `- **Account:** ${accountLabel} (${domainLabel})`,
      `- **Date:** ${dateIso}`,
      `- **Discount Rate (WACC):** ${waccPct}%`,
      `- **CFO Readiness Grade:** \`${ea.cfoReadinessGrade}\` (${ea.cfoTrustedCount}/${ea.totalLineItems} Customer-Provided or Independently Verified · ${ea.cfoTrustedSharePct}%)`,
      `- **Addressable Cost Base:** ${formatUsd(report.baselineSummary.addressableCostBaseUsd)}/yr (${report.baselineSummary.costBaseMethod.replace(/_/g, ' ')})`,
      '',
      '## 1. Three-Year Financial Scenario Comparison',
      '',
      '| Metric | Conservative | Base Case | Aggressive |',
      '|---|---:|---:|---:|',
      `| Effective Productivity Improvement | ${conservative.effectiveImprovementPct}% | ${base.effectiveImprovementPct}% | ${aggressive.effectiveImprovementPct}% |`,
      `| Steady-State Annual Gross Value | ${formatUsd(conservative.steadyStateAnnualGrossValueUsd)} | ${formatUsd(base.steadyStateAnnualGrossValueUsd)} | ${formatUsd(aggressive.steadyStateAnnualGrossValueUsd)} |`,
      `| Net 3-Year Value | ${formatUsd(conservative.threeYearNetValueUsd)} | ${formatUsd(base.threeYearNetValueUsd)} | ${formatUsd(aggressive.threeYearNetValueUsd)} |`,
      `| 3-Year NPV (${waccPct}% WACC) | ${formatUsd(conservative.threeYearNpvUsd)} | ${formatUsd(base.threeYearNpvUsd)} | ${formatUsd(aggressive.threeYearNpvUsd)} |`,
      `| 3-Year ROI % | ${conservative.roiPct !== null ? `${conservative.roiPct}%` : 'N/A'} | ${base.roiPct !== null ? `${base.roiPct}%` : 'N/A'} | ${aggressive.roiPct !== null ? `${aggressive.roiPct}%` : 'N/A'} |`,
      `| 3-Year ROI Multiple | ${conservative.roiMultiple !== null ? `${conservative.roiMultiple}x` : 'N/A'} | ${base.roiMultiple !== null ? `${base.roiMultiple}x` : 'N/A'} | ${aggressive.roiMultiple !== null ? `${aggressive.roiMultiple}x` : 'N/A'} |`,
      `| Payback Period | ${conservative.paybackMonths !== null ? `${conservative.paybackMonths} mo` : 'N/A'} | ${base.paybackMonths !== null ? `${base.paybackMonths} mo` : 'N/A'} | ${aggressive.paybackMonths !== null ? `${aggressive.paybackMonths} mo` : 'N/A'} |`,
      `| 3-Year Total Cost | ${formatUsd(conservative.threeYearTotalCostUsd)} | ${formatUsd(base.threeYearTotalCostUsd)} | ${formatUsd(aggressive.threeYearTotalCostUsd)} |`,
      `| Annual Capacity Reclaimed | ${conservative.annualEmployeeHoursRecovered.toLocaleString('en-US')} hrs/yr | ${base.annualEmployeeHoursRecovered.toLocaleString('en-US')} hrs/yr | ${aggressive.annualEmployeeHoursRecovered.toLocaleString('en-US')} hrs/yr |`,
      '',
      '## 2. Four-Tier Epistemic Input Ledger',
      '',
      `- **Customer-Provided:** ${ea.counts.customer_provided}/${ea.totalLineItems}`,
      `- **Independently Verified:** ${ea.counts.independently_verified}/${ea.totalLineItems}`,
      `- **Seller Assumption:** ${ea.counts.seller_assumption}/${ea.totalLineItems}`,
      `- **AI Hypothesis:** ${ea.counts.ai_hypothesis}/${ea.totalLineItems}`,
      '',
      '| Line Item | Value | Unit | Epistemic Tier | Source Note |',
      '|---|---:|---|---|---|',
      ...LAB_FIELD_ORDER.map((key) => {
        const item = inputs[key];
        return `| ${item.label} | ${item.value.toLocaleString('en-US')} | ${item.unit} | ${EPISTEMIC_TIER_META[item.epistemicTier].label} | ${item.sourceNote.replace(/\|/g, '/')} |`;
      }),
      '',
      '## 3. 2D Sensitivity Matrix (3-Year Net Value / Payback)',
      '',
      `| Realization \\ Ramp | ${report.sensitivityMatrix.rampColumns.map((c) => `${c} mo`).join(' | ')} |`,
      `|---|${report.sensitivityMatrix.rampColumns.map(() => '---:').join('|')}|`,
      ...report.sensitivityMatrix.rows.map(
        (row) =>
          `| ${row.multiplierLabel} | ${row.cells
            .map(
              (c) =>
                `${formatUsd(c.threeYearNetValueUsd)} (${c.paybackMonths !== null ? `${c.paybackMonths}m` : 'N/A'})`
            )
            .join(' | ')} |`
      ),
      '',
      '## 4. Risk Assumptions & Governance Disclosures',
      '',
      ...report.riskAssumptions.map(
        (r) => `- **[${r.severity.toUpperCase()}] ${r.title}:** ${r.assumptionDetail} *Mitigation:* ${r.mitigation}`
      ),
      '',
      `> **Epistemic Disclosure:** ${ea.disclaimer}`,
      `> **Pilot Hypothesis Disclosure:** ${ea.pilotHypothesisDisclosure}`,
      '',
      `*Generated deterministically by WarRoom AI CFO Business Case Laboratory on ${dateIso}.*`,
    ];

    const markdown = mdLines.join('\n');
    const slug = accountLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'account';

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `warroom-cfo-memo-${slug}-${dateIso}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setBanner({
      ok: true,
      text: `Exported CFO Board Memo (${a.download}) with 4-tier epistemic audit and sensitivity table.`,
    });
  };

  const handleLoadIllustrativeDiscoveryBaseline = () => {
    const today = new Date().toISOString().slice(0, 10);
    setInputs((prev) => ({
      ...prev,
      baselineEfficiencyPct: {
        ...prev.baselineEfficiencyPct,
        value: 52,
        epistemicTier: 'seller_assumption',
        sourceNote: `Illustrative pre-automation workflow efficiency (52%) loaded by user on ${today} — validate during discovery.`,
      },
      employeeHoursPerMonth: {
        ...prev.employeeHoursPerMonth,
        value: 720,
        epistemicTier: 'seller_assumption',
        sourceNote: `Illustrative 45-person team × 4 hrs/wk manual prep (720 hrs/mo) — replace with customer-confirmed hours.`,
      },
      fullyLoadedHourlyRateUsd: {
        ...prev.fullyLoadedHourlyRateUsd,
        value: 68,
        epistemicTier: 'seller_assumption',
        sourceNote: `Illustrative fully-loaded enterprise hourly rate ($68/hr) — replace with CFO-verified wage band.`,
      },
      productivityImprovementPct: {
        ...prev.productivityImprovementPct,
        value: 38,
        epistemicTier: 'seller_assumption',
        sourceNote: `Conservative pilot hypothesis (38% manual workflow compression) — subject to 30-day pilot validation.`,
      },
      implementationCostUsd: {
        ...prev.implementationCostUsd,
        value: 25000,
        epistemicTier: 'seller_assumption',
        sourceNote: `Estimated Year-1 onboarding, CRM integration, and enablement cost.`,
      },
      annualSoftwareLicenseUsd: {
        ...prev.annualSoftwareLicenseUsd,
        value: 75000,
        epistemicTier: 'seller_assumption',
        sourceNote: `Estimated annual enterprise license.`,
      },
      annualInternalOperatingCostUsd: {
        ...prev.annualInternalOperatingCostUsd,
        value: 15000,
        epistemicTier: 'seller_assumption',
        sourceNote: `Estimated annual internal governance & admin overhead.`,
      },
      rampMonths: {
        ...prev.rampMonths,
        value: 3,
        epistemicTier: 'seller_assumption',
        sourceNote: `Estimated 3-month phased rollout across revenue teams.`,
      },
    }));
    setDirty(true);
    setBanner({
      ok: true,
      text: 'Loaded editable illustrative discovery baseline (every line item explicitly tagged Seller Assumption). Edit any number or click Save 4-Tier Model.',
    });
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
    <div className="space-y-7 pb-10">
      {/* Editorial Masthead — Directly on Warm Parchment */}
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              CFO Business Case Laboratory · 4-Tier Epistemic Separation
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Deterministic Customer ROI &amp; CFO Financial Workbench
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-[1.55] text-[#5A5852]">
              Every figure is explicitly separated into{' '}
              <span className="font-medium text-[#171614]">Customer-Provided</span>,{' '}
              <span className="font-medium text-[#171614]">Independently Verified</span>,{' '}
              <span className="font-medium text-[#171614]">Seller Assumption</span>, or{' '}
              <span className="font-medium text-[#171614]">AI Hypothesis</span>. Blank models start
              at $0 savings until real customer baseline data is supplied.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {report.baselineSummary.addressableCostBaseUsd === 0 && (
              <button
                type="button"
                onClick={handleLoadIllustrativeDiscoveryBaseline}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#B84A27]/40 bg-[#FAF0EC] px-3.5 py-2 text-[13px] font-medium text-[#B84A27] transition hover:bg-[#F5E4DC]"
              >
                Load Editable Discovery Baseline
              </button>
            )}
            <button
              type="button"
              onClick={handleExportBoardMemo}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[13px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
            >
              <Download className="h-3.5 w-3.5 text-[#B84A27]" />
              Export CFO Board Memo (Markdown)
            </button>
            {selectedAccount && (
              <button
                type="button"
                disabled={saving || !dirty}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : dirty ? 'Save 4-Tier Model' : 'Model Saved'}
              </button>
            )}
          </div>
        </div>

        {/* Account Selector Hairline Strip */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E5E0D5] pt-4">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#85827A]">
            Active Account
          </span>
          {accounts.map((acc) => {
            const active = selectedAccount?.id === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => setSelectedAccountId(acc.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12.5px] transition ${
                  active
                    ? 'border-[#B84A27] bg-[#FAF0EC] font-medium text-[#B84A27]'
                    : 'border-[#E5E0D5] bg-[#FCFBF8] text-[#5A5852] hover:border-[#CFC8B8] hover:text-[#171614]'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                {acc.companyName}
              </button>
            );
          })}
          {!loading && accounts.length === 0 && (
            <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#5A5852]">
              <span>No accounts in this workspace yet. Add a real company URL/domain first.</span>
              {onNavigateToAccounts && (
                <button
                  type="button"
                  onClick={onNavigateToAccounts}
                  className="rounded-md bg-[#B84A27] px-3 py-1 text-[12px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
                >
                  Go to Accounts
                </button>
              )}
            </div>
          )}
        </div>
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

      {/* Asymmetric Inspect + Compare Grid: Main Editable Financial Sheet (Left 8) + Provenance, Share & Risk Rail (Right 4) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT 8 COLS: Main Financial Statement Exhibit, Editable Inputs Table & 2D Sensitivity */}
        <div className="min-w-0 space-y-6 lg:col-span-8">
          {/* 1. Conservative / Base / Aggressive Financial Statement Table */}
          <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                  Exhibit 01 · Deterministic Scenario Outcomes
                </div>
                <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
                  Three-Year Financial Comparison
                </h2>
              </div>
              <div className="font-mono text-[11px] text-[#5A5852] tabular-nums">
                Addressable Cost Base:{' '}
                <strong className="font-semibold text-[#171614]">
                  {formatUsd(report.baselineSummary.addressableCostBaseUsd)}/yr
                </strong>{' '}
                <span className="text-[#85827A]">
                  ({report.baselineSummary.costBaseMethod.replace(/_/g, ' ')})
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E5E0D5] bg-[#FCFBF8] font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#85827A]">
                    <th className="px-5 py-3 font-medium">Financial Metric</th>
                    <th className="px-4 py-3 text-right font-medium">
                      Conservative ({report.scenarios.conservative.effectiveImprovementPct}%)
                    </th>
                    <th className="bg-[#FAF0EC]/65 px-4 py-3 text-right font-semibold text-[#B84A27]">
                      Base Case ({report.scenarios.base.effectiveImprovementPct}%)
                    </th>
                    <th className="px-5 py-3 text-right font-medium">
                      Aggressive ({report.scenarios.aggressive.effectiveImprovementPct}%)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9DF] text-[13.5px]">
                  <tr className="bg-[#FCFBF8]/50">
                    <td className="px-5 py-3.5 font-medium text-[#171614]">
                      Net 3-Year Value
                    </td>
                    {([report.scenarios.conservative, report.scenarios.base, report.scenarios.aggressive] as const).map(
                      (sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3.5 text-right font-mono text-[16px] font-semibold tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          } ${sc.threeYearNetValueUsd >= 0 ? 'text-[#171614]' : 'text-[#A62B2B]'}`}
                        >
                          {formatUsd(sc.threeYearNetValueUsd)}
                        </td>
                      )
                    )}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-[#5A5852]">
                      3-Year Net Present Value ({waccPct}% WACC)
                    </td>
                    {([report.scenarios.conservative, report.scenarios.base, report.scenarios.aggressive] as const).map(
                      (sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] font-medium tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45 text-[#171614]' : 'text-[#171614]'
                          }`}
                        >
                          {formatUsd(sc.threeYearNpvUsd)}
                        </td>
                      )
                    )}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-[#5A5852]">3-Year Return on Investment (ROI %)</td>
                    {([report.scenarios.conservative, report.scenarios.base, report.scenarios.aggressive] as const).map(
                      (sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] font-medium tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          } ${sc.roiPct !== null && sc.roiPct > 0 ? 'text-[#2F6B4F]' : 'text-[#5A5852]'}`}
                        >
                          {sc.roiPct !== null ? `${sc.roiPct}%` : 'N/A'}
                        </td>
                      )
                    )}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-[#5A5852]">Payback Period</td>
                    {([report.scenarios.conservative, report.scenarios.base, report.scenarios.aggressive] as const).map(
                      (sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] font-semibold tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45 text-[#B84A27]' : 'text-[#171614]'
                          }`}
                        >
                          {sc.paybackMonths !== null ? `${sc.paybackMonths} mo` : 'N/A'}
                        </td>
                      )
                    )}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-[#5A5852]">3-Year Total Cost (Impl + Ongoing)</td>
                    {([report.scenarios.conservative, report.scenarios.base, report.scenarios.aggressive] as const).map(
                      (sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] text-[#5A5852] tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          }`}
                        >
                          {formatUsd(sc.threeYearTotalCostUsd)}
                        </td>
                      )
                    )}
                  </tr>
                  <tr>
                    <td className="px-5 py-3 text-[#5A5852]">Annual Employee Capacity Reclaimed</td>
                    {([report.scenarios.conservative, report.scenarios.base, report.scenarios.aggressive] as const).map(
                      (sc) => (
                        <td
                          key={sc.scenario}
                          className={`px-4 py-3 text-right font-mono text-[13px] text-[#5A5852] tabular-nums ${
                            sc.scenario === 'base' ? 'bg-[#FAF0EC]/45' : ''
                          }`}
                        >
                          {sc.annualEmployeeHoursRecovered.toLocaleString('en-US')} hrs/yr
                        </td>
                      )
                    )}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 1B. Interactive 4-Tier CFO Net Value & Payback Visualization */}
          <CfoValuePaybackChart report={report} />

          {/* 2. Editable 4-Tier Operating Baseline & Assumption Schedule */}
          <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E0D5] px-5 py-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                  Exhibit 02 · Interactive Input Ledger
                </div>
                <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
                  Operating Baseline, Productivity &amp; Cost Schedule
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="lab-wacc-input"
                  className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#5A5852]"
                >
                  WACC %
                </label>
                <input
                  id="lab-wacc-input"
                  type="number"
                  min={0}
                  max={35}
                  value={waccPct}
                  onChange={(e) => {
                    setWaccPct(Number(e.target.value) || 0);
                    setDirty(true);
                  }}
                  className="w-20 rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1 text-right font-mono text-[12.5px] text-[#171614] tabular-nums focus:border-[#B84A27] focus:outline-none"
                />
              </div>
            </div>

            <div className="divide-y divide-[#E5E0D5]">
              {sections.map((sec) => {
                const fields = LAB_FIELD_ORDER.filter((k) => inputs[k].section === sec.id);
                return (
                  <div key={sec.id}>
                    <div className="border-b border-[#EDE9DF] bg-[#F5F3EC]/70 px-5 py-2.5">
                      <h3 className="text-[13px] font-semibold text-[#171614]">{sec.title}</h3>
                      <p className="text-[12px] text-[#5A5852]">{sec.subtitle}</p>
                    </div>
                    <div className="divide-y divide-[#EDE9DF] bg-[#FFFFFF]">
                      {fields.map((key) => {
                        const item = inputs[key];
                        return (
                          <div
                            key={key}
                            className="grid grid-cols-1 gap-3 px-5 py-3.5 sm:grid-cols-12 sm:items-start"
                          >
                            <div className="sm:col-span-5">
                              <label className="block text-[13px] font-medium text-[#171614]">
                                {item.label}{' '}
                                <span className="font-mono text-[10.5px] font-normal text-[#85827A]">
                                  ({item.unit})
                                </span>
                              </label>
                              <input
                                type="text"
                                value={item.sourceNote}
                                onChange={(e) => updateLineItem(key, { sourceNote: e.target.value })}
                                placeholder="Provenance note / evidence citation..."
                                className="mt-1.5 w-full rounded border border-[#EDE9DF] bg-[#FCFBF8] px-2.5 py-1 text-[11.5px] text-[#5A5852] placeholder:text-[#85827A] focus:border-[#B84A27] focus:bg-[#FFFFFF] focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <input
                                type="number"
                                min={0}
                                value={item.value}
                                onChange={(e) =>
                                  updateLineItem(key, { value: Number(e.target.value) || 0 })
                                }
                                className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-right font-mono text-[13px] font-medium text-[#171614] tabular-nums focus:border-[#B84A27] focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-4 flex sm:justify-end">
                              <select
                                value={item.epistemicTier}
                                onChange={(e) =>
                                  updateLineItem(key, {
                                    epistemicTier: e.target.value as EpistemicTier,
                                  })
                                }
                                className={`w-full sm:w-auto rounded-md border px-2.5 py-1.5 font-mono text-[10.5px] font-medium ${tierBadgeClass(item.epistemicTier)}`}
                              >
                                <option value="customer_provided">Customer-Provided</option>
                                <option value="independently_verified">Independently Verified</option>
                                <option value="seller_assumption">Seller Assumption</option>
                                <option value="ai_hypothesis">AI Hypothesis</option>
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. 2D Sensitivity Matrix */}
          <section className="rounded-md border border-[#E5E0D5] bg-[#FFFFFF]">
            <div className="border-b border-[#E5E0D5] bg-[#FCFBF8] px-5 py-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                Exhibit 03 · Stress Test Perturbations
              </div>
              <h2 className="mt-1 font-serif text-[24px] font-normal text-[#171614]">
                2D Sensitivity Matrix (Realization × Deployment Ramp)
              </h2>
            </div>
            <div className="overflow-x-auto px-5 py-4">
              <table className="w-full border-collapse text-left font-mono text-[12px] tabular-nums">
                <thead>
                  <tr className="border-b border-[#E5E0D5] text-[10.5px] uppercase text-[#85827A]">
                    <th className="py-2.5 pr-4 font-medium">Realization \ Ramp</th>
                    {report.sensitivityMatrix.rampColumns.map((col) => (
                      <th key={col} className="px-3 py-2.5 text-right font-medium">
                        {col} mo ramp
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE9DF]">
                  {report.sensitivityMatrix.rows.map((row) => (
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

        {/* RIGHT 4 COLS: Epistemic Audit Rail, Expiring Share Links & Risk Register */}
        <aside className="min-w-0 space-y-6 lg:col-span-4">
          {/* Epistemic Audit Ledger */}
          <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 space-y-4">
            <div className="border-b border-[#E5E0D5] pb-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                Epistemic Audit
              </div>
              <h2 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                Four-Tier Input Provenance
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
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
                  className={`rounded-md border px-3 py-2.5 ${tierBadgeClass(tier)}`}
                >
                  <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.05em]">
                    {EPISTEMIC_TIER_META[tier].label}
                  </div>
                  <div className="mt-1 font-mono text-[18px] font-semibold tabular-nums">
                    {report.epistemicAudit.counts[tier]}
                    <span className="text-[12px] font-normal opacity-75">
                      /{report.epistemicAudit.totalLineItems}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-md border border-[#9A6700]/30 bg-[#FDF8E8] p-3 text-[12px] leading-[1.5] text-[#9A6700]">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">
                CFO Readiness · {report.epistemicAudit.cfoReadinessGrade.replace(/_/g, ' ')}
              </div>
              <p className="mt-1 text-[#5A5852]">{report.epistemicAudit.disclaimer}</p>
            </div>
          </section>

          {/* Expiring Prospect Share Links */}
          <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5 space-y-4">
            <div className="border-b border-[#E5E0D5] pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                  Collaborative Share
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#2F6B4F]">
                  <Lock className="h-3 w-3" />
                  HMAC-SHA256
                </span>
              </div>
              <h2 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                Expiring Prospect Links
              </h2>
            </div>

            {selectedAccount ? (
              <form
                onSubmit={handleCreateShareLink}
                className="space-y-2.5 border-b border-[#E5E0D5] pb-4"
              >
                <input
                  type="text"
                  value={prospectName}
                  onChange={(e) => setProspectName(e.target.value)}
                  placeholder="Prospect Name (optional)"
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
                <input
                  type="email"
                  value={prospectEmail}
                  onChange={(e) => setProspectEmail(e.target.value)}
                  placeholder="Prospect Email (optional)"
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
                />
                <select
                  value={expiresInHours}
                  onChange={(e) => setExpiresInHours(Number(e.target.value))}
                  className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
                >
                  <option value={24}>Expires in 24 hours</option>
                  <option value={72}>Expires in 3 days</option>
                  <option value={168}>Expires in 7 days</option>
                  <option value={336}>Expires in 14 days</option>
                  <option value={720}>Expires in 30 days</option>
                </select>

                <label className="flex cursor-pointer items-start gap-2 pt-0.5 text-[12px] text-[#5A5852]">
                  <input
                    type="checkbox"
                    checked={allowProspectEdit}
                    onChange={(e) => setAllowProspectEdit(e.target.checked)}
                    className="mt-0.5 accent-[#B84A27]"
                  />
                  <span>Allow prospect to edit customer-provided operating baseline figures</span>
                </label>

                <button
                  type="submit"
                  disabled={creatingShare}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {creatingShare ? 'Signing Link...' : 'Generate Expiring Share Link'}
                </button>
              </form>
            ) : (
              <p className="text-[12.5px] text-[#85827A]">
                Select or create an account first to issue expiring prospect share links.
              </p>
            )}

            <div className="divide-y divide-[#EDE9DF]">
              {shareLinks.length === 0 ? (
                <p className="py-1 text-[12px] text-[#85827A]">
                  No prospect share links generated for this account yet.
                </p>
              ) : (
                shareLinks.map((link) => (
                  <div key={link.shareId} className="space-y-2 py-3 first:pt-0 last:pb-0 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-medium text-[#171614]">
                        {link.prospectName || link.prospectEmail || link.shareId}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase ${
                          link.status === 'active'
                            ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                            : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
                        }`}
                      >
                        {link.status}
                      </span>
                    </div>
                    <div className="font-mono text-[10.5px] text-[#85827A]">
                      {link.allowProspectEdit ? 'Editable Baseline' : 'View Only'} ·{' '}
                      {link.commentsCount} comment(s) · {link.revisionsCount} edit(s)
                    </div>
                    <div className="font-mono text-[10px] text-[#85827A]">
                      Expires {new Date(link.expiresAt).toLocaleString()}
                    </div>

                    {link.status === 'active' && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(link)}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E0D5] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#171614] hover:bg-[#EAE6DC]"
                        >
                          {copiedId === link.shareId ? (
                            <Check className="h-3 w-3 text-[#2F6B4F]" />
                          ) : (
                            <Copy className="h-3 w-3 text-[#85827A]" />
                          )}
                          {copiedId === link.shareId ? 'Copied' : 'Copy'}
                        </button>
                        <a
                          href={link.sharePath}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-[#B84A27]/30 bg-[#FAF0EC] px-2.5 py-1 text-[11px] font-medium text-[#B84A27] hover:bg-[#B84A27] hover:text-[#FCFBF8]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleRevokeShare(link.shareId)}
                          className="inline-flex items-center gap-1 rounded border border-[#A62B2B]/30 bg-[#FDF2F2] px-2.5 py-1 text-[11px] font-medium text-[#A62B2B] hover:bg-[#A62B2B] hover:text-[#FCFBF8]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Revoke
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Risk Assumptions & Validation Guardrails */}
          <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-5">
            <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                  Governance Guardrails
                </div>
                <h2 className="mt-1 font-serif text-[22px] font-normal text-[#171614]">
                  Risk Assumptions
                </h2>
              </div>
              <AlertTriangle className="h-4 w-4 text-[#9A6700]" />
            </div>
            <div className="divide-y divide-[#EDE9DF]">
              {report.riskAssumptions.map((risk) => (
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
  );
}
