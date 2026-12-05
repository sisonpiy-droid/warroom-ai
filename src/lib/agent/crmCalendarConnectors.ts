// WarRoom AI — Project Ascension V3 CRM, Calendar & Enrichment Connectors + Pre-Meeting Briefs
// Real connector contracts, AES-256-GCM encrypted credential vault integration, HMAC webhook
// verification, SSRF-safe external probes, evidence-backed Pre-Meeting Brief generation from
// authorised Google/Outlook Calendar payloads, and gated CRM opportunity sync.
//
// HONESTY INVARIANT: Every connector defaults to `unconnected` until live vendor verification
// passes. Unconnected CRM connectors NEVER fake a successful sync.

import crypto from 'node:crypto';
import { assertRole } from '../platform/auth';
import {
  decryptSecretJson,
  encryptSecretJson,
  verifyWebhookSignature,
} from '../platform/crypto';
import { getDb } from '../platform/db';
import {
  GEMINI_DIRECT_MODELS,
  callGoogleAiWithFallback,
  isGeminiDirectConfigured,
} from '../platform/geminiDirect';
import { isOpenRouterConfigured } from '../platform/openrouter';
import { safeFetchExternal, type SafeFetchResult } from '../platform/ssrf';
import {
  getDomainRecord,
  listDomainRecords,
  loadOrgMemoriesAndEvidence,
  upsertDomainRecord,
} from '../platform/store';
import type { IntegrationConnection, RequestPrincipal } from '../platform/types';
import { listAccountsForOrg } from './accountIntelligence';
import { calculateCfoBusinessCase, createEmptyBusinessCaseLabInputs } from './businessCaseLab';
import { getOrgCfoBusinessCase } from './businessCaseShare';
import {
  isExaConfigured,
  isFirecrawlConfigured,
  runLiveAccountIntelligence,
} from './liveAccountEnrichment';

export type WarRoomConnectorProvider =
  | 'salesforce'
  | 'hubspot'
  | 'google_calendar'
  | 'outlook_calendar'
  | 'apollo';

export interface WarRoomConnectorSpec {
  provider: WarRoomConnectorProvider;
  displayName: string;
  category: IntegrationConnection['category'];
  authType: 'oauth2' | 'api_key';
  requiredCredentialKeys: string[];
  verifyUrlTemplate: string;
  webhookSignatureHeader: string;
  docsNote: string;
  defaultFieldMapping: Record<string, string>;
}

export const WARROOM_CONNECTOR_SPECS: WarRoomConnectorSpec[] = [
  {
    provider: 'salesforce',
    displayName: 'Salesforce CRM',
    category: 'crm',
    authType: 'oauth2',
    requiredCredentialKeys: ['instanceUrl', 'accessToken'],
    verifyUrlTemplate: '{instanceUrl}/services/data/v61.0/limits',
    webhookSignatureHeader: 'x-salesforce-signature',
    docsNote:
      'Requires Salesforce instanceUrl (HTTPS) + OAuth2 Bearer accessToken. Syncs approved pre-meeting briefs & CFO business cases to Opportunity records.',
    defaultFieldMapping: {
      accountName: 'Account.Name',
      opportunityId: 'Opportunity.Id',
      stage: 'Opportunity.StageName',
      amount: 'Opportunity.Amount',
    },
  },
  {
    provider: 'hubspot',
    displayName: 'HubSpot CRM',
    category: 'crm',
    authType: 'api_key',
    requiredCredentialKeys: ['accessToken'],
    verifyUrlTemplate: 'https://api.hubapi.com/crm/v3/objects/deals?limit=1',
    webhookSignatureHeader: 'x-hubspot-signature-v3',
    docsNote:
      'Requires HubSpot Private App Bearer accessToken (crm.objects.deals.write + crm.objects.notes.write).',
    defaultFieldMapping: {
      accountName: 'properties.dealname',
      opportunityId: 'id',
      stage: 'properties.dealstage',
      amount: 'properties.amount',
    },
  },
  {
    provider: 'google_calendar',
    displayName: 'Google Calendar',
    category: 'calendar',
    authType: 'oauth2',
    requiredCredentialKeys: ['accessToken'],
    verifyUrlTemplate: 'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=1',
    webhookSignatureHeader: 'x-warroom-signature',
    docsNote:
      'Requires Google Calendar OAuth2 read token (calendar.events.readonly). Generates evidence-backed Pre-Meeting Briefs from authorised calendar event payloads.',
    defaultFieldMapping: {
      eventId: 'id',
      title: 'summary',
      startTime: 'start.dateTime',
      attendees: 'attendees',
    },
  },
  {
    provider: 'outlook_calendar',
    displayName: 'Microsoft Outlook Calendar',
    category: 'calendar',
    authType: 'oauth2',
    requiredCredentialKeys: ['accessToken'],
    verifyUrlTemplate: 'https://graph.microsoft.com/v1.0/me/calendars?$top=1',
    webhookSignatureHeader: 'x-warroom-signature',
    docsNote:
      'Requires Microsoft Graph OAuth2 Bearer token (Calendars.Read). Generates evidence-backed Pre-Meeting Briefs from authorised Outlook event payloads.',
    defaultFieldMapping: {
      eventId: 'id',
      title: 'subject',
      startTime: 'start.dateTime',
      attendees: 'attendees',
    },
  },
  {
    provider: 'apollo',
    displayName: 'Apollo Enrichment',
    category: 'research',
    authType: 'api_key',
    requiredCredentialKeys: ['apiKey'],
    verifyUrlTemplate: 'https://api.apollo.io/v1/auth/health',
    webhookSignatureHeader: 'x-apollo-signature',
    docsNote:
      'Requires Apollo API key for verified contact & firmographic enrichment (tagged independently_verified with source provenance).',
    defaultFieldMapping: {
      email: 'person.email',
      title: 'person.title',
      linkedinUrl: 'person.linkedin_url',
      companyDomain: 'organization.primary_domain',
    },
  },
];

