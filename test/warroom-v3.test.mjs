import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  addOrVerifyStakeholder,
  createOrUpsertAccountTwin,
  getAccountById,
  listAccountsForOrg,
} from '../src/lib/agent/accountIntelligence.ts';
import {
  calculateCfoBusinessCase,
  createEmptyBusinessCaseLabInputs,
} from '../src/lib/agent/businessCaseLab.ts';
import { DEFAULT_BUSINESS_CASE_INPUTS } from '../src/lib/agent/businessCaseModel.ts';
import {
  createProspectShareLink,
  getOrgCfoBusinessCase,
  listOrgShareLinks,
  postProspectShareComment,
  resolveProspectShareLink,
  revokeProspectShareLink,
  saveOrgCfoBusinessCase,
  ShareLinkError,
  updateProspectSharedBaseline,
} from '../src/lib/agent/businessCaseShare.ts';
import {
  approvePreMeetingBrief,
  enrichContactViaApollo,
  ingestCalendarEventAndBuildBrief,
  listPreMeetingBriefs,
  listWarRoomConnectors,
  syncApprovedArtifactToCrm,
  verifyCalendarWebhookHmac,
} from '../src/lib/agent/crmCalendarConnectors.ts';
import { KNOWN_PROFILES, matchKnownProfile, STARTUP_PRESETS } from '../src/lib/agent/presets.ts';
import { setWarRoomResearchFetcherForTest } from '../src/lib/agent/v3Handlers.ts';
import {
  generateRetrospectiveLearningBrief,
  listWinLossLearnings,
  recordWinLossLearning,
  reviewWinLossLearning,
} from '../src/lib/agent/winLossLearning.ts';
import { registerUserAndOrg } from '../src/lib/platform/auth.ts';
import {
  createControlPlaneRun,
  listRegisteredStepHandlers,
} from '../src/lib/platform/controlPlane.ts';
import { listOutcomesForOrg } from '../src/lib/platform/outcomes.ts';
import {
  getDbStatusSummary,
  resetPlatformStoreCacheForTests,
} from '../src/lib/platform/store.ts';
import { DEFAULT_SELLER_PROFILE, SELLER_TEMPLATES } from '../src/lib/storage.ts';

