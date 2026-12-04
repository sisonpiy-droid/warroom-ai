'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Building2,
  Calculator,
  Calendar,
  ChevronDown,
  Command,
  Download,
  FlaskConical,
  Home,
  Layers,
  ListChecks,
  Menu,
  Network,
  Search,
  Settings,
  SlidersHorizontal,
  Trophy,
  Webhook,
  X,
} from 'lucide-react';
import { type AppView } from '@/components/AppSidebar';
import type { LlmProvider, RunResult } from '@/lib/agent/types';

interface TopCommandBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  activeResult: RunResult | null;
  activeProvider: LlmProvider;
  activeModel: string;
  workspaceName: string;
  companyName: string;
  savedDossierCount: number;
  batchCount: number;
  mobileNavOpen: boolean;
  onOpenMobileNav: () => void;
  onCloseMobileNav: () => void;
  onOpenPalette: () => void;
  onQuickExportMarkdown?: () => void;
  onOpenModels: () => void;
}

const PRIMARY_NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'accounts', label: 'Accounts', icon: Building2 },
  { id: 'business_case', label: 'Business Cases', icon: Calculator },
  { id: 'meetings', label: 'Meetings', icon: Calendar },
  { id: 'workspace', label: 'Outreach', icon: Layers },
];

const MORE_NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  description: string;
  icon: typeof Layers;
  group: 'workspace' | 'system';
}> = [
  {
    id: 'winloss',
    label: 'Win-Loss',
    description: 'Deal outcomes and patterns',
    icon: Trophy,
    group: 'workspace',
  },
  {
    id: 'integrations',
    label: 'CRM & Calendar',
    description: 'Connected tools and webhooks',
    icon: Webhook,
    group: 'workspace',
  },
  {
    id: 'batch',
    label: 'Batch Queue',
    description: 'Research accounts from CSV',
    icon: ListChecks,
    group: 'workspace',
  },
  {
    id: 'dossiers',
    label: 'Saved Dossiers',
    description: 'Revisit past account briefs',
    icon: Archive,
    group: 'workspace',
  },
  {
    id: 'policies',
    label: 'Policies',
    description: 'Review rules and prompts',
    icon: SlidersHorizontal,
    group: 'system',
  },
  {
    id: 'evals',
    label: 'Evals',
    description: 'Quality checks and benchmarks',
    icon: FlaskConical,
    group: 'system',
  },
  {
    id: 'architecture',
    label: 'Architecture',
    description: 'System design and boundaries',
    icon: Network,
    group: 'system',
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Company profile and model setup',
    icon: Settings,
    group: 'system',
  },
];