export type CustomHttpFetcher = (
  url: string,
  options?: {
    method?: 'GET' | 'HEAD' | 'POST';
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
  }
) => Promise<SafeFetchResult>;

export interface CalendarAttendeeInput {
  name?: string;
  email?: string;
  title?: string;
  responseStatus?: string;
}

export interface CalendarEventPayload {
  provider: 'google_calendar' | 'outlook_calendar';
  eventId: string;
  title: string;
  startTime: string;
  endTime?: string;
  meetingUrl?: string;
  attendees: CalendarAttendeeInput[];
  accountId?: string;
  companyName?: string;
  companyDomain?: string;
  agendaNotes?: string;
  disableLiveLlm?: boolean;
  disableLiveNetwork?: boolean;
}

export interface PreMeetingBriefRecord {
  id: string;
  orgId: string;
  accountId: string | null;
  companyName: string;
  companyDomain: string;
  provider: 'google_calendar' | 'outlook_calendar' | 'manual';
  calendarEventId: string;
  meetingTitle: string;
  scheduledStart: string;
  scheduledEnd?: string;
  meetingUrl?: string;
  headline: string;
  attendeeMapping: Array<{
    email: string;
    name: string;
    matchedStakeholderId?: string;
    role: string;
    verificationStatus: 'verified' | 'inferred' | 'unmapped_calendar_attendee';
    stance: string;
    sourceNote: string;
  }>;
  verifiedEvidenceSummary: Array<{
    evidenceId: string;
    claim: string;
    sourceRef: string;
    classification: string;
  }>;
  openHypothesesToValidate: string[];
  tailoredDiscoveryQuestions: string[];
  knownRisksAndObjections: string[];
  businessCaseSnapshot: {
    hasCustomerBaseline: boolean;
    cfoReadinessGrade: string;
    baseNetThreeYearUsd: number;
    basePaybackMonths: number | null;
    cfoTrustedSharePct: number;
  } | null;
  executiveTalkingPoints: string[];
  pilotPrepHypothesisNote: string;
  approvalStatus: 'draft' | 'approved';
  approvedBy?: string;
  approvedAt?: string;
  crmSyncHistory: Array<{
    syncedAt: string;
    provider: 'salesforce' | 'hubspot';
    opportunityId: string;
    status: 'synced' | 'unconnected' | 'error';
    message: string;
  }>;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

const BRIEF_RECORD_TYPE = 'meeting_brief';

function parseJson<T>(v: unknown, fb: T): T {
  if (!v) return fb;
  if (typeof v === 'string') {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fb;
    }
  }
  return v as T;
}

async function insertAuditRow(entry: {
  orgId: string;
  actorId: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: Record<string, unknown>;
}): Promise<void> {
  const db = await getDb();
  await db.query(
    `INSERT INTO audit_logs (id, org_id, actor_id, actor_role, action, resource_type, resource_id, details_json, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)`,
    [
      `aud_${crypto.randomBytes(6).toString('hex')}`,
      entry.orgId,
      entry.actorId,
      entry.actorRole,
      entry.action,
      entry.resourceType,
      entry.resourceId,
      JSON.stringify(entry.details),
      new Date().toISOString(),
    ]
  );
}

export async function listWarRoomConnectors(
  principal: RequestPrincipal
): Promise<Array<IntegrationConnection & { docsNote: string; requiredCredentialKeys: string[] }>> {
  const db = await getDb();
  const res = await db.query('SELECT * FROM integrations WHERE org_id = $1', [principal.orgId]);
  const byProvider = new Map<string, Record<string, unknown>>();
  for (const r of res.rows) byProvider.set(String(r.provider), r);
  const now = new Date().toISOString();

  return WARROOM_CONNECTOR_SPECS.map((spec) => {
    const row = byProvider.get(spec.provider);
    if (!row) {
      return {
        id: `int_unconfigured_${spec.provider}`,
        orgId: principal.orgId,
        provider: spec.provider,
        displayName: spec.displayName,
        category: spec.category,
        status: 'unconnected',
        authType: spec.authType,
        hasCredentials: false,
        keyVersion: 'v1',
        fieldMapping: spec.defaultFieldMapping,
        syncHistory: [],
        updatedAt: now,
        docsNote: spec.docsNote,
        requiredCredentialKeys: spec.requiredCredentialKeys,
      };
    }
    return {
      id: String(row.id),
      orgId: String(row.org_id),
      provider: String(row.provider),
      displayName: String(row.display_name),
      category: String(row.category) as IntegrationConnection['category'],
      status: String(row.status) as IntegrationConnection['status'],
      authType: String(row.auth_type) as IntegrationConnection['authType'],
      hasCredentials: Boolean(row.encrypted_config),
      keyVersion: String(row.key_version ?? 'v1'),
      fieldMapping: parseJson(row.field_mapping_json, spec.defaultFieldMapping),
      lastVerifiedAt: row.last_verified_at ? String(row.last_verified_at) : undefined,
      lastSyncAt: row.last_sync_at ? String(row.last_sync_at) : undefined,
      lastError: row.last_error ? String(row.last_error) : undefined,
      syncHistory: parseJson(row.sync_history_json, []),
      updatedAt: String(row.updated_at),
      docsNote: spec.docsNote,
      requiredCredentialKeys: spec.requiredCredentialKeys,
    };
  });
}

