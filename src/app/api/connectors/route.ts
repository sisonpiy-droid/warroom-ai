// WarRoom AI — CRM, Calendar & Enrichment Connectors API
// GET   /api/connectors -> list Salesforce, HubSpot, Google Calendar, Outlook Calendar, Apollo status
// POST  /api/connectors -> encrypt & verify credentials (or disconnect)
// PATCH /api/connectors -> sync approved Pre-Meeting Brief / CFO Business Case to CRM opportunity

import { NextRequest, NextResponse } from 'next/server';
import {
  configureWarRoomConnector,
  enrichContactViaApollo,
  listWarRoomConnectors,
  syncApprovedArtifactToCrm,
  type WarRoomConnectorProvider,
} from '@/lib/agent/crmCalendarConnectors';
import { assertRole, resolvePrincipal } from '@/lib/platform/auth';
import { verifySameOriginRequest } from '@/lib/platform/crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
    const connectors = await listWarRoomConnectors(principal);
    return NextResponse.json({
      orgId: principal.orgId,
      authenticated: principal.authenticated,
      connectors,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load connectors.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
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
    provider?: WarRoomConnectorProvider;
    credentials?: Record<string, string>;
    fieldMapping?: Record<string, string>;
    webhookSecret?: string;
    disconnect?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body.provider) {
    return NextResponse.json({ error: 'provider is required.' }, { status: 400 });
  }

  try {
    const connector = await configureWarRoomConnector(principal, {
      provider: body.provider,
      credentials: body.credentials,
      fieldMapping: body.fieldMapping,
      webhookSecret: body.webhookSecret,
      disconnect: body.disconnect,
    });
    return NextResponse.json({ connector });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Connector configuration failed.' },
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
      assertRole(principal, 'analyst');
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Forbidden' },
        { status: 403 }
      );
    }
  }

  let body: {
    action?: 'sync_crm' | 'enrich_apollo';
    provider?: 'salesforce' | 'hubspot';
    opportunityId?: string;
    briefId?: string;
    accountId?: string;
    includeBusinessCase?: boolean;
    email?: string;
    domain?: string;
    name?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  try {
    if (body.action === 'enrich_apollo') {
      const result = await enrichContactViaApollo(principal, {
        email: body.email,
        domain: body.domain,
        name: body.name,
      });
      return NextResponse.json(result);
    }

    if (!body.provider || !body.opportunityId) {
      return NextResponse.json(
        { error: 'provider (salesforce | hubspot) and opportunityId are required.' },
        { status: 400 }
      );
    }

    const syncResult = await syncApprovedArtifactToCrm(principal, {
      provider: body.provider,
      opportunityId: body.opportunityId,
      briefId: body.briefId,
      accountId: body.accountId,
      includeBusinessCase: body.includeBusinessCase,
    });
    return NextResponse.json(syncResult);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Connector action failed.' },
      { status: 400 }
    );
  }
}