export function TopCommandBar({
  activeView,
  onSelectView,
  activeResult,
  activeProvider,
  activeModel,
  workspaceName,
  companyName,
  savedDossierCount,
  batchCount,
  mobileNavOpen,
  onOpenMobileNav,
  onCloseMobileNav,
  onOpenPalette,
  onQuickExportMarkdown,
  onOpenModels,
}: TopCommandBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  const displayWorkspace = workspaceName.trim() || 'WarRoom AI';
  const providerShortLabel = activeProvider === 'gemini' ? 'Gemini' : 'Local';
  const providerTitleLabel =
    activeProvider === 'gemini' ? 'Google OpenRouter' : 'Local Mode';

  const activeMoreItem = MORE_NAV_ITEMS.find((item) => item.id === activeView) ?? null;
  const isMoreActive = Boolean(activeMoreItem) || activeView === 'guide';

  useEffect(() => {
    if (!moreOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  const getBadge = (id: AppView): number | null => {
    if (id === 'dossiers' && savedDossierCount > 0) return savedDossierCount;
    if (id === 'batch' && batchCount > 0) return batchCount;
    return null;
  };

  const handleSelect = (view: AppView) => {
    onSelectView(view);
    setMoreOpen(false);
  };

  return (
    <>
      {/* Calm, Uncluttered Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5E0D5] bg-[#FCFBF8]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Mobile Toggle + Serif Brand Wordmark */}
          <div className="flex min-w-0 shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E5E0D5] bg-[#F5F3EC] text-[#171614] transition hover:bg-[#EAE6DC] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => handleSelect('home')}
              className="group flex min-w-0 items-baseline gap-2.5 text-left"
              title="Return to Home"
            >
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0 rounded-[2px] bg-[#B84A27] transition-colors group-hover:bg-[#9B3B1D]"
                />
                <span className="truncate font-serif text-[22px] font-normal leading-none tracking-[-0.01em] text-[#171614]">
                  {displayWorkspace}
                </span>
              </span>
              {companyName && companyName !== displayWorkspace && (
                <span className="hidden max-w-[140px] truncate border-l border-[#E5E0D5] pl-2.5 font-mono text-[10.5px] text-[#85827A] sm:inline">
                  {companyName}
                </span>
              )}
            </button>
          </div>

          {/* Center: 5 Calm Primary Links + Quiet More Dropdown */}
          <nav
            aria-label="Primary navigation"
            className="hidden h-14 items-stretch gap-1 lg:flex"
          >
            {PRIMARY_NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`relative inline-flex shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-[13.5px] transition ${
                    isActive
                      ? 'border-[#B84A27] font-medium text-[#171614]'
                      : 'border-transparent font-normal text-[#5A5852] hover:border-[#DDD8CC] hover:text-[#171614]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            {/* Quiet More Dropdown */}
            <div ref={moreRef} className="relative flex items-stretch">
              <button
                type="button"
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onClick={() => setMoreOpen((prev) => !prev)}
                className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-b-2 px-3 text-[13.5px] transition ${
                  isMoreActive || moreOpen
                    ? 'border-[#B84A27] font-medium text-[#171614]'
                    : 'border-transparent font-normal text-[#5A5852] hover:border-[#DDD8CC] hover:text-[#171614]'
                }`}
              >
                <span>{activeMoreItem ? activeMoreItem.label : 'More'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#85827A] transition-transform duration-200 ${
                    moreOpen ? 'rotate-180 text-[#171614]' : ''
                  }`}
                />
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  aria-label="More views"
                  className="view-enter absolute right-0 top-[calc(100%+6px)] z-50 w-[268px] overflow-hidden rounded-xl border border-[#E5E0D5] bg-[#FCFBF8] p-1.5 shadow-[0_14px_34px_-16px_rgba(23,22,20,0.22)]"
                >
                  <div className="space-y-0.5">
                    {MORE_NAV_ITEMS.filter((i) => i.group === 'workspace').map((item) => {
                      const Icon = item.icon;
                      const isActive = activeView === item.id;
                      const badge = getBadge(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelect(item.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                            isActive
                              ? 'bg-[#FAF0EC] text-[#B84A27]'
                              : 'text-[#171614] hover:bg-[#F5F3EC]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isActive ? 'text-[#B84A27]' : 'text-[#85827A]'
                              }`}
                            />
                            <span className="min-w-0">
                              <span className="block text-[13px] font-medium leading-tight">
                                {item.label}
                              </span>
                              <span className="block truncate text-[11.5px] text-[#85827A]">
                                {item.description}
                              </span>
                            </span>
                          </span>
                          {badge !== null && (
                            <span className="shrink-0 rounded bg-[#EAE6DC] px-1.5 py-0.5 font-mono text-[10px] text-[#5A5852] tabular-nums">
                              {badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="my-1.5 border-t border-[#EDE9DF]" />

                  <div className="space-y-0.5">
                    {MORE_NAV_ITEMS.filter((i) => i.group === 'system').map((item) => {
                      const Icon = item.icon;
                      const isActive = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelect(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                            isActive
                              ? 'bg-[#FAF0EC] text-[#B84A27]'
                              : 'text-[#171614] hover:bg-[#F5F3EC]'
                          }`}
                        >
                          <Icon
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive ? 'text-[#B84A27]' : 'text-[#85827A]'
                            }`}
                          />
                          <span className="min-w-0">
                            <span className="block text-[13px] font-medium leading-tight">
                              {item.label}
                            </span>
                            <span className="block truncate text-[11.5px] text-[#85827A]">
                              {item.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Right: Quiet Cmd+K Trigger + Contextual Export + Subtle Model Status */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenPalette}
              aria-label="Open quick command palette"
              className="inline-flex items-center gap-2 rounded-md border border-[#E5E0D5] bg-[#F5F3EC] px-2.5 py-1.5 text-[12px] text-[#5A5852] transition hover:border-[#CFC8B8] hover:bg-[#EAE6DC] hover:text-[#171614]"
            >
              <Search className="h-3.5 w-3.5 text-[#85827A]" />
              <span className="hidden md:inline">Jump to</span>
              <kbd className="inline-flex items-center gap-0.5 rounded border border-[#DDD8CC] bg-[#FCFBF8] px-1.5 py-0.5 font-mono text-[10px] text-[#85827A]">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>

            {activeResult && onQuickExportMarkdown && (
              <button
                type="button"
                onClick={onQuickExportMarkdown}
                title="Download Executive Markdown Brief"
                className="hidden items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] px-2.5 py-1.5 text-[12px] font-medium text-[#171614] transition hover:border-[#CFC8B8] hover:bg-[#EAE6DC] sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5 text-[#B84A27]" />
                <span className="hidden xl:inline">Export</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenModels}
              title={`Model settings: ${providerTitleLabel} (${activeModel})`}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] px-2.5 py-1.5 font-mono text-[11px] text-[#85827A] transition hover:border-[#CFC8B8] hover:text-[#171614]"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeProvider === 'none' ? 'bg-[#2F6B4F]' : 'bg-[#B84A27]'
                }`}
              />
              <span className="hidden sm:inline">{providerShortLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#171614]/35"
            onClick={onCloseMobileNav}
          />
          <aside className="relative z-10 flex h-full w-[292px] max-w-[85vw] flex-col border-r border-[#E5E0D5] bg-[#FCFBF8]">
            <div className="flex h-14 items-center justify-between border-b border-[#E5E0D5] px-4">
              <button
                type="button"
                onClick={() => {
                  handleSelect('home');
                  onCloseMobileNav();
                }}
                className="flex min-w-0 items-center gap-2 text-left"
              >
                <span className="h-2 w-2 shrink-0 rounded-[2px] bg-[#B84A27]" />
                <div className="min-w-0">
                  <div className="truncate font-serif text-[20px] font-normal leading-none text-[#171614]">
                    {displayWorkspace}
                  </div>
                  {companyName && companyName !== displayWorkspace && (
                    <div className="mt-0.5 truncate font-mono text-[10px] text-[#85827A]">
                      {companyName}
                    </div>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={onCloseMobileNav}
                aria-label="Close navigation menu"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#85827A] transition hover:bg-[#EAE6DC] hover:text-[#171614]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3">
              <div className="space-y-0.5">
                {PRIMARY_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        handleSelect(item.id);
                        onCloseMobileNav();
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13.5px] transition ${
                        isActive
                          ? 'bg-[#FAF0EC] font-medium text-[#B84A27]'
                          : 'text-[#5A5852] hover:bg-[#F5F3EC] hover:text-[#171614]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 ${
                          isActive ? 'text-[#B84A27]' : 'text-[#85827A]'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 mb-1.5 px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#85827A]">
                More
              </div>
              <div className="space-y-0.5">
                {MORE_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  const badge = getBadge(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        handleSelect(item.id);
                        onCloseMobileNav();
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[13.5px] transition ${
                        isActive
                          ? 'bg-[#FAF0EC] font-medium text-[#B84A27]'
                          : 'text-[#5A5852] hover:bg-[#F5F3EC] hover:text-[#171614]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 ${
                            isActive ? 'text-[#B84A27]' : 'text-[#85827A]'
                          }`}
                        />
                        <span>{item.label}</span>
                      </span>
                      {badge !== null && (
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                            isActive
                              ? 'bg-[#B84A27]/15 text-[#B84A27]'
                              : 'bg-[#EAE6DC] text-[#5A5852]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </nav>

            <div className="border-t border-[#E5E0D5] p-3">
              <button
                type="button"
                onClick={() => {
                  onOpenModels();
                  onCloseMobileNav();
                }}
                className="flex w-full items-center gap-2.5 rounded-md border border-[#E5E0D5] bg-[#F5F3EC] px-3 py-2.5 text-left transition hover:bg-[#EAE6DC]"
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeProvider === 'none' ? 'bg-[#2F6B4F]' : 'bg-[#B84A27]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium text-[#171614]">
                    {providerTitleLabel}
                  </div>
                  <div className="truncate font-mono text-[10px] text-[#85827A]">
                    {activeModel}
                  </div>
                </div>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