export async function configureWarRoomConnector(
  principal: RequestPrincipal,
  input: {
    provider: WarRoomConnectorProvider;
    credentials?: Record<string, string>;
    fieldMapping?: Record<string, string>;
    webhookSecret?: string;
    disconnect?: boolean;
  },
  customFetcher?: CustomHttpFetcher
): Promise<IntegrationConnection> {
  if (principal.authenticated) assertRole(principal, 'partner');
  const spec = WARROOM_CONNECTOR_SPECS.find((s) => s.provider === input.provider);
  if (!spec) {
    throw new Error(`Unsupported WarRoom connector provider: ${input.provider}`);
  }

  const db = await getDb();
  const now = new Date().toISOString();

  if (input.disconnect) {
    await db.query('DELETE FROM integrations WHERE org_id = $1 AND provider = $2', [
      principal.orgId,
      spec.provider,
    ]);
    await insertAuditRow({
      orgId: principal.orgId,
      actorId: principal.userId,
      actorRole: principal.role,
      action: 'connector.disconnected',
      resourceType: 'integration',
      resourceId: spec.provider,
      details: { provider: spec.provider },
    });
    return {
      id: `int_unconfigured_${spec.provider}`,
      orgId: principal.orgId,
      provider: spec.provider,
      displayName: spec.displayName,
      category: spec.category,
      status: 'unconnected',
      authType: spec.authType,
      hasCredentials: false,
      keyVersion: 'v1',
      fieldMapping: spec.defaultFieldMapping,
      syncHistory: [],
      updatedAt: now,
    };
  }

  const creds = input.credentials ?? {};
  const missingKeys = spec.requiredCredentialKeys.filter(
    (k) => typeof creds[k] !== 'string' || creds[k].trim().length === 0
  );

  const hasAnyCred = Object.values(creds).some((v) => typeof v === 'string' && v.trim().length > 0);
  const encrypted = hasAnyCred ? encryptSecretJson(creds, 'v1') : null;
  const webhookSecretHash = input.webhookSecret?.trim()
    ? crypto.createHash('sha256').update(input.webhookSecret.trim()).digest('hex')
    : null;

  let status: IntegrationConnection['status'] = 'unconnected';
  let lastVerifiedAt: string | undefined;
  let lastError: string | undefined;

  if (missingKeys.length > 0) {
    status = 'unconnected';
    lastError = `Missing required credential field(s): ${missingKeys.join(', ')}.`;
  } else {
    const verifyUrl = spec.verifyUrlTemplate.replace(
      '{instanceUrl}',
      (creds.instanceUrl || '').replace(/\/+$/, '')
    );
    const headers: Record<string, string> = {};
    if (spec.provider === 'apollo') {
      headers['X-Api-Key'] = creds.apiKey.trim();
    } else {
      headers.Authorization = `Bearer ${(creds.accessToken || creds.apiKey || '').trim()}`;
    }

    const fetcher = customFetcher ?? safeFetchExternal;
    const probe = await fetcher(verifyUrl, {
      method: 'GET',
      headers,
      timeoutMs: 7000,
    });

    if (probe.ok) {
      status = 'connected';
      lastVerifiedAt = now;
    } else if (probe.status === 401 || probe.status === 403) {
      status = 'auth_error';
      lastError = `Provider rejected credentials (HTTP ${probe.status}).`;
    } else {
      status = 'degraded';
      lastError = probe.error || `Verification probe failed with HTTP ${probe.status}.`;
    }
  }

  const id = `int_${crypto.randomBytes(5).toString('hex')}`;
  const mapping = { ...spec.defaultFieldMapping, ...(input.fieldMapping ?? {}) };
  const history = [
    {
      timestamp: now,
      status: status === 'connected' ? ('ok' as const) : ('error' as const),
      recordsSynced: 0,
      message:
        status === 'connected'
          ? 'Live credential verification succeeded.'
          : lastError || 'Unverified credentials.',
    },
  ];

  await db.query(
    `INSERT INTO integrations (
      id, org_id, provider, display_name, category, status, auth_type, encrypted_config, key_version,
      field_mapping_json, webhook_secret_hash, last_verified_at, last_sync_at, last_error, sync_history_json, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'v1',$9::jsonb,$10,$11,$12,$13,$14::jsonb,$15)
    ON CONFLICT (org_id, provider) DO UPDATE SET
      status=EXCLUDED.status,
      encrypted_config=COALESCE(EXCLUDED.encrypted_config, integrations.encrypted_config),
      field_mapping_json=EXCLUDED.field_mapping_json,
      webhook_secret_hash=COALESCE(EXCLUDED.webhook_secret_hash, integrations.webhook_secret_hash),
      last_verified_at=EXCLUDED.last_verified_at,
      last_error=EXCLUDED.last_error,
      sync_history_json=EXCLUDED.sync_history_json,
      updated_at=EXCLUDED.updated_at`,
    [
      id,
      principal.orgId,
      spec.provider,
      spec.displayName,
      spec.category,
      status,
      spec.authType,
      encrypted,
      JSON.stringify(mapping),
      webhookSecretHash,
      lastVerifiedAt ?? null,
      null,
      lastError ?? null,
      JSON.stringify(history),
      now,
    ]
  );

  await insertAuditRow({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'connector.configured',
    resourceType: 'integration',
    resourceId: spec.provider,
    details: { provider: spec.provider, status, verified: status === 'connected' },
  });

  return {
    id,
    orgId: principal.orgId,
    provider: spec.provider,
    displayName: spec.displayName,
    category: spec.category,
    status,
    authType: spec.authType,
    hasCredentials: hasAnyCred,
    keyVersion: 'v1',
    fieldMapping: mapping,
    lastVerifiedAt,
    lastError,
    syncHistory: history,
    updatedAt: now,
  };
}

