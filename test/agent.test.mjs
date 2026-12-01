import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDraftDiff,
  evaluateDraftWithCritic,
  extractCitationIds,
} from '../src/lib/agent/critic.ts';
import {
  InputValidationError,
  runWarRoomPipeline,
  validateRunRequest,
} from '../src/lib/agent/engine.ts';
import { STARTUP_PRESETS } from '../src/lib/agent/presets.ts';
import { normalizeUrlAndDomain, runScoutAgent } from '../src/lib/agent/tools.ts';

test('STARTUP_PRESETS provides 4 complete startup presets', () => {
  assert.equal(STARTUP_PRESETS.length, 4);
  for (const preset of STARTUP_PRESETS) {
    assert.ok(preset.id);
    assert.ok(preset.companyName.length >= 2);
    assert.ok(preset.companyUrl.startsWith('https://'));
    assert.ok(preset.sellerProduct.length >= 2);
    assert.ok(preset.sellerValueProp.length >= 20);
  }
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
  const preset = STARTUP_PRESETS[0];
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
  const preset = STARTUP_PRESETS[1];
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
