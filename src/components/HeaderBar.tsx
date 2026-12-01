'use client';

import {
  Activity,
  BarChart3,
  Cpu,
  KeyRound,
  Network,
  ShieldCheck,
} from 'lucide-react';
import type { EngineMode, LlmProvider } from '@/lib/agent/types';

export type MainTab = 'mission' | 'evals' | 'architecture';

interface HeaderBarProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  activeMode: EngineMode;
  activeProvider: LlmProvider;
  hasByokKey: boolean;
  onOpenByok: () => void;
  evalPassRate: number;
  evalTotal: number;
  sessionRunCount?: number;
}

export function HeaderBar({
  activeTab,
  onTabChange,
  activeMode,
  activeProvider,
  hasByokKey,
  onOpenByok,
  evalPassRate,
  evalTotal,
  sessionRunCount = 0,
}: HeaderBarProps) {
  const modeMeta =
    activeMode === 'live-llm'
      ? {
          label: `LIVE LLM · ${activeProvider.toUpperCase()}`,
          badgeClass:
            'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
          dotClass: 'bg-emerald-400',
        }
      : activeMode === 'fallback-deterministic'
        ? {
            label: 'FALLBACK · DETERMINISTIC',
            badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
            dotClass: 'bg-amber-400',
          }
        : {
            label: 'HYBRID DETERMINISTIC',
            badgeClass: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
            dotClass: 'bg-cyan-400',
          };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070B14]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-950/50 text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.15)]">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white">
                WarRoom AI
              </h1>
              <span className="rounded border border-cyan-500/40 bg-cyan-950/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                v2.0
              </span>
              {sessionRunCount > 0 && (
                <span className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
                  {sessionRunCount} session run{sessionRunCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              7-Node Parallel Multi-Agent B2B Revenue &amp; Red-Team Critic Engine
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0F172A] p-1">
          <button
            type="button"
            onClick={() => onTabChange('mission')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'mission'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Live Mission Control
          </button>
          <button
            type="button"
            onClick={() => onTabChange('evals')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'evals'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Evals &amp; Benchmarks
            <span className="ml-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
              {evalPassRate}%/{evalTotal}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('architecture')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'architecture'
                ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            Architecture
          </button>
        </nav>

        {/* Engine Mode + BYOK Trigger */}
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-medium ${modeMeta.badgeClass}`}
          >
            <span className={`h-2 w-2 animate-pulse rounded-full ${modeMeta.dotClass}`} />
            <span>{modeMeta.label}</span>
          </div>

          <button
            type="button"
            onClick={onOpenByok}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              hasByokKey
                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-950/70'
                : 'border-slate-700 bg-[#0F172A] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200'
            }`}
          >
            {hasByokKey ? (
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
            )}
            <span>{hasByokKey ? 'BYOK Connected' : 'BYOK API Key'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
