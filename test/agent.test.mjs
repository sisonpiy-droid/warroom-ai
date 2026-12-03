import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDraftDiff,
  evaluateDraftWithCritic,
  extractCitationIds,
  resolveActiveCriticPolicy,
} from '../src/lib/agent/critic.ts';
import {
  clearAccountMemoryForTests,
  InputValidationError,
  runWarRoomPipeline,
  validateRunRequest,
} from '../src/lib/agent/engine.ts';
import { buildBatchHubSpotJson, buildBatchOutreachCsv } from '../src/lib/agent/exporter.ts';
import { STARTUP_PRESETS } from '../src/lib/agent/presets.ts';
import {
  extractHtmlSignals,
  normalizeUrlAndDomain,
  runScoutAgent,
} from '../src/lib/agent/tools.ts';
import { buildWebhookPayload, validateWebhookUrl } from '../src/lib/agent/webhook.ts';

const TEST_FIXTURES = [
  {
    companyName: 'FixturePay',
    companyUrl: 'https://fixturepay.example',
    sellerProduct: 'RevShield',
    sellerValueProp: 'Automated revenue assurance reducing reconciliation cycle times by 35% in 6 weeks.',
    targetPersona: 'VP of Engineering',
    dealSizeAcvUsd: 160000,
  },
  {
    companyName: 'FixtureCommerce',
    companyUrl: 'https://fixturecommerce.example',
    sellerProduct: 'VelocityOps',
    sellerValueProp: 'Real-time storefront latency telemetry cutting checkout drop-offs by 25% in 30 days.',
    targetPersona: 'VP of Growth',
    dealSizeAcvUsd: 140000,
  },
  {
    companyName: 'FixtureCloud',
    companyUrl: 'https://fixturecloud.example',
    sellerProduct: 'CloudGuard',
    sellerValueProp: 'Automated SOC-2 compliance drift guardrails reducing manual audit prep by 40%.',
    targetPersona: 'VP of Platform Security',
    dealSizeAcvUsd: 185000,
  },
  {
    companyName: 'FixtureRetail',
    companyUrl: 'https://fixtureretail.example',
    sellerProduct: 'SupplyGraph',
    sellerValueProp: 'Inventory forecasting orchestration cutting stockout events by 30% across regional hubs.',
    targetPersona: 'Chief Supply Chain Officer',
    dealSizeAcvUsd: 210000,
  },
];

test('STARTUP_PRESETS enforces Strict Empty-Workspace Data Policy (0 hardcoded fake companies)', () => {
  assert.equal(STARTUP_PRESETS.length, 0);
});

test('SSRF guard blocks loopback and private network URLs', async () => {
  const localCheck = normalizeUrlAndDomain('http://127.0.0.1:8080/admin', 'LocalCo');
  assert.equal(localCheck.isSafePublicUrl, false);

  const metaCheck = normalizeUrlAndDomain('http://169.254.169.254/latest/meta-data', 'CloudCo');
  assert.equal(metaCheck.isSafePublicUrl, false);

  const validated = validateRunRequest({
    companyName: 'InternalTestCo',
    companyUrl: 'http://127.0.0.1:3000',
    sellerProduct: 'WarRoom',
    sellerValueProp: 'Automated revenue research with deterministic critic guardrails.',
    skipWebFetch: false,
  });
  const scout = await runScoutAgent(validated);
  assert.equal(scout.liveFetch.status, 'blocked-ssrf');
  assert.ok(scout.evidence.length >= 5);
});

test('End-to-end bounded agentic loop converges V1 -> Final >= threshold', async () => {
  const preset = TEST_FIXTURES[0];
  const result = await runWarRoomPipeline({
    companyName: preset.companyName,
    companyUrl: preset.companyUrl,
    sellerProduct: preset.sellerProduct,
    sellerValueProp: preset.sellerValueProp,
    targetPersona: preset.targetPersona,
    criticThreshold: 85,
    maxRetries: 3,
    skipWebFetch: true,
  });

  assert.equal(result.mode, 'hybrid-deterministic');
  assert.equal(result.converged, true);
  assert.ok(result.totalIterations >= 2 && result.totalIterations <= 3);
  assert.ok(result.iterations[0].critique.totalScore < 85, 'V1 should fail critic before revision');
  assert.ok(result.finalCritique.totalScore >= 85, 'Final iteration must pass >= 85');
  assert.equal(result.finalCritique.bannedBuzzwordsFound.length, 0);
  assert.equal(result.finalCritique.invalidCitations.length, 0);
  assert.equal(result.finalCritique.ungroundedClaims.length, 0);
  assert.equal(result.strategist.personas.length, 3);
  assert.ok(result.iterations[result.iterations.length - 1].diffFromPrev !== null);
});

