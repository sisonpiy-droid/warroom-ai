'use client';

import {
  Building2,
  Calculator,
  Calendar,
  Command,
  Download,
  Layers,
  Menu,
  Search,
  Settings,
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

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  shortLabel: string;
  icon: typeof Layers;
}> = [
  { id: 'accounts', label: 'Accounts & Stakeholder Maps', shortLabel: 'Accounts', icon: Building2 },
  { id: 'meetings', label: 'Upcoming Meetings & Briefs', shortLabel: 'Meetings & Briefs', icon: Calendar },
  { id: 'business_case', label: 'Business Case Laboratory', shortLabel: 'Business Case Lab', icon: Calculator },
  { id: 'winloss', label: 'Deal Intelligence & Win-Loss', shortLabel: 'Win-Loss Intel', icon: Trophy },
  { id: 'workspace', label: 'Outreach Studio', shortLabel: 'Outreach Studio', icon: Layers },
  { id: 'integrations', label: 'CRM & Calendar Integrations', shortLabel: 'CRM & Calendar', icon: Webhook },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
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
  const displayWorkspace = workspaceName.trim() || 'WarRoom AI';
  const providerLabel =
    activeProvider === 'gemini' ? 'Google OpenRouter' : 'Deterministic Engine';

  return (
    <>
      {/* Slim, Quiet Sticky Boardroom Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5E0D5] bg-[#FCFBF8]">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Mobile Toggle + Serif Brand Wordmark */}
          <div className="flex min-w-0 shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E5E0D5] bg-[#F5F3EC] text-[#171614] transition hover:bg-[#EAE6DC] xl:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onSelectView('accounts')}
              className="group flex min-w-0 items-baseline gap-2.5 text-left"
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

          {/* Center: Minimal Horizontal Hairline Tab Bar */}
          <nav
            aria-label="Primary navigation"
            className="hidden h-14 min-w-0 items-stretch gap-1 overflow-x-auto xl:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              const badge =
                item.id === 'dossiers' && savedDossierCount > 0
                  ? savedDossierCount
                  : item.id === 'batch' && batchCount > 0
                    ? batchCount
                    : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-[13px] transition ${
                    isActive
                      ? 'border-[#B84A27] font-medium text-[#171614]'
                      : 'border-transparent font-normal text-[#5A5852] hover:border-[#DDD8CC] hover:text-[#171614]'
                  }`}
                >
                  <span>{item.shortLabel}</span>
                  {badge !== null && (
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums ${
                        isActive
                          ? 'bg-[#FAF0EC] text-[#B84A27]'
                          : 'bg-[#EAE6DC] text-[#5A5852]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Quiet Cmd+K Search + Export + Engine Status */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenPalette}
              className="inline-flex items-center gap-2 rounded-md border border-[#E5E0D5] bg-[#F5F3EC] px-2.5 py-1.5 text-[12px] text-[#5A5852] transition hover:border-[#CFC8B8] hover:bg-[#EAE6DC] hover:text-[#171614]"
            >
              <Search className="h-3.5 w-3.5 text-[#85827A]" />
              <span className="hidden md:inline">Search</span>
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
                <span className="hidden 2xl:inline">Export Brief</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenModels}
              title={`Active Engine: ${providerLabel} (${activeModel})`}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#FCFBF8] px-2.5 py-1.5 font-mono text-[11px] text-[#5A5852] transition hover:border-[#CFC8B8] hover:text-[#171614]"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeProvider === 'none' ? 'bg-[#2F6B4F]' : 'bg-[#B84A27]'
                }`}
              />
              <span className="hidden sm:inline">{providerLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex xl:hidden"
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
              <div className="flex items-center gap-2 min-w-0">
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
              </div>
              <button
                type="button"
                onClick={onCloseMobileNav}
                aria-label="Close navigation menu"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#85827A] transition hover:bg-[#EAE6DC] hover:text-[#171614]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 divide-y divide-[#EDE9DF] overflow-y-auto px-3 py-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                const badge =
                  item.id === 'dossiers' && savedDossierCount > 0
                    ? savedDossierCount
                    : item.id === 'batch' && batchCount > 0
                      ? batchCount
                      : null;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      onCloseMobileNav();
                    }}
                    className={`flex w-full items-center justify-between px-2.5 py-3 text-left text-[13.5px] transition ${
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
                    {providerLabel}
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
