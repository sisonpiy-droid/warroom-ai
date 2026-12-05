// WarRoom AI — Project Ascension V3 Shareable Expiring Prospect Business-Case Workspace
// Generates HMAC-SHA256 signed, time-expiring, permission-controlled links persisted in
// normalized `domain_records` + `audit_logs`. Supports prospect baseline edits (auto-tagged
// `customer_provided` + instant deterministic recalculation), review comments, and revocation.

import crypto from 'node:crypto';
import { assertRole } from '../platform/auth';
import { getDb } from '../platform/db';
import {
  getDomainRecord,
  listDomainRecords,
  upsertDomainRecord,
} from '../platform/store';
import type { OrgRole, RequestPrincipal } from '../platform/types';
import {
  calculateCfoBusinessCase,
  createEmptyBusinessCaseLabInputs,
  normalizeBusinessCaseLabInputs,
  PROSPECT_EDITABLE_BASELINE_KEYS,
  type BusinessCaseLabFieldKey,
  type BusinessCaseLabInputPatch,
  type BusinessCaseLabInputs,
  type CfoBusinessCaseReport,
} from './businessCaseLab';

export interface ShareReviewComment {
  id: string;
  authorName: string;
  authorEmail?: string;
  authorRole: 'prospect' | 'seller';
  fieldKey?: BusinessCaseLabFieldKey;
  body: string;
  createdAt: string;
}

export interface ShareRevisionEntry {
  id: string;
  editedAt: string;
  editedBy: string;
  actorRole: 'prospect' | 'seller';
  changedFields: Array<{
    fieldKey: BusinessCaseLabFieldKey;
    previousValue: number;
    newValue: number;
    previousTier: string;
    newTier: string;
  }>;
}

