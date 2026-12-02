'use client';

import {
  Archive,
  ArrowRight,
  BookOpen,
  Building2,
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

export const STARTER_TARGETS: QuickResearchTarget[] = [
  {
    companyName: 'Stripe',
    companyUrl: 'https://stripe.com',
    targetPersona: 'VP of Platform Engineering & Developer Experience',
    dealSizeAcvUsd: 260000,
  },
  {
    companyName: 'Notion',
    companyUrl: 'https://notion.so',
    targetPersona: 'Head of AI & Platform Engineering',
    dealSizeAcvUsd: 180000,
  },
  {
    companyName: 'Figma',
    companyUrl: 'https://figma.com',
    targetPersona: 'VP of Design Systems & Product Infrastructure',
    dealSizeAcvUsd: 210000,
  },
  {
    companyName: 'Razorpay',
    companyUrl: 'https://razorpay.com',
    targetPersona: 'VP of Payments Infrastructure',
    dealSizeAcvUsd: 190000,
  },
  {
    companyName: 'Vercel',
    companyUrl: 'https://vercel.com',
    targetPersona: 'VP of Engineering',
    dealSizeAcvUsd: 180000,
  },
  {
    companyName: 'Honasa Consumer (Mamaearth)',
    companyUrl: 'https://mamaearth.in',
    targetPersona: 'VP of Growth & E-Commerce',
    dealSizeAcvUsd: 140000,
  },
];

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
      { id: 'nav-guide', group: 'Navigation', label: 'How to Use', meta: '5-step walkthrough & capability guide', icon: BookOpen, onSelect: () => onSelectView('guide') },
      { id: 'nav-workspace', group: 'Navigation', label: 'Workspace', meta: 'Single-account intelligence & DAG', icon: Layers, onSelect: () => onSelectView('workspace') },
      { id: 'nav-accounts', group: 'Navigation', label: 'Account Twins & Business Case', meta: 'Persistent stakeholder map, CFO ROI & meeting prep', icon: Building2, onSelect: () => onSelectView('accounts') },
      { id: 'nav-batch', group: 'Navigation', label: 'Batch Queue', meta: 'CSV multi-account prospecting queue', icon: ListChecks, onSelect: () => onSelectView('batch') },
      { id: 'nav-dossiers', group: 'Navigation', label: 'Saved Dossiers', meta: `${savedDossiers.length} persisted account brief(s)`, icon: Archive, onSelect: () => onSelectView('dossiers') },
      { id: 'nav-policies', group: 'Navigation', label: 'Policies & Prompts', meta: 'Critic rubric weights & system prompts', icon: SlidersHorizontal, onSelect: () => onSelectView('policies') },
      { id: 'nav-integrations', group: 'Navigation', label: 'Integrations', meta: 'Slack, HubSpot & Zapier outbound webhooks', icon: Webhook, onSelect: () => onSelectView('integrations') },
      { id: 'nav-evals', group: 'Navigation', label: 'Research & Evals', meta: '3-arm ablation study & 24-case audit', icon: FlaskConical, onSelect: () => onSelectView('evals') },
      { id: 'nav-arch', group: 'Navigation', label: 'Architecture', meta: '7-node DAG & SSRF security diagram', icon: Network, onSelect: () => onSelectView('architecture') },
      { id: 'nav-settings', group: 'Navigation', label: 'Settings', meta: 'Seller profile & LLM provider models', icon: Settings, onSelect: () => onSelectView('settings') },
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
        label: 'Configure Model Provider & API Key',
        meta: 'Gemini 2.5 Flash · OpenAI · Anthropic · Local Heuristic',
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#111318]/40 px-4 pt-[13vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[600px] overflow-hidden rounded-2xl border border-[#E5E3DC] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#ECEAE3] px-4 py-3.5">
          <Search className="h-4 w-4 text-[#2563EB]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to view, research a domain (e.g. Stripe), open dossier, or export..."
            className="w-full bg-transparent text-[14px] text-[#111318] placeholder-[#9CA3AF] focus:outline-none"
          />
          <kbd className="rounded border border-[#E5E3DC] bg-[#F7F6F2] px-1.5 py-0.5 font-mono text-[10px] text-[#6B7280]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-[13px] text-[#6B7280]">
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
                    <div className="px-2.5 pb-1 pt-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#6B7280]">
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
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition ${
                      active
                        ? 'bg-[#EFF6FF] text-[#111318]'
                        : 'text-[#4B5563] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? 'text-[#2563EB]' : 'text-[#6B7280]'
                        }`}
                      />
                      <span className="truncate text-[13px] font-medium">
                        {item.label}
                      </span>
                    </span>
                    <span className="ml-3 flex shrink-0 items-center gap-2">
                      <span className="hidden max-w-[200px] truncate font-mono text-[11px] text-[#6B7280] sm:inline">
                        {item.meta}
                      </span>
                      {active && <ArrowRight className="h-3.5 w-3.5 text-[#2563EB]" />}
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#ECEAE3] bg-[#F7F6F2] px-4 py-2.5 text-[11px] text-[#6B7280]">
          <span>↑↓ Navigate · ↵ Select</span>
          <span className="font-mono">WarRoom Studio Command</span>
        </div>
      </div>
    </div>
  );
}