test('Strict threshold (>= 92) triggers full V1 -> V2 -> V3 3-iteration convergence', async () => {
  const preset = TEST_FIXTURES[1];
  const result = await runWarRoomPipeline({
    companyName: preset.companyName,
    companyUrl: preset.companyUrl,
    sellerProduct: preset.sellerProduct,
    sellerValueProp: preset.sellerValueProp,
    targetPersona: preset.targetPersona,
    criticThreshold: 92,
    maxRetries: 3,
    skipWebFetch: true,
  });

  assert.equal(result.totalIterations, 3);
  assert.equal(result.converged, true);
  assert.ok(result.scoreProgression[0] < result.scoreProgression[1]);
  assert.ok(result.scoreProgression[1] < result.scoreProgression[2]);
  assert.ok(result.finalCritique.totalScore >= 92);
});

test('Red-Team Critic catches hallucinated citations, unverified claims, and buzzwords', async () => {
  const result = await runWarRoomPipeline({
    companyName: 'Acme FinTech',
    companyUrl: 'https://acmefintech.example',
    sellerProduct: 'LedgerGuard',
    sellerValueProp: 'Automated reconciliation cutting close time by 35% in 6 weeks.',
    targetPersona: 'VP of Finance',
    criticThreshold: 85,
    maxRetries: 3,
    skipWebFetch: true,
    customDraftOverride: {
      subject: 'Revolutionary game-changer for Acme FinTech',
      coldEmailBody:
        'Hope this finds you well! LedgerGuard is #1 in the world and guaranteed 900% instant ROI [E99]. Just checking in — let me know your thoughts.',
      linkedinDm: 'Synergy! Touch base sometime about our cutting-edge platform.',
    },
  });

  const v1Critique = result.iterations[0].critique;
  assert.equal(v1Critique.passed, false);
  assert.ok(v1Critique.invalidCitations.includes('E99'));
  assert.ok(v1Critique.ungroundedClaims.length >= 2);
  assert.ok(v1Critique.bannedBuzzwordsFound.length >= 3);

  // Verify Writer healed every single violation by final iteration
  assert.equal(result.converged, true);
  assert.equal(result.finalCritique.invalidCitations.length, 0);
  assert.equal(result.finalCritique.ungroundedClaims.length, 0);
  assert.equal(result.finalCritique.bannedBuzzwordsFound.length, 0);
});

test('Bounded retry limit maxRetries=1 never exceeds 1 iteration', async () => {
  const result = await runWarRoomPipeline({
    companyName: 'BoundCheck Labs',
    companyUrl: 'https://boundcheck.example',
    sellerProduct: 'MetricPulse',
    sellerValueProp: 'Real-time funnel telemetry for SaaS growth teams.',
    criticThreshold: 90,
    maxRetries: 1,
    skipWebFetch: true,
  });

  assert.equal(result.totalIterations, 1);
  assert.equal(result.converged, false);
});

test('Malformed and empty inputs throw structured InputValidationError', async () => {
  await assert.rejects(
    async () =>
      runWarRoomPipeline({
        companyName: '',
        sellerProduct: '',
        sellerValueProp: 'short',
        skipWebFetch: true,
      }),
    (err) => {
      assert.ok(err instanceof InputValidationError);
      assert.ok(err.fieldErrors.length >= 3);
      return true;
    }
  );
});

