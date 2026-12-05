import { NextRequest, NextResponse } from 'next/server';
import { assertRole, resolvePrincipal } from '@/lib/platform/auth';
import { verifySameOriginRequest } from '@/lib/platform/crypto';
import {
  configureAndTestIntegration,
  listOrgIntegrations,
} from '@/lib/platform/integrations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const principal = await resolvePrincipal(req);
    const integrations = await listOrgIntegrations(principal);
    return NextResponse.json({
      orgId: principal.orgId,
      authenticated: principal.authenticated,
      integrations,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load integrations.' },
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
    provider?: string;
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
    const connection = await configureAndTestIntegration(principal, {
      provider: body.provider,
      credentials: body.credentials,
      fieldMapping: body.fieldMapping,
      webhookSecret: body.webhookSecret,
      disconnect: body.disconnect,
    });
    return NextResponse.json({ integration: connection });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Integration configuration failed.' },
      { status: 400 }
    );
  }
}
