// WarRoom AI — Project Ascension V3 Win-Loss Learning Loop (Loop E)
// Ingests documented win-loss outcomes recording:
//   1. incorrectInitialHypotheses
//   2. missingStakeholders
//   3. recurringObjections
//   4. effectiveDiscoveryQuestions
//   5. unsupportedBusinessCaseAssumptions
// Generates Retrospective Learning Briefs for human review WITHOUT ever auto-mutating
// scoring models, rubrics, or prompts without offline evaluation + human sign-off.

import crypto from 'node:crypto';
import { assertRole } from '../platform/auth';
import { getDb } from '../platform/db';
import {
  GEMINI_DIRECT_MODELS,
  callGoogleAiWithFallback,
  isGeminiDirectConfigured,
} from '../platform/geminiDirect';
import { isOpenRouterConfigured } from '../platform/openrouter';
import { recordOutcomeAndFeedback } from '../platform/outcomes';
import {
  getDomainRecord,
  listDomainRecords,
  upsertDomainRecord,
} from '../platform/store';
import type { RequestPrincipal } from '../platform/types';
import type { StakeholderRole } from './businessCaseModel';

export type WinLossDealStatus = 'won' | 'lost' | 'no_decision' | 'stalled';

export interface MissingStakeholderLesson {
  title: string;
  role: StakeholderRole;
  impactNote: string;
}

export interface RecurringObjectionLesson {
  objection: string;
  stakeholderRole?: StakeholderRole;
  resolutionOutcome: 'overcome' | 'unresolved';
}

export interface UnsupportedAssumptionLesson {
  fieldKey: string;
  assumedValue?: string;
  actualFinding: string;
}

export interface WinLossLearningRecord {
  id: string;
  orgId: string;
  accountId?: string;
  companyName: string;
  dealStatus: WinLossDealStatus;
  actualAcvUsd?: number;
  competitorInvolved?: string;
  incorrectInitialHypotheses: string[];
  missingStakeholders: MissingStakeholderLesson[];
  recurringObjections: RecurringObjectionLesson[];
  effectiveDiscoveryQuestions: string[];
  unsupportedBusinessCaseAssumptions: UnsupportedAssumptionLesson[];
  prepBaselineMinutes?: number;
  prepActualMinutes?: number;
  outcomeRecordId?: string;
  reviewStatus: 'pending_human_review' | 'reviewed_approved' | 'archived';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  autoMutatedScoringModels: false;
  recordedBy: string;
  recordedAt: string;
}

export interface CreateWinLossLearningInput {
  accountId?: string;
  companyName: string;
  dealStatus: WinLossDealStatus;
  actualAcvUsd?: number;
  competitorInvolved?: string;
  incorrectInitialHypotheses?: string[];
  missingStakeholders?: MissingStakeholderLesson[];
  recurringObjections?: RecurringObjectionLesson[];
  effectiveDiscoveryQuestions?: string[];
  unsupportedBusinessCaseAssumptions?: UnsupportedAssumptionLesson[];
  prepBaselineMinutes?: number;
  prepActualMinutes?: number;
}

export interface RetrospectiveLearningBrief {
  generatedAt: string;
  totalDealsAnalyzed: number;
  breakdown: Record<WinLossDealStatus, number>;
  topIncorrectHypotheses: Array<{ pattern: string; count: number }>;
  topMissingStakeholderRoles: Array<{ role: string; titles: string[]; count: number }>;
  topRecurringObjections: Array<{ objection: string; count: number; unresolvedCount: number }>;
  validatedDiscoveryQuestions: string[];
  unsupportedBusinessCasePatterns: Array<{ fieldKey: string; findings: string[]; count: number }>;
  proposalsForHumanReview: Array<{
    id: string;
    area:
      | 'stakeholder_mapping'
      | 'hypothesis_discipline'
      | 'objection_handling'
      | 'business_case_provenance'
      | 'discovery_playbook';
    recommendation: string;
    supportingRecordIds: string[];
    status: 'awaiting_human_review';
  }>;
  executiveSummary: string;
  autoMutatedScoringModels: false;
  autoAppliedChanges: [];
  governanceInvariant: string;
}

