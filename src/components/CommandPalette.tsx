'use client';

import {
  Archive,
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  Calendar,
  Cpu,
  Download,
  FlaskConical,
  Globe,
  Layers,
  ListChecks,
  Network,
  Search,
  Settings,
  SlidersHorizontal,
  Trophy,
  Webhook,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppView } from '@/components/AppSidebar';
import type { RunResult } from '@/lib/agent/types';

export interface QuickResearchTarget {
  companyName: string;
  companyUrl: string;
  targetPersona: string;
  dealSizeAcvUsd: number;
}

// Strict Empty-Workspace Data Policy (Section 3): ZERO hardcoded fake starter companies.
export const STARTER_TARGETS: QuickResearchTarget[] = [];

interface PaletteItem {
  id: string;
  group: 'Navigation' | 'Quick Research' | 'Saved Dossiers' | 'Actions';
  label: string;
  meta: string;
  icon: typeof Layers;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectView: (view: AppView) => void;
  onLaunchTarget: (target: QuickResearchTarget) => void;
  savedDossiers: RunResult[];
  onOpenDossier: (run: RunResult) => void;
  hasActiveResult: boolean;
  onExportCsv: () => void;
  onExportHubSpot: () => void;
  onExportMarkdown: () => void;
  onOpenModels: () => void;
  onOpenSellerSetup: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onSelectView,
  onLaunchTarget,
  savedDossiers,
  onOpenDossier,
  hasActiveResult,
  onExportCsv,
  onExportHubSpot,
  onExportMarkdown,
  onOpenModels,
  onOpenSellerSetup,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items = useMemo<PaletteItem[]>(() => {
    const navItems: PaletteItem[] = [
      { id: 'nav-accounts', group: 'Navigation', label: 'Accounts & Stakeholder Maps', meta: 'Add real company domain, live research & verified stakeholder graph', icon: Building2, onSelect: () => onSelectView('accounts') },
      { id: 'nav-meetings', group: 'Navigation', label: 'Meetings & Pre-Meeting Briefs', meta: 'Ingest authorised Google/Outlook events & CRM sync', icon: Calendar, onSelect: () => onSelectView('meetings') },
      { id: 'nav-bc', group: 'Navigation', label: 'Business Case Laboratory', meta: '4-tier CFO ROI model, 2D sensitivity & expiring share links', icon: Calculator, onSelect: () => onSelectView('business_case') },
      { id: 'nav-winloss', group: 'Navigation', label: 'Deal Intelligence & Win-Loss', meta: 'Documented win-loss retrospectives & empirical outcomes', icon: Trophy, onSelect: () => onSelectView('winloss') },
      { id: 'nav-workspace', group: 'Navigation', label: 'Outreach Studio', meta: 'Single-account Red-Team Critic outreach DAG', icon: Layers, onSelect: () => onSelectView('workspace') },
      { id: 'nav-integrations', group: 'Navigation', label: 'CRM & Calendar Integrations', meta: 'Salesforce, HubSpot, Google/Outlook Calendar, Apollo & webhooks', icon: Webhook, onSelect: () => onSelectView('integrations') },
      { id: 'nav-policies', group: 'Navigation', label: 'Policies & Prompts', meta: 'Critic rubric weights & system prompts', icon: SlidersHorizontal, onSelect: () => onSelectView('policies') },
      { id: 'nav-batch', group: 'Navigation', label: 'Batch Queue', meta: 'CSV multi-account prospecting queue', icon: ListChecks, onSelect: () => onSelectView('batch') },
      { id: 'nav-dossiers', group: 'Navigation', label: 'Saved Dossiers', meta: `${savedDossiers.length} persisted account brief(s)`, icon: Archive, onSelect: () => onSelectView('dossiers') },
      { id: 'nav-evals', group: 'Navigation', label: 'Research & Evals', meta: 'Deterministic groundedness benchmarks & adversarial evals', icon: FlaskConical, onSelect: () => onSelectView('evals') },
      { id: 'nav-arch', group: 'Navigation', label: 'Architecture', meta: 'Ascension V3 runtime & SSRF security boundaries', icon: Network, onSelect: () => onSelectView('architecture') },
      { id: 'nav-guide', group: 'Navigation', label: 'How to Use', meta: 'Onboarding playbook & capability overview', icon: BookOpen, onSelect: () => onSelectView('guide') },
      { id: 'nav-settings', group: 'Navigation', label: 'Settings', meta: 'Seller profile & Google-only OpenRouter gateway', icon: Settings, onSelect: () => onSelectView('settings') },
    ];

    const quickResearchItems: PaletteItem[] = STARTER_TARGETS.map((t) => ({
      id: `run-${t.companyName}`,
      group: 'Quick Research',
      label: `Research ${t.companyName}`,
      meta: `${t.companyUrl.replace(/^https?:\/\//, '')} · ${t.targetPersona}`,
      icon: Globe,
      onSelect: () => onLaunchTarget(t),
    }));

    const dossierItems: PaletteItem[] = savedDossiers.slice(0, 8).map((r) => ({
      id: `dos-${r.runId}`,
      group: 'Saved Dossiers',
      label: `${r.input.companyName} (${r.scout.domain})`,
      meta: `Score ${r.finalCritique.totalScore}/100 · ${r.traceId}`,
      icon: Archive,
      onSelect: () => onOpenDossier(r),
    }));

    const actionItems: PaletteItem[] = [
      {
        id: 'act-seller',
        group: 'Actions',
        label: 'Customize for Your Business (Seller Profile)',
        meta: 'Company, product, outreach tone & starter templates',
        icon: Building2,
        onSelect: onOpenSellerSetup,
      },
      {
        id: 'act-models',
        group: 'Actions',
        label: 'Configure Google-Only OpenRouter Gateway',
        meta: 'google/gemini-3.7-flash via OpenRouter · Local Deterministic Engine',
        icon: Cpu,
        onSelect: onOpenModels,
      },
      ...(hasActiveResult
        ? [
            {
              id: 'act-exp-md',
              group: 'Actions' as const,
              label: 'Export Active Executive Markdown Brief',
              meta: '.md account business case & evidence appendix',
              icon: Download,
              onSelect: onExportMarkdown,
            },
            {
              id: 'act-exp-csv',
              group: 'Actions' as const,
              label: 'Export Active 3-Step Outreach Sequence CSV',
              meta: 'Day-1 Email, Day-3 DM, Day-7 Executive Memo',
              icon: Download,
              onSelect: onExportCsv,
            },
            {
              id: 'act-exp-hs',
              group: 'Actions' as const,
              label: 'Export Active HubSpot Deal v3 JSON',
              meta: 'CRM deal properties, associations & notes',
              icon: Download,
              onSelect: onExportHubSpot,
            },
          ]
        : []),
    ];

    return [...navItems, ...quickResearchItems, ...dossierItems, ...actionItems];
  }, [
    savedDossiers,
    hasActiveResult,
    onSelectView,
    onLaunchTarget,
    onOpenDossier,
    onOpenModels,
    onOpenSellerSetup,
    onExportMarkdown,
    onExportCsv,
    onExportHubSpot,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.meta.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        filtered[selectedIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, filtered, selectedIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#171614]/35 px-4 pt-[13vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[600px] overflow-hidden rounded-md border border-[#E5E0D5] bg-[#FCFBF8] ring-1 ring-[#DDD8CC]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#E5E0D5] bg-[#FFFFFF] px-4 py-3.5">
          <Search className="h-4 w-4 text-[#B84A27]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to view, open saved dossier, configure models, or export..."
            className="w-full bg-transparent text-[14px] text-[#171614] placeholder-[#85827A] focus:outline-none"
          />
          <kbd className="rounded border border-[#E5E0D5] bg-[#F5F3EC] px-1.5 py-0.5 font-mono text-[10px] text-[#85827A]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-[13px] text-[#85827A]">
              No matching commands or dossiers.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selectedIndex;
              const prevGroup = idx > 0 ? filtered[idx - 1].group : null;
              return (
                <div key={item.id}>
                  {item.group !== prevGroup && (
                    <div className="px-2.5 pb-1 pt-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#85827A]">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => {
                      item.onSelect();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left transition ${
                      active
                        ? 'bg-[#FAF0EC] text-[#171614]'
                        : 'text-[#5A5852] hover:bg-[#F5F3EC]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? 'text-[#B84A27]' : 'text-[#85827A]'
                        }`}
                      />
                      <span className="truncate text-[13px] font-medium">
                        {item.label}
                      </span>
                    </span>
                    <span className="ml-3 flex shrink-0 items-center gap-2">
                      <span className="hidden max-w-[200px] truncate font-mono text-[11px] text-[#85827A] sm:inline">
                        {item.meta}
                      </span>
                      {active && <ArrowRight className="h-3.5 w-3.5 text-[#B84A27]" />}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E5E0D5] bg-[#EAE6DC]/60 px-4 py-2.5 text-[11px] text-[#5A5852]">
          <span>↑↓ Navigate · ↵ Select</span>
          <span className="font-mono text-[#85827A]">WarRoom AI Command</span>
        </div>
      </div>
    </div>
  );
}