export interface BusinessCaseShareRecord {
  shareId: string;
  orgId: string;
  orgName: string;
  accountId: string;
  accountName: string;
  companyDomain: string;
  title: string;
  prospectName?: string;
  prospectEmail?: string;
  allowProspectEdit: boolean;
  expiresAt: string;
  revokedAt: string | null;
  revokedBy?: string;
  nonce: string;
  hmacKey: string;
  inputs: BusinessCaseLabInputs;
  discountRateWacc: number;
  comments: ShareReviewComment[];
  revisions: ShareRevisionEntry[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicSharedBusinessCaseView {
  shareId: string;
  title: string;
  sellerOrgName: string;
  accountName: string;
  companyDomain: string;
  prospectName?: string;
  allowProspectEdit: boolean;
  editableFields: BusinessCaseLabFieldKey[];
  expiresAt: string;
  version: number;
  report: CfoBusinessCaseReport;
  comments: ShareReviewComment[];
  revisions: ShareRevisionEntry[];
  updatedAt: string;
}

export interface OrgShareLinkSummary {
  shareId: string;
  accountId: string;
  accountName: string;
  title: string;
  prospectName?: string;
  prospectEmail?: string;
  allowProspectEdit: boolean;
  expiresAt: string;
  revokedAt: string | null;
  status: 'active' | 'expired' | 'revoked';
  token: string;
  sharePath: string;
  commentsCount: number;
  revisionsCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export class ShareLinkError extends Error {
  public readonly code:
    | 'INVALID_SHARE_TOKEN'
    | 'SHARE_LINK_EXPIRED'
    | 'SHARE_LINK_REVOKED'
    | 'PROSPECT_EDIT_FORBIDDEN'
    | 'VALIDATION_ERROR';
  public readonly httpStatus: number;

  constructor(
    code: ShareLinkError['code'],
    message: string,
    httpStatus: number
  ) {
    super(`${code}: ${message}`);
    this.name = 'ShareLinkError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

const SHARE_RECORD_TYPE = 'business_case_share';
const CFO_CASE_RECORD_TYPE = 'cfo_business_case';

function getServerShareSecret(): string {
  return (
    process.env.SHARE_LINK_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    'ascension-v3-warroom-share-signing-secret'
  );
}

function computeShareHmac(
  shareId: string,
  nonce: string,
  orgId: string,
  expiresAt: string,
  recordHmacKey: string
): string {
  const key = `${getServerShareSecret()}:${recordHmacKey}`;
  return crypto
    .createHmac('sha256', key)
    .update(`${shareId}.${nonce}.${orgId}.${expiresAt}`, 'utf-8')
    .digest('hex');
}

export function buildSignedShareToken(record: BusinessCaseShareRecord): string {
  const sig = computeShareHmac(
    record.shareId,
    record.nonce,
    record.orgId,
    record.expiresAt,
    record.hmacKey
  );
  return `${record.shareId}.${record.nonce}.${sig}`;
}

function verifyShareTokenSignature(
  token: string,
  record: BusinessCaseShareRecord
): boolean {
  const parts = token.trim().split('.');
  if (parts.length !== 3) return false;
  const [shareId, nonce, providedSig] = parts;
  if (shareId !== record.shareId || nonce !== record.nonce) return false;
  const expectedSig = computeShareHmac(
    record.shareId,
    record.nonce,
    record.orgId,
    record.expiresAt,
    record.hmacKey
  );
  const a = Buffer.from(providedSig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function appendDirectAuditLog(entry: {
  orgId: string;
  actorId: string;
  actorRole: OrgRole | string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: Record<string, unknown>;
}): Promise<void> {
  const db = await getDb();
  const id = `aud_${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();
  await db.query(
    `INSERT INTO audit_logs (id, org_id, actor_id, actor_role, action, resource_type, resource_id, details_json, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)`,
    [
      id,
      entry.orgId,
      entry.actorId,
      entry.actorRole,
      entry.action,
      entry.resourceType,
      entry.resourceId,
      JSON.stringify(entry.details),
      now,
    ]
  );
}

function parseJsonPayload<T>(raw: unknown): T {
  if (typeof raw === 'string') return JSON.parse(raw) as T;
  return raw as T;
}

async function loadShareRowById(
  shareId: string
): Promise<{
  id: string;
  orgId: string;
  version: number;
  payload: BusinessCaseShareRecord;
} | null> {
  const db = await getDb();
  const res = await db.query(
    'SELECT id, org_id, version, payload_json FROM domain_records WHERE record_type = $1 AND entity_key = $2 LIMIT 1',
    [SHARE_RECORD_TYPE, shareId]
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    orgId: String(row.org_id),
    version: Number(row.version ?? 1),
    payload: parseJsonPayload<BusinessCaseShareRecord>(row.payload_json),
  };
}

async function updateShareRowPayload(
  orgId: string,
  shareId: string,
  payload: BusinessCaseShareRecord
): Promise<number> {
  const db = await getDb();
  const now = new Date().toISOString();
  payload.updatedAt = now;
  await db.query(
    `UPDATE domain_records
     SET payload_json = $1::jsonb, version = version + 1, updated_at = $2
     WHERE org_id = $3 AND record_type = $4 AND entity_key = $5`,
    [JSON.stringify(payload), now, orgId, SHARE_RECORD_TYPE, shareId]
  );
  const reloaded = await loadShareRowById(shareId);
  return reloaded?.version ?? 1;
}

function toPublicView(
  record: BusinessCaseShareRecord,
  version: number
): PublicSharedBusinessCaseView {
  return {
    shareId: record.shareId,
    title: record.title,
    sellerOrgName: record.orgName,
    accountName: record.accountName,
    companyDomain: record.companyDomain,
    prospectName: record.prospectName,
    allowProspectEdit: record.allowProspectEdit,
    editableFields: record.allowProspectEdit ? [...PROSPECT_EDITABLE_BASELINE_KEYS] : [],
    expiresAt: record.expiresAt,
    version,
    report: calculateCfoBusinessCase({
      ...record.inputs,
      discountRateWacc: record.discountRateWacc,
    }),
    comments: record.comments,
    revisions: record.revisions,
    updatedAt: record.updatedAt,
  };
}

// =============================================================================
// ORG-SCOPED CFO BUSINESS CASE PERSISTENCE (domain_records: cfo_business_case)
// =============================================================================

export interface SavedCfoBusinessCaseRecord {
  accountId: string;
  accountName: string;
  companyDomain: string;
  inputs: BusinessCaseLabInputs;
  discountRateWacc: number;
  updatedBy: string;
  updatedAt: string;
}

export async function getOrgCfoBusinessCase(
  principal: RequestPrincipal,
  accountId: string
): Promise<{
  record: SavedCfoBusinessCaseRecord;
  report: CfoBusinessCaseReport;
} | null> {
  const row = await getDomainRecord<SavedCfoBusinessCaseRecord>(
    principal,
    CFO_CASE_RECORD_TYPE,
    accountId
  );
  if (!row) return null;
  return {
    record: row.payload,
    report: calculateCfoBusinessCase({
      ...row.payload.inputs,
      discountRateWacc: row.payload.discountRateWacc,
    }),
  };
}

export async function saveOrgCfoBusinessCase(
  principal: RequestPrincipal,
  input: {
    accountId: string;
    accountName: string;
    companyDomain: string;
    inputsPatch?: BusinessCaseLabInputPatch;
    discountRateWacc?: number;
  }
): Promise<{
  record: SavedCfoBusinessCaseRecord;
  report: CfoBusinessCaseReport;
}> {
  if (principal.authenticated) assertRole(principal, 'analyst');
  const existing = await getDomainRecord<SavedCfoBusinessCaseRecord>(
    principal,
    CFO_CASE_RECORD_TYPE,
    input.accountId
  );
  const baseInputs = existing?.payload.inputs ?? createEmptyBusinessCaseLabInputs();
  const normalizedInputs = normalizeBusinessCaseLabInputs(input.inputsPatch, baseInputs);
  const wacc =
    typeof input.discountRateWacc === 'number'
      ? input.discountRateWacc
      : existing?.payload.discountRateWacc ?? 0.1;

  const now = new Date().toISOString();
  const record: SavedCfoBusinessCaseRecord = {
    accountId: input.accountId,
    accountName: input.accountName.trim() || existing?.payload.accountName || 'Target Account',
    companyDomain: input.companyDomain.trim() || existing?.payload.companyDomain || '',
    inputs: normalizedInputs,
    discountRateWacc: wacc,
    updatedBy: principal.email,
    updatedAt: now,
  };

  await upsertDomainRecord(principal, CFO_CASE_RECORD_TYPE, input.accountId, record);
  const report = calculateCfoBusinessCase({
    ...record.inputs,
    discountRateWacc: record.discountRateWacc,
  });

  await appendDirectAuditLog({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'cfo_business_case.saved',
    resourceType: CFO_CASE_RECORD_TYPE,
    resourceId: input.accountId,
    details: {
      cfoReadinessGrade: report.epistemicAudit.cfoReadinessGrade,
      counts: report.epistemicAudit.counts,
      baseThreeYearNetValueUsd: report.scenarios.base.threeYearNetValueUsd,
      basePaybackMonths: report.scenarios.base.paybackMonths,
    },
  });

  return { record, report };
}

// =============================================================================
// EXPIRING PROSPECT SHARE LINK LIFECYCLE
// =============================================================================

export async function createProspectShareLink(
  principal: RequestPrincipal,
  input: {
    accountId: string;
    accountName: string;
    companyDomain?: string;
    title?: string;
    prospectName?: string;
    prospectEmail?: string;
    allowProspectEdit?: boolean;
    expiresInHours?: number;
    expiresAt?: string;
    inputs?: BusinessCaseLabInputs | BusinessCaseLabInputPatch;
    discountRateWacc?: number;
  }
): Promise<{
  shareId: string;
  token: string;
  sharePath: string;
  expiresAt: string;
  allowProspectEdit: boolean;
  view: PublicSharedBusinessCaseView;
}> {
  if (principal.authenticated) assertRole(principal, 'analyst');
  if (!input.accountId?.trim()) {
    throw new ShareLinkError('VALIDATION_ERROR', 'accountId is required.', 400);
  }
  if (!input.accountName?.trim()) {
    throw new ShareLinkError('VALIDATION_ERROR', 'accountName is required.', 400);
  }

  const now = new Date();
  const expiresAtIso =
    input.expiresAt && Number.isFinite(Date.parse(input.expiresAt))
      ? new Date(input.expiresAt).toISOString()
      : new Date(
          now.getTime() + Math.max(1, Math.min(24 * 90, input.expiresInHours ?? 24 * 14)) * 3_600_000
        ).toISOString();

  // Pull existing saved CFO business case as baseline if caller didn't pass full inputs
  const savedCase = await getDomainRecord<SavedCfoBusinessCaseRecord>(
    principal,
    CFO_CASE_RECORD_TYPE,
    input.accountId
  );
  const baseInputs = savedCase?.payload.inputs ?? createEmptyBusinessCaseLabInputs();
  const normalizedInputs = normalizeBusinessCaseLabInputs(input.inputs, baseInputs);

  const shareId = `bcs_${crypto.randomBytes(6).toString('hex')}`;
  const nonce = crypto.randomBytes(8).toString('hex');
  const hmacKey = crypto.randomBytes(24).toString('hex');
  const nowIso = now.toISOString();

  const record: BusinessCaseShareRecord = {
    shareId,
    orgId: principal.orgId,
    orgName: principal.orgName,
    accountId: input.accountId.trim(),
    accountName: input.accountName.trim(),
    companyDomain: (input.companyDomain || savedCase?.payload.companyDomain || '').trim(),
    title:
      input.title?.trim() ||
      `${input.accountName.trim()} — Collaborative CFO Business Case`,
    prospectName: input.prospectName?.trim() || undefined,
    prospectEmail: input.prospectEmail?.trim() || undefined,
    allowProspectEdit: input.allowProspectEdit ?? true,
    expiresAt: expiresAtIso,
    revokedAt: null,
    nonce,
    hmacKey,
    inputs: normalizedInputs,
    discountRateWacc: input.discountRateWacc ?? savedCase?.payload.discountRateWacc ?? 0.1,
    comments: [],
    revisions: [],
    createdBy: principal.email,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await upsertDomainRecord(principal, SHARE_RECORD_TYPE, shareId, record);
  const token = buildSignedShareToken(record);

  await appendDirectAuditLog({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'business_case.share_created',
    resourceType: SHARE_RECORD_TYPE,
    resourceId: shareId,
    details: {
      accountId: record.accountId,
      allowProspectEdit: record.allowProspectEdit,
      expiresAt: record.expiresAt,
      prospectEmail: record.prospectEmail ?? null,
    },
  });

  return {
    shareId,
    token,
    sharePath: `/share/${encodeURIComponent(token)}`,
    expiresAt: record.expiresAt,
    allowProspectEdit: record.allowProspectEdit,
    view: toPublicView(record, saved.version),
  };
}

async function validateTokenAndLoad(
  rawToken: string,
  nowMs: number = Date.now()
): Promise<{ record: BusinessCaseShareRecord; version: number }> {
  const token = decodeURIComponent((rawToken || '').trim());
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0].startsWith('bcs_')) {
    throw new ShareLinkError(
      'INVALID_SHARE_TOKEN',
      'Malformed or unrecognized business case share link.',
      403
    );
  }
  const shareId = parts[0];
  const row = await loadShareRowById(shareId);
  if (!row) {
    throw new ShareLinkError(
      'INVALID_SHARE_TOKEN',
      'Shared business case link does not exist.',
      404
    );
  }

  if (!verifyShareTokenSignature(token, row.payload)) {
    throw new ShareLinkError(
      'INVALID_SHARE_TOKEN',
      'HMAC signature verification failed for this share link.',
      403
    );
  }

  if (row.payload.revokedAt) {
    throw new ShareLinkError(
      'SHARE_LINK_REVOKED',
      `This shared business case link was revoked on ${row.payload.revokedAt.slice(0, 10)}.`,
      410
    );
  }

  if (nowMs > Date.parse(row.payload.expiresAt)) {
    throw new ShareLinkError(
      'SHARE_LINK_EXPIRED',
      `This shared business case link expired at ${row.payload.expiresAt}. Request a fresh link from your account team.`,
      410
    );
  }

  return { record: row.payload, version: row.version };
}

export async function resolveProspectShareLink(
  token: string,
  nowMs: number = Date.now()
): Promise<PublicSharedBusinessCaseView> {
  const { record, version } = await validateTokenAndLoad(token, nowMs);
  return toPublicView(record, version);
}

export async function updateProspectSharedBaseline(
  token: string,
  input: {
    actorName: string;
    actorEmail?: string;
    updates: Partial<Record<BusinessCaseLabFieldKey, { value: number; sourceNote?: string } | number>>;
  },
  nowMs: number = Date.now()
): Promise<{
  view: PublicSharedBusinessCaseView;
  revision: ShareRevisionEntry;
}> {
  const { record } = await validateTokenAndLoad(token, nowMs);
  if (!record.allowProspectEdit) {
    throw new ShareLinkError(
      'PROSPECT_EDIT_FORBIDDEN',
      'This shared business case is view-only; prospect baseline edits are disabled.',
      403
    );
  }

  const actorName = (input.actorName || '').trim() || 'Prospect Reviewer';
  const nowIso = new Date(nowMs).toISOString();
  const patch: BusinessCaseLabInputPatch = {};
  const changedFields: ShareRevisionEntry['changedFields'] = [];

  for (const key of PROSPECT_EDITABLE_BASELINE_KEYS) {
    const incoming = input.updates?.[key];
    if (incoming === undefined) continue;
    const prevItem = record.inputs[key];
    const nextVal = typeof incoming === 'number' ? incoming : incoming.value;
    if (typeof nextVal !== 'number' || !Number.isFinite(nextVal)) continue;

    const note =
      typeof incoming === 'object' && incoming.sourceNote?.trim()
        ? incoming.sourceNote.trim()
        : `Updated by prospect (${actorName}) via expiring collaborative link.`;

    patch[key] = {
      value: nextVal,
      epistemicTier: 'customer_provided',
      sourceNote: note,
      lastEditedBy: actorName,
      lastEditedAt: nowIso,
    };

    changedFields.push({
      fieldKey: key,
      previousValue: prevItem.value,
      newValue: nextVal,
      previousTier: prevItem.epistemicTier,
      newTier: 'customer_provided',
    });
  }

  if (changedFields.length === 0) {
    throw new ShareLinkError(
      'VALIDATION_ERROR',
      'No permitted customer operating baseline fields were supplied for update.',
      400
    );
  }

  record.inputs = normalizeBusinessCaseLabInputs(patch, record.inputs);
  const revision: ShareRevisionEntry = {
    id: `rev_${crypto.randomBytes(4).toString('hex')}`,
    editedAt: nowIso,
    editedBy: actorName,
    actorRole: 'prospect',
    changedFields,
  };
  record.revisions.unshift(revision);

  const newVersion = await updateShareRowPayload(record.orgId, record.shareId, record);

  await appendDirectAuditLog({
    orgId: record.orgId,
    actorId: input.actorEmail?.trim() || `prospect:${actorName}`,
    actorRole: 'viewer',
    action: 'business_case.prospect_baseline_edited',
    resourceType: SHARE_RECORD_TYPE,
    resourceId: record.shareId,
    details: {
      accountId: record.accountId,
      actorName,
      changedFields: changedFields.map((c) => ({
        fieldKey: c.fieldKey,
        from: c.previousValue,
        to: c.newValue,
      })),
    },
  });

  return {
    view: toPublicView(record, newVersion),
    revision,
  };
}

export async function postProspectShareComment(
  token: string,
  input: {
    authorName: string;
    authorEmail?: string;
    fieldKey?: BusinessCaseLabFieldKey;
    body: string;
  },
  nowMs: number = Date.now()
): Promise<{
  view: PublicSharedBusinessCaseView;
  comment: ShareReviewComment;
}> {
  const { record } = await validateTokenAndLoad(token, nowMs);
  const body = (input.body || '').trim();
  if (body.length < 3) {
    throw new ShareLinkError(
      'VALIDATION_ERROR',
      'Comment body must be at least 3 characters.',
      400
    );
  }
  const authorName = (input.authorName || '').trim() || 'Prospect Reviewer';
  const comment: ShareReviewComment = {
    id: `cmt_${crypto.randomBytes(4).toString('hex')}`,
    authorName,
    authorEmail: input.authorEmail?.trim() || undefined,
    authorRole: 'prospect',
    fieldKey: input.fieldKey,
    body,
    createdAt: new Date(nowMs).toISOString(),
  };

  record.comments.unshift(comment);
  const newVersion = await updateShareRowPayload(record.orgId, record.shareId, record);

  await appendDirectAuditLog({
    orgId: record.orgId,
    actorId: comment.authorEmail || `prospect:${authorName}`,
    actorRole: 'viewer',
    action: 'business_case.prospect_comment_added',
    resourceType: SHARE_RECORD_TYPE,
    resourceId: record.shareId,
    details: {
      accountId: record.accountId,
      commentId: comment.id,
      fieldKey: comment.fieldKey ?? null,
    },
  });

  return {
    view: toPublicView(record, newVersion),
    comment,
  };
}

export async function revokeProspectShareLink(
  principal: RequestPrincipal,
  shareId: string
): Promise<OrgShareLinkSummary> {
  if (principal.authenticated) assertRole(principal, 'analyst');
  const existing = await getDomainRecord<BusinessCaseShareRecord>(
    principal,
    SHARE_RECORD_TYPE,
    shareId
  );
  if (!existing) {
    throw new ShareLinkError('INVALID_SHARE_TOKEN', 'Share link not found in your organisation.', 404);
  }

  const record = existing.payload;
  record.revokedAt = new Date().toISOString();
  record.revokedBy = principal.email;
  await updateShareRowPayload(principal.orgId, shareId, record);

  await appendDirectAuditLog({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'business_case.share_revoked',
    resourceType: SHARE_RECORD_TYPE,
    resourceId: shareId,
    details: { accountId: record.accountId, revokedBy: principal.email },
  });

  return toOrgSummary(record);
}

function toOrgSummary(record: BusinessCaseShareRecord, nowMs = Date.now()): OrgShareLinkSummary {
  const token = buildSignedShareToken(record);
  const status: OrgShareLinkSummary['status'] = record.revokedAt
    ? 'revoked'
    : nowMs > Date.parse(record.expiresAt)
      ? 'expired'
      : 'active';

  return {
    shareId: record.shareId,
    accountId: record.accountId,
    accountName: record.accountName,
    title: record.title,
    prospectName: record.prospectName,
    prospectEmail: record.prospectEmail,
    allowProspectEdit: record.allowProspectEdit,
    expiresAt: record.expiresAt,
    revokedAt: record.revokedAt,
    status,
    token,
    sharePath: `/share/${encodeURIComponent(token)}`,
    commentsCount: record.comments.length,
    revisionsCount: record.revisions.length,
    createdBy: record.createdBy,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export async function listOrgShareLinks(
  principal: RequestPrincipal,
  accountId?: string
): Promise<OrgShareLinkSummary[]> {
  const rows = await listDomainRecords<BusinessCaseShareRecord>(principal, SHARE_RECORD_TYPE);
  return rows
    .map((r) => r.payload)
    .filter((rec) => !accountId || rec.accountId === accountId)
    .map((rec) => toOrgSummary(rec));
}
