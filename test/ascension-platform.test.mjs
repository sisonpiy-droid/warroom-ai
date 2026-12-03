import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  addOrVerifyStakeholder,
  assessAccountStaleness,
  auditAccountClaim,
  calculateDeterministicBusinessCase,
  createOrUpsertAccountTwin,
  filterBuyingSignals,
  flagUnsupportedPainHypotheses,
  getAccountById,
  ingestMeetingNotes,
  listAccountsForOrg,
  recordAccountDealOutcome,
  refreshAccountSignals,
  updateAccountBusinessCase,
} from '../src/lib/agent/accountIntelligence.ts';
import {
  getSessionCookieName,
  inviteOrgMember,
  loginWithPassword,
  registerUserAndOrg,
  resolvePrincipal,
} from '../src/lib/platform/auth.ts';
import {
  controlRunLifecycle,
  createControlPlaneRun,
  listControlPlaneRuns,
} from '../src/lib/platform/controlPlane.ts';
import {
  auditEvidenceIntegrity,
  listEvidenceForPrincipal,
  recordEvidence,
} from '../src/lib/platform/evidence.ts';
import {
  searchOrgMemory,
  upsertEntityNode,
  writeOrgMemory,
} from '../src/lib/platform/memory.ts';
import { listOutcomesForOrg } from '../src/lib/platform/outcomes.ts';
import {
  getStorageMode,
  loadPlatformState,
  resetPlatformStoreCacheForTests,
} from '../src/lib/platform/store.ts';