test('Diff and citation extraction helpers return deterministic deltas', async () => {
  assert.deepEqual(extractCitationIds('Claim [E1] and [E4] repeated [E1]'), ['E1', 'E4']);

  const res = await runWarRoomPipeline({
    companyName: 'Vercel',
    companyUrl: 'https://vercel.com',
    sellerProduct: 'Linear Enterprise',
    sellerValueProp: 'Sub-50ms issue tracking reclaiming 6 hours per engineer per week.',
    criticThreshold: 85,
    maxRetries: 2,
    skipWebFetch: true,
  });
  const diff = computeDraftDiff(
    res.iterations[0].draft,
    res.iterations[1].draft,
    res.iterations[0].critique,
    res.iterations[1].critique
  );
  assert.ok(diff.summary.linesAdded > 0);
  assert.ok(diff.summary.linesRemoved > 0);
  assert.ok(diff.summary.buzzwordsRemoved > 0);

  // Re-evaluate final draft directly with evaluateDraftWithCritic for idempotence
  const recheck = evaluateDraftWithCritic(res.finalDraft, res.input, res.scout, res.strategist);
  assert.equal(recheck.totalScore, res.finalCritique.totalScore);
  assert.equal(recheck.passed, true);
});

test('Parallel 4-tool Scout fan-out runs all 4 tools with latency, tokens & cost telemetry', async () => {
  const validated = validateRunRequest({
    companyName: 'Stripe',
    companyUrl: 'https://stripe.com',
    sellerProduct: 'Postman Enterprise API Governance',
    sellerValueProp: 'Automated OpenAPI spec linting and pre-release contract testing cutting partner onboarding by 45%.',
    skipWebFetch: true,
  });
  const scout = await runScoutAgent(validated);
  const toolNames = scout.toolCalls.map((t) => t.tool);
  assert.deepEqual(toolNames, [
    'live_web_fetch',
    'hiring_signal_scanner',
    'tech_stack_detector',
    'funding_news_monitor',
  ]);
  for (const tc of scout.toolCalls) {
    assert.ok(tc.latencyMs >= 1);
    assert.ok(tc.tokensIn > 0);
    assert.ok(tc.tokensOut > 0);
    assert.ok(tc.costUsd > 0);
    assert.ok(tc.payload && typeof tc.payload === 'object');
  }
  assert.ok(scout.hiringSignals.openRolesCount > 0);
  assert.ok(scout.techSignals.stack.length >= 3);
  assert.ok(scout.fundingSignals.stage.length > 5);
});

test('7-Node DAG includes parallel Strategist + Quantifier branches & accurate ACV-scaled ROI math', async () => {
  const lowAcvRun = await runWarRoomPipeline({
    companyName: 'Vercel',
    companyUrl: 'https://vercel.com',
    sellerProduct: 'Linear Enterprise',
    sellerValueProp: 'Sub-50ms issue tracking reclaiming 6 hours per engineer per week.',
    dealSizeAcvUsd: 100000,
    skipWebFetch: true,
  });
  const highAcvRun = await runWarRoomPipeline({
    companyName: 'Vercel',
    companyUrl: 'https://vercel.com',
    sellerProduct: 'Linear Enterprise',
    sellerValueProp: 'Sub-50ms issue tracking reclaiming 6 hours per engineer per week.',
    dealSizeAcvUsd: 300000,
    skipWebFetch: true,
  });

  assert.equal(lowAcvRun.dagNodes.length, 7);
  assert.deepEqual(
    lowAcvRun.dagNodes.map((n) => n.nodeId),
    ['orchestrator', 'scout', 'strategist', 'quantifier', 'writer', 'critic', 'exporter']
  );

  // Verify ROI scales cleanly with ACV and payback/inaction math is exact
  assert.ok(highAcvRun.strategist.roi.annualSavingsUsd > lowAcvRun.strategist.roi.annualSavingsUsd * 2.5);
  assert.equal(
    lowAcvRun.strategist.roi.monthlyCostOfInactionUsd,
    Math.round(lowAcvRun.strategist.roi.annualSavingsUsd / 12)
  );
  assert.equal(
    lowAcvRun.strategist.roi.quarterlyCostOfInactionUsd,
    lowAcvRun.strategist.roi.monthlyCostOfInactionUsd * 3
  );
  const expectedPayback = Number(
    ((lowAcvRun.strategist.roi.dealSizeAcvUsd / lowAcvRun.strategist.roi.annualSavingsUsd) * 12).toFixed(1)
  );
  assert.equal(lowAcvRun.strategist.roi.paybackMonths, expectedPayback);

  // Verify Buying Committee Power/Interest coords and Objection Trees
  for (const persona of lowAcvRun.strategist.personas) {
    assert.ok(persona.powerScore >= 1 && persona.powerScore <= 100);
    assert.ok(persona.interestScore >= 1 && persona.interestScore <= 100);
    assert.ok(persona.objectionTree.length >= 2);
  }
});

