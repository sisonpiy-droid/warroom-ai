'use client';

import { BookOpen, ChevronRight, Command, Download, Menu, Search } from 'lucide-react';
import { type AppView, VIEW_META } from '@/components/AppSidebar';
import type { LlmProvider, RunResult } from '@/lib/agent/types';

interface TopCommandBarProps {
  activeView: AppView;
  activeResult: RunResult | null;
  activeProvider: LlmProvider;
  workspaceName: string;
  onOpenMobileNav: () => void;
  onOpenPalette: () => void;
  onQuickExportMarkdown?: () => void;
  onOpenModels: () => void;
  onOpenGuide: () => void;
}

export function TopCommandBar({
  activeView,
  activeResult,
  activeProvider,
  workspaceName,
  onOpenMobileNav,
  onOpenPalette,
  onQuickExportMarkdown,
  onOpenModels,
  onOpenGuide,
}: TopCommandBarProps) {
  const meta = VIEW_META[activeView];
  const displayWorkspace = workspaceName.trim() || 'WarRoom';

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#08090a]/95 px-4 backdrop-blur-md sm:px-6">
      {/* Left Mobile Drawer Toggle + Breadcrumb */}
      <div className="flex min-w-0 items-center gap-2 text-[13px]">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/[0.07] bg-[#0f1011] text-[#d0d6e0] transition hover:bg-[#191a1b] md:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-1.5">
          <span className="hidden max-w-[140px] truncate text-[#62666d] sm:inline">
            {displayWorkspace}
          </span>
          <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#62666d] sm:block" />
          <span className="truncate font-medium text-[#f7f8f8]">{meta.label}</span>
          {activeView === 'workspace' && activeResult && (
            <>
              <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#62666d] sm:block" />
              <span className="hidden truncate text-[#8a8f98] sm:inline">
                {activeResult.input.companyName}
              </span>
              <span className="ml-1.5 hidden rounded border border-white/[0.07] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[10px] text-[#8a8f98] tabular-nums lg:inline">
                {activeResult.traceId}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Right Command Palette + Quiet Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenPalette}
          className="flex items-center gap-2 rounded-md border border-white/[0.07] bg-[#0f1011] px-2.5 py-1 text-[12px] text-[#8a8f98] transition hover:border-white/[0.12] hover:bg-[#191a1b] hover:text-[#d0d6e0]"
        >
          <Search className="h-3.5 w-3.5 text-[#62666d]" />
          <span className="hidden sm:inline">Search or jump to...</span>
          <kbd className="inline-flex items-center gap-0.5 rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-[#62666d]">
            <Command className="h-2.5 w-2.5" />K
          </kbd>
        </button>

        {activeView !== 'guide' && (
          <button
            type="button"
            onClick={onOpenGuide}
            title="How to Use WarRoom AI"
            className="hidden items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[12px] font-medium text-[#8a8f98] transition hover:bg-[#222428] hover:text-[#f7f8f8] lg:inline-flex"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#7170ff]" />
            <span>Guide</span>
          </button>
        )}

        {activeResult && onQuickExportMarkdown && (
          <button
            type="button"
            onClick={onQuickExportMarkdown}
            className="hidden items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[12px] font-medium text-[#d0d6e0] transition hover:bg-[#222428] sm:inline-flex"
          >
            <Download className="h-3.5 w-3.5 text-[#8a8f98]" />
            Export Brief
          </button>
        )}

        <button
          type="button"
          onClick={onOpenModels}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[11px] font-medium text-[#d0d6e0] transition hover:bg-[#222428]"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              activeProvider === 'none' ? 'bg-[#10b981]' : 'bg-[#7170ff]'
            }`}
          />
          <span className="hidden md:inline">
            {activeProvider === 'none'
              ? 'Local Heuristic'
              : activeProvider === 'gemini'
                ? 'Gemini'
                : activeProvider === 'openai'
                  ? 'OpenAI'
                  : 'Anthropic'}
          </span>
        </button>
      </div>
    </header>
  );
}