async function withIsolatedStore(fn) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'warroom-ascension-test-'));
  const prevDir = process.env.ASCENSION_DATA_DIR;
  process.env.ASCENSION_DATA_DIR = tmpDir;
  resetPlatformStoreCacheForTests();
  try {
    return await fn(tmpDir);
  } finally {
    if (prevDir === undefined) delete process.env.ASCENSION_DATA_DIR;
    else process.env.ASCENSION_DATA_DIR = prevDir;
    resetPlatformStoreCacheForTests();
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

test('Auth, session cookie resolution, and RBAC enforcement', async () => {
  await withIsolatedStore(async () => {
    const reg = await registerUserAndOrg({
      email: 'admin@acme-rev.test',
      password: 'SecurePassword#2026',
      displayName: 'Asha Admin',
      orgName: 'Acme Revenue Ops',
    });

    assert.equal(reg.principal.authenticated, true);
    assert.equal(reg.principal.role, 'admin');

    // Signed session cookie resolves back to authenticated principal
    const cookieHeader = `${getSessionCookieName()}=${encodeURIComponent(reg.signedToken)}`;
    const req = new Request('http://localhost/api/accounts', {
      headers: { cookie: cookieHeader },
    });
    const resolved = await resolvePrincipal(req);
    assert.equal(resolved.authenticated, true);
    assert.equal(resolved.orgId, reg.principal.orgId);
    assert.equal(resolved.email, 'admin@acme-rev.test');

    // Invalid password fails cleanly
    await assert.rejects(
      () => loginWithPassword({ email: 'admin@acme-rev.test', password: 'WrongPassword!' }),
      /Invalid email or password/
    );

    // Invite analyst & viewer; test RBAC boundaries
    await inviteOrgMember(reg.principal, {
      email: 'analyst@acme-rev.test',
      displayName: 'Dev Analyst',
      role: 'analyst',
      temporaryPassword: 'AnalystPass#2026',
    });
    await inviteOrgMember(reg.principal, {
      email: 'viewer@acme-rev.test',
      displayName: 'Mira Viewer',
      role: 'viewer',
      temporaryPassword: 'ViewerPass#2026',
    });

    const analystLogin = await loginWithPassword({
      email: 'analyst@acme-rev.test',
      password: 'AnalystPass#2026',
    });
    const viewerLogin = await loginWithPassword({
      email: 'viewer@acme-rev.test',
      password: 'ViewerPass#2026',
    });

    // Analyst cannot invite members (requires partner+)
    await assert.rejects(
      () =>
        inviteOrgMember(analystLogin.principal, {
          email: 'other@acme-rev.test',
          displayName: 'Other',
          role: 'viewer',
        }),
      /FORBIDDEN/
    );

    // Viewer cannot mutate Account Digital Twins
    await assert.rejects(
      () =>
        createOrUpsertAccountTwin(viewerLogin.principal, {
          companyName: 'Blocked Co',
          domain: 'blocked.co',
        }),
      /FORBIDDEN/
    );
  });
});

test('Strict multi-tenant isolation & restricted-room ACL enforcement', async () => {
  await withIsolatedStore(async () => {
    const orgA = await registerUserAndOrg({
      email: 'owner@orga.test',
      password: 'OrgAPassword#2026',
      displayName: 'Owner A',
      orgName: 'Org Alpha',
    });
    const orgB = await registerUserAndOrg({
      email: 'owner@orgb.test',
      password: 'OrgBPassword#2026',
      displayName: 'Owner B',
      orgName: 'Org Beta',
    });

    // Invite an analyst in Org A without access to room_board_sensitive
    await inviteOrgMember(orgA.principal, {
      email: 'junior@orga.test',
      displayName: 'Junior Analyst',
      role: 'analyst',
      restrictedRoomIds: [],
      temporaryPassword: 'JuniorPass#2026',
    });
    const juniorA = await loginWithPassword({
      email: 'junior@orga.test',
      password: 'JuniorPass#2026',
    });

    const publicAcct = await createOrUpsertAccountTwin(orgA.principal, {
      companyName: 'Alpha Public Target',
      domain: 'alphapublic.io',
    });
    const confidentialAcct = await createOrUpsertAccountTwin(orgA.principal, {
      companyName: 'Alpha Board Deal',
      domain: 'alphaboard.io',
      restrictedRoomId: 'room_board_sensitive',
    });

    // Org B cannot see ANY Org A account
    const orgBList = await listAccountsForOrg(orgB.principal);
    assert.equal(orgBList.accounts.length, 0);
    assert.equal(await getAccountById(orgB.principal, publicAcct.account.id), null);

    // Org A admin sees both; Org A junior analyst sees only non-restricted account
    const adminAList = await listAccountsForOrg(orgA.principal);
    const juniorAList = await listAccountsForOrg(juniorA.principal);
    assert.equal(adminAList.accounts.length, 2);
    assert.equal(juniorAList.accounts.length, 1);
    assert.equal(juniorAList.accounts[0].id, publicAcct.account.id);
    assert.equal(await getAccountById(juniorA.principal, confidentialAcct.account.id), null);
  });
});

test('Control Plane: bounded loops, idempotency dedup, approval gates & DLQ retry', async () => {
  await withIsolatedStore(async () => {
    const org = await registerUserAndOrg({
      email: 'partner@cp.test',
      password: 'ControlPass#2026',
      displayName: 'Partner One',
      orgName: 'Control Plane Co',
    });
    await inviteOrgMember(org.principal, {
      email: 'analyst@cp.test',
      displayName: 'Analyst One',
      role: 'analyst',
      temporaryPassword: 'AnalystPass#2026',
    });
    const analyst = await loginWithPassword({
      email: 'analyst@cp.test',
      password: 'AnalystPass#2026',
    });

    // Idempotency key prevents duplicate runs
    const run1 = await createControlPlaneRun(org.principal, {
      workflowType: 'account_research',
      loopType: 'A_research',
      objective: 'Research FinScale Q4 buying signals',
      idempotencyKey: 'idem_finscale_q4',
    });
    const run1Dup = await createControlPlaneRun(org.principal, {
      workflowType: 'account_research',
      loopType: 'A_research',
      objective: 'Research FinScale Q4 buying signals',
      idempotencyKey: 'idem_finscale_q4',
    });
    assert.equal(run1.deduplicated, false);
    assert.equal(run1Dup.deduplicated, true);
    assert.equal(run1Dup.run.id, run1.run.id);
    assert.equal(run1.run.state, 'completed');

    // Approval-gated Loop C pauses at awaiting_approval; analyst forbidden, admin approves
    const gated = await createControlPlaneRun(analyst.principal, {
      workflowType: 'deal_decision_gate',
      loopType: 'C_decision',
      objective: 'Approve custom enterprise SLA terms',
      approvalRequired: true,
    });
    assert.equal(gated.run.state, 'awaiting_approval');

    await assert.rejects(
      () => controlRunLifecycle(analyst.principal, gated.run.id, 'approve'),
      /FORBIDDEN/
    );
    const approved = await controlRunLifecycle(org.principal, gated.run.id, 'approve', 'Verified');
    assert.equal(approved.state, 'completed');
    assert.equal(approved.approvedBy, org.principal.email);

    // Real failing step handler enters failed/dead_letter and recovers cleanly via retry_dlq once fixed
    const { registerStepHandler, unregisterStepHandler } = await import('../src/lib/platform/controlPlane.ts');
    let failOnFirst = true;
    registerStepHandler('test.flaky_step', async () => {
      if (failOnFirst) {
        failOnFirst = false;
        throw new Error('Transient upstream timeout');
      }
      return {
        status: 'completed',
        output: { recovered: true },
        summary: 'Recovered cleanly on DLQ retry',
        claimsProduced: 0,
        claimsSupported: 0,
        toolCallsExecuted: 1,
      };
    });
    try {
      const dlq = await createControlPlaneRun(org.principal, {
        workflowType: 'fragile_sync',
        loopType: 'A_research',
        objective: 'Test DLQ recovery path',
        customSteps: [
          {
            stepId: 'flaky_1',
            handlerKey: 'test.flaky_step',
            name: 'Flaky Sync Step',
            dependsOn: [],
          },
        ],
      });
      assert.ok(dlq.run.state === 'failed' || dlq.run.state === 'dead_letter');
      const recovered = await controlRunLifecycle(org.principal, dlq.run.id, 'retry_dlq');
      assert.equal(recovered.state, 'completed');
    } finally {
      unregisterStepHandler('test.flaky_step');
    }

    const listed = await listControlPlaneRuns(org.principal);
    assert.equal(listed.summary.completed, 3);
  });
});

test('Organisational Memory: 4-layer write, immutable supersession, hybrid search & entity dedup', async () => {
  await withIsolatedStore(async () => {
    const org = await registerUserAndOrg({
      email: 'lead@mem.test',
      password: 'MemoryPass#2026',
      displayName: 'Memory Lead',
      orgName: 'Memory Graph Labs',
    });

    const m1 = await writeOrgMemory(org.principal, {
      layer: 'procedural',
      title: 'CFO Payback Guardrail v1',
      content: 'Always present conservative payback alongside base case.',
      tags: ['cfo', 'payback'],
      sourceRef: 'revops-handbook-v1',
    });
    const m2 = await writeOrgMemory(org.principal, {
      layer: 'procedural',
      title: 'CFO Payback Guardrail v2',
      content: 'Present conservative, base, and upside NPV with measured vs hypothesis tags.',
      tags: ['cfo', 'npv', 'measured'],
      sourceRef: 'revops-handbook-v2',
      supersedesMemoryId: m1.id,
    });

    const search = await searchOrgMemory(org.principal, { query: 'conservative payback NPV' });
    assert.ok(search.memories.length >= 2);
    const original = search.memories.find((m) => m.id === m1.id);
    assert.equal(original?.supersededBy, m2.id);

    // Entity resolution deduplicates across www/https variations & appends snapshots
    const e1 = await upsertEntityNode(org.principal, {
      entityType: 'enterprise_account',
      name: 'Stripe Inc.',
      domainOrAlias: 'https://stripe.com',
      sourceRef: 'scrape-1',
    });
    const e2 = await upsertEntityNode(org.principal, {
      entityType: 'enterprise_account',
      name: 'Stripe',
      domainOrAlias: 'www.stripe.com/pricing',
      sourceRef: 'scrape-2',
    });
    assert.equal(e1.deduplicated, false);
    assert.equal(e2.deduplicated, true);
    assert.equal(e1.entity.id, e2.entity.id);
    assert.equal(e2.entity.snapshots.length, 2);
  });
});

test('Evidence provenance ledger & integrity audit catches stale, unsupported, duplicates & cycles', async () => {
  await withIsolatedStore(async () => {
    const org = await registerUserAndOrg({
      email: 'audit@ev.test',
      password: 'EvidencePass#2026',
      displayName: 'Evidence Auditor',
      orgName: 'Evidence Trust Co',
    });

    const ev1 = await recordEvidence(org.principal, {
      claim: 'Target posted 12 RevOps jobs',
      classification: 'verified_fact',
      documentRef: 'Careers Page',
      excerpt: '12 open Revenue Operations roles',
      sourceType: 'live_web',
      sourceUrl: 'https://target.example/careers',
      sourceReliability: 92,
      extractionMethod: 'scraper',
    });
    // Recording identical content increments version rather than erasing prior
    const ev1v2 = await recordEvidence(org.principal, {
      claim: 'Target posted 12 RevOps jobs',
      classification: 'verified_fact',
      documentRef: 'Careers Page',
      excerpt: '12 open Revenue Operations roles',
      sourceType: 'live_web',
      sourceUrl: 'https://target.example/careers',
      sourceReliability: 92,
      extractionMethod: 'scraper',
    });
    assert.equal(ev1.evidenceVersion, 1);
    assert.equal(ev1v2.evidenceVersion, 2);

    const listed = await listEvidenceForPrincipal(org.principal);
    assert.equal(listed.audit.duplicateGroups.length, 1);

    // Pure integrity audit check on unsupported inference + stale + contradiction + cycle
    const oldTs = new Date(Date.now() - 105 * 86_400_000).toISOString();
    const audit = auditEvidenceIntegrity([
      {
        id: 'EV-A',
        orgId: org.principal.orgId,
        claim: 'Uncited forecast',
        classification: 'forecast',
        documentRef: 'Guess',
        excerpt: 'Will triple revenue',
        sourceType: 'user_input',
        sourceReliability: 40,
        extractionMethod: 'manual',
        evidenceVersion: 1,
        retrievedAt: oldTs,
        citedEvidenceIds: [],
        contradictsEvidenceIds: ['EV-B'],
        contentHash: 'h_a',
      },
      {
        id: 'EV-B',
        orgId: org.principal.orgId,
        claim: 'Cycle node B',
        classification: 'model_inference',
        documentRef: 'Note B',
        excerpt: 'Cites C',
        sourceType: 'user_input',
        sourceReliability: 60,
        extractionMethod: 'manual',
        evidenceVersion: 1,
        retrievedAt: new Date().toISOString(),
        citedEvidenceIds: ['EV-C'],
        contradictsEvidenceIds: [],
        contentHash: 'h_b',
      },
      {
        id: 'EV-C',
        orgId: org.principal.orgId,
        claim: 'Cycle node C',
        classification: 'model_inference',
        documentRef: 'Note C',
        excerpt: 'Cites B',
        sourceType: 'user_input',
        sourceReliability: 60,
        extractionMethod: 'manual',
        evidenceVersion: 1,
        retrievedAt: new Date().toISOString(),
        citedEvidenceIds: ['EV-B'],
        contradictsEvidenceIds: [],
        contentHash: 'h_c',
      },
    ]);

    assert.ok(audit.staleIds.includes('EV-A'));
    assert.ok(audit.unsupportedIds.includes('EV-A'));
    assert.equal(audit.contradictionPairs.length, 1);
    assert.equal(audit.circularCitationChains.length, 1);
  });
});

test('Account Digital Twin persistence across cache reload, stakeholder gating, meeting notes & Loop E outcome', async () => {
  await withIsolatedStore(async () => {
    const org = await registerUserAndOrg({
      email: 'vp@twin.test',
      password: 'TwinPassword#2026',
      displayName: 'VP Sales',
      orgName: 'Digital Twin Corp',
    });

    const staleDate = new Date(Date.now() - 98 * 86_400_000).toISOString();
    const created = await createOrUpsertAccountTwin(org.principal, {
      companyName: 'Vortex Cloud Systems',
      domain: 'vortexcloud.io',
      industry: 'Cloud Observability',
      annualContractTargetUsd: 195000,
      lastRefreshedAt: staleDate,
      buyingSignals: [
        {
          category: 'hiring',
          signalText: 'Hiring 10 FinOps and Billing Infrastructure Engineers in London.',
          sourceRef: 'Vortex Careers',
          confidence: 89,
          observedAt: staleDate,
        },
        {
          category: 'expansion',
          signalText: 'Unconfirmed rumor on anonymous forum about CFO leaving.',
          sourceRef: 'Anonymous Forum',
          confidence: 80,
        },
      ],
      stakeholders: [
        {
          name: 'Elena Rostova',
          title: 'VP Engineering',
          role: 'champion',
          verificationStatus: 'verified', // No sourceRef -> MUST demote to inferred!
        },
      ],
      painHypotheses: [
        { hypothesis: 'High cloud spend telemetry latency delays FinOps chargebacks.' },
      ],
    });

    assert.equal(created.account.buyingSignals.length, 1);
    assert.equal(created.rejectedSignals.length, 1);
    assert.equal(created.account.stakeholders[0].verificationStatus, 'inferred');
    assert.equal(created.account.staleness.isStale, true);
    assert.equal(created.account.painHypotheses[0].flaggedUnsupported, true);

    // Verify real disk persistence by clearing in-memory store cache and reloading
    resetPlatformStoreCacheForTests();
    const reloaded = await getAccountById(org.principal, created.account.id);
    assert.ok(reloaded);
    assert.equal(reloaded.companyName, 'Vortex Cloud Systems');

    // Promote stakeholder to verified with real provenance
    const promoted = await addOrVerifyStakeholder(org.principal, created.account.id, {
      id: created.account.stakeholders[0].id,
      name: 'Elena Rostova',
      title: 'VP Engineering',
      role: 'champion',
      verificationStatus: 'verified',
      sourceRef: 'Discovery Call Transcript 2026-12-01',
    });
    assert.equal(promoted.stakeholder.verificationStatus, 'verified');
    assert.equal(promoted.stakeholder.evidenceIds.length, 1);

    // Update Business Case & persist
    const updatedBc = await updateAccountBusinessCase(org.principal, created.account.id, {
      currentOperatingCostUsd: { value: 840000, basis: 'measured' },
      monthlyProcessVolume: { value: 14000, basis: 'measured' },
      implementationCostUsd: { value: 195000, basis: 'measured' },
      productivityImprovementPct: { value: 26, basis: 'hypothesis' },
      rampMonths: { value: 3, basis: 'hypothesis' },
      baselinePerformance: { value: 55, basis: 'hypothesis' },
    });
    assert.equal(updatedBc.businessCaseModel.epistemicAudit.measuredCount, 3);
    assert.equal(updatedBc.businessCaseModel.epistemicAudit.hypothesisCount, 3);

    // Ingest meeting notes refreshes staleness and captures objections + episodic memory
    const ingested = await ingestMeetingNotes(org.principal, created.account.id, {
      attendees: ['Elena Rostova'],
      rawNotes:
        'Elena confirmed current spend is $840,000 per year across 14,000 monthly jobs. Security blocker concern on SOC-2 audit logs. Next step: send architecture pack by Thursday.',
    });
    assert.equal(ingested.account.staleness.isStale, false);
    assert.ok(ingested.note.extractedMeasuredInputs.length >= 1);
    assert.ok(ingested.note.extractedObjections.length >= 1);

    // Refresh signals adds longitudinal snapshot
    const refreshed = await refreshAccountSignals(org.principal, created.account.id, {
      buyingSignals: [
        {
          category: 'security_compliance',
          signalText: 'Published enterprise SOC-2 Type II compliance roadmap for Q1.',
          sourceRef: 'Vortex Trust Center',
          confidence: 90,
        },
      ],
    });
    assert.equal(refreshed.account.scrapingRuns.length, 2);

    // Record Deal Outcome into Loop E + Organisational Memory
    const dealOut = await recordAccountDealOutcome(org.principal, created.account.id, {
      status: 'won',
      actualAcvUsd: 195000,
      expectedOutcome: 'Close annual enterprise platform agreement',
      actualOutcome: 'Signed 12-month $195K contract following CFO conservative business case sign-off',
      winLossLesson: 'Measured cost baseline + conservative payback under 14 months accelerated CFO approval.',
    });
    assert.equal(dealOut.account.stage, 'Closed Won');
    const outcomes = await listOutcomesForOrg(org.principal);
    assert.ok(outcomes.outcomes.some((o) => o.id === dealOut.outcome.id));

    // Verify store health metadata
    const state = await loadPlatformState();
    assert.equal(state.schemaVersion, '0002_ascension_v3_normalized');
    assert.equal(getStorageMode(), 'sqlite-local-dev');
  });
});

test('Deterministic Business Case Calculator exact math & claim/signal/pain guardrails', () => {
  const model = calculateDeterministicBusinessCase({
    baselinePerformance: { value: 50, basis: 'measured' },
    currentOperatingCostUsd: { value: 1_000_000, basis: 'measured' },
    monthlyProcessVolume: { value: 20_000, basis: 'measured' },
    productivityImprovementPct: { value: 24, basis: 'measured' },
    implementationCostUsd: { value: 180_000, basis: 'measured' },
    rampMonths: { value: 0, basis: 'measured' },
  });

  // Base steady benefit = $240,000/yr ($20,000/mo), ramp=0 -> exact payback = 180,000 / 20,000 = 9.0 months
  assert.equal(model.scenarios.base.steadyStateAnnualBenefitUsd, 240000);
  assert.equal(model.scenarios.base.year1GrossBenefitUsd, 240000);
  assert.equal(model.scenarios.base.year1NetValueUsd, 60000);
  assert.equal(model.scenarios.base.paybackMonths, 9.0);
  assert.equal(model.scenarios.base.threeYearNetValueUsd, 540000);
  assert.equal(model.epistemicAudit.measuredCount, 6);
  assert.equal(model.epistemicAudit.confidenceGrade, 'customer_measured');
  assert.equal(model.epistemicAudit.guaranteedRoiClaimed, false);

  // Conservative < Base < Upside ordering
  assert.ok(model.scenarios.conservative.threeYearNpvUsd < model.scenarios.base.threeYearNpvUsd);
  assert.ok(model.scenarios.base.threeYearNpvUsd < model.scenarios.upside.threeYearNpvUsd);

  // Claim auditor rejects uncited stats and guarantees, accepts grounded claims
  const bad = auditAccountClaim('Guaranteed $5M savings with zero churn [EV-999]', ['EV-1']);
  assert.equal(bad.accepted, false);
  const good = auditAccountClaim('Observed 12 open RevOps roles [EV-1]', ['EV-1']);
  assert.equal(good.accepted, true);

  // Signal filter + pain hypothesis flagger sanity
  const filtered = filterBuyingSignals([
    { signalText: 'Office picnic photo contest announced.', sourceRef: 'Blog', confidence: 90 },
    { signalText: 'Launched multi-region enterprise billing tier.', sourceRef: 'Press Release', confidence: 88 },
  ]);
  assert.equal(filtered.acceptedSignals.length, 1);
  assert.equal(filtered.rejectedSignals.length, 1);

  const pains = flagUnsupportedPainHypotheses([{ hypothesis: 'High churn in SMB segment.' }], []);
  assert.equal(pains[0].flaggedUnsupported, true);

  // Staleness detector boundary (>90d vs <=90d)
  const now = Date.now();
  const fresh = assessAccountStaleness({ lastRefreshedAt: new Date(now - 20 * 86_400_000).toISOString(), buyingSignals: [] }, now);
  const aging = assessAccountStaleness({ lastRefreshedAt: new Date(now - 60 * 86_400_000).toISOString(), buyingSignals: [] }, now);
  const stale = assessAccountStaleness({ lastRefreshedAt: new Date(now - 91 * 86_400_000).toISOString(), buyingSignals: [] }, now);
  assert.equal(fresh.freshnessStatus, 'fresh');
  assert.equal(aging.freshnessStatus, 'aging');
  assert.equal(stale.freshnessStatus, 'stale');
  assert.equal(stale.isStale, true);
});
