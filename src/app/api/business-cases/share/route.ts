// WarRoom AI — Manage Expiring HMAC-Signed Prospect Business Case Share Links
// GET    /api/business-cases/share?accountId=... -> list org share links
// POST   /api/business-cases/share               -> generate new expiring HMAC-signed share link
// PATCH  /api/business-cases/share               -> revoke an existing share link

import { NextRequest, NextResponse } from 'next/server';
import type { BusinessCaseLabInputPatch, BusinessCaseLabInputs } from '@/lib/agent/businessCaseLab';
import {
  createProspectShareLink,
  listOrgShareLinks,
  revokeProspectShareLink,
  ShareLinkError,
} from '@/lib/agent/businessCaseShare';
import { assertRole, resolvePrincipal } from '@/lib/platform/auth';
import { verifySameOriginRequest } from '@/lib/platform/crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
    const accountId = req.nextUrl.searchParams.get('accountId')?.trim() || undefined;
    const links = await listOrgShareLinks(principal, accountId);
    return NextResponse.json({ links });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load share links.' },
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

  let body: {
    accountId?: string;
    accountName?: string;
    companyDomain?: string;
    title?: string;
    prospectName?: string;
    prospectEmail?: string;
    allowProspectEdit?: boolean;
    expiresInHours?: number;
    expiresAt?: string;
    inputs?: BusinessCaseLabInputs | BusinessCaseLabInputPatch;
    discountRateWacc?: number;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    const created = await createProspectShareLink(principal, {
      accountId: body.accountId || '',
      accountName: body.accountName || '',
      companyDomain: body.companyDomain,
      title: body.title,
      prospectName: body.prospectName,
      prospectEmail: body.prospectEmail,
      allowProspectEdit: body.allowProspectEdit,
      expiresInHours: body.expiresInHours,
      expiresAt: body.expiresAt,
      inputs: body.inputs,
      discountRateWacc: body.discountRateWacc,
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    if (err instanceof ShareLinkError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.httpStatus });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to generate share link.' },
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

  let body: { action?: string; shareId?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (body.action !== 'revoke' || !body.shareId?.trim()) {
    return NextResponse.json(
      { error: 'action="revoke" and shareId are required.' },
      { status: 400 }
    );
  }

  try {
    const revoked = await revokeProspectShareLink(principal, body.shareId.trim());
    return NextResponse.json({ link: revoked });
  } catch (err) {
    if (err instanceof ShareLinkError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.httpStatus });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to revoke share link.' },
      { status: 400 }
    );
  }
}