test('Writer generates 4 grounded artifacts & Critic sentence-level audit quarantines V1 and verifies Final', async () => {
  const preset = TEST_FIXTURES[2];
  const result = await runWarRoomPipeline({
    companyName: preset.companyName,
    companyUrl: preset.companyUrl,
    sellerProduct: preset.sellerProduct,
    sellerValueProp: preset.sellerValueProp,
    targetPersona: preset.targetPersona,
    dealSizeAcvUsd: preset.dealSizeAcvUsd,
    criticThreshold: 85,
    maxRetries: 3,
    skipWebFetch: true,
  });

  // 4 coordinated artifacts exist and have citations
  assert.ok(result.finalDraft.coldEmail.body.includes('[E'));
  assert.ok(result.finalDraft.linkedinDm.includes('[E'));
  assert.ok(result.finalDraft.executiveMemo.body.includes('[E'));
  assert.equal(result.finalDraft.executiveMemo.day, 7);
  assert.ok(result.finalDraft.battlecard.executiveSummary.includes('[E'));

  // V1 had quarantined claims; Final has 0 quarantined claims & 100% VERIFIED
  assert.ok(result.iterations[0].critique.quarantinedClaims.length >= 3);
  assert.equal(result.finalCritique.quarantinedClaims.length, 0);
  assert.equal(result.finalCritique.verifiedClaimCount, result.finalCritique.totalAuditedClaims);
  assert.ok(result.finalCritique.totalAuditedClaims >= 6);
  // V1 quarantined claims should be marked REMEDIATED once Final passes cleanly
  assert.ok(result.iterations[0].critique.quarantinedClaims.every((q) => q.disposition === 'REMEDIATED'));
});

test('CRM & Sequence Exporter produces valid HubSpot JSON, 3-step CSV, and Executive Markdown Brief', async () => {
  const preset = TEST_FIXTURES[3];
  const result = await runWarRoomPipeline({
    companyName: preset.companyName,
    companyUrl: preset.companyUrl,
    sellerProduct: preset.sellerProduct,
    sellerValueProp: preset.sellerValueProp,
    targetPersona: preset.targetPersona,
    dealSizeAcvUsd: preset.dealSizeAcvUsd,
    skipWebFetch: true,
  });

  const { hubspotDealPayload, outreachSequenceCsv, executiveMarkdownBrief } = result.exports;
  assert.equal(hubspotDealPayload.objectType, 'deals');
  assert.equal(hubspotDealPayload.properties.amount, preset.dealSizeAcvUsd);
  assert.equal(hubspotDealPayload.engagementNotes.length, 3);
  assert.equal(hubspotDealPayload.associations.length, 3);

  assert.ok(outreachSequenceCsv.startsWith('Step,Day,Channel,Target_Account,Target_Persona,Subject_Or_Title,Message_Body,Verified_Citations,Critic_Score'));
  assert.ok(outreachSequenceCsv.includes('Day 1,Cold Email'));
  assert.ok(outreachSequenceCsv.includes('Day 3,LinkedIn DM'));
  assert.ok(outreachSequenceCsv.includes('Day 7,Executive Memo'));

  assert.ok(executiveMarkdownBrief.includes('# WarRoom AI Account Brief'));
  assert.ok(executiveMarkdownBrief.includes('Buying Committee Power/Interest Matrix'));
  assert.ok(executiveMarkdownBrief.includes('Verified Scout Evidence Appendix'));
});

