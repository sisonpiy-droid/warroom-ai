// WarRoom AI — Org-Scoped CFO Business Case Persistence API
// GET  /api/business-cases?accountId=... -> load saved 4-tier CFO Business Case
// POST /api/business-cases               -> save/recalculate 4-tier CFO Business Case

import { NextRequest, NextResponse } from 'next/server';
import {
  calculateCfoBusinessCase,
  createEmptyBusinessCaseLabInputs,
  type BusinessCaseLabInputPatch,
} from '@/lib/agent/businessCaseLab';
import {
  getOrgCfoBusinessCase,
  saveOrgCfoBusinessCase,
} from '@/lib/agent/businessCaseShare';
import { assertRole, resolvePrincipal } from '@/lib/platform/auth';
import { verifySameOriginRequest } from '@/lib/platform/crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
    const accountId = req.nextUrl.searchParams.get('accountId')?.trim();
    if (!accountId) {
      return NextResponse.json({
        record: null,
        report: calculateCfoBusinessCase(createEmptyBusinessCaseLabInputs()),
      });
    }

    const found = await getOrgCfoBusinessCase(principal, accountId);
    if (!found) {
      return NextResponse.json({
        record: null,
        report: calculateCfoBusinessCase(createEmptyBusinessCaseLabInputs()),
      });
    }
    return NextResponse.json(found);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load CFO business case.' },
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
    inputsPatch?: BusinessCaseLabInputPatch;
    discountRateWacc?: number;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body.accountId?.trim()) {
    return NextResponse.json({ error: 'accountId is required.' }, { status: 400 });
  }

  try {
    const saved = await saveOrgCfoBusinessCase(principal, {
      accountId: body.accountId.trim(),
      accountName: body.accountName || 'Account',
      companyDomain: body.companyDomain || '',
      inputsPatch: body.inputsPatch,
      discountRateWacc: body.discountRateWacc,
    });
    return NextResponse.json(saved);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save CFO business case.' },
      { status: 400 }
    );
  }
}