const WINLOSS_RECORD_TYPE = 'win_loss_learning';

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

export async function recordWinLossLearning(
  principal: RequestPrincipal,
  input: CreateWinLossLearningInput
): Promise<WinLossLearningRecord> {
  if (principal.authenticated) assertRole(principal, 'analyst');

  const companyName = (input.companyName || '').trim();
  if (companyName.length < 2) {
    throw new Error('companyName must be at least 2 characters.');
  }
  if (!['won', 'lost', 'no_decision', 'stalled'].includes(input.dealStatus)) {
    throw new Error('dealStatus must be won, lost, no_decision, or stalled.');
  }

  const incorrectInitialHypotheses = (input.incorrectInitialHypotheses ?? [])
    .map((s) => s.trim())
    .filter(Boolean);
  const missingStakeholders = (input.missingStakeholders ?? []).filter(
    (s) => s.title?.trim().length > 0
  );
  const recurringObjections = (input.recurringObjections ?? []).filter(
    (o) => o.objection?.trim().length > 0
  );
  const effectiveDiscoveryQuestions = (input.effectiveDiscoveryQuestions ?? [])
    .map((q) => q.trim())
    .filter(Boolean);
  const unsupportedBusinessCaseAssumptions = (input.unsupportedBusinessCaseAssumptions ?? []).filter(
    (a) => a.fieldKey?.trim().length > 0 && a.actualFinding?.trim().length > 0
  );

  // Record in shared Loop E Outcomes Ledger (and immutable episodic memory via userCorrection)
  const lessonParts: string[] = [];
  if (incorrectInitialHypotheses.length > 0) {
    lessonParts.push(`Incorrect hypotheses: ${incorrectInitialHypotheses.join('; ')}`);
  }
  if (missingStakeholders.length > 0) {
    lessonParts.push(
      `Missing stakeholders: ${missingStakeholders.map((m) => `${m.title} (${m.role})`).join(', ')}`
    );
  }
  if (unsupportedBusinessCaseAssumptions.length > 0) {
    lessonParts.push(
      `Unsupported BC assumptions: ${unsupportedBusinessCaseAssumptions.map((a) => `${a.fieldKey}: ${a.actualFinding}`).join('; ')}`
    );
  }

  const outcomeRec = await recordOutcomeAndFeedback(principal, {
    entityId: input.accountId,
    category: `winloss-${input.dealStatus}`,
    metricBasis: 'measured',
    recommendationAccepted: input.dealStatus === 'won',
    reworkRequired: input.dealStatus !== 'won',
    baselineMinutes: input.prepBaselineMinutes,
    actualMinutes: input.prepActualMinutes,
    expectedOutcome: `Advance & close ${companyName} opportunity`,
    actualOutcome: `Documented deal outcome: ${input.dealStatus.toUpperCase()}${
      typeof input.actualAcvUsd === 'number'
        ? ` ($${Math.round(input.actualAcvUsd).toLocaleString('en-US')} ACV)`
        : ''
    }${input.competitorInvolved ? ` vs ${input.competitorInvolved}` : ''}`,
    userCorrection:
      lessonParts.join(' | ') || `Recorded structured win-loss retrospective for ${companyName}.`,
    suggestedImprovement:
      effectiveDiscoveryQuestions[0] ||
      'Review documented win-loss learning brief prior to updating team playbooks.',
  });

  const now = new Date().toISOString();
  const record: WinLossLearningRecord = {
    id: `wll_${crypto.randomBytes(5).toString('hex')}`,
    orgId: principal.orgId,
    accountId: input.accountId?.trim() || undefined,
    companyName,
    dealStatus: input.dealStatus,
    actualAcvUsd:
      typeof input.actualAcvUsd === 'number' && Number.isFinite(input.actualAcvUsd)
        ? Math.round(input.actualAcvUsd)
        : undefined,
    competitorInvolved: input.competitorInvolved?.trim() || undefined,
    incorrectInitialHypotheses,
    missingStakeholders,
    recurringObjections,
    effectiveDiscoveryQuestions,
    unsupportedBusinessCaseAssumptions,
    prepBaselineMinutes: input.prepBaselineMinutes,
    prepActualMinutes: input.prepActualMinutes,
    outcomeRecordId: outcomeRec.id,
    reviewStatus: 'pending_human_review',
    autoMutatedScoringModels: false,
    recordedBy: principal.email,
    recordedAt: now,
  };

  await upsertDomainRecord(principal, WINLOSS_RECORD_TYPE, record.id, record);
  await insertAuditRow({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'winloss_learning.recorded',
    resourceType: WINLOSS_RECORD_TYPE,
    resourceId: record.id,
    details: {
      companyName: record.companyName,
      dealStatus: record.dealStatus,
      autoMutatedScoringModels: false,
      incorrectHypothesesCount: incorrectInitialHypotheses.length,
      missingStakeholdersCount: missingStakeholders.length,
      unsupportedAssumptionsCount: unsupportedBusinessCaseAssumptions.length,
    },
  });

  return record;
}