test('Account Memory recalls prior runs on the same normalized domain', async () => {
  clearAccountMemoryForTests();
  const first = await runWarRoomPipeline({
    companyName: 'MemoryTest Corp',
    companyUrl: 'https://memorytest.example',
    sellerProduct: 'SignalOps',
    sellerValueProp: 'Automated account intelligence cutting prep time by 50%.',
    skipWebFetch: true,
  });
  assert.equal(first.accountMemory.recalled, false);
  assert.equal(first.accountMemory.priorRunCount, 0);

  const second = await runWarRoomPipeline({
    companyName: 'MemoryTest Corp',
    companyUrl: 'https://www.memorytest.example',
    sellerProduct: 'SignalOps',
    sellerValueProp: 'Automated account intelligence cutting prep time by 50%.',
    skipWebFetch: true,
  });
  assert.equal(second.accountMemory.recalled, true);
  assert.equal(second.accountMemory.priorRunCount, 1);
  assert.equal(second.accountMemory.lastScore, first.finalCritique.totalScore);
});

test('Node token and cost telemetry aggregates accurately across all 7 DAG nodes', async () => {
  const result = await runWarRoomPipeline({
    companyName: 'Stripe',
    companyUrl: 'https://stripe.com',
    sellerProduct: 'Postman Enterprise',
    sellerValueProp: 'OpenAPI governance reducing partner integration cycles by 45%.',
    skipWebFetch: true,
  });

  const sumIn = result.dagNodes.reduce((s, n) => s + n.tokensIn, 0);
  const sumOut = result.dagNodes.reduce((s, n) => s + n.tokensOut, 0);
  const sumCost = Number(result.dagNodes.reduce((s, n) => s + n.costUsd, 0).toFixed(6));

  assert.equal(result.metrics.totalTokensIn, sumIn);
  assert.equal(result.metrics.totalTokensOut, sumOut);
  assert.equal(result.metrics.totalCostUsd, sumCost);
  assert.ok(result.metrics.totalCostUsd > 0 && result.metrics.totalCostUsd < 0.05);
  assert.ok(result.traceId.startsWith('trc_'));
  assert.ok(result.dagNodes.every((n) => n.spanId.startsWith('spn_')));
});

test('Real HTML intelligence parser extracts title, meta, headings, pricing, enterprise, security & tech hints', () => {
  const sampleHtml = `
    <!doctype html>
    <html>
      <head>
        <title>Stripe | Financial Infrastructure to Grow Your Revenue &amp; Scale</title>
        <meta name="description" content="Stripe powers online and in-person payment processing with usage-based pricing and enterprise SLAs." />
        <script src="/_next/static/chunks/main.js"></script>
        <script src="https://cdn.segment.com/analytics.js/v1/key/analytics.min.js"></script>
      </head>
      <body>
        <h1>Financial infrastructure to grow your revenue</h1>
        <h2>Built for global scale with SOC 2 compliance and SAML SSO</h2>
        <a href="/pricing">Pricing</a>
        <p>Start for free or contact sales for custom enterprise pricing with PCI-DSS and 99.99% uptime SLA.</p>
      </body>
    </html>
  `;
  const parsed = extractHtmlSignals(sampleHtml);
  assert.equal(parsed.title, 'Stripe | Financial Infrastructure to Grow Your Revenue & Scale');
  assert.ok(parsed.metaDescription?.includes('usage-based pricing'));
  assert.ok(parsed.headings.includes('Financial infrastructure to grow your revenue'));
  assert.ok(parsed.pricingSignals.includes('Public Pricing Page'));
  assert.ok(parsed.pricingSignals.includes('Usage-Based Pricing'));
  assert.ok(parsed.enterpriseSignals.includes('Enterprise Tier'));
  assert.ok(parsed.securitySignals.includes('SOC 2 Compliance'));
  assert.ok(parsed.securitySignals.includes('SAML SSO / SCIM'));
  assert.ok(parsed.techHints.includes('Next.js'));
  assert.ok(parsed.techHints.includes('Segment'));
  assert.ok(parsed.extractedQuotes.length >= 2);
});