async function withIsolatedStore(fn) {
  const prevDataDir = process.env.ASCENSION_DATA_DIR;
  const prevDb = process.env.DATABASE_URL;
  const prevStrict = process.env.ASCENSION_STRICT_DB;
  const prevOrKey = process.env.OPENROUTER_API_KEY;
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'warroom-v3-test-'));
  process.env.ASCENSION_DATA_DIR = tmpDir;
  delete process.env.DATABASE_URL;
  delete process.env.ASCENSION_STRICT_DB;
  delete process.env.OPENROUTER_API_KEY;
  await resetPlatformStoreCacheForTests();
  try {
    return await fn(tmpDir);
  } finally {
    setWarRoomResearchFetcherForTest(null);
    await resetPlatformStoreCacheForTests();
    if (prevDataDir === undefined) delete process.env.ASCENSION_DATA_DIR;
    else process.env.ASCENSION_DATA_DIR = prevDataDir;
    if (prevDb === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDb;
    if (prevStrict === undefined) delete process.env.ASCENSION_STRICT_DB;
    else process.env.ASCENSION_STRICT_DB = prevStrict;
    if (prevOrKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = prevOrKey;
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

test('1. Strict Empty-Workspace Integrity: zero fake companies, stakeholders, meetings, or fabricated savings', async () => {
  assert.equal(STARTUP_PRESETS.length, 0);
  assert.equal(KNOWN_PROFILES.length, 0);
  assert.equal(matchKnownProfile('Stripe', 'stripe.com'), null);
  assert.equal(DEFAULT_SELLER_PROFILE.companyName, '');
  assert.equal(DEFAULT_SELLER_PROFILE.sellerProduct, '');
  assert.equal(DEFAULT_SELLER_PROFILE.defaultAcvUsd, 0);
  assert.equal(SELLER_TEMPLATES.length, 0);
  assert.equal(DEFAULT_BUSINESS_CASE_INPUTS.currentOperatingCostUsd.value, 0);
  assert.equal(DEFAULT_BUSINESS_CASE_INPUTS.productivityImprovementPct.value, 0);

  await withIsolatedStore(async () => {
    const org = await registerUserAndOrg({
      email: 'cfo-admin@empty-ws.test',
      password: 'EmptyWs#Password2026',
      displayName: 'Empty Workspace Admin',
      orgName: 'Clean Slate Advisory',
    });

    const { accounts } = await listAccountsForOrg(org.principal);
    assert.equal(accounts.length, 0);

    const briefs = await listPreMeetingBriefs(org.principal);
    assert.equal(briefs.length, 0);

    const learnings = await listWinLossLearnings(org.principal);
    assert.equal(learnings.length, 0);

    const outcomes = await listOutcomesForOrg(org.principal);
    assert.equal(outcomes.outcomes.length, 0);
    assert.equal(outcomes.summary.measuredMinutesRecovered, 0);

    const connectors = await listWarRoomConnectors(org.principal);
    assert.equal(connectors.length, 5);
    assert.ok(connectors.every((c) => c.status === 'unconnected'));
    assert.ok(connectors.every((c) => c.hasCredentials === false));
  });
});

test('2. Deterministic 4-Tier Epistemic CFO Business Case Lab: exact math, 2D sensitivity & zero fabricated defaults', () => {
  // Empty inputs produce strictly $0 savings (never fabricate savings!)
  const emptyInputs = createEmptyBusinessCaseLabInputs();
  const emptyReport = calculateCfoBusinessCase(emptyInputs);
  assert.equal(emptyReport.epistemicAudit.missingCustomerBaseline, true);
  assert.equal(emptyReport.epistemicAudit.cfoReadinessGrade, 'incomplete_zero_baseline');
  assert.equal(emptyReport.scenarios.base.steadyStateAnnualGrossValueUsd, 0);
  assert.equal(emptyReport.scenarios.base.threeYearNetValueUsd, 0);
  assert.equal(emptyReport.epistemicAudit.guaranteedRoiClaimed, false);
  assert.ok(emptyReport.epistemicAudit.pilotHypothesisDisclosure.toLowerCase().includes('pilot hypotheses'));

  // Exact deterministic math with CFO-ready provenance (customer_provided + independently_verified >= 70%, 0 ai_hypothesis)
  const report = calculateCfoBusinessCase({
    baselineEfficiencyPct: { value: 50, epistemicTier: 'customer_provided', sourceNote: 'FY26 Ops benchmark' },
    monthlyProcessVolume: { value: 4_000, epistemicTier: 'customer_provided', sourceNote: 'ERP Ticket Export' },
    currentAnnualOperatingCostUsd: { value: 1_200_000, epistemicTier: 'customer_provided', sourceNote: 'CFO FY26 GL Ops Budget' },
    employeeHoursPerMonth: { value: 500, epistemicTier: 'customer_provided', sourceNote: 'Time study Q3' },
    fullyLoadedHourlyRateUsd: { value: 95, epistemicTier: 'independently_verified', sourceNote: 'BLS & HR comp band' },
    productivityImprovementPct: { value: 20, epistemicTier: 'seller_assumption', sourceNote: 'Conservative pilot target' },
    errorReductionValueAnnualUsd: { value: 0, epistemicTier: 'customer_provided', sourceNote: 'Excluded from baseline' },
    implementationCostUsd: { value: 120_000, epistemicTier: 'independently_verified', sourceNote: 'Fixed SOW Quote' },
    annualSoftwareLicenseUsd: { value: 60_000, epistemicTier: 'independently_verified', sourceNote: '3-year signed quote' },
    annualInternalOperatingCostUsd: { value: 20_000, epistemicTier: 'independently_verified', sourceNote: 'IT admin allocation' },
    rampMonths: { value: 0, epistemicTier: 'seller_assumption', sourceNote: 'Zero-ramp math check' },
    discountRateWacc: 0.1,
  });

  // Base steady gross value = $1,200,000 * 20% = $240,000/yr
  // Annual operating cost = $60k + $20k = $80,000/yr -> Net annual recurring benefit = $160,000/yr ($13,333.33/mo)
  // Implementation cost = $120,000 -> Payback = 120,000 / (160,000 / 12) = 9.0 months
  // 3-year gross = $720,000, 3-year total cost = 120,000 + 240,000 = $360,000 -> Net 3Y = $360,000, ROI = 100%
  assert.equal(report.epistemicAudit.missingCustomerBaseline, false);
  assert.equal(report.scenarios.base.steadyStateAnnualGrossValueUsd, 240_000);
  assert.equal(report.scenarios.base.threeYearGrossValueUsd, 720_000);
  assert.equal(report.scenarios.base.threeYearTotalCostUsd, 360_000);
  assert.equal(report.scenarios.base.threeYearNetValueUsd, 360_000);
  assert.equal(report.scenarios.base.roiPct, 100);
  assert.equal(report.scenarios.base.roiMultiple, 2);
  assert.equal(report.scenarios.base.paybackMonths, 9);

  // Strict ordering: Conservative < Base < Aggressive
  assert.ok(report.scenarios.conservative.threeYearNetValueUsd < report.scenarios.base.threeYearNetValueUsd);
  assert.ok(report.scenarios.base.threeYearNetValueUsd < report.scenarios.aggressive.threeYearNetValueUsd);

  // 4-tier epistemic provenance counts strictly tracked
  assert.equal(report.epistemicAudit.counts.customer_provided, 5);
  assert.equal(report.epistemicAudit.counts.independently_verified, 4);
  assert.equal(report.epistemicAudit.counts.seller_assumption, 2);
  assert.equal(report.epistemicAudit.counts.ai_hypothesis, 0);
  assert.equal(report.epistemicAudit.cfoReadinessGrade, 'cfo_ready');
  assert.equal(report.epistemicAudit.guaranteedRoiClaimed, false);

  // Introducing even 1 ai_hypothesis downgrades CFO readiness from cfo_ready -> needs_customer_validation
  const withAiHyp = calculateCfoBusinessCase({
    ...report.inputs,
    errorReductionValueAnnualUsd: { value: 0, epistemicTier: 'ai_hypothesis', sourceNote: 'Unvalidated AI estimate' },
  });
  assert.equal(withAiHyp.epistemicAudit.counts.ai_hypothesis, 1);
  assert.equal(withAiHyp.epistemicAudit.cfoReadinessGrade, 'needs_customer_validation');

  // 2D sensitivity matrix populated (4 improvement multipliers x ramp columns)
  assert.equal(report.sensitivityMatrix.improvementMultipliers.length, 4);
  assert.ok(report.sensitivityMatrix.rampColumns.length >= 3);
  assert.equal(report.sensitivityMatrix.rows.length, 4);
  assert.equal(report.sensitivityMatrix.rows[0].cells.length, report.sensitivityMatrix.rampColumns.length);
  assert.ok(report.riskAssumptions.length >= 2);
});

test('3. Expiring HMAC Prospect Share Links: edit baseline, post comment, enforce expiry, revocation, tampering & tenant isolation', async () => {
  await withIsolatedStore(async () => {
    const orgA = await registerUserAndOrg({
      email: 'ae@orga-share.test',
      password: 'OrgAShare#2026',
      displayName: 'Org A AE',
      orgName: 'Alpha Revenue Systems',
    });
    const orgB = await registerUserAndOrg({
      email: 'rival@orgb-share.test',
      password: 'OrgBShare#2026',
      displayName: 'Org B Rival',
      orgName: 'Beta Rival Corp',
    });

    const created = await createOrUpsertAccountTwin(orgA.principal, {
      companyName: 'Helion Energy Logistics',
      domain: 'helionlogistics.example',
      industry: 'Industrial Logistics',
    });

    await saveOrgCfoBusinessCase(orgA.principal, {
      accountId: created.account.id,
      accountName: created.account.companyName,
      companyDomain: created.account.domain,
      inputsPatch: {
        currentAnnualOperatingCostUsd: { value: 800_000, epistemicTier: 'seller_assumption', sourceNote: 'Initial estimate' },
        productivityImprovementPct: { value: 18, epistemicTier: 'seller_assumption', sourceNote: 'Pilot target' },
        implementationCostUsd: { value: 90_000, epistemicTier: 'seller_assumption', sourceNote: 'SOW' },
        annualSoftwareLicenseUsd: { value: 60_000, epistemicTier: 'independently_verified', sourceNote: 'License' },
        rampMonths: { value: 0, epistemicTier: 'seller_assumption', sourceNote: 'Immediate' },
      },
    });

    // Issue editable expiring link
    const issued = await createProspectShareLink(orgA.principal, {
      accountId: created.account.id,
      accountName: created.account.companyName,
      companyDomain: created.account.domain,
      title: 'CFO Review Link Q4',
      prospectName: 'Elena Vance',
      allowProspectEdit: true,
      expiresInHours: 48,
    });
    assert.equal(issued.token.split('.').length, 3);
    assert.equal(issued.allowProspectEdit, true);

    // Resolve public view
    const resolved = await resolveProspectShareLink(issued.token);
    assert.equal(resolved.accountName, 'Helion Energy Logistics');
    assert.equal(resolved.allowProspectEdit, true);

    // Prospect updates customer-provided operating cost baseline -> auto-tagged 'customer_provided' + instant recalculation
    const updated = await updateProspectSharedBaseline(issued.token, {
      actorName: 'Elena Vance (VP Finance)',
      updates: {
        currentAnnualOperatingCostUsd: {
          value: 1_500_000,
          sourceNote: 'Confirmed FY26 actual GL cost',
        },
      },
    });
    assert.equal(updated.view.report.inputs.currentAnnualOperatingCostUsd.value, 1_500_000);
    assert.equal(updated.view.report.inputs.currentAnnualOperatingCostUsd.epistemicTier, 'customer_provided');
    assert.equal(updated.view.report.scenarios.base.steadyStateAnnualGrossValueUsd, 270_000);
    assert.equal(updated.view.revisions.length, 1);

    // Prospect posts review comment
    const commented = await postProspectShareComment(issued.token, {
      authorName: 'Elena Vance',
      fieldKey: 'rampMonths',
      body: 'Conservative scenario payback looks defensible; please verify ramp period assumptions.',
    });
    assert.equal(commented.comment.authorName, 'Elena Vance');
    assert.equal(commented.view.comments.length, 1);

    // Tampered token MUST be rejected with 403
    const tampered = `${issued.token.slice(0, -4)}dead`;
    await assert.rejects(
      () => resolveProspectShareLink(tampered),
      (err) => err instanceof ShareLinkError && err.httpStatus === 403 && err.code === 'INVALID_SHARE_TOKEN'
    );

    // Read-only link MUST reject prospect baseline edit with 403
    const readOnly = await createProspectShareLink(orgA.principal, {
      accountId: created.account.id,
      accountName: created.account.companyName,
      companyDomain: created.account.domain,
      title: 'Read-Only Board Link',
      allowProspectEdit: false,
      expiresInHours: 24,
    });
    await assert.rejects(
      () =>
        updateProspectSharedBaseline(readOnly.token, {
          actorName: 'External Viewer',
          updates: { currentAnnualOperatingCostUsd: { value: 999 } },
        }),
      (err) => err instanceof ShareLinkError && err.httpStatus === 403 && err.code === 'PROSPECT_EDIT_FORBIDDEN'
    );

    // Cross-tenant isolation: Org B cannot read Org A business case or revoke Org A link
    const orgBLinks = await listOrgShareLinks(orgB.principal, created.account.id);
    assert.equal(orgBLinks.length, 0);
    await assert.rejects(
      () => revokeProspectShareLink(orgB.principal, issued.shareId),
      (err) => err instanceof ShareLinkError && err.httpStatus === 404
    );
    const orgBCase = await getOrgCfoBusinessCase(orgB.principal, created.account.id);
    assert.equal(orgBCase, null);

    // Revoke link -> MUST reject future reads with 410
    await revokeProspectShareLink(orgA.principal, issued.shareId);
    await assert.rejects(
      () => resolveProspectShareLink(issued.token),
      (err) => err instanceof ShareLinkError && err.httpStatus === 410 && err.code === 'SHARE_LINK_REVOKED'
    );

    // Expired link check -> MUST reject with 410 once past expiresAt
    const expLink = await createProspectShareLink(orgA.principal, {
      accountId: created.account.id,
      accountName: created.account.companyName,
      companyDomain: created.account.domain,
      title: 'Short Expiring Link',
      allowProspectEdit: true,
      expiresInHours: 1,
    });
    const pastExpiryMs = Date.parse(expLink.expiresAt) + 60_000;
    await assert.rejects(
      () => resolveProspectShareLink(expLink.token, pastExpiryMs),
      (err) => err instanceof ShareLinkError && err.httpStatus === 410 && err.code === 'SHARE_LINK_EXPIRED'
    );
  });
});

test('4. Verified-vs-Inferred Stakeholder Gating, Calendar Pre-Meeting Briefs, Honest Unconnected CRM Sync & Webhook HMAC', async () => {
  await withIsolatedStore(async () => {
    const org = await registerUserAndOrg({
      email: 'revops@connectors.test',
      password: 'ConnectorPass#2026',
      displayName: 'RevOps Lead',
      orgName: 'Enterprise GTM Labs',
    });

    const created = await createOrUpsertAccountTwin(org.principal, {
      companyName: 'Cloudflare',
      domain: 'cloudflare.com',
      industry: 'Cloud Networking',
    });

    // Attempting verified status WITHOUT provenance MUST auto-demote to 'inferred' with warning
    const added = await addOrVerifyStakeholder(org.principal, created.account.id, {
      name: 'Alex Morgan',
      title: 'VP of Platform Engineering',
      role: 'champion',
      verificationStatus: 'verified',
    });
    assert.equal(added.stakeholder.verificationStatus, 'inferred');
    assert.ok(added.warnings.length >= 1);

    // Promoting WITH verifiable sourceRef succeeds and records traceable evidence
    const verifiedRes = await addOrVerifyStakeholder(org.principal, created.account.id, {
      id: added.stakeholder.id,
      name: 'Alex Morgan',
      title: 'VP of Platform Engineering',
      role: 'champion',
      verificationStatus: 'verified',
      sourceRef: 'https://cloudflare.com/leadership',
      notes: 'Listed on public leadership page as VP Platform Engineering.',
    });
    assert.equal(verifiedRes.stakeholder.verificationStatus, 'verified');
    assert.ok(verifiedRes.stakeholder.evidenceIds.length >= 1);

    // Generate Pre-Meeting Brief from authorised Google Calendar event payload
    const { brief, deduplicatedEvent } = await ingestCalendarEventAndBuildBrief(org.principal, {
      provider: 'google_calendar',
      eventId: 'gcal_evt_2026_1202',
      title: 'Cloudflare Technical Discovery & CFO Baseline Review',
      startTime: new Date(Date.now() + 86_400_000).toISOString(),
      endTime: new Date(Date.now() + 90_000_000).toISOString(),
      accountId: created.account.id,
      attendees: [
        { name: 'Alex Morgan', email: 'alex.morgan@cloudflare.com', title: 'VP of Platform Engineering' },
        { name: 'Jordan Lee', email: 'jordan.lee@cloudflare.com', title: 'Finance Director' },
      ],
      agendaNotes: 'Validate baseline operating costs and security review timeline.',
      disableLiveLlm: true,
    });

    assert.equal(deduplicatedEvent, false);
    assert.equal(brief.approvalStatus, 'draft');
    assert.equal(brief.attendeeMapping.length, 2);
    // Alex matched verified stakeholder; Jordan is unmapped calendar attendee (never fabricated as verified)
    assert.equal(brief.attendeeMapping[0].verificationStatus, 'verified');
    assert.equal(brief.attendeeMapping[1].verificationStatus, 'unmapped_calendar_attendee');
    assert.ok(brief.pilotPrepHypothesisNote.toLowerCase().includes('pilot hypothesis'));

    // Unapproved brief MUST be blocked from CRM sync
    await assert.rejects(
      () =>
        syncApprovedArtifactToCrm(org.principal, {
          provider: 'hubspot',
          opportunityId: 'hs-deal-123',
          briefId: brief.id,
          accountId: created.account.id,
        }),
      /APPROVAL_REQUIRED/
    );

    // Approve brief
    const approved = await approvePreMeetingBrief(org.principal, brief.id);
    assert.equal(approved.approvalStatus, 'approved');

    // Attempt CRM sync while HubSpot is UNCONNECTED -> MUST refuse honestly (never fake success)
    const syncAttempt = await syncApprovedArtifactToCrm(org.principal, {
      provider: 'hubspot',
      opportunityId: 'hs-deal-123',
      briefId: approved.id,
      accountId: created.account.id,
    });
    assert.equal(syncAttempt.synced, false);
    assert.equal(syncAttempt.status, 'unconnected');
    assert.ok(syncAttempt.message.toLowerCase().includes('unconnected'));

    // Attempt Apollo enrichment while UNCONNECTED -> MUST report unconnected honestly
    const apolloRes = await enrichContactViaApollo(org.principal, {
      email: 'alex.morgan@cloudflare.com',
      domain: 'cloudflare.com',
    });
    assert.equal(apolloRes.ok, false);
    assert.equal(apolloRes.status, 'unconnected');

    // Webhook HMAC verification works strictly
    const payload = JSON.stringify({ event: 'calendar.updated', eventId: 'gcal_1' });
    const secret = 'test_webhook_secret_2026';
    const validSig = `sha256=${crypto.createHmac('sha256', secret).update(payload).digest('hex')}`;
    assert.equal(verifyCalendarWebhookHmac(payload, validSig, secret), true);
    assert.equal(verifyCalendarWebhookHmac(payload, 'sha256=0000', secret), false);
  });
});

test('5. Win-Loss Learning Loop (Loop E): 5 diagnostic dimensions & human-review-gated Retrospective Brief (ZERO auto-mutation)', async () => {
  await withIsolatedStore(async () => {
    const org = await registerUserAndOrg({
      email: 'vp-sales@winloss.test',
      password: 'WinLossPass#2026',
      displayName: 'VP Sales',
      orgName: 'Disciplined Revenue Inc',
    });

    const acc = await createOrUpsertAccountTwin(org.principal, {
      companyName: 'Vanguard Logistics',
      domain: 'vanguardlogistics.example',
      industry: 'Supply Chain',
    });

    const rec1 = await recordWinLossLearning(org.principal, {
      accountId: acc.account.id,
      companyName: acc.account.companyName,
      dealStatus: 'lost',
      actualAcvUsd: 180_000,
      competitorInvolved: 'Legacy Incumbent Suite',
      incorrectInitialHypotheses: ['Assumed legacy ERP migration was already complete'],
      missingStakeholders: [
        { title: 'CISO / InfoSec Architect', role: 'blocker', impactNote: 'Delayed SOC 2 sign-off by 6 weeks' },
      ],
      recurringObjections: [
        {
          objection: '6-month payback assumption lacked customer baseline validation',
          stakeholderRole: 'economic_buyer',
          resolutionOutcome: 'unresolved',
        },
      ],
      effectiveDiscoveryQuestions: ['Which quarterly finance sign-off gates block new automation tooling?'],
      unsupportedBusinessCaseAssumptions: [
        {
          fieldKey: 'productivityImprovementPct',
          assumedValue: '28%',
          actualFinding: 'Used seller default instead of customer time study',
        },
      ],
    });

    const rec2 = await recordWinLossLearning(org.principal, {
      accountId: acc.account.id,
      companyName: acc.account.companyName,
      dealStatus: 'won',
      actualAcvUsd: 210_000,
      incorrectInitialHypotheses: [],
      missingStakeholders: [
        { title: 'CISO / InfoSec Architect', role: 'blocker', impactNote: 'Engaged late in procurement' },
      ],
      recurringObjections: [
        {
          objection: '6-month payback assumption lacked customer baseline validation',
          stakeholderRole: 'economic_buyer',
          resolutionOutcome: 'overcome',
        },
      ],
      effectiveDiscoveryQuestions: ['Which quarterly finance sign-off gates block new automation tooling?'],
      unsupportedBusinessCaseAssumptions: [],
    });

    assert.equal(rec1.dealStatus, 'lost');
    assert.equal(rec1.autoMutatedScoringModels, false);
    assert.equal(rec2.dealStatus, 'won');

    const brief = await generateRetrospectiveLearningBrief(org.principal, { disableLiveLlm: true });
    assert.equal(brief.autoMutatedScoringModels, false);
    assert.equal(brief.autoAppliedChanges.length, 0);
    assert.equal(brief.totalDealsAnalyzed, 2);
    assert.equal(brief.breakdown.won, 1);
    assert.equal(brief.breakdown.lost, 1);
    assert.equal(brief.topMissingStakeholderRoles[0].role, 'blocker');
    assert.equal(brief.topMissingStakeholderRoles[0].count, 2);
    assert.ok(brief.proposalsForHumanReview.length >= 3);
    assert.ok(brief.proposalsForHumanReview.every((p) => p.status === 'awaiting_human_review'));
    assert.ok(brief.governanceInvariant.toLowerCase().includes('never auto-mutated'));

    const reviewed = await reviewWinLossLearning(
      org.principal,
      rec1.id,
      'reviewed_approved',
      'Approved to add CISO early-discovery check to next offline eval set.'
    );
    assert.equal(reviewed.reviewStatus, 'reviewed_approved');
    assert.equal(reviewed.autoMutatedScoringModels, false);

    const listed = await listWinLossLearnings(org.principal);
    assert.equal(listed.length, 2);
  });
});

test('6. Real Executable Control-Plane Handlers (wr.*): SSRF fail-closed proof & end-to-end 5-step chained account loop with 0 fake tokens', async () => {
  await withIsolatedStore(async () => {
    const handlers = listRegisteredStepHandlers();
    for (const key of [
      'wr.research_account',
      'wr.map_stakeholders',
      'wr.build_business_case',
      'wr.generate_meeting_brief',
      'wr.record_winloss_learning',
    ]) {
      assert.ok(handlers.includes(key), `Missing registered V3 handler: ${key}`);
    }

    const org = await registerUserAndOrg({
      email: 'director@controlplane.test',
      password: 'ControlPlane#2026',
      displayName: 'Revenue Director',
      orgName: 'Precision Account Systems',
    });

    // Part A: SSRF guard MUST fail closed on loopback target URL (never silently succeed)
    const ssrfRun = await createControlPlaneRun(org.principal, {
      workflowType: 'warroom_ssrf_guard_check',
      loopType: 'A_research',
      objective: 'Verify SSRF guard blocks loopback address in wr.research_account',
      approvalRequired: false,
      customSteps: [
        {
          stepId: 's1_ssrf',
          handlerKey: 'wr.research_account',
          name: 'Block Internal Loopback Target',
          dependsOn: [],
          input: {
            companyName: 'Internal Host',
            companyUrl: 'http://127.0.0.1:9999/internal',
          },
        },
      ],
    });
    assert.equal(ssrfRun.run.state, 'failed');
    assert.equal(ssrfRun.run.steps[0].status, 'failed');
    assert.equal(ssrfRun.run.steps[0].output.fetchStatus, 'blocked_ssrf');

    // Part B: Execute full 5-step chained Control-Plane workflow using REAL wr.* handlers + mocked public HTML response
    setWarRoomResearchFetcherForTest(async (url) => ({
      ok: true,
      status: 200,
      finalUrl: url,
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html><head><title>Apex Industrial Corp — Enterprise Automation</title><meta name="description" content="Enterprise supply chain workflow automation with SOC 2 Type II compliance and SSO." /></head><body><h1>Enterprise Platform & Pricing</h1><p>SOC 2 Type II certified, SAML SSO, API integrations built on React and AWS.</p></body></html>`,
    }));

    const { run } = await createControlPlaneRun(org.principal, {
      workflowType: 'warroom_full_account_lifecycle',
      loopType: 'A_research',
      objective: 'Run full Account Research -> Stakeholders -> Business Case -> Pre-Meeting Brief -> Win-Loss loop',
      approvalRequired: false,
      inputRefs: { disableLiveLlm: true },
      customSteps: [
        {
          stepId: 's1_research',
          handlerKey: 'wr.research_account',
          name: 'Research Account via SSRF-Safe Retrieval',
          dependsOn: [],
          input: {
            companyName: 'Apex Industrial Corp',
            companyUrl: 'https://apexindustrial.example',
            industry: 'Industrial SaaS',
          },
        },
        {
          stepId: 's2_stakeholders',
          handlerKey: 'wr.map_stakeholders',
          name: 'Map Verified vs Inferred Stakeholders',
          dependsOn: ['s1_research'],
          input: {
            stakeholders: [
              {
                name: 'Dana Chen',
                title: 'CFO',
                role: 'economic_buyer',
                verificationStatus: 'verified',
                sourceRef: 'https://apexindustrial.example/team',
                notes: 'Confirmed CFO bio on leadership page',
              },
              {
                name: 'Sam Patel',
                title: 'VP Operations',
                role: 'champion',
                verificationStatus: 'inferred',
              },
            ],
          },
        },
        {
          stepId: 's3_business_case',
          handlerKey: 'wr.build_business_case',
          name: 'Build Deterministic 4-Tier CFO Business Case',
          dependsOn: ['s2_stakeholders'],
          input: {
            businessCaseInputs: {
              baselineEfficiencyPct: { value: 50, epistemicTier: 'customer_provided', sourceNote: 'Ops baseline' },
              monthlyProcessVolume: { value: 3_000, epistemicTier: 'customer_provided', sourceNote: 'ERP export' },
              currentAnnualOperatingCostUsd: { value: 900_000, epistemicTier: 'customer_provided', sourceNote: 'CFO baseline' },
              employeeHoursPerMonth: { value: 400, epistemicTier: 'customer_provided', sourceNote: 'Time study' },
              fullyLoadedHourlyRateUsd: { value: 90, epistemicTier: 'independently_verified', sourceNote: 'Comp band' },
              productivityImprovementPct: { value: 20, epistemicTier: 'seller_assumption', sourceNote: 'Pilot target' },
              errorReductionValueAnnualUsd: { value: 0, epistemicTier: 'customer_provided', sourceNote: 'Excluded' },
              implementationCostUsd: { value: 100_000, epistemicTier: 'independently_verified', sourceNote: 'SOW Quote' },
              annualSoftwareLicenseUsd: { value: 50_000, epistemicTier: 'independently_verified', sourceNote: 'Annual fee' },
              annualInternalOperatingCostUsd: { value: 0, epistemicTier: 'independently_verified', sourceNote: 'Included' },
              rampMonths: { value: 0, epistemicTier: 'seller_assumption', sourceNote: 'Zero ramp' },
            },
          },
        },
        {
          stepId: 's4_meeting_brief',
          handlerKey: 'wr.generate_meeting_brief',
          name: 'Generate Pre-Meeting Brief from Calendar Event',
          dependsOn: ['s3_business_case'],
          input: {
            calendarProvider: 'outlook_calendar',
            meetingTitle: 'CFO Business Case Alignment',
            attendees: [
              { name: 'Dana Chen', email: 'dana@apexindustrial.example', title: 'CFO' },
              { name: 'Sam Patel', email: 'sam@apexindustrial.example', title: 'VP Operations' },
            ],
          },
        },
        {
          stepId: 's5_winloss',
          handlerKey: 'wr.record_winloss_learning',
          name: 'Record Win-Loss Learning & Retrospective Brief',
          dependsOn: ['s4_meeting_brief'],
          input: {
            winLossOutcome: {
              dealStatus: 'won',
              actualAcvUsd: 150_000,
              effectiveDiscoveryQuestions: ['What payback threshold does your finance committee require?'],
            },
          },
        },
      ],
    });

    assert.equal(run.state, 'completed');
    assert.equal(run.steps.length, 5);
    assert.ok(run.steps.every((s) => s.status === 'completed'));

    // Verify public HTML extraction & evidence persistence in step 1
    const s1Out = run.steps[0].output;
    assert.equal(s1Out.fetchStatus, 'fetched');
    assert.ok(s1Out.accountId);
    assert.ok(s1Out.harvestedEvidenceIds.length >= 2);

    // Verify verified-vs-inferred split in step 2
    const s2Out = run.steps[1].output;
    assert.equal(s2Out.verifiedCount, 1);
    assert.equal(s2Out.inferredCount, 1);

    // Verify deterministic 4-tier business case in step 3 ($900k * 20% = $180k/yr)
    const s3Out = run.steps[2].output;
    assert.equal(s3Out.scenarios.base.steadyStateAnnualGrossValueUsd, 180_000);
    assert.equal(s3Out.cfoReadinessGrade, 'cfo_ready');

    // Verify pre-meeting brief persisted in step 4
    const s4Out = run.steps[3].output;
    assert.ok(s4Out.briefId);

    // Verify win-loss learning + human-review brief in step 5 (zero auto-mutation!)
    const s5Out = run.steps[4].output;
    assert.equal(s5Out.autoMutatedScoringModels, false);
    assert.ok(s5Out.learningId);

    // Verify zero fabricated LLM tokens (deterministic execution)
    assert.equal(run.resourceUsage.tokensInput, null);
    assert.equal(run.resourceUsage.tokensOutput, null);
    assert.equal(run.resourceUsage.costUsd, null);
    assert.equal(run.resourceUsage.telemetrySource, 'deterministic_local');

    // Verify persisted Account Twin exists with verified + inferred stakeholders
    const acc = await getAccountById(org.principal, String(s1Out.accountId));
    assert.ok(acc);
    assert.equal(acc.stakeholders.length, 2);

    const dbStatus = getDbStatusSummary();
    assert.equal(dbStatus.schemaVersion, '0002_ascension_v3_normalized');
  });
});
