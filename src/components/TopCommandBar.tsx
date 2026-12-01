'use client';

import { ChevronRight, Command, Download, Search } from 'lucide-react';
import { type AppView, VIEW_META } from '@/components/AppSidebar';
import type { LlmProvider, RunResult } from '@/lib/agent/types';

interface TopCommandBarProps {
  activeView: AppView;
  activeResult: RunResult | null;
  activeProvider: LlmProvider;
  onOpenPalette: () => void;
  onQuickExportMarkdown?: () => void;
  onOpenModels: () => void;
}

export function TopCommandBar({
  activeView,
  activeResult,
  activeProvider,
  onOpenPalette,
  onQuickExportMarkdown,
  onOpenModels,
}: TopCommandBarProps) {
  const meta = VIEW_META[activeView];

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#08090a]/95 px-4 backdrop-blur-md sm:px-6">
      {/* Left Breadcrumb */}
      <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
        <span className="text-[#62666d]">WarRoom</span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#62666d]" />
        <span className="font-medium text-[#f7f8f8]">{meta.label}</span>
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
