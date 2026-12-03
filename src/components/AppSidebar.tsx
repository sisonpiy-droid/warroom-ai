'use client';

import {
  Archive,
  BookOpen,
  Building2,
  Calculator,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FlaskConical,
  Layers,
  ListChecks,
  Network,
  Settings,
  SlidersHorizontal,
  Trophy,
  Webhook,
  X,
} from 'lucide-react';
import type { LlmProvider } from '@/lib/agent/types';

export type AppView =
  | 'accounts'
  | 'meetings'
  | 'business_case'
  | 'winloss'
  | 'workspace'
  | 'integrations'
  | 'settings'
  | 'guide'
  | 'batch'
  | 'dossiers'
  | 'policies'
  | 'evals'
  | 'architecture';

export const VIEW_META: Record<
  AppView,
  {
    label: string;
    description: string;
    section: 'Get Started' | 'Operations' | 'Governance' | 'Research';
    shortcut?: string;
  }
> = {
  accounts: {
    label: 'Accounts & Stakeholder Maps',
    description: 'Add real company URLs/domains, live evidence collection, and verified-vs-inferred stakeholder maps.',
    section: 'Operations',
    shortcut: 'G A',
  },
  meetings: {
    label: 'Meetings & Pre-Meeting Briefs',
    description: 'Ingest authorised Google/Outlook Calendar events to generate evidence-backed briefs and sync to CRM.',
    section: 'Operations',
    shortcut: 'G M',
  },
  business_case: {
    label: 'Business Case Laboratory',
    description: '4-tier epistemic CFO model, Conservative/Base/Aggressive sensitivity, and expiring prospect share links.',
    section: 'Operations',
    shortcut: 'G B',
  },
  winloss: {
    label: 'Deal Intelligence & Win-Loss',
    description: 'Documented win-loss retrospectives for human review and empirical outcome tracking.',
    section: 'Operations',
    shortcut: 'G L',
  },
  workspace: {
    label: 'Outreach Studio',
    description: 'Research a live company URL and run the bounded Red-Team Critic outreach loop.',
    section: 'Operations',
    shortcut: 'G W',
  },
  integrations: {
    label: 'CRM & Calendar Integrations',
    description: 'Encrypted connector vault for Salesforce, HubSpot, Google/Outlook Calendar, Apollo & webhooks.',
    section: 'Governance',
    shortcut: 'G I',
  },
  settings: {
    label: 'Settings',
    description: 'Seller profile, Google-only OpenRouter gateway, and workspace export/import.',
    section: 'Governance',
    shortcut: 'G S',
  },
  guide: {
    label: 'How to Use',
    description: 'Workflow guide and onboarding checklist.',
    section: 'Get Started',
    shortcut: 'G H',
  },
  batch: {
    label: 'Batch Queue',
    description: 'Run account research across an uploaded CSV list of target accounts.',
    section: 'Operations',
  },
  dossiers: {
    label: 'Saved Dossiers',
    description: 'Review and compare persisted account briefs.',
    section: 'Operations',
  },
  policies: {
    label: 'Policies & Prompts',
    description: 'Tune Critic rubric weights, banned buzzwords, and system prompts.',
    section: 'Governance',
  },
  evals: {
    label: 'Research & Evals',
    description: 'Inspect deterministic groundedness benchmarks and adversarial evals.',
    section: 'Research',
  },
  architecture: {
    label: 'Architecture',
    description: 'Inspect Project Ascension V3 architecture and SSRF security boundaries.',
    section: 'Research',
  },
};

interface AppSidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  workspaceName: string;
  companyName: string;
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
    title: 'Account Workspace',
    items: [
      { id: 'accounts', label: 'Accounts & Stakeholders', icon: Building2 },
      { id: 'meetings', label: 'Meetings & Briefs', icon: Calendar },
      { id: 'business_case', label: 'Business Case Lab', icon: Calculator },
      { id: 'winloss', label: 'Deal Intel & Win-Loss', icon: Trophy },
      { id: 'workspace', label: 'Outreach Studio', icon: Layers },
    ],
  },
  {
    title: 'Connectors & Governance',
    items: [
      { id: 'integrations', label: 'CRM & Calendar', icon: Webhook },
      { id: 'policies', label: 'Policies & Prompts', icon: SlidersHorizontal },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
  {
    title: 'Archive & Verification',
    items: [
      { id: 'dossiers', label: 'Saved Dossiers', icon: Archive },
      { id: 'batch', label: 'Batch Queue', icon: ListChecks },
      { id: 'evals', label: 'Research & Evals', icon: FlaskConical },
      { id: 'architecture', label: 'Architecture', icon: Network },
      { id: 'guide', label: 'How to Use', icon: BookOpen },
    ],
  },
];

export function AppSidebar({
  activeView,
  onSelectView,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  workspaceName,
  companyName,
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

  const displayWorkspace = workspaceName.trim() || 'WarRoom';

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <>
        {/* Brand Header */}
        <div className="flex h-12 items-center justify-between border-b border-white/[0.06] px-3">
          <button
            type="button"
            onClick={() => {
              onSelectView('workspace');
              if (isMobileDrawer) onCloseMobile();
            }}
            className="flex min-w-0 items-center gap-2.5 overflow-hidden text-left"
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
            {!isCompact && (
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5 truncate">
                  <span className="truncate text-[13px] font-semibold tracking-[-0.015em] text-[#f7f8f8]">
                    {displayWorkspace}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[#62666d] tabular-nums">
                    v3
                  </span>
                </div>
                {companyName && companyName !== displayWorkspace && (
                  <div className="truncate text-[10px] text-[#62666d]">{companyName}</div>
                )}
              </div>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation drawer"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#8a8f98] transition hover:bg-[#222428] hover:text-[#f7f8f8]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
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
          )}
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              {!isCompact && (
                <div className="mb-1.5 px-2.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[#62666d]">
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
                      onClick={() => {
                        onSelectView(item.id);
                        if (isMobileDrawer) onCloseMobile();
                      }}
                      title={isCompact ? item.label : undefined}
                      className={`group relative flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition ${
                        isActive
                          ? 'bg-white/[0.07] text-[#f7f8f8]'
                          : 'text-[#8a8f98] hover:bg-[#222428]/70 hover:text-[#d0d6e0]'
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1 left-0 top-1 w-[2.5px] rounded-r-full bg-[#7170ff]"
                        />
                      )}
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isActive
                              ? 'text-[#7170ff]'
                              : 'text-[#62666d] group-hover:text-[#8a8f98]'
                          }`}
                        />
                        {!isCompact && <span className="truncate">{item.label}</span>}
                      </span>

                      {!isCompact && badge !== null && (
                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#8a8f98] tabular-nums">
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
        <div className="border-t border-white/[0.06] p-2">
          <button
            type="button"
            onClick={() => {
              onOpenModelSettings();
              if (isMobileDrawer) onCloseMobile();
            }}
            title={`Active Engine: ${providerLabel} (${activeModel})`}
            className="flex w-full items-center gap-2 rounded-md border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-left transition hover:bg-[#222428]"
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                activeProvider === 'none' ? 'bg-[#10b981]' : 'bg-[#7170ff]'
              }`}
            />
            {!isCompact ? (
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
      </>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-white/[0.07] bg-[#0f1011] transition-[width] duration-150 md:flex ${
          collapsed ? 'w-[58px]' : 'w-[236px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full w-[264px] max-w-[82vw] flex-col border-r border-white/[0.08] bg-[#0f1011] shadow-2xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
