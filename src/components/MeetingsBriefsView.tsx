'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { AccountDigitalTwinView } from '@/lib/agent/businessCaseModel';
import type { PreMeetingBriefRecord } from '@/lib/agent/crmCalendarConnectors';

export function MeetingsBriefsView() {
  const [briefs, setBriefs] = useState<PreMeetingBriefRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountDigitalTwinView[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Calendar event ingestion form
  const [provider, setProvider] = useState<'google_calendar' | 'outlook_calendar'>('google_calendar');
  const [accountId, setAccountId] = useState('');
  const [meetingTitle, setMeetingTitle] = useState('');
  const [scheduledStart, setScheduledStart] = useState(() =>
    new Date(Date.now() + 24 * 3_600_000).toISOString().slice(0, 16)
  );
  const [attendeesCsv, setAttendeesCsv] = useState('');
  const [agendaNotes, setAgendaNotes] = useState('');

  // CRM sync inline state
  const [syncOppId, setSyncOppId] = useState<Record<string, string>>({});
  const [syncProvider, setSyncProvider] = useState<Record<string, 'salesforce' | 'hubspot'>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, aRes] = await Promise.all([
        fetch('/api/meeting-briefs'),
        fetch('/api/accounts'),
      ]);
      if (bRes.ok) {
        const bData = await bRes.json();
        setBriefs(bData.briefs ?? []);
      }
      if (aRes.ok) {
        const aData = await aRes.json();
        setAccounts(aData.accounts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleGenerateBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingTitle.trim()) return;
    setBusy(true);
    setBanner(null);
    try {
      const attendees = attendeesCsv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((entry) => {
          const emailMatch = entry.match(/([^\s<>]+@[^\s<>]+)/);
          const email = emailMatch ? emailMatch[1] : '';
          const name = emailMatch
            ? entry.replace(emailMatch[0], '').replace(/[<>]/g, '').trim()
            : entry;
          return { name: name || undefined, email };
        });

      const parsedStart = scheduledStart ? new Date(scheduledStart) : new Date();
      const startTimeIso = Number.isFinite(parsedStart.getTime())
        ? parsedStart.toISOString()
        : new Date().toISOString();

      const matchedAcc = accounts.find((a) => a.id === accountId);
      const res = await fetch('/api/meeting-briefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          eventId: `cal_${Date.now().toString(36)}`,
          title: meetingTitle.trim(),
          startTime: startTimeIso,
          attendees,
          accountId: accountId || undefined,
          companyName: matchedAcc?.companyName,
          companyDomain: matchedAcc?.domain,
          agendaNotes: agendaNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || 'Failed to generate pre-meeting brief.' });
        return;
      }
      setMeetingTitle('');
      setAttendeesCsv('');
      setAgendaNotes('');
      setShowForm(false);
      setBanner({
        ok: true,
        text: `Generated evidence-backed Pre-Meeting Brief (${data.brief.id}) from authorised ${provider.replace('_', ' ')} payload.`,
      });
      await loadAll();
    } catch {
      setBanner({ ok: false, text: 'Network error generating pre-meeting brief.' });
    } finally {
      setBusy(false);
    }
  };

  const handleApproveBrief = async (briefId: string) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch('/api/meeting-briefs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', briefId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || 'Failed to approve brief.' });
        return;
      }
      setBanner({ ok: true, text: `Approved brief ${briefId} for CRM opportunity sync.` });
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleSyncToCrm = async (brief: PreMeetingBriefRecord) => {
    const oppId = (syncOppId[brief.id] || '').trim();
    const crm = syncProvider[brief.id] || 'hubspot';
    if (!oppId) {
      setBanner({ ok: false, text: 'Enter a target CRM Opportunity / Deal ID before syncing.' });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch('/api/connectors', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sync_crm',
          provider: crm,
          opportunityId: oppId,
          briefId: brief.id,
          accountId: brief.accountId || undefined,
          includeBusinessCase: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || 'CRM sync error.' });
        return;
      }
      setBanner({ ok: Boolean(data.synced), text: data.message });
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-7 pb-10">
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Calendar Intelligence · Pre-Meeting Preparation
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              Evidence-Backed Pre-Meeting Briefs
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-[1.55] text-[#5A5852]">
              Starts genuinely empty — zero fake meetings. Ingest an authorised Google Calendar or
              Microsoft Outlook Calendar event payload to assemble verified account evidence,
              verified-vs-inferred attendee mapping, discovery questions, and gated CRM sync.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-2 text-[13px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#B84A27] px-4 py-2 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
            >
              <Plus className="h-3.5 w-3.5" />
              Ingest Calendar Event &amp; Build Brief
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-md border border-[#9A6700]/30 bg-[#FDF8E8] px-4 py-3 text-[12.5px] leading-[1.5] text-[#5A5852]">
          <strong className="font-medium text-[#9A6700]">Pilot Hypothesis Disclosure:</strong>{' '}
          Meeting-prep time reduction (e.g. 2h → 15m) is tracked strictly as a pilot hypothesis to
          validate via real logged outcomes in Deal Intelligence — never claimed as a guaranteed saving.
        </div>

        {showForm && (
          <form
            onSubmit={handleGenerateBrief}
            className="mt-5 space-y-3 rounded-md border border-[#B84A27]/35 bg-[#FCFBF8] p-5"
          >
            <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#B84A27]">
              Ingest Authorised Calendar Event Payload
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={provider}
                onChange={(e) =>
                  setProvider(e.target.value as 'google_calendar' | 'outlook_calendar')
                }
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              >
                <option value="google_calendar">Google Calendar Event</option>
                <option value="outlook_calendar">Microsoft Outlook Calendar Event</option>
              </select>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              >
                <option value="">Auto-match by attendee domain (or unlinked)</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.companyName} ({a.domain})
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                value={scheduledStart}
                onChange={(e) => setScheduledStart(e.target.value)}
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 font-mono text-[12.5px] text-[#171614] focus:border-[#B84A27] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="Meeting title (e.g. CFO Business Case Review)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
              <input
                type="text"
                value={attendeesCsv}
                onChange={(e) => setAttendeesCsv(e.target.value)}
                placeholder="Attendees (comma-separated: Name <email@company.com>, ...)"
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
              />
            </div>
            <textarea
              rows={2}
              value={agendaNotes}
              onChange={(e) => setAgendaNotes(e.target.value)}
              placeholder="Optional meeting agenda or customer email context..."
              className="w-full rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#171614] placeholder:text-[#85827A] focus:border-[#B84A27] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMeetingTitle('Executive CFO Business Case & Q4 Expansion Review');
                  setAttendeesCsv('Priya Nair <priya@stripe.com>, David Chen <david@stripe.com>');
                  setAgendaNotes(
                    'Review 3-year conservative vs base ROI assumptions, validate Year-1 onboarding timeline, and confirm InfoSec sign-off path.'
                  );
                }}
                className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-medium text-[#5A5852] transition hover:border-[#B84A27] hover:text-[#B84A27]"
              >
                Pre-fill Executive Review Example (Editable)
              </button>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-3.5 py-1.5 text-[12.5px] font-medium text-[#171614] hover:bg-[#E1DCCF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md bg-[#B84A27] px-4 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D] disabled:opacity-50"
                >
                  {busy ? 'Building Brief...' : 'Generate Pre-Meeting Brief'}
                </button>
              </div>
            </div>
          </form>
        )}
      </header>

      {banner && (
        <div
          className={`rounded-md border px-4 py-3 text-[13px] font-medium ${
            banner.ok
              ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
              : 'border-[#A62B2B]/30 bg-[#FDF2F2] text-[#A62B2B]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {loading ? (
        <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-7 space-y-4 animate-pulse">
          <div className="h-3 w-40 rounded bg-[#E5E0D5]" />
          <div className="h-6 w-72 rounded bg-[#E5E0D5]" />
          <div className="h-4 w-full max-w-xl rounded bg-[#EDE9DF]" />
        </div>
      ) : briefs.length === 0 ? (
        <div className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-8">
          <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#85827A]">
            Strict Empty-Workspace State
          </div>
          <h2 className="mt-2 font-serif text-[26px] font-normal text-[#171614]">
            No Upcoming Meetings or Briefs Yet
          </h2>
          <p className="mt-1.5 max-w-xl text-[13.5px] leading-[1.55] text-[#5A5852]">
            Your workspace starts genuinely empty with zero fabricated meetings. Connect Google
            Calendar / Microsoft Outlook in Integrations or ingest an authorised calendar event
            above to generate your first evidence-backed brief.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {briefs.map((brief) => (
            <article key={brief.id} className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8]">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E0D5] px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px]">
                    <span className="rounded border border-[#E5E0D5] bg-[#EAE6DC] px-2 py-0.5 font-medium uppercase text-[#171614]">
                      {brief.provider.replace(/_/g, ' ')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#85827A]">
                      <Clock className="h-3 w-3" />
                      {new Date(brief.scheduledStart).toLocaleString()}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 font-semibold uppercase ${
                        brief.approvalStatus === 'approved'
                          ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                          : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                      }`}
                    >
                      {brief.approvalStatus}
                    </span>
                  </div>
                  <h2 className="mt-2 font-serif text-[26px] font-normal text-[#171614]">
                    {brief.meetingTitle}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[#5A5852]">{brief.headline}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {brief.approvalStatus !== 'approved' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleApproveBrief(brief.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#2F6B4F] px-3.5 py-1.5 text-[12.5px] font-medium text-[#FCFBF8] transition hover:bg-[#24553E]"
                    >
                      <FileCheck2 className="h-3.5 w-3.5" />
                      Approve Brief for CRM Sync
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={syncProvider[brief.id] || 'hubspot'}
                        onChange={(e) =>
                          setSyncProvider((p) => ({
                            ...p,
                            [brief.id]: e.target.value as 'salesforce' | 'hubspot',
                          }))
                        }
                        className="rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] text-[#171614]"
                      >
                        <option value="hubspot">HubSpot</option>
                        <option value="salesforce">Salesforce</option>
                      </select>
                      <input
                        type="text"
                        value={syncOppId[brief.id] || ''}
                        onChange={(e) =>
                          setSyncOppId((p) => ({ ...p, [brief.id]: e.target.value }))
                        }
                        placeholder="CRM Deal/Opp ID"
                        className="w-36 rounded-md border border-[#DDD8CC] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[12px] text-[#171614]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSyncToCrm(brief)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#B84A27] px-3 py-1.5 text-[12px] font-medium text-[#FCFBF8] hover:bg-[#9B3B1D]"
                      >
                        <Send className="h-3 w-3" />
                        Sync to CRM
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Asymmetric 7/5 Brief Layout */}
              <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] bg-[#FFFFFF] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
                {/* Left 7 cols: Talking Points & Discovery Questions */}
                <div className="space-y-5 p-5 lg:col-span-7">
                  <div>
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#2F6B4F]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Evidence-Grounded Talking Points
                    </div>
                    <ul className="mt-2.5 divide-y divide-[#EDE9DF] text-[13px] text-[#171614]">
                      {brief.executiveTalkingPoints.map((pt, i) => (
                        <li key={i} className="py-2 first:pt-0 last:pb-0 leading-[1.55]">
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {brief.tailoredDiscoveryQuestions.length > 0 && (
                    <div className="border-t border-[#E5E0D5] pt-4">
                      <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                        Discovery Questions to Validate Open Hypotheses
                      </div>
                      <ol className="mt-2.5 divide-y divide-[#EDE9DF] text-[13px] text-[#5A5852]">
                        {brief.tailoredDiscoveryQuestions.map((q, i) => (
                          <li key={i} className="py-2 first:pt-0 last:pb-0 leading-[1.55]">
                            <span className="mr-2 font-mono text-[11px] font-semibold text-[#B84A27]">
                              Q{i + 1}.
                            </span>
                            {q}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>

                {/* Right 5 cols: Attendees Mapping & CRM Sync Log */}
                <div className="space-y-4 bg-[#FCFBF8] p-5 lg:col-span-5">
                  <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                    <Users className="h-3.5 w-3.5 text-[#B84A27]" />
                    Calendar Attendee Verification ({brief.attendeeMapping.length})
                  </div>
                  {brief.attendeeMapping.length === 0 ? (
                    <p className="text-[12.5px] text-[#85827A]">No external attendees listed on event.</p>
                  ) : (
                    <div className="divide-y divide-[#EDE9DF]">
                      {brief.attendeeMapping.map((att, i) => (
                        <div key={`${att.email}-${i}`} className="py-2.5 first:pt-0 last:pb-0 text-[12.5px]">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-medium text-[#171614]">
                              {att.name}
                              {att.email ? (
                                <>
                                  {' '}
                                  <span className="font-mono text-[10.5px] text-[#85827A]">
                                    ({att.email})
                                  </span>
                                </>
                              ) : null}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-medium uppercase ${
                                att.verificationStatus === 'verified'
                                  ? 'border-[#2F6B4F]/30 bg-[#EEF5F1] text-[#2F6B4F]'
                                  : 'border-[#9A6700]/30 bg-[#FDF8E8] text-[#9A6700]'
                              }`}
                            >
                              {att.verificationStatus.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11.5px] text-[#5A5852]">
                            {att.role} · {att.sourceNote}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {brief.crmSyncHistory.length > 0 && (
                    <div className="border-t border-[#E5E0D5] pt-3.5 text-xs">
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#85827A]">
                        CRM Sync Audit Log
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {brief.crmSyncHistory.map((h, i) => (
                          <div key={i} className="flex items-center gap-2">
                            {h.status === 'synced' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#2F6B4F]" />
                            ) : (
                              <ShieldAlert className="h-3.5 w-3.5 text-[#9A6700]" />
                            )}
                            <span className="font-mono text-[10.5px] uppercase text-[#171614]">{h.provider}</span>
                            <span className="text-[#5A5852]">{h.message}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
