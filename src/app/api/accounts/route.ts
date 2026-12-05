// WarRoom AI — Tenant-Scoped Account Digital Twin, Stakeholder Graph & Business Case API
// GET   /api/accounts                -> list org accounts (or ?id=... for single twin)
// POST  /api/accounts                -> create / upsert Account Digital Twin
// PATCH /api/accounts                -> ingest meeting notes, add/verify stakeholders,
//                                       recalculate business case, record deal outcome,
//                                       refresh signals, or audit a claim

import { NextRequest, NextResponse } from 'next/server';
import {
  addOrVerifyStakeholder,
  auditAccountClaim,
  createOrUpsertAccountTwin,
  enrichAccountWithLiveIntel,
  getAccountById,
  ingestMeetingNotes,
  isExaConfigured,
  isFirecrawlConfigured,
  listAccountsForOrg,
  recordAccountDealOutcome,
  refreshAccountSignals,
  updateAccountBusinessCase,
  type BusinessCaseInputPatch,
  type CreateAccountInput,
  type DealOutcomeInput,
  type IngestMeetingNotesInput,
  type RefreshSignalsInput,
  type UpsertStakeholderInput,
} from '@/lib/agent/accountIntelligence';
import { resolvePrincipal } from '@/lib/platform/auth';
import { listEvidenceForPrincipal } from '@/lib/platform/evidence';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function mapErrorStatus(msg: string): number {
  if (msg.startsWith('UNAUTHORIZED')) return 401;
  if (msg.startsWith('FORBIDDEN')) return 403;
  if (/not found|access denied/i.test(msg)) return 404;
  return 400;
}

export async function GET(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
    const accountId = req.nextUrl.searchParams.get('id')?.trim();

    if (accountId) {
      const account = await getAccountById(principal, accountId);
      if (!account) {
        return NextResponse.json(
          { error: 'Account digital twin not found in your organisation scope.' },
          { status: 404 }
        );
      }
      return NextResponse.json({
        account,
        principal: {
          orgId: principal.orgId,
          orgName: principal.orgName,
          role: principal.role,
        },
      });
    }

    const data = await listAccountsForOrg(principal);
    return NextResponse.json({
      ...data,
      principal: {
        orgId: principal.orgId,
        orgName: principal.orgName,
        role: principal.role,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load accounts.' },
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
  let body: CreateAccountInput & {
    action?: 'enrich_live';
    accountId?: string;
    disableLiveNetwork?: boolean;
    disableLiveLlm?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    if (body?.action === 'enrich_live') {
      if (!body.accountId?.trim()) {
        return NextResponse.json({ error: 'accountId is required for enrich_live.' }, { status: 400 });
      }
      const enriched = await enrichAccountWithLiveIntel(principal, body.accountId.trim(), {
        disableLiveNetwork: body.disableLiveNetwork,
        disableLiveLlm: body.disableLiveLlm,
      });
      return NextResponse.json(enriched, { status: 200 });
    }

    const created = await createOrUpsertAccountTwin(principal, body);

    // Optional bounded live Firecrawl + Exa + Gemini enrichment when domain is supplied
    if (
      body.domain?.trim() &&
      body.disableLiveNetwork !== true &&
      (isFirecrawlConfigured() || isExaConfigured())
    ) {
      try {
        const enriched = await enrichAccountWithLiveIntel(principal, created.account.id, {
          disableLiveNetwork: false,
          disableLiveLlm: body.disableLiveLlm,
        });
        return NextResponse.json(
          {
            ...created,
            account: enriched.account,
            liveEnrichment: enriched.liveEnrichment,
          },
          { status: created.deduplicated ? 200 : 201 }
        );
      } catch {
        // Never fail account creation if upstream live enrichment is blocked or times out
      }
    }

    return NextResponse.json(created, { status: created.deduplicated ? 200 : 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to create account digital twin.';
    return NextResponse.json({ error: msg }, { status: mapErrorStatus(msg) });
  }
}

type PatchPayload =
  | {
      action: 'ingest_meeting_notes';
      accountId: string;
      payload: IngestMeetingNotesInput;
    }
  | {
      action: 'upsert_stakeholder' | 'verify_stakeholder';
      accountId: string;
      payload: UpsertStakeholderInput;
    }
  | {
      action: 'update_business_case';
      accountId: string;
      payload: BusinessCaseInputPatch;
    }
  | {
      action: 'record_deal_outcome';
      accountId: string;
      payload: DealOutcomeInput;
    }
  | {
      action: 'refresh_signals';
      accountId: string;
      payload: RefreshSignalsInput;
    }
  | {
      action: 'audit_claim';
      accountId: string;
      claimText: string;
    }
  | {
      action: 'enrich_live';
      accountId: string;
      disableLiveNetwork?: boolean;
      disableLiveLlm?: boolean;
    };

export async function PATCH(req: NextRequest) {
  let principal: Awaited<ReturnType<typeof resolvePrincipal>>;
  try {
    principal = await resolvePrincipal(req);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Session resolution failed.' },
      { status: 500 }
    );
  }
  let body: PatchPayload;
  try {
    body = (await req.json()) as PatchPayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body || !body.action || !body.accountId) {
    return NextResponse.json(
      { error: 'Both action and accountId are required.' },
      { status: 400 }
    );
  }

  try {
    switch (body.action) {
      case 'ingest_meeting_notes': {
        const result = await ingestMeetingNotes(principal, body.accountId, body.payload);
        return NextResponse.json(result);
      }
      case 'upsert_stakeholder':
      case 'verify_stakeholder': {
        const result = await addOrVerifyStakeholder(principal, body.accountId, body.payload);
        return NextResponse.json(result);
      }
      case 'update_business_case': {
        const account = await updateAccountBusinessCase(principal, body.accountId, body.payload);
        return NextResponse.json({ account });
      }
      case 'record_deal_outcome': {
        const result = await recordAccountDealOutcome(principal, body.accountId, body.payload);
        return NextResponse.json(result);
      }
      case 'refresh_signals': {
        const result = await refreshAccountSignals(principal, body.accountId, body.payload);
        return NextResponse.json(result);
      }
      case 'audit_claim': {
        const account = await getAccountById(principal, body.accountId);
        if (!account) {
          return NextResponse.json(
            { error: 'Account digital twin not found or access denied.' },
            { status: 404 }
          );
        }
        const evList = await listEvidenceForPrincipal(principal, {
          entityId: account.entityId,
          limit: 200,
        });
        const validIds = new Set<string>([
          ...evList.items.map((e) => e.id),
          ...account.buyingSignals.map((s) => s.evidenceId).filter((x): x is string => Boolean(x)),
        ]);
        const audit = auditAccountClaim(body.claimText, validIds);
        return NextResponse.json({ audit });
      }
      case 'enrich_live': {
        const enriched = await enrichAccountWithLiveIntel(principal, body.accountId, {
          disableLiveNetwork: body.disableLiveNetwork,
          disableLiveLlm: body.disableLiveLlm,
        });
        return NextResponse.json(enriched);
      }
      default:
        return NextResponse.json({ error: 'Unsupported account patch action.' }, { status: 400 });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Account update failed.';
    return NextResponse.json({ error: msg }, { status: mapErrorStatus(msg) });
  }
}
