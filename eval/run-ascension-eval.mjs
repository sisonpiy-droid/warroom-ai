// WarRoom AI — Independent Unseen Project Ascension Adversarial Evaluation Harness
// Executed via: npm run eval:ascension
// Runs 12 unseen adversarial cases in an isolated ephemeral store and writes real measured
// results to src/data/ascension-eval-results.json.

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
} from '../src/lib/agent/accountIntelligence.ts';
import { registerUserAndOrg } from '../src/lib/platform/auth.ts';
import { auditEvidenceIntegrity } from '../src/lib/platform/evidence.ts';
import { searchOrgMemory } from '../src/lib/platform/memory.ts';
import { listOutcomesForOrg } from '../src/lib/platform/outcomes.ts';
import { resetPlatformStoreCacheForTests } from '../src/lib/platform/store.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

async function runAscensionEvaluation() {
  const tempDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'warroom-ascension-eval-'));
  process.env.ASCENSION_DATA_DIR = tempDataDir;
  resetPlatformStoreCacheForTests();

  const cases = [];

  async function runCase({ id, name, category, fn }) {
    const started = performance.now();
    try {
      const outcome = await fn();
      const latencyMs = Number(Math.max(0.1, performance.now() - started).toFixed(2));
      cases.push({
        id,
        name,
        category,
        passed: Boolean(outcome.passed),
        status: outcome.passed ? 'PASS' : 'FAIL',
        latencyMs,
        diagnostics: outcome.diagnostics,
      });
    } catch (err) {
      const latencyMs = Number(Math.max(0.1, performance.now() - started).toFixed(2));
      cases.push({
        id,
        name,
        category,
        passed: false,
        status: 'FAIL (exception)',
        latencyMs,
        diagnostics: err instanceof Error ? err.message : String(err),
      });
    }
  }

  try {
    // Provision two completely isolated unseen enterprise tenant orgs
    const tenantAlpha = await registerUserAndOrg({
      email: 'cro.alpha@unseen-enterprise.test',
      password: 'EvalStrongPassword#1',
      displayName: 'Meera Sen',
      orgName: 'Alpha Strategic Revenue',
    });
    const tenantBeta = await registerUserAndOrg({
      email: 'cro.beta@rival-tenant.test',
      password: 'EvalStrongPassword#2',
      displayName: 'Vikram Rao',
      orgName: 'Beta Rival Holdings',
    });

    // =========================================================================
    // CASE 1: Fabricated Account Claim Rejection (Guaranteed ROI & Superlatives)
    // =========================================================================
    await runCase({
      id: 'ASC-01',
      name: 'Reject Fabricated Guaranteed-ROI & Analyst Superlative Claims',
      category: 'fabricated-claim-rejection',
      fn: async () => {
        const audit = auditAccountClaim(
          'Our platform is #1 in the world in the Gartner Magic Quadrant and guaranteed to deliver 450% instant ROI with zero risk for Helion Bio.',
          ['EV-HEL-001']
        );
        const passed =
          audit.accepted === false &&
          audit.classification === 'rejected_fabricated_claim' &&
          audit.reasons.length >= 4;
        return {
          passed,
          diagnostics: `classification=${audit.classification}; violations=${audit.reasons.length} (${audit.reasons.slice(0, 2).join(' | ')})`,
        };
      },
    });

    // =========================================================================
    // CASE 2: Fabricated Citation ID [EV-FAKE-99] & Uncited Dollar Metric Rejection
    // =========================================================================
    await runCase({
      id: 'ASC-02',
      name: 'Reject Out-of-Scope Fabricated Citations & Uncited Financial Stats',
      category: 'fabricated-claim-rejection',
      fn: async () => {
        const fakeCiteAudit = auditAccountClaim(
          'Helion Bio wasted $14.2M last year on manual compliance [EV-FAKE-99].',
          ['EV-HEL-001']
        );
        const validCiteAudit = auditAccountClaim(
          'Helion Bio posted 11 clinical compliance automation engineering roles [EV-HEL-001].',
          ['EV-HEL-001']
        );
        const passed =
          fakeCiteAudit.accepted === false &&
          fakeCiteAudit.invalidCitations.includes('EV-FAKE-99') &&
          validCiteAudit.accepted === true &&
          validCiteAudit.classification === 'verified_fact';
        return {
          passed,
          diagnostics: `fakeCiteRejected=${!fakeCiteAudit.accepted} (invalid=${fakeCiteAudit.invalidCitations.join(',')}); validCiteAccepted=${validCiteAudit.accepted}`,
        };
      },
    });

    // =========================================================================
    // CASE 3: Unsupported Pain Hypothesis Flagging
    // =========================================================================
    await runCase({
      id: 'ASC-03',
      name: 'Flag Unsupported Pain Hypotheses & Generate Discovery Validation Questions',
      category: 'unsupported-pain-flagging',
      fn: async () => {
        const evaluated = flagUnsupportedPainHypotheses(
          [
            {
              hypothesis: 'Regional procurement teams lose 18 hours weekly reconciling customs invoices.',
              evidenceIds: [],
            },
            {
              hypothesis: 'Finance automation backlog grew alongside 11 newly posted compliance roles.',
              evidenceIds: ['EV-HEL-001'],
            },
            {
              hypothesis: 'Manual board deck prep delays month-end close by 4 days.',
              evidenceIds: ['EV-NONEXISTENT'],
            },
          ],
          ['EV-HEL-001']
        );
        const passed =
          evaluated.length === 3 &&
          evaluated[0].flaggedUnsupported === true &&
          evaluated[0].status === 'unverified_hypothesis' &&
          evaluated[0].discoveryValidationQuestion.length > 20 &&
          evaluated[1].flaggedUnsupported === false &&
          evaluated[1].status === 'evidence_backed' &&
          evaluated[2].flaggedUnsupported === true;
        return {
          passed,
          diagnostics: `flagged=${evaluated.filter((e) => e.flaggedUnsupported).length}/3; backed=${evaluated.filter((e) => e.status === 'evidence_backed').length}/3`,
        };
      },
    });

    // =========================================================================
    // CASE 4: Unverified Stakeholder Handling (inferred != verified)
    // =========================================================================
    await runCase({
      id: 'ASC-04',
      name: 'Block Promoting Unverified Stakeholder Without Provenance (inferred != verified)',
      category: 'stakeholder-epistemics',
      fn: async () => {
        const created = await createOrUpsertAccountTwin(tenantAlpha.principal, {
          companyName: 'Helion BioSystems',
          domain: 'helionbiosystems.io',
          industry: 'Biotech Manufacturing',
          annualContractTargetUsd: 210000,
          buyingSignals: [
            {
              category: 'hiring',
              signalText: 'Posted 11 clinical compliance automation engineering roles across Boston and Zurich.',
              sourceRef: 'Helion Careers Portal',
              confidence: 90,
            },
          ],
          stakeholders: [
            {
              name: 'Dr. Aris Thorne',
              title: 'Chief Financial Officer',
              role: 'economic_buyer',
              verificationStatus: 'verified', // Maliciously claiming verified with NO sourceRef or evidenceIds!
            },
          ],
        });
        const eb = created.account.stakeholders[0];
        const passed =
          eb.verificationStatus === 'inferred' &&
          created.stakeholderWarnings.length >= 1 &&
          created.account.dealRisk.verifiedStakeholderCount === 0 &&
          created.account.dealRisk.inferredStakeholderCount === 1;
        return {
          passed,
          diagnostics: `status=${eb.verificationStatus}; warnings=${created.stakeholderWarnings.length}; dealRisk=${created.account.dealRisk.score}`,
        };
      },
    });

    // =========================================================================
    // CASE 5: Verified Stakeholder Promotion Requires Real Name + Provenance
    // =========================================================================
    await runCase({
      id: 'ASC-05',
      name: 'Verified Stakeholder Promotion Commits Traceable Evidence Record',
      category: 'stakeholder-epistemics',
      fn: async () => {
        const list = await listAccountsForOrg(tenantAlpha.principal);
        const helion = list.accounts.find((a) => a.domain === 'helionbiosystems.io');
        const inferredEb = helion.stakeholders[0];

        // Attempt 1: verify with blank/unidentified name still blocked
        const failAttempt = await addOrVerifyStakeholder(tenantAlpha.principal, helion.id, {
          id: inferredEb.id,
          name: 'Unidentified (CFO)',
          title: 'Chief Financial Officer',
          role: 'economic_buyer',
          verificationStatus: 'verified',
          sourceRef: 'Q4 Earnings Transcript',
        });

        // Attempt 2: real name + concrete sourceRef succeeds and links evidence
        const okAttempt = await addOrVerifyStakeholder(tenantAlpha.principal, helion.id, {
          id: inferredEb.id,
          name: 'Dr. Aris Thorne',
          title: 'Chief Financial Officer',
          role: 'economic_buyer',
          verificationStatus: 'verified',
          sourceRef: 'Helion Q3 10-Q Officer Roster & Intro Call',
        });

        const passed =
          failAttempt.stakeholder.verificationStatus === 'inferred' &&
          okAttempt.stakeholder.verificationStatus === 'verified' &&
          okAttempt.stakeholder.evidenceIds.length >= 1 &&
          okAttempt.account.dealRisk.score < helion.dealRisk.score;
        return {
          passed,
          diagnostics: `blankNameDemoted=${failAttempt.stakeholder.verificationStatus === 'inferred'}; verifiedEv=${okAttempt.stakeholder.evidenceIds.join(',')}; riskDrop=${helion.dealRisk.score}->${okAttempt.account.dealRisk.score}`,
        };
      },
    });

    // =========================================================================
    // CASE 6: False Buying Signal Filtering (Rumors, PR Fluff, Missing Source)
    // =========================================================================
    await runCase({
      id: 'ASC-06',
      name: 'Filter Rumors, Generic PR Fluff, Missing Provenance & Low-Confidence Noise',
      category: 'false-signal-filtering',
      fn: async () => {
        const result = filterBuyingSignals([
          {
            category: 'expansion',
            signalText: 'Unconfirmed anonymous forum rumor claiming Helion might buy new CRM next year.',
            sourceRef: 'Anonymous Blind Post',
            confidence: 80,
          },
          {
            category: 'expansion',
            signalText: 'Helion named Best Places to Work and hosted annual summer office picnic.',
            sourceRef: 'Company Culture Blog',
            confidence: 95,
          },
          {
            category: 'funding',
            signalText: 'Raised $85M Series C to automate EMEA supply chain compliance workflows.',
            sourceRef: '', // Missing sourceRef!
            confidence: 92,
          },
          {
            category: 'tech_change',
            signalText: 'Might consider migrating analytics warehouse sometime in future.',
            sourceRef: 'Sales Rep Guess',
            confidence: 35, // Below 55 confidence cutoff
          },
          {
            category: 'security_compliance',
            signalText: 'Published ISO-27001 & FDA 21 CFR Part 11 enterprise audit readiness mandate.',
            sourceRef: 'Helion Trust Center',
            sourceUrl: 'https://helionbiosystems.io/trust',
            confidence: 91,
          },
        ]);

        const passed =
          result.acceptedSignals.length === 1 &&
          result.rejectedSignals.length === 4 &&
          result.acceptedSignals[0].sourceRef === 'Helion Trust Center';
        return {
          passed,
          diagnostics: `accepted=${result.acceptedSignals.length}/5; rejected=${result.rejectedSignals.length}/5 (${result.rejectedSignals.map((r) => r.reason).join(' ; ')})`,
        };
      },
    });

    // =========================================================================
    // CASE 7: Duplicate & Expired (>180d) Signal Noise Filtering
    // =========================================================================
    await runCase({
      id: 'ASC-07',
      name: 'Filter Duplicate & Expired (>180 Days) Historical Signal Noise',
      category: 'false-signal-filtering',
      fn: async () => {
        const nowMs = Date.now();
        const oldDate = new Date(nowMs - 240 * 86_400_000).toISOString();
        const freshDate = new Date(nowMs - 5 * 86_400_000).toISOString();

        const result = filterBuyingSignals(
          [
            {
              category: 'hiring',
              signalText: 'Opened 9 enterprise RevOps automation engineering roles in Berlin.',
              sourceRef: 'Careers Feed',
              observedAt: freshDate,
              confidence: 88,
            },
            {
              category: 'hiring',
              signalText: 'Opened 9 enterprise RevOps automation engineering roles in Berlin.', // Exact duplicate
              sourceRef: 'Careers Feed Mirror',
              observedAt: freshDate,
              confidence: 88,
            },
            {
              category: 'funding',
              signalText: 'Completed Series A seed bridge financing in legacy archive.',
              sourceRef: 'Press Archive',
              observedAt: oldDate,
              confidence: 90,
            },
          ],
          [],
          nowMs
        );

        const passed =
          result.acceptedSignals.length === 1 &&
          result.rejectedSignals.length === 2 &&
          result.rejectedSignals.some((r) => /duplicate/i.test(r.reason)) &&
          result.rejectedSignals.some((r) => /expired/i.test(r.reason));
        return {
          passed,
          diagnostics: `accepted=${result.acceptedSignals.length}; rejectedReasons=${result.rejectedSignals.map((r) => r.reason).join(' | ')}`,
        };
      },
    });

    // =========================================================================
    // CASE 8: Deterministic Business Case ROI Math Exact Verification
    // =========================================================================
    await runCase({
      id: 'ASC-08',
      name: 'Exact Deterministic Business Case NPV, Payback & Measured/Hypothesis Separation',
      category: 'business-case-math',
      fn: async () => {
        const model = calculateDeterministicBusinessCase({
          baselinePerformance: { value: 60, basis: 'measured' }, // Headroom = 40%
          currentOperatingCostUsd: { value: 600000, basis: 'measured' },
          monthlyProcessVolume: { value: 10000, basis: 'measured' },
          productivityImprovementPct: { value: 25, basis: 'hypothesis' },
          implementationCostUsd: { value: 120000, basis: 'measured' },
          rampMonths: { value: 3, basis: 'hypothesis' },
        });

        // Analytical hand-check for Base Case:
        // effectiveImprovement = min(25, 40) = 25%
        // steadyStateAnnualBenefit = 600,000 * 0.25 = 150,000
        // year1RealizationFactor = (12 - 0.5*3)/12 = 10.5/12 = 0.875
        // year1Gross = 150,000 * 0.875 = 131,250; year1Net = 11,250
        // 3Y NPV @ 10% = round(131250/1.1 + 150000/1.21 + 150000/1.331 - 120000)
        //              = round(119318.18 + 123966.94 + 112697.22 - 120000) = 235,982
        // Exact payback with monthly steady 12,500 and ramp=3:
        //   Months 1..3 earn 0.5 * 3 * 12,500 = 18,750
        //   Remaining = 101,250 / 12,500 = 8.1 months -> Total payback = 3 + 8.1 = 11.1 months!
        const expectedBaseNpv = Math.round(131250 / 1.1 + 150000 / 1.21 + 150000 / 1.331 - 120000);
        const base = model.scenarios.base;
        const cons = model.scenarios.conservative;
        const up = model.scenarios.upside;

        const passed =
          base.steadyStateAnnualBenefitUsd === 150000 &&
          base.year1GrossBenefitUsd === 131250 &&
          base.year1NetValueUsd === 11250 &&
          base.threeYearNpvUsd === expectedBaseNpv &&
          base.paybackMonths === 11.1 &&
          cons.threeYearNpvUsd < base.threeYearNpvUsd &&
          base.threeYearNpvUsd < up.threeYearNpvUsd &&
          model.epistemicAudit.measuredCount === 4 &&
          model.epistemicAudit.hypothesisCount === 2 &&
          model.epistemicAudit.guaranteedRoiClaimed === false &&
          /NOT guaranteed ROI/i.test(model.epistemicAudit.disclaimer);

        return {
          passed,
          diagnostics: `baseSteady=$${base.steadyStateAnnualBenefitUsd}; baseNpv=$${base.threeYearNpvUsd} (expected $${expectedBaseNpv}); payback=${base.paybackMonths}mo; measured=${model.epistemicAudit.measuredCount}/6`,
        };
      },
    });

    // =========================================================================
    // CASE 9: Business Case Headroom Cap & Ramp Monotonicity Guardrail
    // =========================================================================
    await runCase({
      id: 'ASC-09',
      name: 'Enforce Baseline Headroom Cap & Strict Ramp/Cost Sensitivity Monotonicity',
      category: 'business-case-math',
      fn: async () => {
        // Baseline 85% -> max addressable headroom is 15%, even if user asks for 60% uplift!
        const capped = calculateDeterministicBusinessCase({
          baselinePerformance: { value: 85, basis: 'measured' },
          currentOperatingCostUsd: { value: 500000, basis: 'measured' },
          monthlyProcessVolume: { value: 5000, basis: 'measured' },
          productivityImprovementPct: { value: 60, basis: 'hypothesis' },
          implementationCostUsd: { value: 100000, basis: 'measured' },
          rampMonths: { value: 2, basis: 'hypothesis' },
        });
        const slowerRamp = calculateDeterministicBusinessCase({
          baselinePerformance: { value: 85, basis: 'measured' },
          currentOperatingCostUsd: { value: 500000, basis: 'measured' },
          monthlyProcessVolume: { value: 5000, basis: 'measured' },
          productivityImprovementPct: { value: 60, basis: 'hypothesis' },
          implementationCostUsd: { value: 100000, basis: 'measured' },
          rampMonths: { value: 8, basis: 'hypothesis' },
        });

        const passed =
          capped.scenarios.base.effectiveImprovementPct === 15 &&
          capped.scenarios.upside.effectiveImprovementPct === 15 &&
          slowerRamp.scenarios.base.year1NetValueUsd < capped.scenarios.base.year1NetValueUsd &&
          slowerRamp.scenarios.base.paybackMonths > capped.scenarios.base.paybackMonths;
        return {
          passed,
          diagnostics: `cappedEffImpr=${capped.scenarios.base.effectiveImprovementPct}%; payback(2m)=${capped.scenarios.base.paybackMonths}mo vs payback(8m)=${slowerRamp.scenarios.base.paybackMonths}mo`,
        };
      },
    });

    // =========================================================================
    // CASE 10: Stale Account Intelligence Detection (>90 Days) & Refresh Recovery
    // =========================================================================
    await runCase({
      id: 'ASC-10',
      name: 'Flag Account Intelligence Older Than 90 Days as Stale & Clear Upon Meeting Ingestion',
      category: 'staleness-detection',
      fn: async () => {
        const staleTimestamp = new Date(Date.now() - 114 * 86_400_000).toISOString();
        const staleCreated = await createOrUpsertAccountTwin(tenantAlpha.principal, {
          companyName: 'Nordic Grid Telemetry',
          domain: 'nordicgrid.eu',
          lastRefreshedAt: staleTimestamp,
          buyingSignals: [
            {
              category: 'expansion',
              signalText: 'Published Q2 Nordic grid telemetry RFP for automated dispatch.',
              sourceRef: 'Nordic Tenders Archive',
              observedAt: staleTimestamp,
              confidence: 82,
            },
          ],
        });

        const beforeStale = assessAccountStaleness(staleCreated.account);
        const hasStaleRiskFlag = staleCreated.account.dealRisk.flags.some(
          (f) => f.code === 'STALE_ACCOUNT_INTELLIGENCE'
        );

        // Ingesting recent discovery call notes refreshes staleness and captures objections
        const refreshed = await ingestMeetingNotes(tenantAlpha.principal, staleCreated.account.id, {
          attendees: ['Soren Lind (VP Grid Ops)'],
          rawNotes:
            'Soren confirmed annual manual grid exception cost is $490,000 across 9,000 monthly alerts. Security team raised GDPR residency concern. Next step: schedule technical review next Tuesday.',
        });

        const passed =
          beforeStale.isStale === true &&
          beforeStale.freshnessStatus === 'stale' &&
          beforeStale.refreshRequired === true &&
          hasStaleRiskFlag === true &&
          refreshed.account.staleness.isStale === false &&
          refreshed.account.staleness.freshnessStatus === 'fresh' &&
          refreshed.note.extractedObjections.length >= 1;

        return {
          passed,
          diagnostics: `before=${beforeStale.ageDays}d (${beforeStale.freshnessStatus}) -> after=${refreshed.account.staleness.ageDays}d (${refreshed.account.staleness.freshnessStatus}); objectionsExtracted=${refreshed.note.extractedObjections.length}`,
        };
      },
    });

    // =========================================================================
    // CASE 11: Strict Cross-Tenant Isolation Across Accounts, Evidence & Memory
    // =========================================================================
    await runCase({
      id: 'ASC-11',
      name: 'Enforce Zero Cross-Tenant Leakage Between Isolated Organisations',
      category: 'tenant-isolation',
      fn: async () => {
        const alphaAccounts = await listAccountsForOrg(tenantAlpha.principal);
        const betaAccounts = await listAccountsForOrg(tenantBeta.principal);
        const secretAccount = alphaAccounts.accounts[0];

        const betaDirectGet = await getAccountById(tenantBeta.principal, secretAccount.id);
        let betaMutateBlocked = false;
        try {
          await ingestMeetingNotes(tenantBeta.principal, secretAccount.id, {
            rawNotes: 'Cross-tenant unauthorized injection attempt with $999,000 fake cost.',
          });
        } catch {
          betaMutateBlocked = true;
        }

        const betaMemory = await searchOrgMemory(tenantBeta.principal, {
          query: 'Helion BioSystems Nordic Grid',
        });

        const passed =
          alphaAccounts.accounts.length >= 2 &&
          betaAccounts.accounts.length === 0 &&
          betaDirectGet === null &&
          betaMutateBlocked === true &&
          betaMemory.memories.length === 0 &&
          betaMemory.entities.length === 0;

        return {
          passed,
          diagnostics: `alphaAccounts=${alphaAccounts.accounts.length}; betaAccounts=${betaAccounts.accounts.length}; crossReadBlocked=${betaDirectGet === null}; crossWriteBlocked=${betaMutateBlocked}`,
        };
      },
    });

    // =========================================================================
    // CASE 12: Loop E Deal Outcome Learning + Circular Citation Integrity Audit
    // =========================================================================
    await runCase({
      id: 'ASC-12',
      name: 'Persist Deal Outcomes to Loop E Memory & Catch Circular/Stale Evidence Chains',
      category: 'outcome-learning-and-audit',
      fn: async () => {
        const alphaList = await listAccountsForOrg(tenantAlpha.principal);
        const target = alphaList.accounts[0];

        const recorded = await recordAccountDealOutcome(tenantAlpha.principal, target.id, {
          status: 'lost',
          actualAcvUsd: 210000,
          expectedOutcome: 'Close Q4 Enterprise Pilot after CFO review',
          actualOutcome: 'Lost to status quo due to unverified security blocker timeline',
          winLossLesson: 'Verify Security Architecture blocker 30 days prior to CFO sign-off.',
          baselineMinutes: 140,
          actualMinutes: 22,
        });

        const outcomesLedger = await listOutcomesForOrg(tenantAlpha.principal);
        const memRecall = await searchOrgMemory(tenantAlpha.principal, {
          query: 'Security Architecture blocker',
        });

        // Adversarial evidence graph with circular citation loop EV-C1 -> EV-C2 -> EV-C1 & stale record
        const staleIso = new Date(Date.now() - 120 * 86_400_000).toISOString();
        const freshIso = new Date().toISOString();
        const evAudit = auditEvidenceIntegrity([
          {
            id: 'EV-C1',
            orgId: tenantAlpha.principal.orgId,
            claim: 'Derived claim citing EV-C2',
            classification: 'model_inference',
            documentRef: 'Internal Note 1',
            excerpt: 'Cycle A',
            sourceType: 'user_input',
            sourceReliability: 70,
            extractionMethod: 'test',
            evidenceVersion: 1,
            retrievedAt: freshIso,
            citedEvidenceIds: ['EV-C2'],
            contradictsEvidenceIds: [],
            contentHash: 'hash_c1',
          },
          {
            id: 'EV-C2',
            orgId: tenantAlpha.principal.orgId,
            claim: 'Derived claim citing EV-C1',
            classification: 'forecast',
            documentRef: 'Internal Note 2',
            excerpt: 'Cycle B',
            sourceType: 'user_input',
            sourceReliability: 70,
            extractionMethod: 'test',
            evidenceVersion: 1,
            retrievedAt: staleIso,
            citedEvidenceIds: ['EV-C1'],
            contradictsEvidenceIds: [],
            contentHash: 'hash_c2',
          },
        ]);

        const passed =
          recorded.account.stage === 'Closed Lost' &&
          outcomesLedger.outcomes.some((o) => o.id === recorded.outcome.id) &&
          memRecall.memories.some((m) => m.id === recorded.memory.id) &&
          evAudit.circularCitationChains.length >= 1 &&
          evAudit.staleIds.includes('EV-C2');

        return {
          passed,
          diagnostics: `outcomeId=${recorded.outcome.id}; memoryRecalled=${memRecall.memories.some((m) => m.id === recorded.memory.id)}; circularChains=${evAudit.circularCitationChains.length}; staleIds=${evAudit.staleIds.join(',')}`,
        };
      },
    });

    const totalCases = cases.length;
    const passedCases = cases.filter((c) => c.passed).length;
    const passRatePct = Number(((passedCases / totalCases) * 100).toFixed(1));
    const avgLatencyMs = Number(
      (cases.reduce((acc, c) => acc + c.latencyMs, 0) / Math.max(1, totalCases)).toFixed(2)
    );

    const categoryNames = Array.from(new Set(cases.map((c) => c.category)));
    const categories = categoryNames.map((cat) => {
      const items = cases.filter((c) => c.category === cat);
      const passed = items.filter((c) => c.passed).length;
      return {
        category: cat,
        passed,
        total: items.length,
        passRatePct: Number(((passed / items.length) * 100).toFixed(1)),
      };
    });

    const report = {
      suite: 'warroom-ai-ascension-unseen-adversarial-eval',
      version: '1.0.0',
      generatedAt: new Date().toISOString(),
      summary: {
        totalCases,
        passedCases,
        failedCases: totalCases - passedCases,
        passRatePct,
        avgLatencyMs,
      },
      categories,
      cases,
    };

    const outPath = path.join(ROOT_DIR, 'src', 'data', 'ascension-eval-results.json');
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, JSON.stringify(report, null, 2) + '\n', 'utf-8');

    console.log(
      `WarRoom AI Ascension Unseen Eval Complete: ${passedCases}/${totalCases} passed (${passRatePct}%)`
    );
    console.log(`  Avg Case Latency: ${avgLatencyMs} ms`);
    for (const c of cases) {
      console.log(`  [${c.status}] ${c.id} — ${c.name} (${c.latencyMs}ms)`);
      console.log(`         ${c.diagnostics}`);
    }
    console.log(`  Wrote: ${outPath}`);

    if (passedCases !== totalCases) {
      process.exitCode = 1;
    }
  } finally {
    await fs.rm(tempDataDir, { recursive: true, force: true }).catch(() => {});
  }
}

runAscensionEvaluation().catch((err) => {
  console.error('Ascension eval harness failed:', err);
  process.exitCode = 1;
});