test('Custom Critic rubric weights and custom banned buzzword overrides are enforced live', async () => {
  const policy = resolveActiveCriticPolicy({
    weights: {
      evidenceGrounding: 40,
      specificityVsFluff: 25,
      personaFit: 15,
      unverifiedClaimPenalty: 10,
      ctaClarity: 10,
    },
    customBannedBuzzwords: ['hypergrowth'],
  });
  assert.equal(
    policy.weights.evidenceGrounding +
      policy.weights.specificityVsFluff +
      policy.weights.personaFit +
      policy.weights.unverifiedClaimPenalty +
      policy.weights.ctaClarity,
    100
  );
  assert.ok(policy.activeBuzzwords.includes('hypergrowth'));

  const result = await runWarRoomPipeline({
    companyName: 'Notion',
    companyUrl: 'https://notion.so',
    sellerProduct: 'EvalBench',
    sellerValueProp: 'Automated LLM evaluation telemetry cutting regression bugs by 60%.',
    skipWebFetch: true,
    criticPolicy: {
      weights: {
        evidenceGrounding: 40,
        specificityVsFluff: 25,
        personaFit: 15,
        unverifiedClaimPenalty: 10,
        ctaClarity: 10,
      },
      customBannedBuzzwords: ['hypergrowth'],
    },
    customDraftOverride: {
      subject: 'Notion hypergrowth AI quality',
      coldEmailBody:
        'Hi VP of Engineering,\n\nBuilt for hypergrowth teams at Notion [E1][E2][E3]. EvalBench cuts regression bugs by 60% [E4].\n\nWorth a 12-min teardown next Tuesday?',
      linkedinDm: 'Noticed Notion scaling AI [E4] — worth a 12-min look?',
    },
  });

  const v1 = result.iterations[0].critique;
  assert.ok(v1.bannedBuzzwordsFound.includes('hypergrowth'));
  assert.equal(v1.appliedWeights.evidenceGrounding, 40);
  assert.equal(
    v1.dimensions.find((d) => d.key === 'evidenceGrounding')?.maxScore,
    40
  );
  assert.equal(result.converged, true);
  assert.equal(result.finalCritique.bannedBuzzwordsFound.length, 0);
});

test('Outbound webhook SSRF guard blocks private/loopback/metadata/HTTP endpoints and formats Slack/HubSpot/Zapier payloads', async () => {
  const blockedUrls = [
    'http://127.0.0.1:8080/hook',
    'https://localhost/webhook',
    'https://169.254.169.254/latest/meta-data/',
    'https://10.0.0.5/internal',
    'https://192.168.1.1/admin',
    'https://172.20.1.9/api',
    'https://[::1]/hook',
    'https://metadata.google.internal/computeMetadata/v1/',
    'http://hooks.slack.com/services/T00/B00/XXX', // non-HTTPS rejected for webhooks
    'https://2130706433/hook', // decimal IP obfuscation
  ];
  for (const url of blockedUrls) {
    assert.equal(validateWebhookUrl(url).safe, false, `Expected SSRF guard to block ${url}`);
  }

  const okWebhook = validateWebhookUrl('https://hooks.slack.com/services/T000/B000/XXXX');
  assert.equal(okWebhook.safe, true);
  assert.equal(okWebhook.hostname, 'hooks.slack.com');

  const run = await runWarRoomPipeline({
    companyName: 'Figma',
    companyUrl: 'https://figma.com',
    sellerProduct: 'DesignOps Sync',
    sellerValueProp: 'Automated token-to-code PR syncing cutting handoff lag by 35%.',
    skipWebFetch: true,
  });

  const slackPayload = buildWebhookPayload('slack', run);
  assert.ok(Array.isArray(slackPayload.blocks));
  const hubspotPayload = buildWebhookPayload('hubspot', run);
  assert.equal(hubspotPayload.source, 'warroom-ai-v3');
  const zapierPayload = buildWebhookPayload('zapier', run);
  assert.equal(zapierPayload.event, 'warroom.dossier.completed');

  const batchCsv = buildBatchOutreachCsv([run]);
  assert.ok(batchCsv.includes('Figma'));
  assert.ok(batchCsv.includes(run.traceId));
  const batchHubspot = buildBatchHubSpotJson([run]);
  assert.equal(batchHubspot.count, 1);
});

