'use client';

import { useState } from 'react';
import { Calculator, Clock, ShieldCheck, TrendingUp } from 'lucide-react';

export function BusinessImpactCard() {
  const [accountsPerMonth, setAccountsPerMonth] = useState(120);
  const [avgAcvK, setAvgAcvK] = useState(85);

  const hoursSavedPerMonth = Math.round(accountsPerMonth * 1.4);
  const annualLaborSavedUsd = Math.round(hoursSavedPerMonth * 12 * 65);
  const incrementalDealsPerYear = Math.max(1, Math.round((accountsPerMonth * 12 * 0.014)));
  const incrementalPipelineK = Math.round(incrementalDealsPerYear * avgAcvK * 3.2);

  return (
    <section
      data-gsap-card
      className="exec-card rounded-2xl p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEAE3] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
            <Calculator className="h-3 w-3" />
            GTM Business Case Estimator
          </span>
          <h2 className="mt-2 font-serif text-2xl text-[#111318]">
            Quantify WarRoom AI&apos;s Revenue Impact for Your Team
          </h2>
          <p className="mt-1 text-xs text-[#4B5563]">
            Model how replacing manual account research &amp; brittle enrichment chains with a bounded Red-Team Critic DAG impacts SDR velocity and qualified pipeline.
          </p>
        </div>
        <div className="rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-2 text-right">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
            Verified Grounding Rate
          </div>
          <div className="font-mono text-lg font-semibold text-[#059669] tabular-nums">
            99.7% · 0% Leakage
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#111318]">Target Accounts Researched / Month</span>
              <span className="font-mono font-semibold text-[#2563EB] tabular-nums">
                {accountsPerMonth} accounts
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={500}
              step={10}
              value={accountsPerMonth}
              onChange={(e) => setAccountsPerMonth(Number(e.target.value))}
              className="mt-2 w-full accent-[#2563EB]"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-[#6B7280]">
              <span>20 (Founder-led)</span>
              <span>250 (Growth)</span>
              <span>500 (Enterprise)</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#111318]">Average Deal Size (ACV)</span>
              <span className="font-mono font-semibold text-[#EA580C] tabular-nums">
                ${avgAcvK}K
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={300}
              step={5}
              value={avgAcvK}
              onChange={(e) => setAvgAcvK(Number(e.target.value))}
              className="mt-2 w-full accent-[#EA580C]"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-[#6B7280]">
              <span>$15K Mid-Market</span>
              <span>$120K</span>
              <span>$300K Enterprise</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7">
          <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
              SDR Time Reclaimed
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-[#111318] tabular-nums">
              {hoursSavedPerMonth.toLocaleString('en-US')} hrs/mo
            </div>
            <p className="mt-1 text-[11px] text-[#4B5563]">
              ≈ ${Math.round(annualLaborSavedUsd / 1000).toLocaleString('en-US')}K/yr in research capacity recovered.
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              <TrendingUp className="h-3.5 w-3.5 text-[#EA580C]" />
              Projected Pipeline Lift
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-[#EA580C] tabular-nums">
              ${(incrementalPipelineK / 1000).toFixed(1)}M/yr
            </div>
            <p className="mt-1 text-[11px] text-[#4B5563]">
              From citation-grounded outreach converting +1.4% incremental qualified accounts.
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#6B7280]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
              Brand Risk Avoided
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-[#059669] tabular-nums">
              100% Audit
            </div>
            <p className="mt-1 text-[11px] text-[#4B5563]">
              Every outbound sentence verified against [E#] proof; unverified claims quarantined.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
