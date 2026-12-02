'use client';

import {
  Archive,
  BookOpen,
  Building2,
  Command,
  Download,
  FlaskConical,
  Layers,
  ListChecks,
  Menu,
  Network,
  Search,
  Settings,
  SlidersHorizontal,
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
  { id: 'guide', label: 'How to Use', shortLabel: 'How to Use', icon: BookOpen },
  { id: 'workspace', label: 'Workspace', shortLabel: 'Workspace', icon: Layers },
  { id: 'accounts', label: 'Account Twins & Business Case', shortLabel: 'Account Twins', icon: Building2 },
  { id: 'batch', label: 'Batch Queue', shortLabel: 'Batch', icon: ListChecks },
  { id: 'dossiers', label: 'Dossiers', shortLabel: 'Dossiers', icon: Archive },
  { id: 'policies', label: 'Policies', shortLabel: 'Policies', icon: SlidersHorizontal },
  { id: 'integrations', label: 'Integrations', shortLabel: 'Integrations', icon: Webhook },
  { id: 'evals', label: 'Evals', shortLabel: 'Evals', icon: FlaskConical },
  { id: 'architecture', label: 'Architecture', shortLabel: 'Architecture', icon: Network },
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
    activeProvider === 'gemini'
      ? 'Gemini'
      : activeProvider === 'openai'
        ? 'OpenAI'
        : activeProvider === 'anthropic'
          ? 'Anthropic'
          : 'Local Heuristic';

  return (
    <>
      {/* Top Floating Executive Navigation Bar */}
      <div className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
        <header className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-2 rounded-2xl border border-[#E5E3DC] bg-white/95 px-3 shadow-nav backdrop-blur-md sm:px-4">
          {/* Left: Mobile Toggle + Brand */}
          <div className="flex min-w-0 shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] text-[#111318] transition hover:bg-[#ECEAE3] xl:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onSelectView('guide')}
              className="group flex min-w-0 items-center gap-2.5 text-left"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white shadow-sm transition group-hover:bg-[#1D4ED8]">
                <svg viewBox="0 0 18 18" className="h-4 w-4" fill="none">
                  <path
                    d="M2.5 4.5L5.8 13.5L9 6.5L12.2 13.5L15.5 4.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-semibold tracking-[-0.02em] text-[#111318]">
                    {displayWorkspace}
                  </span>
                  <span className="hidden rounded-full border border-[#E5E3DC] bg-[#F7F6F2] px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[#6B7280] sm:inline">
                    Studio
                  </span>
                </div>
                {companyName && companyName !== displayWorkspace && (
                  <div className="hidden max-w-[136px] truncate text-[10.5px] text-[#6B7280] sm:block">
                    {companyName}
                  </div>
                )}
              </div>
            </button>
          </div>

          {/* Center: Clean Horizontal Executive Navigation Pills */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-0.5 rounded-xl border border-[#ECEAE3] bg-[#F7F6F2]/90 p-1 xl:flex"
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
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-medium transition whitespace-nowrap ${
                    isActive
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-[#4B5563] hover:bg-white hover:text-[#111318]'
                  }`}
                >
                  <span>{item.shortLabel}</span>
                  {badge !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[9.5px] leading-none tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#E5E3DC]/80 text-[#4B5563]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Search Cmd+K + Export + Active Model */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenPalette}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] px-2.5 py-1.5 text-[12px] text-[#4B5563] transition hover:border-[#D5D2C8] hover:bg-white hover:text-[#111318]"
            >
              <Search className="h-3.5 w-3.5 text-[#6B7280]" />
              <span className="hidden md:inline">Search</span>
              <kbd className="inline-flex items-center gap-0.5 rounded border border-[#E5E3DC] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#6B7280]">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>

            {activeResult && onQuickExportMarkdown && (
              <button
                type="button"
                onClick={onQuickExportMarkdown}
                title="Download Executive Markdown Brief"
                className="hidden items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111318] transition hover:border-[#D5D2C8] hover:bg-[#F7F6F2] sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5 text-[#2563EB]" />
                <span className="hidden 2xl:inline">Export Brief</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenModels}
              title={`Active Engine: ${providerLabel} (${activeModel})`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#111318] transition hover:border-[#2563EB]/40 hover:bg-[#EFF6FF]/60"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  activeProvider === 'none' ? 'bg-[#059669]' : 'bg-[#2563EB]'
                }`}
              />
              <span className="hidden sm:inline">{providerLabel}</span>
            </button>
          </div>
        </header>
      </div>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#111318]/35 backdrop-blur-sm"
            onClick={onCloseMobileNav}
          />
          <aside className="relative z-10 flex h-full w-[290px] max-w-[85vw] flex-col border-r border-[#E5E3DC] bg-white shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-[#ECEAE3] px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                  <svg viewBox="0 0 18 18" className="h-3.5 w-3.5" fill="none">
                    <path
                      d="M2.5 4.5L5.8 13.5L9 6.5L12.2 13.5L15.5 4.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold text-[#111318]">
                    {displayWorkspace}
                  </div>
                  <div className="truncate text-[10.5px] text-[#6B7280]">{companyName}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseMobileNav}
                aria-label="Close navigation menu"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] transition hover:bg-[#F7F6F2] hover:text-[#111318]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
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
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-sm'
                        : 'text-[#4B5563] hover:bg-[#F7F6F2] hover:text-[#111318]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 ${
                          isActive ? 'text-white' : 'text-[#6B7280]'
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {badge !== null && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#ECEAE3] text-[#4B5563]'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[#ECEAE3] p-3">
              <button
                type="button"
                onClick={() => {
                  onOpenModels();
                  onCloseMobileNav();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl border border-[#E5E3DC] bg-[#F7F6F2] px-3 py-2.5 text-left transition hover:bg-[#ECEAE3]"
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeProvider === 'none' ? 'bg-[#059669]' : 'bg-[#2563EB]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium text-[#111318]">
                    {providerLabel}
                  </div>
                  <div className="truncate font-mono text-[10px] text-[#6B7280]">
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