export async function reviewWinLossLearning(
  principal: RequestPrincipal,
  learningId: string,
  decision: 'reviewed_approved' | 'archived',
  reviewNotes?: string
): Promise<WinLossLearningRecord> {
  if (principal.authenticated) assertRole(principal, 'partner');
  const existing = await getDomainRecord<WinLossLearningRecord>(
    principal,
    WINLOSS_RECORD_TYPE,
    learningId
  );
  if (!existing) {
    throw new Error('Win-loss learning record not found in your organisation.');
  }

  const now = new Date().toISOString();
  const updated: WinLossLearningRecord = {
    ...existing.payload,
    reviewStatus: decision,
    reviewedBy: principal.email,
    reviewedAt: now,
    reviewNotes: reviewNotes?.trim() || undefined,
    autoMutatedScoringModels: false,
  };

  await upsertDomainRecord(principal, WINLOSS_RECORD_TYPE, learningId, updated);
  await insertAuditRow({
    orgId: principal.orgId,
    actorId: principal.userId,
    actorRole: principal.role,
    action: 'winloss_learning.reviewed',
    resourceType: WINLOSS_RECORD_TYPE,
    resourceId: learningId,
    details: {
      decision,
      reviewedBy: principal.email,
      autoMutatedScoringModels: false,
    },
  });

  return updated;
}

export async function listWinLossLearnings(
  principal: RequestPrincipal,
  accountId?: string
): Promise<WinLossLearningRecord[]> {
  const rows = await listDomainRecords<WinLossLearningRecord>(principal, WINLOSS_RECORD_TYPE);
  return rows
    .map((r) => r.payload)
    .filter((rec) => !accountId || rec.accountId === accountId);
}