test('Reproducible ablation modes demonstrate strictly improving quality from single-shot -> single-pass -> bounded DAG', async () => {
  const baseReq = {
    companyName: 'Stripe',
    companyUrl: 'https://stripe.com',
    sellerProduct: 'Postman Enterprise',
    sellerValueProp: 'OpenAPI governance cutting partner onboarding time by 45%.',
    targetPersona: 'VP of Platform Engineering',
    criticThreshold: 92,
    skipWebFetch: true,
    customDraftOverride: {
      subject: 'Revolutionary game-changer for Stripe',
      coldEmailBody:
        'Hope this finds you well! Postman is #1 in the world and guaranteed 500% instant ROI [E99]. Let me know your thoughts!',
      linkedinDm: 'Synergy! Guaranteed 100% ROI [E99].',
    },
  };

  const singleShot = await runWarRoomPipeline({ ...baseReq, ablationMode: 'single-shot', maxRetries: 1 });
  const singlePass = await runWarRoomPipeline({ ...baseReq, ablationMode: 'single-pass-critic', maxRetries: 2 });
  const boundedDag = await runWarRoomPipeline({ ...baseReq, ablationMode: 'bounded-dag', maxRetries: 3 });

  assert.equal(singleShot.totalIterations, 1);
  assert.equal(singlePass.totalIterations, 2);
  assert.equal(boundedDag.totalIterations, 3);
  assert.equal(singleShot.converged, false);
  assert.equal(singlePass.converged, false);
  assert.equal(boundedDag.converged, true);
  assert.ok(singleShot.finalCritique.totalScore < singlePass.finalCritique.totalScore);
  assert.ok(singlePass.finalCritique.totalScore < boundedDag.finalCritique.totalScore);
  assert.equal(boundedDag.finalCritique.ungroundedClaims.length, 0);
  assert.equal(boundedDag.finalCritique.invalidCitations.length, 0);
});

test('Self-serve outreachTone & sellerCompanyName genuinely adapt Email, DM & Executive Memo while passing Critic', async () => {
  const base = {
    companyName: 'Stripe',
    companyUrl: 'https://stripe.com',
    sellerCompanyName: 'Northstar Ops',
    sellerProduct: 'Northstar Schema Guard',
    sellerValueProp: 'Automated API contract linting reducing partner onboarding lag by 45%.',
    targetPersona: 'VP of Platform Engineering',
    criticThreshold: 85,
    maxRetries: 3,
    skipWebFetch: true,
  };

  const execRun = await runWarRoomPipeline({ ...base, outreachTone: 'executive' });
  const techRun = await runWarRoomPipeline({ ...base, outreachTone: 'technical' });
  const consRun = await runWarRoomPipeline({ ...base, outreachTone: 'consultative' });

  for (const run of [execRun, techRun, consRun]) {
    assert.equal(run.converged, true);
    assert.ok(run.finalCritique.totalScore >= 85);
    assert.equal(run.finalCritique.quarantinedClaims.length, 0);
    assert.ok(run.finalDraft.coldEmail.body.includes('Northstar Ops'));
    assert.ok(run.finalDraft.linkedinDm.includes('Northstar Ops'));
    assert.ok(run.finalDraft.executiveMemo.body.includes('Northstar Ops'));
  }

  assert.equal(execRun.input.outreachTone, 'executive');
  assert.equal(techRun.input.outreachTone, 'technical');
  assert.equal(consRun.input.outreachTone, 'consultative');

  // Verify distinct framing across all 3 tones
  assert.notEqual(execRun.finalDraft.coldEmail.subject, techRun.finalDraft.coldEmail.subject);
  assert.notEqual(techRun.finalDraft.coldEmail.subject, consRun.finalDraft.coldEmail.subject);
  assert.ok(techRun.finalDraft.coldEmail.body.toLowerCase().includes('architecture'));
  assert.ok(consRun.finalDraft.coldEmail.body.toLowerCase().includes('peer benchmark'));
  assert.ok(execRun.finalDraft.executiveMemo.title.includes('CFO Business Case'));
  assert.ok(techRun.finalDraft.executiveMemo.title.includes('Architecture & Integration Brief'));
  assert.ok(consRun.finalDraft.executiveMemo.title.includes('Peer Benchmark'));
});
