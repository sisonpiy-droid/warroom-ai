'use client';

import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FlaskConical,
  Layers,
  ListChecks,
  Network,
  Settings,
  SlidersHorizontal,
  Webhook,
} from 'lucide-react';
import type { LlmProvider } from '@/lib/agent/types';

export type AppView =
  | 'workspace'
  | 'batch'
  | 'dossiers'
  | 'policies'
  | 'integrations'
  | 'evals'
  | 'architecture'
  | 'settings';

export const VIEW_META: Record<
  AppView,
  { label: string; section: 'Operations' | 'Governance' | 'Research'; shortcut?: string }
> = {
  workspace: { label: 'Workspace', section: 'Operations', shortcut: 'G W' },
  batch: { label: 'Batch Queue', section: 'Operations', shortcut: 'G B' },
  dossiers: { label: 'Saved Dossiers', section: 'Operations', shortcut: 'G D' },
  policies: { label: 'Policies & Prompts', section: 'Governance', shortcut: 'G P' },
  integrations: { label: 'Integrations', section: 'Governance', shortcut: 'G I' },
  evals: { label: 'Research & Evals', section: 'Research', shortcut: 'G E' },
  architecture: { label: 'Architecture', section: 'Research', shortcut: 'G A' },
  settings: { label: 'Settings', section: 'Governance', shortcut: 'G S' },
};

interface AppSidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  savedDossierCount: number;
  batchCount: number;
  activeProvider: LlmProvider;
  activeModel: string;
  onOpenModelSettings: () => void;
}

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: AppView; label: string; icon: typeof Layers }>;
}> = [
  {
    title: 'Revenue Intelligence',
    items: [
      { id: 'workspace', label: 'Workspace', icon: Layers },
      { id: 'batch', label: 'Batch Queue', icon: ListChecks },
      { id: 'dossiers', label: 'Saved Dossiers', icon: Archive },
    ],
  },
  {
    title: 'Policy & Delivery',
    items: [
      { id: 'policies', label: 'Policies & Prompts', icon: SlidersHorizontal },
      { id: 'integrations', label: 'Integrations', icon: Webhook },
    ],
  },
  {
    title: 'Verification & System',
    items: [
      { id: 'evals', label: 'Research & Evals', icon: FlaskConical },
      { id: 'architecture', label: 'Architecture', icon: Network },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppSidebar({
  activeView,
  onSelectView,
  collapsed,
  onToggleCollapse,
  savedDossierCount,
  batchCount,
  activeProvider,
  activeModel,
  onOpenModelSettings,
}: AppSidebarProps) {
  const providerLabel =
    activeProvider === 'gemini'
      ? 'Gemini'
      : activeProvider === 'openai'
        ? 'OpenAI'
        : activeProvider === 'anthropic'
          ? 'Anthropic'
          : 'Local Heuristic';

  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-white/[0.07] bg-[#0f1011] transition-[width] duration-150 ${
        collapsed ? 'w-[56px]' : 'w-[228px]'
      }`}
    >
      {/* Brand Header */}
      <div className="flex h-12 items-center justify-between border-b border-white/[0.05] px-3">
        <button
          type="button"
          onClick={() => onSelectView('workspace')}
          className="flex items-center gap-2.5 overflow-hidden text-left"
        >
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#5e6ad2] text-white">
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
              <path
                d="M2.5 4.2L5.3 12L8 5.8L10.7 12L13.5 4.2"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          {!collapsed && (
            <div className="flex items-baseline gap-1.5 truncate">
              <span className="text-[13px] font-semibold tracking-[-0.015em] text-[#f7f8f8]">
                WarRoom
              </span>
              <span className="font-mono text-[10px] text-[#62666d] tabular-nums">
                v3.0
              </span>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#62666d] transition hover:bg-[#222428] hover:text-[#d0d6e0]"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <div className="mb-1.5 px-2 text-[10px] font-medium uppercase tracking-[0.06em] text-[#62666d]">
                {group.title}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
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
                    onClick={() => onSelectView(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`group flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-white/[0.06] text-[#f7f8f8]'
                        : 'text-[#8a8f98] hover:bg-[#222428]/70 hover:text-[#d0d6e0]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive
                            ? 'text-[#7170ff]'
                            : 'text-[#62666d] group-hover:text-[#8a8f98]'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>

                    {!collapsed && badge !== null && (
                      <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-[#8a8f98] tabular-nums">
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Engine Status Trigger */}
      <div className="border-t border-white/[0.05] p-2">
        <button
          type="button"
          onClick={onOpenModelSettings}
          title={`Active Engine: ${providerLabel} (${activeModel})`}
          className="flex w-full items-center gap-2 rounded-md border border-white/[0.05] bg-white/[0.02] px-2 py-1.5 text-left transition hover:bg-[#222428]"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              activeProvider === 'none' ? 'bg-[#10b981]' : 'bg-[#7170ff]'
            }`}
          />
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-medium text-[#d0d6e0]">
                {providerLabel}
              </div>
              <div className="truncate font-mono text-[10px] text-[#62666d] tabular-nums">
                {activeModel}
              </div>
            </div>
          ) : (
            <Cpu className="h-3.5 w-3.5 text-[#8a8f98]" />
          )}
        </button>
      </div>
    </aside>
  );
}