export async function generateRetrospectiveLearningBrief(
  principal: RequestPrincipal,
  options?: { disableLiveLlm?: boolean }
): Promise<RetrospectiveLearningBrief> {
  const records = await listWinLossLearnings(principal);
  const now = new Date().toISOString();
  const governanceInvariant =
    'Human review and offline evaluation are required before updating scoring rubrics, prompts, or qualification rules. Scoring models are NEVER auto-mutated.';

  const breakdown: Record<WinLossDealStatus, number> = {
    won: 0,
    lost: 0,
    no_decision: 0,
    stalled: 0,
  };

  if (records.length === 0) {
    return {
      generatedAt: now,
      totalDealsAnalyzed: 0,
      breakdown,
      topIncorrectHypotheses: [],
      topMissingStakeholderRoles: [],
      topRecurringObjections: [],
      validatedDiscoveryQuestions: [],
      unsupportedBusinessCasePatterns: [],
      proposalsForHumanReview: [],
      executiveSummary:
        'No documented win-loss outcomes logged yet in this organisation. Log real deal outcomes after Closed Won, Closed Lost, No Decision, or Stalled reviews to generate empirical retrospective learning briefs.',
      autoMutatedScoringModels: false,
      autoAppliedChanges: [],
      governanceInvariant,
    };
  }

  const hypothesisCounts = new Map<string, number>();
  const missingRoleMap = new Map<string, { titles: Set<string>; count: number; ids: string[] }>();
  const objectionMap = new Map<string, { count: number; unresolvedCount: number; ids: string[] }>();
  const discoveryQuestions = new Set<string>();
  const unsupportedBcMap = new Map<string, { findings: string[]; count: number; ids: string[] }>();

  for (const r of records) {
    breakdown[r.dealStatus] += 1;

    for (const h of r.incorrectInitialHypotheses) {
      const key = h.trim();
      hypothesisCounts.set(key, (hypothesisCounts.get(key) ?? 0) + 1);
    }

    for (const ms of r.missingStakeholders) {
      const bucket = missingRoleMap.get(ms.role) ?? { titles: new Set(), count: 0, ids: [] };
      bucket.titles.add(ms.title);
      bucket.count += 1;
      bucket.ids.push(r.id);
      missingRoleMap.set(ms.role, bucket);
    }

    for (const obj of r.recurringObjections) {
      const key = obj.objection.trim();
      const bucket = objectionMap.get(key) ?? { count: 0, unresolvedCount: 0, ids: [] };
      bucket.count += 1;
      if (obj.resolutionOutcome === 'unresolved') bucket.unresolvedCount += 1;
      bucket.ids.push(r.id);
      objectionMap.set(key, bucket);
    }

    for (const q of r.effectiveDiscoveryQuestions) {
      discoveryQuestions.add(q.trim());
    }

    for (const ua of r.unsupportedBusinessCaseAssumptions) {
      const bucket = unsupportedBcMap.get(ua.fieldKey) ?? { findings: [], count: 0, ids: [] };
      bucket.findings.push(`${r.companyName}: ${ua.actualFinding}`);
      bucket.count += 1;
      bucket.ids.push(r.id);
      unsupportedBcMap.set(ua.fieldKey, bucket);
    }
  }

  const topIncorrectHypotheses = [...hypothesisCounts.entries()]
    .map(([pattern, count]) => ({ pattern, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const topMissingStakeholderRoles = [...missingRoleMap.entries()]
    .map(([role, b]) => ({ role, titles: [...b.titles], count: b.count, ids: b.ids }))
    .sort((a, b) => b.count - a.count);

  const topRecurringObjections = [...objectionMap.entries()]
    .map(([objection, b]) => ({
      objection,
      count: b.count,
      unresolvedCount: b.unresolvedCount,
      ids: b.ids,
    }))
    .sort((a, b) => b.unresolvedCount - a.unresolvedCount || b.count - a.count)
    .slice(0, 6);

  const unsupportedBusinessCasePatterns = [...unsupportedBcMap.entries()]
    .map(([fieldKey, b]) => ({ fieldKey, findings: b.findings, count: b.count, ids: b.ids }))
    .sort((a, b) => b.count - a.count);

  const proposalsForHumanReview: RetrospectiveLearningBrief['proposalsForHumanReview'] = [];

  if (topMissingStakeholderRoles.length > 0) {
    const topRole = topMissingStakeholderRoles[0];
    proposalsForHumanReview.push({
      id: 'prop_stakeholder_map',
      area: 'stakeholder_mapping',
      recommendation: `Review adding early verification checklist for "${topRole.role.replace(/_/g, ' ')}" (${topRole.titles.slice(0, 3).join(', ')}), missed across ${topRole.count} deal(s).`,
      supportingRecordIds: [...new Set(topRole.ids)],
      status: 'awaiting_human_review',
    });
  }

  if (unsupportedBusinessCasePatterns.length > 0) {
    const topField = unsupportedBusinessCasePatterns[0];
    proposalsForHumanReview.push({
      id: 'prop_business_case',
      area: 'business_case_provenance',
      recommendation: `Require customer-provided evidence for business-case input "${topField.fieldKey}" before CFO review (flagged unsupported in ${topField.count} outcome(s)).`,
      supportingRecordIds: [...new Set(topField.ids)],
      status: 'awaiting_human_review',
    });
  }

  if (topRecurringObjections.length > 0) {
    const topObj = topRecurringObjections[0];
    proposalsForHumanReview.push({
      id: 'prop_objections',
      area: 'objection_handling',
      recommendation: `Draft evidence-backed rebuttal review for recurring objection "${topObj.objection}" (${topObj.unresolvedCount}/${topObj.count} unresolved).`,
      supportingRecordIds: [...new Set(topObj.ids)],
      status: 'awaiting_human_review',
    });
  }

  if (topIncorrectHypotheses.length > 0) {
    proposalsForHumanReview.push({
      id: 'prop_hypotheses',
      area: 'hypothesis_discipline',
      recommendation: `Audit pre-discovery framing for recurring false hypothesis: "${topIncorrectHypotheses[0].pattern}".`,
      supportingRecordIds: records
        .filter((r) => r.incorrectInitialHypotheses.includes(topIncorrectHypotheses[0].pattern))
        .map((r) => r.id),
      status: 'awaiting_human_review',
    });
  }

  if (discoveryQuestions.size > 0) {
    proposalsForHumanReview.push({
      id: 'prop_discovery_playbook',
      area: 'discovery_playbook',
      recommendation: `Promote ${Math.min(3, discoveryQuestions.size)} field-validated discovery question(s) into team pre-meeting templates after sales leadership review.`,
      supportingRecordIds: records
        .filter((r) => r.effectiveDiscoveryQuestions.length > 0)
        .map((r) => r.id),
      status: 'awaiting_human_review',
    });
  }

  let executiveSummary = `Analyzed ${records.length} documented deal outcome(s) (${breakdown.won} won, ${breakdown.lost} lost, ${breakdown.no_decision} no-decision, ${breakdown.stalled} stalled). Identified ${topMissingStakeholderRoles.length} missing stakeholder role pattern(s), ${topRecurringObjections.length} recurring objection(s), and ${unsupportedBusinessCasePatterns.length} unsupported business-case assumption pattern(s). Generated ${proposalsForHumanReview.length} proposal(s) for human review — zero scoring models were auto-mutated.`;

  if ((isGeminiDirectConfigured() || isOpenRouterConfigured()) && options?.disableLiveLlm !== true) {
    const llm = await callGoogleAiWithFallback({
      model: GEMINI_DIRECT_MODELS.default,
      tier: 'default',
      systemPrompt:
        'Summarize these documented B2B win-loss findings in 2-3 concise sentences for revenue leadership human review. Never invent data not listed and explicitly note that no scoring models were auto-mutated.',
      userPrompt: JSON.stringify({
        totalDealsAnalyzed: records.length,
        breakdown,
        topIncorrectHypotheses,
        topMissingStakeholderRoles: topMissingStakeholderRoles.map((r) => ({
          role: r.role,
          count: r.count,
        })),
        topRecurringObjections: topRecurringObjections.map((o) => ({
          objection: o.objection,
          unresolvedCount: o.unresolvedCount,
        })),
        unsupportedBusinessCasePatterns: unsupportedBusinessCasePatterns.map((u) => ({
          fieldKey: u.fieldKey,
          count: u.count,
        })),
      }),
      maxTokens: 220,
      temperature: 0.1,
      timeoutMs: 9000,
    });
    if (llm.ok && llm.text) {
      executiveSummary = llm.text;
    }
  }

  return {
    generatedAt: now,
    totalDealsAnalyzed: records.length,
    breakdown,
    topIncorrectHypotheses,
    topMissingStakeholderRoles: topMissingStakeholderRoles.map(({ role, titles, count }) => ({
      role,
      titles,
      count,
    })),
    topRecurringObjections: topRecurringObjections.map(
      ({ objection, count, unresolvedCount }) => ({
        objection,
        count,
        unresolvedCount,
      })
    ),
    validatedDiscoveryQuestions: [...discoveryQuestions].slice(0, 8),
    unsupportedBusinessCasePatterns: unsupportedBusinessCasePatterns.map(
      ({ fieldKey, findings, count }) => ({
        fieldKey,
        findings,
        count,
      })
    ),
    proposalsForHumanReview,
    executiveSummary,
    autoMutatedScoringModels: false,
    autoAppliedChanges: [],
    governanceInvariant,
  };
}
