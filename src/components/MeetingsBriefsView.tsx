'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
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
          const email = emailMatch ? emailMatch[1] : entry;
          const name = emailMatch ? entry.replace(emailMatch[0], '').replace(/[<>]/g, '').trim() : undefined;
          return { name: name || undefined, email };
        });

      const matchedAcc = accounts.find((a) => a.id === accountId);
      const res = await fetch('/api/meeting-briefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          eventId: `cal_${Date.now().toString(36)}`,
          title: meetingTitle.trim(),
          startTime: new Date(scheduledStart).toISOString(),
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
    <div className="space-y-6 pb-20">
      <section className="exec-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
              <Calendar className="h-3 w-3" />
              Upcoming Meetings &amp; Pre-Meeting Briefs
            </span>
            <h1 className="mt-2 font-serif text-3xl text-[#111318]">
              Evidence-Backed Pre-Meeting Briefs from Authorised Calendar Events
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
              Starts genuinely empty — zero fake meetings. Ingest an authorised Google Calendar or
              Microsoft Outlook Calendar event payload to assemble verified account evidence,
              verified-vs-inferred attendee mapping, discovery questions, and gated CRM sync.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-[#374151] hover:bg-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-3.5 w-3.5" />
              Ingest Calendar Event &amp; Build Brief
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
          <strong>Pilot Hypothesis Disclosure:</strong> Meeting-prep time reduction (e.g. 2h → 15m)
          is tracked strictly as a pilot hypothesis to validate via real logged outcomes in Deal
          Intelligence — never claimed as a guaranteed saving.
        </div>

        {showForm && (
          <form
            onSubmit={handleGenerateBrief}
            className="mt-4 space-y-3 rounded-xl border border-[#2563EB]/25 bg-[#F8FAFF] p-4"
          >
            <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#2563EB]">
              Ingest Authorised Calendar Event Payload
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <select
                value={provider}
                onChange={(e) =>
                  setProvider(e.target.value as 'google_calendar' | 'outlook_calendar')
                }
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
              >
                <option value="google_calendar">Google Calendar Event</option>
                <option value="outlook_calendar">Microsoft Outlook Calendar Event</option>
              </select>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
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
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                required
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="Meeting title (e.g. CFO Business Case Review)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={attendeesCsv}
                onChange={(e) => setAttendeesCsv(e.target.value)}
                placeholder="Attendees (comma-separated: Name <email@company.com>, ...)"
                className="rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={agendaNotes}
              onChange={(e) => setAgendaNotes(e.target.value)}
              placeholder="Optional meeting agenda or customer email context..."
              className="w-full rounded-lg border border-[#D5D2C8] bg-white px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs text-[#4B5563]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {busy ? 'Building Brief...' : 'Generate Pre-Meeting Brief'}
              </button>
            </div>
          </form>
        )}
      </section>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.ok
              ? 'border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#DC2626]/30 bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {loading ? (
        <div className="exec-card rounded-2xl p-8 text-center text-xs text-[#6B7280]">
          Loading pre-meeting briefs...
        </div>
      ) : briefs.length === 0 ? (
        <div className="exec-card rounded-2xl border-dashed p-10 text-center">
          <Calendar className="mx-auto h-8 w-8 text-[#9CA3AF]" />
          <h2 className="mt-3 font-serif text-2xl text-[#111318]">
            No Upcoming Meetings or Briefs Yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-xs text-[#4B5563]">
            Your workspace starts genuinely empty with zero fabricated meetings. Connect Google
            Calendar / Microsoft Outlook in Integrations or ingest an authorised calendar event
            above to generate your first evidence-backed brief.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {briefs.map((brief) => (
            <article key={brief.id} className="exec-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ECEAE3] pb-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 font-semibold uppercase text-[#2563EB]">
                      {brief.provider.replace(/_/g, ' ')}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#6B7280]">
                      <Clock className="h-3 w-3" />
                      {new Date(brief.scheduledStart).toLocaleString()}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                        brief.approvalStatus === 'approved'
                          ? 'bg-[#ECFDF5] text-[#065F46]'
                          : 'bg-[#FFFBEB] text-[#92400E]'
                      }`}
                    >
                      {brief.approvalStatus}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-serif text-2xl text-[#111318]">{brief.meetingTitle}</h2>
                  <p className="text-xs text-[#4B5563]">{brief.headline}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {brief.approvalStatus !== 'approved' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleApproveBrief(brief.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#047857]"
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
                        className="rounded-lg border border-[#D5D2C8] bg-white px-2 py-1 text-xs"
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
                        className="w-36 rounded-lg border border-[#D5D2C8] bg-white px-2.5 py-1 font-mono text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSyncToCrm(brief)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                      >
                        <Send className="h-3 w-3" />
                        Sync to CRM
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Attendees Mapping */}
                <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                    <Users className="h-3.5 w-3.5 text-[#2563EB]" />
                    Calendar Attendee Verification ({brief.attendeeMapping.length})
                  </div>
                  {brief.attendeeMapping.length === 0 ? (
                    <p className="text-xs text-[#6B7280]">No external attendees listed on event.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {brief.attendeeMapping.map((att, i) => (
                        <div
                          key={`${att.email}-${i}`}
                          className="rounded-lg border border-[#E5E3DC] bg-white p-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-semibold text-[#111318]">
                              {att.name} <span className="font-mono text-[10px] text-[#6B7280]">({att.email})</span>
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase ${
                                att.verificationStatus === 'verified'
                                  ? 'bg-[#ECFDF5] text-[#065F46]'
                                  : 'bg-[#FFFBEB] text-[#92400E]'
                              }`}
                            >
                              {att.verificationStatus.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#4B5563]">
                            {att.role} · {att.sourceNote}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Executive Talking Points & Discovery Questions */}
                <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-4 space-y-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                      Evidence-Grounded Talking Points
                    </div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#374151]">
                      {brief.executiveTalkingPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>

                  {brief.tailoredDiscoveryQuestions.length > 0 && (
                    <div className="border-t border-[#ECEAE3] pt-2.5">
                      <div className="text-xs font-semibold text-[#111318]">
                        Discovery Questions to Validate Open Hypotheses
                      </div>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#4B5563]">
                        {brief.tailoredDiscoveryQuestions.map((q, i) => (
                          <li key={i}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {brief.crmSyncHistory.length > 0 && (
                <div className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3 text-xs">
                  <div className="font-mono text-[10px] font-semibold uppercase text-[#6B7280]">
                    CRM Sync Audit Log
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {brief.crmSyncHistory.map((h, i) => (
                      <div key={i} className="flex items-center gap-2">
                        {h.status === 'synced' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5 text-[#D97706]" />
                        )}
                        <span className="font-mono text-[10.5px] uppercase">{h.provider}</span>
                        <span className="text-[#374151]">{h.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
