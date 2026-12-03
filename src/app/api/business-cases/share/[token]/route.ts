// WarRoom AI — Public Authorised Prospect Shared Business Case API
// GET   /api/business-cases/share/[token] -> view shared CFO business case (enforces HMAC, expiry, revocation)
// PATCH /api/business-cases/share/[token] -> adjust customer-provided operating baseline figures (instant recalc)
// POST  /api/business-cases/share/[token] -> post prospect review comment (persisted in domain_records + audit_logs)

import { NextRequest, NextResponse } from 'next/server';
import type { BusinessCaseLabFieldKey } from '@/lib/agent/businessCaseLab';
import {
  postProspectShareComment,
  resolveProspectShareLink,
  ShareLinkError,
  updateProspectSharedBaseline,
} from '@/lib/agent/businessCaseShare';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ token: string }>;
};

export async function GET(_req: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  try {
    const view = await resolveProspectShareLink(token);
    return NextResponse.json({ sharedCase: view });
  } catch (err) {
    if (err instanceof ShareLinkError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.httpStatus }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load shared business case.' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  let body: {
    actorName?: string;
    actorEmail?: string;
    updates?: Partial<
      Record<BusinessCaseLabFieldKey, { value: number; sourceNote?: string } | number>
    >;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    const updated = await updateProspectSharedBaseline(token, {
      actorName: body.actorName || 'Prospect Reviewer',
      actorEmail: body.actorEmail,
      updates: body.updates || {},
    });
    return NextResponse.json({
      sharedCase: updated.view,
      revision: updated.revision,
    });
  } catch (err) {
    if (err instanceof ShareLinkError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.httpStatus }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update shared baseline.' },
      { status: 400 }
    );
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  let body: {
    authorName?: string;
    authorEmail?: string;
    fieldKey?: BusinessCaseLabFieldKey;
    body?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    const result = await postProspectShareComment(token, {
      authorName: body.authorName || 'Prospect Reviewer',
      authorEmail: body.authorEmail,
      fieldKey: body.fieldKey,
      body: body.body || '',
    });
    return NextResponse.json(
      {
        sharedCase: result.view,
        comment: result.comment,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof ShareLinkError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.httpStatus }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to post review comment.' },
      { status: 400 }
    );
  }
}
