import { NextRequest, NextResponse } from 'next/server';
import { assertRole, resolvePrincipal } from '@/lib/platform/auth';
import { listEvidenceForPrincipal, recordEvidence } from '@/lib/platform/evidence';
import type { EvidenceClassification, EvidenceRecord } from '@/lib/platform/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
    const entityId = req.nextUrl.searchParams.get('entityId') || undefined;
    const classification = (req.nextUrl.searchParams.get('classification') || undefined) as
      | EvidenceClassification
      | undefined;
    const query = req.nextUrl.searchParams.get('q') || undefined;

    const data = await listEvidenceForPrincipal(principal, {
      entityId,
      classification,
      query,
    });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load evidence.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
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
      assertRole(principal, 'analyst');
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Forbidden' },
        { status: 403 }
      );
    }
  }
  let body: {
    entityId?: string;
    restrictedRoomId?: string;
    claim?: string;
    classification?: EvidenceClassification;
    sourceUrl?: string;
    documentRef?: string;
    excerpt?: string;
    sourceType?: EvidenceRecord['sourceType'];
    sourceReliability?: number;
    sectionRef?: string;
    extractionMethod?: string;
    publishedAt?: string;
    citedEvidenceIds?: string[];
    contradictsEvidenceIds?: string[];
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    const record = await recordEvidence(principal, {
      entityId: body.entityId,
      restrictedRoomId: body.restrictedRoomId,
      claim: body.claim || '',
      classification: body.classification || 'reported_claim',
      sourceUrl: body.sourceUrl,
      documentRef: body.documentRef || 'manual-upload',
      excerpt: body.excerpt || body.claim || '',
      sourceType: body.sourceType || 'user_input',
      sourceReliability: typeof body.sourceReliability === 'number' ? body.sourceReliability : 75,
      sectionRef: body.sectionRef,
      extractionMethod: body.extractionMethod || 'structured-api-intake',
      publishedAt: body.publishedAt,
      citedEvidenceIds: body.citedEvidenceIds,
      contradictsEvidenceIds: body.contradictsEvidenceIds,
    });
    return NextResponse.json({ evidence: record }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to record evidence.' },
      { status: 400 }
    );
  }
}
