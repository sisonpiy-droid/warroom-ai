// WarRoom AI — Pre-Meeting Briefs & Authorised Calendar Event Webhook/Ingest API
// GET   /api/meeting-briefs?accountId=... -> list org pre-meeting briefs
// POST  /api/meeting-briefs               -> ingest authorised Google/Outlook Calendar event & generate brief
// PATCH /api/meeting-briefs               -> approve brief for CRM sync

import { NextRequest, NextResponse } from 'next/server';
import {
  approvePreMeetingBrief,
  ingestCalendarEventAndBuildBrief,
  listPreMeetingBriefs,
  type CalendarEventPayload,
} from '@/lib/agent/crmCalendarConnectors';
import { assertRole, resolvePrincipal } from '@/lib/platform/auth';
import { verifySameOriginRequest } from '@/lib/platform/crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
    const accountId = req.nextUrl.searchParams.get('accountId')?.trim() || undefined;
    const briefs = await listPreMeetingBriefs(principal, accountId);
    return NextResponse.json({ briefs });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load pre-meeting briefs.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const originCheck = verifySameOriginRequest(req);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const principal = await resolvePrincipal(req);
  if (principal.authenticated) {
    try {
      assertRole(principal, 'analyst');
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Forbidden' },
        { status: 403 }
      );
    }
  }

  let body: CalendarEventPayload;
  try {
    body = (await req.json()) as CalendarEventPayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    const result = await ingestCalendarEventAndBuildBrief(principal, {
      provider: body.provider || 'google_calendar',
      eventId: body.eventId || `evt_${Date.now().toString(36)}`,
      title: body.title || '',
      startTime: body.startTime || new Date().toISOString(),
      endTime: body.endTime,
      meetingUrl: body.meetingUrl,
      attendees: Array.isArray(body.attendees) ? body.attendees : [],
      accountId: body.accountId,
      companyName: body.companyName,
      companyDomain: body.companyDomain,
      agendaNotes: body.agendaNotes,
      disableLiveLlm: body.disableLiveLlm,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to generate pre-meeting brief.' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const originCheck = verifySameOriginRequest(req);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const principal = await resolvePrincipal(req);
  if (principal.authenticated) {
    try {
      assertRole(principal, 'analyst');
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Forbidden' },
        { status: 403 }
      );
    }
  }

  let body: { action?: string; briefId?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (body.action !== 'approve' || !body.briefId?.trim()) {
    return NextResponse.json(
      { error: 'action="approve" and briefId are required.' },
      { status: 400 }
    );
  }

  try {
    const brief = await approvePreMeetingBrief(principal, body.briefId.trim());
    return NextResponse.json({ brief });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Approval failed.' },
      { status: 400 }
    );
  }
}
