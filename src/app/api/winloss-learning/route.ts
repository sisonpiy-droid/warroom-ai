// WarRoom AI — Win-Loss Learning Loop API (Loop E — Human Review Gated)
// GET   /api/winloss-learning -> list org win-loss learning records + Retrospective Learning Brief
// POST  /api/winloss-learning -> record documented win-loss outcome (5 structured diagnostic dimensions)
// PATCH /api/winloss-learning -> record human review decision (NEVER auto-mutates scoring models)

import { NextRequest, NextResponse } from 'next/server';
import {
  generateRetrospectiveLearningBrief,
  listWinLossLearnings,
  recordWinLossLearning,
  reviewWinLossLearning,
  type CreateWinLossLearningInput,
} from '@/lib/agent/winLossLearning';
import { assertRole, resolvePrincipal } from '@/lib/platform/auth';
import { verifySameOriginRequest } from '@/lib/platform/crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
    const accountId = req.nextUrl.searchParams.get('accountId')?.trim() || undefined;
    const [records, brief] = await Promise.all([
      listWinLossLearnings(principal, accountId),
      generateRetrospectiveLearningBrief(principal),
    ]);
    return NextResponse.json({ records, brief });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load win-loss learning records.' },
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

  let body: CreateWinLossLearningInput;
  try {
    body = (await req.json()) as CreateWinLossLearningInput;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    const record = await recordWinLossLearning(principal, body);
    const brief = await generateRetrospectiveLearningBrief(principal, { disableLiveLlm: true });
    return NextResponse.json({ record, brief }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to record win-loss learning.' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const originCheck = verifySameOriginRequest(req);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  let principal: Awaited<ReturnType<typeof resolvePrincipal>>;
  try {
    principal = await resolvePrincipal(req);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Session resolution failed.' },
      { status: 500 }
    );
  }
  if (principal.authenticated) {
    try {
      assertRole(principal, 'partner');
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Forbidden' },
        { status: 403 }
      );
    }
  }

  let body: {
    learningId?: string;
    decision?: 'reviewed_approved' | 'archived';
    reviewNotes?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body.learningId?.trim() || !body.decision) {
    return NextResponse.json(
      { error: 'learningId and decision (reviewed_approved | archived) are required.' },
      { status: 400 }
    );
  }

  try {
    const record = await reviewWinLossLearning(
      principal,
      body.learningId.trim(),
      body.decision,
      body.reviewNotes
    );
    return NextResponse.json({ record });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update review status.' },
      { status: 400 }
    );
  }
}