export function verifyCalendarWebhookHmac(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string
): boolean {
  return verifyWebhookSignature(rawBody, signatureHeader, webhookSecret);
}

function extractCorporateDomains(attendees: CalendarAttendeeInput[]): string[] {
  const genericDomains = new Set([
    'gmail.com',
    'googlemail.com',
    'outlook.com',
    'hotmail.com',
    'yahoo.com',
    'icloud.com',
    'proton.me',
  ]);
  const domains: string[] = [];
  for (const att of attendees) {
    if (!att || typeof att !== 'object') continue;
    const email = String(att.email ?? '').trim().toLowerCase();
    const parts = email.split('@');
    if (parts.length === 2 && parts[1] && !genericDomains.has(parts[1])) {
      if (!domains.includes(parts[1])) domains.push(parts[1]);
    }
  }
  return domains;
}

export async function ingestCalendarEventAndBuildBrief(
  principal: RequestPrincipal,
  payload: CalendarEventPayload
): Promise<{ brief: PreMeetingBriefRecord; deduplicatedEvent: boolean }> {
  if (principal.authenticated) assertRole(principal, 'analyst');

  const eventId = (payload.eventId || '').trim();
  const meetingTitle = (payload.title || '').trim();
  if (!eventId || !meetingTitle) {
    throw new Error('Calendar eventId and title are required to generate a pre-meeting brief.');
  }

  const db = await getDb();
  const payloadHash = crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex')
    .slice(0, 16);

  // Record webhook/event delivery idempotently
  let deduplicatedEvent = false;
  const existingDelivery = await db.query(
    'SELECT id FROM webhook_deliveries WHERE org_id = $1 AND provider = $2 AND event_id = $3',
    [principal.orgId, payload.provider, eventId]
  );
  if (existingDelivery.rows.length > 0) {
    deduplicatedEvent = true;
  } else {
    await db.query(
      `INSERT INTO webhook_deliveries (id, org_id, provider, event_id, payload_hash, verified, received_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        `whd_${crypto.randomBytes(5).toString('hex')}`,
        principal.orgId,
        payload.provider,
        eventId,
        payloadHash,
        true,
        new Date().toISOString(),
      ]
    );
  }

  // Locate matching org-scoped Account Digital Twin
  const { accounts } = await listAccountsForOrg(principal);
  const safeAttendees = (Array.isArray(payload.attendees) ? payload.attendees : []).filter(
    (a): a is CalendarAttendeeInput => Boolean(a && typeof a === 'object')
  );
  const attendeeDomains = extractCorporateDomains(safeAttendees);
  const requestedDomain = String(payload.companyDomain ?? '').trim().toLowerCase().replace(/^www\./, '');

  const matchedAccount =
    (payload.accountId ? accounts.find((a) => a.id === payload.accountId) : undefined) ||
    (requestedDomain
      ? accounts.find((a) => a.domain.toLowerCase() === requestedDomain)
      : undefined) ||
    accounts.find((a) =>
      attendeeDomains.some((d) => a.domain.toLowerCase() === d || d.endsWith(`.${a.domain.toLowerCase()}`))
    ) ||
    null;

  const { evidence: orgEvidence } = await loadOrgMemoriesAndEvidence(principal.orgId);
  const scopedEvidence = orgEvidence.filter(
    (e) =>
      e.orgId === principal.orgId &&
      (!matchedAccount?.entityId || e.entityId === matchedAccount.entityId)
  );

  // Map calendar attendees strictly against verified vs inferred stakeholders (never fabricate titles)
  const attendeeMapping: PreMeetingBriefRecord['attendeeMapping'] = safeAttendees.map(
    (att) => {
      const normalizedEmail = String(att.email ?? '').trim().toLowerCase();
      const rawName = String(att.name ?? '').trim();
      const normalizedTitle = String(att.title ?? '').trim();
      const attName =
        rawName || (normalizedEmail ? normalizedEmail.split('@')[0] : 'Unidentified Attendee');
      const match = matchedAccount?.stakeholders.find(
        (s) =>
          (attName && s.name.toLowerCase() === attName.toLowerCase()) ||
          (normalizedTitle && s.title.toLowerCase() === normalizedTitle.toLowerCase())
      );
      if (match) {
        return {
          email: normalizedEmail,
          name: match.name,
          matchedStakeholderId: match.id,
          role: match.role,
          verificationStatus: match.verificationStatus,
          stance: match.stance,
          sourceNote:
            match.verificationStatus === 'verified'
              ? `Verified stakeholder (${match.sourceRef || 'documented evidence'})`
              : 'Inferred stakeholder seat — confirm decision authority during this meeting.',
        };
      }
      return {
        email: normalizedEmail,
        name: attName,
        role: normalizedTitle || 'Unverified Calendar Attendee',
        verificationStatus: 'unmapped_calendar_attendee',
        stance: 'unknown',
        sourceNote:
          'Imported from authorised calendar invite; role & buying authority not yet verified in WarRoom.',
      };
    }
  );

  const verifiedEvidenceSummary: PreMeetingBriefRecord['verifiedEvidenceSummary'] = scopedEvidence
    .slice(0, 6)
    .map((ev) => ({
      evidenceId: ev.id,
      claim: ev.claim,
      sourceRef: ev.documentRef,
      classification: ev.classification,
    }));

  const openHypothesesToValidate: string[] = [];
  const tailoredDiscoveryQuestions: string[] = [];
  const knownRisksAndObjections: string[] = [];

  if (matchedAccount) {
    for (const p of matchedAccount.painHypotheses) {
      if (p.status !== 'verified_by_customer') {
        openHypothesesToValidate.push(
          `[${p.flaggedUnsupported ? 'UNSUPPORTED HYPOTHESIS' : 'EVIDENCE-INFERRED'}] ${p.hypothesis}`
        );
      }
      tailoredDiscoveryQuestions.push(p.discoveryValidationQuestion);
    }
    for (const f of matchedAccount.dealRisk.flags) {
      knownRisksAndObjections.push(`[RISK:${f.severity.toUpperCase()}] ${f.title} — ${f.mitigation}`);
    }
    for (const o of matchedAccount.objections.slice(0, 4)) {
      knownRisksAndObjections.push(`[OBJECTION] ${o.objection} -> ${o.rebuttal}`);
    }
  } else {
    openHypothesesToValidate.push(
      'No Account Digital Twin exists yet for this calendar meeting domain; research the public domain and confirm buyer committee roles.'
    );
    tailoredDiscoveryQuestions.push(
      'What operational bottleneck prompted scheduling this conversation, and how are you currently measuring its baseline cost?'
    );
    tailoredDiscoveryQuestions.push(
      'Who owns technical evaluation and final CFO budget sign-off for initiatives in this area?'
    );
  }

  // Pull 4-tier CFO Business Case snapshot if saved
  let businessCaseSnapshot: PreMeetingBriefRecord['businessCaseSnapshot'] = null;
  if (matchedAccount) {
    const savedCfo = await getOrgCfoBusinessCase(principal, matchedAccount.id);
    const report = savedCfo
      ? savedCfo.report
      : calculateCfoBusinessCase(createEmptyBusinessCaseLabInputs());
    businessCaseSnapshot = {
      hasCustomerBaseline: !report.epistemicAudit.missingCustomerBaseline,
      cfoReadinessGrade: report.epistemicAudit.cfoReadinessGrade,
      baseNetThreeYearUsd: report.scenarios.base.threeYearNetValueUsd,
      basePaybackMonths: report.scenarios.base.paybackMonths,
      cfoTrustedSharePct: report.epistemicAudit.cfoTrustedSharePct,
    };
    if (report.epistemicAudit.missingCustomerBaseline) {
      tailoredDiscoveryQuestions.push(
        'Can we confirm your current monthly process volume and annual operating cost so we replace zero-baseline placeholders with your real CFO numbers?'
      );
    }
  }

  const companyName =
    matchedAccount?.companyName ||
    payload.companyName?.trim() ||
    (requestedDomain || attendeeDomains[0] || 'Unlinked Prospect');
  const companyDomain =
    matchedAccount?.domain || requestedDomain || attendeeDomains[0] || '';

  // Optional live Firecrawl + Exa + Gemini 3.5 Flash account & pre-meeting intelligence
  if (
    companyDomain &&
    payload.disableLiveLlm !== true &&
    payload.disableLiveNetwork !== true &&
    (isFirecrawlConfigured() || isExaConfigured())
  ) {
    try {
      const liveIntel = await runLiveAccountIntelligence({
        companyName,
        domain: companyDomain,
        meetingTitle,
        agendaNotes: payload.agendaNotes,
        disableLiveNetwork: false,
        disableLiveLlm: false,
      });

      for (let i = 0; i < Math.min(3, liveIntel.buyingSignals.length); i += 1) {
        const sig = liveIntel.buyingSignals[i];
        verifiedEvidenceSummary.push({
          evidenceId: `LIVE-WEB-${i + 1}`,
          claim: sig.signalText,
          sourceRef: sig.sourceUrl || sig.sourceRef || companyDomain,
          classification: 'reported_claim',
        });
      }
      for (const pain of liveIntel.buyerPainPoints.slice(0, 2)) {
        openHypothesesToValidate.push(
          `[LIVE WEB HYPOTHESIS] ${pain.hypothesis} (Source: ${pain.sourceUrl})`
        );
      }
      for (const q of liveIntel.tailoredMeetingQuestions.slice(0, 3)) {
        if (!tailoredDiscoveryQuestions.includes(q)) {
          tailoredDiscoveryQuestions.unshift(q);
        }
      }
    } catch {
      // Preserve deterministic pre-meeting brief cleanly on SSRF block or upstream timeout
    }
  }

  let executiveTalkingPoints: string[] = [];

  // Primary: Google AI Studio Direct (Gemini 3.5 Flash) -> Secondary: OpenRouter Google-only
  if (
    (isGeminiDirectConfigured() || isOpenRouterConfigured()) &&
    payload.disableLiveLlm !== true &&
    verifiedEvidenceSummary.length > 0
  ) {
    const evContext = verifiedEvidenceSummary
      .map((e) => `[${e.evidenceId}] (${e.classification}) ${e.claim} [Source: ${e.sourceRef}]`)
      .join('\n');
    const llmRes = await callGoogleAiWithFallback({
      model: GEMINI_DIRECT_MODELS.default,
      tier: 'default',
      systemPrompt:
        'Generate exactly 3 concise executive talking points for a B2B pre-meeting brief using ONLY the cited evidence below. Cite [evidenceId]. Never invent facts or guaranteed ROI. Return a JSON object {"talkingPoints":["..."]}.',
      userPrompt: `Meeting: ${meetingTitle}\nCompany: ${companyName}\nAgenda: ${payload.agendaNotes || 'None'}\nEvidence:\n${evContext}`,
      jsonMode: true,
      maxTokens: 320,
      temperature: 0.1,
      timeoutMs: 10_000,
    });
    if (llmRes.ok && llmRes.text) {
      try {
        const cleaned = llmRes.text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
        const parsed = JSON.parse(cleaned) as { talkingPoints?: string[] };
        if (Array.isArray(parsed.talkingPoints) && parsed.talkingPoints.length > 0) {
          executiveTalkingPoints = parsed.talkingPoints
            .map((t) => String(t).trim())
            .filter(Boolean)
            .slice(0, 4);
        }
      } catch {
        // Fallback to deterministic talking points below
      }
    }
  }

  if (executiveTalkingPoints.length === 0) {
    if (verifiedEvidenceSummary.length > 0) {
      executiveTalkingPoints.push(
        `Anchor conversation in verified account evidence [${verifiedEvidenceSummary[0].evidenceId}]: ${verifiedEvidenceSummary[0].claim}`
      );
    } else {
      executiveTalkingPoints.push(
        `Zero verified evidence records exist yet for ${companyName}; open with diagnostic discovery rather than product assumptions.`
      );
    }
    executiveTalkingPoints.push(
      `Confirm roles & decision authority across ${attendeeMapping.length} scheduled attendee(s) (${attendeeMapping.filter((a) => a.verificationStatus === 'verified').length} verified).`
    );
    executiveTalkingPoints.push(
      businessCaseSnapshot?.hasCustomerBaseline
        ? `Review CFO business case (${businessCaseSnapshot.cfoTrustedSharePct}% customer/verified inputs; Base 3Y Net $${businessCaseSnapshot.baseNetThreeYearUsd.toLocaleString('en-US')}) and validate remaining hypotheses.`
        : 'Capture customer-provided operating baseline figures (volume, hours, current spend) to co-author a defensible CFO business case.'
    );
  }

  const now = new Date().toISOString();
  const scheduledStart =
    payload.startTime && Number.isFinite(Date.parse(payload.startTime))
      ? payload.startTime
      : now;
  const briefId = `brf_${crypto.randomBytes(5).toString('hex')}`;
  const brief: PreMeetingBriefRecord = {
    id: briefId,
    orgId: principal.orgId,
    accountId: matchedAccount?.id ?? null,
    companyName,
    companyDomain,
    provider: payload.provider,
    calendarEventId: eventId,
    meetingTitle,
    scheduledStart,
    scheduledEnd: payload.endTime,
    meetingUrl: payload.meetingUrl,
    headline: `${meetingTitle} — ${companyName} (${verifiedEvidenceSummary.length} evidence item(s), ${openHypothesesToValidate.length} open hypothesis(es))`,
    attendeeMapping,
    verifiedEvidenceSummary,
    openHypothesesToValidate: openHypothesesToValidate.slice(0, 6),
    tailoredDiscoveryQuestions: tailoredDiscoveryQuestions.slice(0, 6),
    knownRisksAndObjections: knownRisksAndObjections.slice(0, 6),
    businessCaseSnapshot,
    executiveTalkingPoints,
    pilotPrepHypothesisNote:
      'Meeting-prep time reduction (e.g. 2h -> 15m) is a pilot hypothesis only. Log actual baseline vs. assisted prep minutes in the Outcome Ledger to validate empirically.',
    approvalStatus: 'draft',
    crmSyncHistory: [],
    createdBy: principal.email,
    createdAt: now,
    updatedAt: now,
  };

  await upsertDomainRecord(principal, BRIEF_RECORD_TYPE, brief.id, brief);
  await insertAuditRow({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'meeting_brief.generated',
    resourceType: BRIEF_RECORD_TYPE,
    resourceId: brief.id,
    details: {
      provider: payload.provider,
      calendarEventId: eventId,
      accountId: brief.accountId,
      evidenceCount: verifiedEvidenceSummary.length,
    },
  });

  return { brief, deduplicatedEvent };
}

export async function listPreMeetingBriefs(
  principal: RequestPrincipal,
  accountId?: string
): Promise<PreMeetingBriefRecord[]> {
  const rows = await listDomainRecords<PreMeetingBriefRecord>(principal, BRIEF_RECORD_TYPE);
  return rows
    .map((r) => r.payload)
    .filter((b) => !accountId || b.accountId === accountId);
}

export async function approvePreMeetingBrief(
  principal: RequestPrincipal,
  briefId: string
): Promise<PreMeetingBriefRecord> {
  if (principal.authenticated) assertRole(principal, 'analyst');
  const existing = await getDomainRecord<PreMeetingBriefRecord>(
    principal,
    BRIEF_RECORD_TYPE,
    briefId
  );
  if (!existing) {
    throw new Error('Pre-meeting brief not found in your organisation.');
  }
  const now = new Date().toISOString();
  const updated: PreMeetingBriefRecord = {
    ...existing.payload,
    approvalStatus: 'approved',
    approvedBy: principal.email,
    approvedAt: now,
    updatedAt: now,
  };
  await upsertDomainRecord(principal, BRIEF_RECORD_TYPE, briefId, updated);
  await insertAuditRow({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'meeting_brief.approved',
    resourceType: BRIEF_RECORD_TYPE,
    resourceId: briefId,
    details: { approvedBy: principal.email },
  });
  return updated;
}

export async function syncApprovedArtifactToCrm(
  principal: RequestPrincipal,
  input: {
    provider: 'salesforce' | 'hubspot';
    opportunityId: string;
    briefId?: string;
    accountId?: string;
    includeBusinessCase?: boolean;
  },
  customFetcher?: CustomHttpFetcher
): Promise<{
  synced: boolean;
  status: 'synced' | 'unconnected' | 'error';
  provider: 'salesforce' | 'hubspot';
  opportunityId: string;
  payloadPreview: Record<string, unknown>;
  message: string;
}> {
  if (principal.authenticated) assertRole(principal, 'analyst');
  if (!input.opportunityId?.trim()) {
    throw new Error('CRM opportunityId / dealId is required.');
  }

  let brief: PreMeetingBriefRecord | null = null;
  if (input.briefId) {
    const found = await getDomainRecord<PreMeetingBriefRecord>(
      principal,
      BRIEF_RECORD_TYPE,
      input.briefId
    );
    if (!found) throw new Error('Pre-meeting brief not found.');
    if (found.payload.approvalStatus !== 'approved') {
      throw new Error(
        'APPROVAL_REQUIRED: Pre-meeting brief must be human-approved before syncing to CRM.'
      );
    }
    brief = found.payload;
  }

  const targetAccountId = input.accountId || brief?.accountId || undefined;
  const savedCase =
    input.includeBusinessCase !== false && targetAccountId
      ? await getOrgCfoBusinessCase(principal, targetAccountId)
      : null;

  const noteBody = [
    brief ? `Approved Pre-Meeting Brief: ${brief.headline}` : 'Approved CFO Business Case Sync',
    brief?.approvedBy ? `Approved by: ${brief.approvedBy} (${brief.approvedAt})` : '',
    brief
      ? `Talking Points:\n${brief.executiveTalkingPoints.map((t) => `- ${t}`).join('\n')}`
      : '',
    savedCase
      ? `CFO Business Case (${savedCase.report.epistemicAudit.cfoReadinessGrade}): Base 3Y Net $${savedCase.report.scenarios.base.threeYearNetValueUsd.toLocaleString('en-US')}, Payback ${savedCase.report.scenarios.base.paybackMonths ?? 'N/A'} mo, ${savedCase.report.epistemicAudit.cfoTrustedSharePct}% Customer/Verified.`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const payloadPreview: Record<string, unknown> =
    input.provider === 'salesforce'
      ? {
          object: 'Task',
          WhatId: input.opportunityId.trim(),
          Subject: brief ? `WarRoom Brief: ${brief.meetingTitle}` : 'WarRoom CFO Business Case',
          Description: noteBody,
          Status: 'Completed',
        }
      : {
          object: 'notes',
          properties: {
            hs_note_body: noteBody,
            hs_timestamp: new Date().toISOString(),
          },
          associations: [
            {
              to: { id: input.opportunityId.trim() },
              types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 214 }],
            },
          ],
        };

  // Verify real connected status & encrypted credentials in integrations table
  const db = await getDb();
  const intRes = await db.query(
    'SELECT status, encrypted_config, sync_history_json FROM integrations WHERE org_id = $1 AND provider = $2 LIMIT 1',
    [principal.orgId, input.provider]
  );
  const intRow = intRes.rows[0];
  const now = new Date().toISOString();

  if (!intRow || String(intRow.status) !== 'connected' || !intRow.encrypted_config) {
    const msg = `${input.provider} connector is ${intRow ? String(intRow.status) : 'unconnected'}. Configure and verify live credentials in CRM & Calendar Integrations before syncing.`;
    if (brief) {
      brief.crmSyncHistory.unshift({
        syncedAt: now,
        provider: input.provider,
        opportunityId: input.opportunityId.trim(),
        status: 'unconnected',
        message: msg,
      });
      await upsertDomainRecord(principal, BRIEF_RECORD_TYPE, brief.id, brief);
    }
    return {
      synced: false,
      status: 'unconnected',
      provider: input.provider,
      opportunityId: input.opportunityId.trim(),
      payloadPreview,
      message: msg,
    };
  }

  const creds = decryptSecretJson(String(intRow.encrypted_config));
  const accessToken = String(creds.accessToken || creds.apiKey || '');
  const endpoint =
    input.provider === 'salesforce'
      ? `${String(creds.instanceUrl || '').replace(/\/+$/, '')}/services/data/v61.0/sobjects/Task`
      : 'https://api.hubapi.com/crm/v3/objects/notes';

  const fetcher = customFetcher ?? safeFetchExternal;
  const resp = await fetcher(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payloadPreview),
    timeoutMs: 8000,
  });

  const syncHistory = parseJson<
    Array<{ timestamp: string; status: 'ok' | 'error'; recordsSynced: number; message: string }>
  >(intRow.sync_history_json, []);
  const syncStatus = resp.ok ? 'synced' : 'error';
  const message = resp.ok
    ? `Synced approved artifact to ${input.provider} opportunity ${input.opportunityId.trim()} (HTTP ${resp.status}).`
    : resp.error || `${input.provider} sync failed (HTTP ${resp.status}).`;

  syncHistory.unshift({
    timestamp: now,
    status: resp.ok ? 'ok' : 'error',
    recordsSynced: resp.ok ? 1 : 0,
    message,
  });

  await db.query(
    'UPDATE integrations SET last_sync_at = $1, sync_history_json = $2::jsonb, updated_at = $3 WHERE org_id = $4 AND provider = $5',
    [now, JSON.stringify(syncHistory.slice(0, 25)), now, principal.orgId, input.provider]
  );

  if (brief) {
    brief.crmSyncHistory.unshift({
      syncedAt: now,
      provider: input.provider,
      opportunityId: input.opportunityId.trim(),
      status: syncStatus,
      message,
    });
    await upsertDomainRecord(principal, BRIEF_RECORD_TYPE, brief.id, brief);
  }

  await insertAuditRow({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'crm.artifact_synced',
    resourceType: 'integration',
    resourceId: input.provider,
    details: {
      opportunityId: input.opportunityId.trim(),
      briefId: brief?.id ?? null,
      status: syncStatus,
      httpStatus: resp.status,
    },
  });

  return {
    synced: resp.ok,
    status: syncStatus,
    provider: input.provider,
    opportunityId: input.opportunityId.trim(),
    payloadPreview,
    message,
  };
}

export async function enrichContactViaApollo(
  principal: RequestPrincipal,
  input: { email?: string; domain?: string; name?: string },
  customFetcher?: CustomHttpFetcher
): Promise<{
  ok: boolean;
  status: 'enriched' | 'unconnected' | 'error';
  epistemicTier: 'independently_verified';
  contact?: { name: string; title: string; email?: string; linkedinUrl?: string; sourceRef: string };
  message: string;
}> {
  if (principal.authenticated) assertRole(principal, 'analyst');
  const db = await getDb();
  const intRes = await db.query(
    'SELECT status, encrypted_config FROM integrations WHERE org_id = $1 AND provider = $2 LIMIT 1',
    [principal.orgId, 'apollo']
  );
  const row = intRes.rows[0];
  if (!row || String(row.status) !== 'connected' || !row.encrypted_config) {
    return {
      ok: false,
      status: 'unconnected',
      epistemicTier: 'independently_verified',
      message: 'Apollo Enrichment connector is unconnected. Configure and verify your Apollo API key first.',
    };
  }

  const creds = decryptSecretJson(String(row.encrypted_config));
  const apiKey = String(creds.apiKey || '');
  const fetcher = customFetcher ?? safeFetchExternal;
  const resp = await fetcher('https://api.apollo.io/v1/people/match', {
    method: 'POST',
    headers: {
      'X-Api-Key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: input.email,
      domain: input.domain,
      name: input.name,
    }),
    timeoutMs: 8000,
  });

  if (!resp.ok) {
    return {
      ok: false,
      status: 'error',
      epistemicTier: 'independently_verified',
      message: resp.error || `Apollo enrichment returned HTTP ${resp.status}.`,
    };
  }

  try {
    const parsed = JSON.parse(resp.body) as {
      person?: { name?: string; title?: string; email?: string; linkedin_url?: string };
    };
    if (!parsed.person?.name || !parsed.person?.title) {
      return {
        ok: false,
        status: 'error',
        epistemicTier: 'independently_verified',
        message: 'Apollo returned no verified matching contact record.',
      };
    }
    return {
      ok: true,
      status: 'enriched',
      epistemicTier: 'independently_verified',
      contact: {
        name: parsed.person.name,
        title: parsed.person.title,
        email: parsed.person.email,
        linkedinUrl: parsed.person.linkedin_url,
        sourceRef: `Apollo People Match API (${new Date().toISOString().slice(0, 10)})`,
      },
      message: `Enriched verified contact ${parsed.person.name} (${parsed.person.title}) via Apollo.`,
    };
  } catch {
    return {
      ok: false,
      status: 'error',
      epistemicTier: 'independently_verified',
      message: 'Apollo response was not valid JSON.',
    };
  }
}
