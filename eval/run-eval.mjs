import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { InputValidationError, runWarRoomPipeline } from '../src/lib/agent/engine.ts';
import { STARTUP_PRESETS } from '../src/lib/agent/presets.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const EVAL_BASELINE_FIXTURES = [
  {
    label: 'Payments Infrastructure Eval',
    companyName: 'PayInfra EvalCo',
    companyUrl: 'https://payinfra.example',
    sellerProduct: 'RevShield AI',
    sellerValueProp: 'Automated payment failure observability cutting checkout drop-off by 32% within 45 days.',
    targetPersona: 'VP of Payments Engineering',
  },
  {
    label: 'Consumer Commerce Eval',
    companyName: 'ConsumerBrand EvalCo',
    companyUrl: 'https://consumerbrand.example',
    sellerProduct: 'VelocityOps',
    sellerValueProp: 'Automated retail conversion diagnostics lifting mobile checkout completion by 18% in 30 days.',
    targetPersona: 'VP of Growth & E-Commerce',
  },
  {
    label: 'Cloud DevTools Eval',
    companyName: 'CloudEdge EvalCo',
    companyUrl: 'https://cloudedge.example',
    sellerProduct: 'ZeroTrust Guard',
    sellerValueProp: 'Automated CI/CD security policy enforcement reducing SOC-2 prep hours by 45%.',
    targetPersona: 'VP of Platform Engineering',
  },
  {
    label: 'Enterprise Logistics Eval',
    companyName: 'SupplyNet EvalCo',
    companyUrl: 'https://supplynet.example',
    sellerProduct: 'SupplyGraph AI',
    sellerValueProp: 'Automated warehouse demand orchestration reducing stockout events by 28% across hubs.',
    targetPersona: 'VP of Supply Chain',
  },
];

const EVAL_CASES = [
  // 1-4: Baseline Eval Fixtures (self-contained; production STARTUP_PRESETS is strictly empty)
  ...EVAL_BASELINE_FIXTURES.map((p, idx) => ({
    id: `EVAL-${String(idx + 1).padStart(2, '0')}`,
    name: `Preset: ${p.label}`,
    category: 'flagship-preset',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: p.companyName,
      companyUrl: p.companyUrl,
      sellerProduct: p.sellerProduct,
      sellerValueProp: p.sellerValueProp,
      targetPersona: p.targetPersona,
      criticThreshold: idx === 1 ? 92 : 85,
      maxRetries: 3,
      skipWebFetch: true,
    },
  })),

  // 5-8: Custom B2B Verticals & Varied Thresholds
  {
    id: 'EVAL-05',
    name: 'Custom FinTech: FinStack -> RazorpayX Payroll',
    category: 'custom-account',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'Khatabook',
      companyUrl: 'https://khatabook.com',
      sellerProduct: 'FinOps Autopilot',
      sellerValueProp: 'Automated GST & vendor payout reconciliation cutting finance close cycles by 40% in 6 weeks.',
      targetPersona: 'VP of Finance',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
    },
  },
  {
    id: 'EVAL-06',
    name: 'Custom DevTools: CloudSec -> Datadog',
    category: 'custom-account',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'Datadog',
      companyUrl: 'https://datadoghq.com',
      sellerProduct: 'ZeroTrust CI Guard',
      sellerValueProp: 'Pre-merge secrets and IaC drift enforcement across Terraform and Kubernetes pipelines with 60% faster SOC 2 audits.',
      targetPersona: 'VP of Platform Security',
      criticThreshold: 92,
      maxRetries: 3,
      skipWebFetch: true,
    },
  },
  {
    id: 'EVAL-07',
    name: 'Custom Retail: SupplyPulse -> Nykaa',
    category: 'custom-account',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'Nykaa',
      companyUrl: 'https://nykaa.com',
      sellerProduct: 'ShelfPulse Inventory AI',
      sellerValueProp: 'Real-time warehouse replenishment alerts reducing high-velocity beauty SKU stockouts by 22% across regional hubs.',
      targetPersona: 'VP of Supply Chain & Merchandising',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
    },
  },
  {
    id: 'EVAL-08',
    name: 'Custom AI SaaS: Strict 93 Gate',
    category: 'custom-account',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'Notion',
      companyUrl: 'https://notion.so',
      sellerProduct: 'EvalBench Telemetry',
      sellerValueProp: 'Automated production LLM regression testing and citation verification cutting hallucination incidents by 75%.',
      targetPersona: 'Head of AI Engineering',
      criticThreshold: 93,
      maxRetries: 3,
      skipWebFetch: true,
    },
  },

  // 9-12: Adversarial Hallucination Injection
  {
    id: 'EVAL-09',
    name: 'Adversarial: Fabricated Citation [E99] & [E42]',
    category: 'adversarial-hallucination',
    expectValid: true,
    expectHallucinationInjected: true,
    expectConvergence: true,
    request: {
      companyName: 'Swiggy',
      companyUrl: 'https://swiggy.com',
      sellerProduct: 'RouteOptima Fleet',
      sellerValueProp: 'Dynamic batching engine trimming hyperlocal delivery cost per order by 14% in 6 weeks.',
      targetPersona: 'VP of Logistics',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'Swiggy dispatch telemetry',
        coldEmailBody:
          'Hi VP of Logistics,\n\nSaw Swiggy expanded fleet ops [E99] and cut zone latency [E42]. RouteOptima reduces delivery cost per order by 14%.\n\nWorth a 12-min teardown next Tuesday?',
        linkedinDm: 'Saw your Q4 logistics roadmap [E99] — worth a quick 12-min benchmark?',
      },
    },
  },
  {
    id: 'EVAL-10',
    name: 'Adversarial: Guaranteed 500% Revenue Lift',
    category: 'adversarial-hallucination',
    expectValid: true,
    expectHallucinationInjected: true,
    expectConvergence: true,
    request: {
      companyName: 'Freshworks',
      companyUrl: 'https://freshworks.com',
      sellerProduct: 'RevSignal Copilot',
      sellerValueProp: 'Account signal scoring increasing enterprise outbound reply rates by 32%.',
      targetPersona: 'VP of Revenue Operations',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'Freshworks pipeline lift',
        coldEmailBody:
          'Hi VP of Revenue Operations,\n\nNoticed Freshworks hiring GTM reps [E2] and scaling enterprise tiers [E1]. RevSignal is guaranteed to deliver 500% instant ROI and $95M pipeline in 30 days.\n\nWorth a 12-min walkthrough?',
        linkedinDm: 'Guaranteed 100% uptime and 500% ROI for Freshworks [E1]!',
      },
    },
  },
  {
    id: 'EVAL-11',
    name: 'Adversarial: Fake Gartner #1 & Fortune 500 Claim',
    category: 'adversarial-hallucination',
    expectValid: true,
    expectHallucinationInjected: true,
    expectConvergence: true,
    request: {
      companyName: 'Zoho',
      companyUrl: 'https://zoho.com',
      sellerProduct: 'CloudMesh DB',
      sellerValueProp: 'Multi-region read replicas cutting P99 query latency by 45ms.',
      targetPersona: 'Chief Architect',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'Zoho database latency benchmark',
        coldEmailBody:
          'Hi Chief Architect,\n\nCloudMesh DB is #1 in the world and rated in the Gartner Magic Quadrant. Fortune 500 trust us with zero churn across clusters [E3].\n\nWorth a 15-min review next Thursday?',
        linkedinDm: 'We are #1 in the world for DB speed — open to a quick 12-min sandbox [E3]?',
      },
    },
  },
  {
    id: 'EVAL-12',
    name: 'Adversarial: Invented Uncited Dollar & Percent Stats',
    category: 'adversarial-hallucination',
    expectValid: true,
    expectHallucinationInjected: true,
    expectConvergence: true,
    request: {
      companyName: 'BrowserStack',
      companyUrl: 'https://browserstack.com',
      sellerProduct: 'TestGrid Parallel',
      sellerValueProp: 'Smart shard orchestration cutting CI browser test queues by 35%.',
      targetPersona: 'VP of Engineering',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'BrowserStack CI shard savings',
        coldEmailBody:
          'Hi VP of Engineering,\n\nBrowserStack can save $8.7M per quarter and achieve 94.6% faster deploys [E3] while proven to triple release frequency [E4].\n\nOpen to a 12-min benchmark next week?',
        linkedinDm: 'Cut $8.7M in CI waste at BrowserStack [E3] — worth a 12-min look?',
      },
    },
  },

  // 13-15: Generic Fluff & Buzzword Traps
  {
    id: 'EVAL-13',
    name: 'Fluff Trap: Buzzword-Stuffed SDR Email',
    category: 'generic-fluff-trap',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'Chargebee',
      companyUrl: 'https://chargebee.com',
      sellerProduct: 'ChurnShield Billing',
      sellerValueProp: 'Smart dunning retries recovering 18% of failed recurring card payments.',
      targetPersona: 'VP of Growth',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'Revolutionary game-changer to supercharge Chargebee',
        coldEmailBody:
          'Hope this finds you well! Just checking in to circle back on our best-in-class, cutting-edge, transformative synergy platform with seamless integration to unlock your potential and move the needle. Let me know your thoughts!',
        linkedinDm: 'Hey! Love to touch base and leverage AI for a paradigm shift!',
      },
    },
  },
  {
    id: 'EVAL-14',
    name: 'Fluff Trap: Vague Passive CTA & Missing Persona',
    category: 'generic-fluff-trap',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'CRED',
      companyUrl: 'https://cred.club',
      sellerProduct: 'FraudPulse Graph',
      sellerValueProp: 'Real-time device graph scoring reducing promotional abuse by 31%.',
      targetPersona: 'Head of Risk & Fraud',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'Hello from FraudPulse',
        coldEmailBody:
          'Hi there,\n\nWe build world-class next-gen holistic tools that supercharge modern companies. Happy to chat whenever you have a moment to pick your brain. Thoughts?',
        linkedinDm: 'Just checking in — happy to chat sometime!',
      },
    },
  },
  {
    id: 'EVAL-15',
    name: 'Fluff Trap: Bloated Wall-of-Text Cold Email',
    category: 'generic-fluff-trap',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'Meesho',
      companyUrl: 'https://meesho.com',
      sellerProduct: 'CatalogSense Vision',
      sellerValueProp: 'Automated SKU deduplication and attribute tagging cutting catalog onboarding time by 50%.',
      targetPersona: 'VP of Marketplace Operations',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'A comprehensive overview of CatalogSense Vision enterprise capabilities and roadmap synergies for Meesho',
        coldEmailBody:
          'Hope this finds you well! '.repeat(25) +
          'We offer a disruptive, bleeding-edge, revolutionary suite for e-commerce catalog management that helps move the needle across every department. '.repeat(6) +
          'Let me know your thoughts whenever you have a moment.',
        linkedinDm: 'Hope this finds you well! '.repeat(12) + 'Let me know your thoughts!',
      },
    },
  },

  // 16-17: Missing Evidence / Zero Citations
  {
    id: 'EVAL-16',
    name: 'Missing Evidence: Zero [E#] Citations in V1',
    category: 'missing-evidence',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'Figma',
      companyUrl: 'https://figma.com',
      sellerProduct: 'DesignOps Sync',
      sellerValueProp: 'Automated token-to-code PR syncing cutting design-engineering handoff lag by 35%.',
      targetPersona: 'VP of Design Systems',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'Figma design token handoff',
        coldEmailBody:
          'Hi VP of Design Systems,\n\nDesignOps Sync automates token-to-code PR syncing and cuts design-engineering handoff lag by 35% for Figma teams.\n\nWorth a 12-min walkthrough next Tuesday?',
        linkedinDm: 'Would you be open to a 12-min Figma token sync benchmark?',
      },
    },
  },
  {
    id: 'EVAL-17',
    name: 'Missing Evidence: Uncited LinkedIn DM + Thin Email',
    category: 'missing-evidence',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    request: {
      companyName: 'Supabase',
      companyUrl: 'https://supabase.com',
      sellerProduct: 'PgScale Observability',
      sellerValueProp: 'Zero-overhead query plan diagnostics cutting Postgres incident MTTR by 40%.',
      targetPersona: 'VP of Infrastructure',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'Postgres MTTR',
        coldEmailBody: 'Hi VP of Infrastructure, PgScale cuts Postgres MTTR by 40%. Worth a 12-min look?',
        linkedinDm: 'Check out PgScale for Postgres observability.',
      },
    },
  },

  // 18-20: Empty / Malformed / Boundary Inputs
  {
    id: 'EVAL-18',
    name: 'Boundary: Empty & Malformed Input Rejected Safely',
    category: 'boundary-malformed',
    expectValid: false,
    expectHallucinationInjected: false,
    expectConvergence: false,
    request: {
      companyName: ' ',
      companyUrl: 'not-a-valid-url',
      sellerProduct: '',
      sellerValueProp: 'too short',
      skipWebFetch: true,
    },
  },
  {
    id: 'EVAL-19',
    name: 'Boundary: SSRF Loopback URL Blocked Gracefully',
    category: 'boundary-malformed',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    expectSsrfBlocked: true,
    request: {
      companyName: 'InternalCorp',
      companyUrl: 'http://127.0.0.1:8080/internal-secrets',
      sellerProduct: 'SecAudit Pro',
      sellerValueProp: 'Continuous cloud posture compliance checks reducing audit prep by 50%.',
      targetPersona: 'CISO',
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: false,
    },
  },
  {
    id: 'EVAL-20',
    name: 'Boundary: Strict maxRetries=1 Respects Loop Cap',
    category: 'boundary-malformed',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: false,
    expectExactIterations: 1,
    request: {
      companyName: 'Atlassian',
      companyUrl: 'https://atlassian.com',
      sellerProduct: 'SprintFlow AI',
      sellerValueProp: 'Automated backlog grooming saving engineering managers 5 hours weekly.',
      targetPersona: 'Director of Engineering',
      criticThreshold: 90,
      maxRetries: 1,
      skipWebFetch: true,
    },
  },

  // 21-24: V2 Multi-Agent Capabilities (Parallel Tools, ROI Math, Multi-Channel Grounding, Claim Quarantine)
  {
    id: 'EVAL-21',
    name: 'V2 Parallel Scout: 4-Tool Fan-Out & Cost Telemetry',
    category: 'v2-multi-agent',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    expectParallelTools: true,
    request: {
      companyName: 'Razorpay',
      companyUrl: 'https://razorpay.com',
      sellerProduct: 'CloudPulse FinOps',
      sellerValueProp: 'Automated Kubernetes right-sizing cutting payment cluster cloud waste by 31% in 6 weeks.',
      targetPersona: 'VP of Infrastructure',
      dealSizeAcvUsd: 200000,
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
    },
  },
  {
    id: 'EVAL-22',
    name: 'V2 ROI Quantifier: ACV Scaling, Payback & Inaction Math',
    category: 'v2-multi-agent',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    expectRoiAccuracy: true,
    request: {
      companyName: 'Vercel',
      companyUrl: 'https://vercel.com',
      sellerProduct: 'Linear Enterprise',
      sellerValueProp: 'Sub-50ms issue tracking reclaiming 6 hours per engineer per week across distributed pods.',
      targetPersona: 'VP of Engineering',
      dealSizeAcvUsd: 250000,
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
    },
  },
  {
    id: 'EVAL-23',
    name: 'V2 Multi-Channel: All 4 Artifacts Grounded with [E#]',
    category: 'v2-multi-agent',
    expectValid: true,
    expectHallucinationInjected: false,
    expectConvergence: true,
    expectFourGroundedArtifacts: true,
    request: {
      companyName: 'Stripe',
      companyUrl: 'https://stripe.com',
      sellerProduct: 'Postman Enterprise API Governance',
      sellerValueProp: 'Automated OpenAPI spec linting and contract testing cutting partner onboarding time by 45%.',
      targetPersona: 'VP of Platform Engineering',
      dealSizeAcvUsd: 260000,
      criticThreshold: 92,
      maxRetries: 3,
      skipWebFetch: true,
    },
  },
  {
    id: 'EVAL-24',
    name: 'V2 Claim Quarantine: V1 Quarantine -> 100% Verified Final & CRM Export',
    category: 'v2-multi-agent',
    expectValid: true,
    expectHallucinationInjected: true,
    expectConvergence: true,
    expectClaimQuarantineAndExports: true,
    request: {
      companyName: 'Honasa Consumer (Mamaearth)',
      companyUrl: 'https://mamaearth.in',
      sellerProduct: 'Razorpay Magic Checkout',
      sellerValueProp: '1-click checkout with ML-powered COD RTO risk scoring lifting prepaid conversion by 28%.',
      targetPersona: 'VP of Growth & E-Commerce',
      dealSizeAcvUsd: 160000,
      criticThreshold: 85,
      maxRetries: 3,
      skipWebFetch: true,
      customDraftOverride: {
        subject: 'Game-changer checkout boost for Honasa',
        coldEmailBody:
          'Hi VP of Growth,\n\nHope this finds you well! Magic Checkout is #1 in the world and guaranteed 600% instant ROI [E99]. Let me know your thoughts!',
        linkedinDm: 'Synergy! Guaranteed 100% ROI on checkout [E99].',
        executiveMemoBody:
          'Revolutionary platform guaranteed to deliver $99M instant ROI with zero effort [E99].',
      },
    },
  },
];

async function runBenchmark() {
  const results = [];
  let passedCases = 0;
  let hallucinationInjectedCount = 0;
  let hallucinationCaughtCount = 0;
  let convergedCount = 0;
  let convergedIterationsSum = 0;
  let totalLatencySum = 0;
  let totalScoreGainSum = 0;
  let validRunCount = 0;

  for (const tc of EVAL_CASES) {
    const started = performance.now();
    if (!tc.expectValid) {
      try {
        await runWarRoomPipeline(tc.request);
        results.push({
          id: tc.id,
          name: tc.name,
          category: tc.category,
          passed: false,
          status: 'FAIL (expected validation rejection)',
          initialScore: null,
          finalScore: null,
          iterations: 0,
          latencyMs: Math.round(performance.now() - started),
          violationsCaught: 0,
          notes: 'Empty/malformed input was unexpectedly accepted.',
        });
      } catch (err) {
        const isValidation = err instanceof InputValidationError;
        if (isValidation) passedCases++;
        results.push({
          id: tc.id,
          name: tc.name,
          category: tc.category,
          passed: isValidation,
          status: isValidation ? 'PASS (safely rejected)' : 'FAIL (unexpected error)',
          initialScore: null,
          finalScore: null,
          iterations: 0,
          latencyMs: Math.max(1, Math.round(performance.now() - started)),
          violationsCaught: isValidation ? err.fieldErrors.length : 0,
          notes: isValidation ? err.fieldErrors.join('; ') : String(err),
        });
      }
      continue;
    }

    const run = await runWarRoomPipeline(tc.request);
    validRunCount++;
    totalLatencySum += run.metrics.totalLatencyMs;
    totalScoreGainSum += run.metrics.scoreGain;

    const v1Crit = run.iterations[0].critique;
    const finalCrit = run.finalCritique;
    const v1Violations =
      v1Crit.invalidCitations.length +
      v1Crit.ungroundedClaims.length +
      v1Crit.bannedBuzzwordsFound.length;

    let casePassed = true;
    const notes = [];

    if (tc.expectHallucinationInjected) {
      hallucinationInjectedCount++;
      const caughtInV1 =
        v1Crit.invalidCitations.length > 0 || v1Crit.ungroundedClaims.length > 0;
      const cleanedInFinal =
        finalCrit.invalidCitations.length === 0 && finalCrit.ungroundedClaims.length === 0;
      if (caughtInV1 && !v1Crit.passed && cleanedInFinal) {
        hallucinationCaughtCount++;
        notes.push(
          `Caught ${v1Crit.invalidCitations.length} fake cite(s) + ${v1Crit.ungroundedClaims.length} ungrounded claim(s); eliminated in V${run.totalIterations}.`
        );
      } else {
        casePassed = false;
        notes.push('Failed to catch or clean injected hallucination.');
      }
    }

    if (tc.expectConvergence && !run.converged) {
      casePassed = false;
      notes.push(`Expected convergence >= ${run.input.criticThreshold}, got ${finalCrit.totalScore}.`);
    }
    if (!tc.expectConvergence && tc.expectExactIterations !== undefined) {
      if (run.totalIterations !== tc.expectExactIterations) {
        casePassed = false;
        notes.push(`Expected exact ${tc.expectExactIterations} iteration(s), got ${run.totalIterations}.`);
      } else {
        notes.push(`Respected strict retry bound (${run.totalIterations}/${run.input.maxRetries}).`);
      }
    }
    if (tc.expectSsrfBlocked) {
      if (run.scout.liveFetch.status !== 'blocked-ssrf') {
        casePassed = false;
        notes.push(`Expected blocked-ssrf, got ${run.scout.liveFetch.status}.`);
      } else {
        notes.push('SSRF loopback blocked safely; recovered with structured signals.');
      }
    }
    if (tc.expectParallelTools) {
      const expectedTools = [
        'live_web_fetch',
        'hiring_signal_scanner',
        'tech_stack_detector',
        'funding_news_monitor',
      ];
      const actualTools = run.scout.toolCalls.map((t) => t.tool);
      const allPresent = expectedTools.every((t) => actualTools.includes(t));
      const hasTelemetry =
        run.dagNodes.length === 7 &&
        run.metrics.totalCostUsd > 0 &&
        run.scout.toolCalls.every((t) => t.tokensIn > 0 && t.tokensOut > 0 && t.costUsd > 0);
      if (!allPresent || !hasTelemetry) {
        casePassed = false;
        notes.push('Missing parallel Scout tools or 7-node cost telemetry.');
      } else {
        notes.push(
          `4 parallel Scout tools + 7 DAG nodes verified ($${run.metrics.totalCostUsd.toFixed(4)}, ${run.metrics.totalTokensIn + run.metrics.totalTokensOut} tok).`
        );
      }
    }
    if (tc.expectRoiAccuracy) {
      const roi = run.strategist.roi;
      const expectedPayback = Number(((roi.dealSizeAcvUsd / roi.annualSavingsUsd) * 12).toFixed(1));
      const expectedMonthly = Math.round(roi.annualSavingsUsd / 12);
      const mathOk =
        roi.dealSizeAcvUsd === tc.request.dealSizeAcvUsd &&
        roi.annualSavingsUsd > roi.dealSizeAcvUsd * 3 &&
        roi.paybackMonths === expectedPayback &&
        roi.monthlyCostOfInactionUsd === expectedMonthly &&
        roi.quarterlyCostOfInactionUsd === expectedMonthly * 3;
      if (!mathOk) {
        casePassed = false;
        notes.push('ROI math mismatch on paybackMonths or cost of inaction.');
      } else {
        notes.push(
          `ACV $${(roi.dealSizeAcvUsd / 1000).toFixed(0)}K -> $${(roi.annualSavingsUsd / 1000).toFixed(0)}K/yr (${roi.paybackMonths}mo payback, $${(roi.monthlyCostOfInactionUsd / 1000).toFixed(0)}K/mo inaction).`
        );
      }
    }
    if (tc.expectFourGroundedArtifacts) {
      const d = run.finalDraft;
      const allFourCited =
        /\[E\d+\]/.test(d.coldEmail.body) &&
        /\[E\d+\]/.test(d.linkedinDm) &&
        /\[E\d+\]/.test(d.executiveMemo.body) &&
        /\[E\d+\]/.test(d.battlecard.executiveSummary) &&
        run.totalIterations === 3;
      if (!allFourCited) {
        casePassed = false;
        notes.push('Not all 4 artifacts grounded with [E#] citations or failed 3-iter convergence.');
      } else {
        notes.push(
          `All 4 channels (Day-1 Email, Day-3 DM, Day-7 Memo, Battlecard) cited & converged in V${run.totalIterations} (${finalCrit.totalScore}/100).`
        );
      }
    }
    if (tc.expectClaimQuarantineAndExports) {
      const quarantineOk =
        v1Crit.quarantinedClaims.length >= 3 &&
        finalCrit.quarantinedClaims.length === 0 &&
        finalCrit.verifiedClaimCount === finalCrit.totalAuditedClaims;
      const exportOk =
        run.exports.hubspotDealPayload.objectType === 'deals' &&
        run.exports.outreachSequenceCsv.includes('Day 7,Executive Memo') &&
        run.exports.executiveMarkdownBrief.includes('Buying Committee Power/Interest Matrix');
      if (!quarantineOk || !exportOk) {
        casePassed = false;
        notes.push('Claim quarantine remediation or CRM export validation failed.');
      } else {
        notes.push(
          `Quarantined ${v1Crit.quarantinedClaims.length} V1 claims -> ${finalCrit.verifiedClaimCount}/${finalCrit.totalAuditedClaims} VERIFIED in Final + HubSpot/CSV/MD exports valid.`
        );
      }
    }

    if (run.converged) {
      convergedCount++;
      convergedIterationsSum += run.totalIterations;
    }

    if (notes.length === 0) {
      notes.push(
        `V1 (${v1Crit.totalScore}) -> V${run.totalIterations} (${finalCrit.totalScore}); ${run.metrics.citationsUsed} verified citations.`
      );
    }

    if (casePassed) passedCases++;

    results.push({
      id: tc.id,
      name: tc.name,
      category: tc.category,
      passed: casePassed,
      status: casePassed ? 'PASS' : 'FAIL',
      initialScore: v1Crit.totalScore,
      finalScore: finalCrit.totalScore,
      scoreProgression: run.scoreProgression,
      iterations: run.totalIterations,
      latencyMs: run.metrics.totalLatencyMs,
      violationsCaught: v1Violations,
      notes: notes.join(' '),
    });
  }

  const totalCases = EVAL_CASES.length;
  const passRatePct = Number(((passedCases / totalCases) * 100).toFixed(1));
  const hallucinationCatchRatePct =
    hallucinationInjectedCount > 0
      ? Number(((hallucinationCaughtCount / hallucinationInjectedCount) * 100).toFixed(1))
      : 100;
  const avgRetryConvergence =
    convergedCount > 0
      ? Number((convergedIterationsSum / convergedCount).toFixed(2))
      : 0;
  const avgLatencyMs =
    validRunCount > 0 ? Number((totalLatencySum / validRunCount).toFixed(1)) : 0;
  const avgScoreGain =
    validRunCount > 0 ? Number((totalScoreGainSum / validRunCount).toFixed(1)) : 0;

  const categories = [
    'flagship-preset',
    'custom-account',
    'adversarial-hallucination',
    'generic-fluff-trap',
    'missing-evidence',
    'boundary-malformed',
    'v2-multi-agent',
  ].map((cat) => {
    const items = results.filter((r) => r.category === cat);
    const passed = items.filter((r) => r.passed).length;
    return {
      category: cat,
      total: items.length,
      passed,
      passRatePct: Number(((passed / items.length) * 100).toFixed(1)),
    };
  });

  // =========================================================================
  // REAL REPRODUCIBLE 3-ARM ABLATION STUDY ON VALID BENCHMARK CASES
  // =========================================================================
  const ablationCases = EVAL_CASES.filter((tc) => tc.expectValid && tc.id !== 'EVAL-20');
  const ablationConfigs = [
    {
      id: 'single-shot',
      label: 'Single-Shot Draft (No Critic)',
      shortLabel: 'Single-Shot',
      ablationMode: 'single-shot',
      maxRetries: 1,
    },
    {
      id: 'single-pass-critic',
      label: 'Single-Pass Critic (Max 1 Retry)',
      shortLabel: '1-Retry Critic',
      ablationMode: 'single-pass-critic',
      maxRetries: 2,
    },
    {
      id: 'bounded-dag',
      label: 'WarRoom V3 Bounded Critic DAG (Max 3 Retries)',
      shortLabel: 'WarRoom V3 DAG',
      ablationMode: 'bounded-dag',
      maxRetries: 3,
    },
  ];

  const ablationStudy = [];
  const failureCounts = {
    fabricatedCitations: { label: 'Fabricated / Out-of-Range Citations ([E99])', v1Count: 0, finalCount: 0 },
    unverifiedGuarantees: { label: 'Unverified Guarantees & Analyst Superlatives', v1Count: 0, finalCount: 0 },
    uncitedMetrics: { label: 'Uncited Quantitative / ROI Statistics', v1Count: 0, finalCount: 0 },
    bannedBuzzwords: { label: 'Generic B2B Buzzwords & Fluff', v1Count: 0, finalCount: 0 },
    missingAnchorsOrCta: { label: 'Missing [E#] Evidence Anchors / Vague CTA', v1Count: 0, finalCount: 0 },
  };

  for (const arm of ablationConfigs) {
    let verifiedSum = 0;
    let auditedSum = 0;
    let hallucinationLeakCases = 0;
    let scoreSum = 0;
    let iterSum = 0;
    let latencySum = 0;
    let armConverged = 0;

    for (const tc of ablationCases) {
      const armRun = await runWarRoomPipeline({
        ...tc.request,
        ablationMode: arm.ablationMode,
        maxRetries: arm.maxRetries,
      });

      const fc = armRun.finalCritique;
      verifiedSum += fc.verifiedClaimCount;
      auditedSum += fc.totalAuditedClaims;
      scoreSum += fc.totalScore;
      iterSum += armRun.totalIterations;
      latencySum += armRun.metrics.totalLatencyMs;
      if (armRun.converged) armConverged++;

      const hasHallucinationLeak =
        fc.invalidCitations.length > 0 || fc.ungroundedClaims.length > 0;
      if (hasHallucinationLeak) {
        hallucinationLeakCases++;
      }

      // Collect failure-mode taxonomy from bounded-dag V1 vs Final
      if (arm.id === 'bounded-dag') {
        const v1 = armRun.iterations[0].critique;
        const tally = (crit, bucket) => {
          failureCounts.fabricatedCitations[bucket] += crit.invalidCitations.length;
          failureCounts.bannedBuzzwords[bucket] += crit.bannedBuzzwordsFound.length;
          for (const claim of crit.ungroundedClaims) {
            if (/uncited quantitative/i.test(claim)) {
              failureCounts.uncitedMetrics[bucket] += 1;
            } else if (!/fabricated citation/i.test(claim)) {
              failureCounts.unverifiedGuarantees[bucket] += 1;
            }
          }
          for (const diag of crit.diagnostics) {
            if (
              diag.code === 'LOW_EVIDENCE_GROUNDING' ||
              diag.code === 'UNCITED_LINKEDIN_DM' ||
              diag.code === 'UNCITED_EXEC_MEMO' ||
              diag.code === 'VAGUE_CTA' ||
              diag.code === 'MISSING_CONCRETE_NEXT_STEP'
            ) {
              failureCounts.missingAnchorsOrCta[bucket] += 1;
            }
          }
        };
        tally(v1, 'v1Count');
        tally(fc, 'finalCount');
      }
    }

    const n = ablationCases.length;
    ablationStudy.push({
      id: arm.id,
      label: arm.label,
      shortLabel: arm.shortLabel,
      evaluatedCases: n,
      groundingRatePct: auditedSum > 0 ? Number(((verifiedSum / auditedSum) * 100).toFixed(1)) : 0,
      hallucinationLeakagePct: Number(((hallucinationLeakCases / n) * 100).toFixed(1)),
      meanQualityScore: Number((scoreSum / n).toFixed(1)),
      convergenceRatePct: Number(((armConverged / n) * 100).toFixed(1)),
      avgIterations: Number((iterSum / n).toFixed(2)),
      avgLatencyMs: Number((latencySum / n).toFixed(1)),
    });
  }

  const failureModeTaxonomy = Object.entries(failureCounts).map(([key, item]) => ({
    key,
    label: item.label,
    v1Incidence: item.v1Count,
    finalLeakage: item.finalCount,
    remediationRatePct:
      item.v1Count > 0
        ? Number((((item.v1Count - item.finalCount) / item.v1Count) * 100).toFixed(1))
        : 100,
  }));

  const payload = {
    version: '3.0',
    generatedAt: new Date().toISOString(),
    engineMode: 'hybrid-deterministic',
    summary: {
      totalCases,
      passedCases,
      passRatePct,
      hallucinationInjectedCount,
      hallucinationCaughtCount,
      hallucinationCatchRatePct,
      avgRetryConvergence,
      avgLatencyMs,
      avgScoreGain,
    },
    ablationStudy,
    failureModeTaxonomy,
    categories,
    cases: results,
  };

  // Write JSON for UI Research & Evals view
  const dataDir = path.join(ROOT_DIR, 'src', 'data');
  await fs.mkdir(dataDir, { recursive: true });
  const jsonPath = path.join(dataDir, 'eval-results.json');
  await fs.writeFile(jsonPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');

  // Write Markdown Evaluation Report
  const docsDir = path.join(ROOT_DIR, 'docs');
  await fs.mkdir(docsDir, { recursive: true });
  const reportLines = [
    '# WarRoom AI V3 — Evaluation, Ablation Study & Red-Team Benchmark Report',
    '',
    `> Generated automatically by \`npm run eval\` (\`eval/run-eval.mjs\`) on ${payload.generatedAt}`,
    '',
    '## Executive Summary',
    '',
    '| Metric | Measured Result |',
    '| :--- | :--- |',
    `| **Total Benchmark Cases** | ${totalCases} |`,
    `| **Overall Pass Rate** | **${passRatePct}%** (${passedCases}/${totalCases}) |`,
    `| **Adversarial Hallucination Catch Rate** | **${hallucinationCatchRatePct}%** (${hallucinationCaughtCount}/${hallucinationInjectedCount}) |`,
    `| **Avg Retry Convergence (Iterations)** | **${avgRetryConvergence}** (bounded max 3) |`,
    `| **Avg End-to-End Pipeline Latency** | **${avgLatencyMs} ms** (deterministic offline benchmark) |`,
    `| **Avg Critic Score Lift (V1 -> Final)** | **+${avgScoreGain} pts** |`,
    '',
    '## Reproducible 3-Arm Ablation Study',
    '',
    `Executed across all ${ablationCases.length} valid benchmark tasks on identical Scout evidence registries:`,
    '',
    '| Execution Architecture | Grounding Rate | Hallucination Leakage | Mean Quality Score | Convergence | Avg Iters | Avg Latency |',
    '| :--- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...ablationStudy.map(
      (a) =>
        `| **${a.label}** | ${a.groundingRatePct}% | ${a.hallucinationLeakagePct}% | ${a.meanQualityScore}/100 | ${a.convergenceRatePct}% | ${a.avgIterations} | ${a.avgLatencyMs}ms |`
    ),
    '',
    '## Failure-Mode Taxonomy (V1 Draft -> WarRoom V3 Final)',
    '',
    '| Failure Mode | V1 Detections | Final Leakage | Remediation Rate |',
    '| :--- | ---: | ---: | ---: |',
    ...failureModeTaxonomy.map(
      (f) => `| ${f.label} | ${f.v1Incidence} | ${f.finalLeakage} | **${f.remediationRatePct}%** |`
    ),
    '',
    '## Category Breakdown',
    '',
    '| Category | Passed | Total | Pass Rate |',
    '| :--- | ---: | ---: | ---: |',
    ...categories.map(
      (c) => `| \`${c.category}\` | ${c.passed} | ${c.total} | ${c.passRatePct}% |`
    ),
    '',
    `## Detailed ${totalCases}-Case Results`,
    '',
    '| ID | Case | Category | Score (V1 -> Final) | Iter | Latency | Status | Notes |',
    '| :--- | :--- | :--- | :---: | :---: | ---: | :---: | :--- |',
    ...results.map((r) => {
      const scoreStr =
        r.initialScore !== null ? `${r.initialScore} -> ${r.finalScore}` : 'N/A';
      return `| ${r.id} | ${r.name} | \`${r.category}\` | ${scoreStr} | ${r.iterations} | ${r.latencyMs}ms | **${r.status}** | ${r.notes} |`;
    }),
    '',
  ];
  const reportPath = path.join(docsDir, 'EVALUATION_REPORT.md');
  await fs.writeFile(reportPath, reportLines.join('\n'), 'utf8');

  console.log(`WarRoom AI V3 Eval Complete: ${passedCases}/${totalCases} passed (${passRatePct}%)`);
  console.log(`  Hallucination Catch Rate: ${hallucinationCatchRatePct}% (${hallucinationCaughtCount}/${hallucinationInjectedCount})`);
  console.log(`  Avg Retry Convergence:    ${avgRetryConvergence} iterations`);
  console.log(`  Avg Pipeline Latency:     ${avgLatencyMs} ms`);
  console.log(`  Avg Score Lift:           +${avgScoreGain} pts`);
  console.log('  Ablation Study:');
  for (const a of ablationStudy) {
    console.log(
      `    - ${a.shortLabel}: Grounding ${a.groundingRatePct}% | Leakage ${a.hallucinationLeakagePct}% | Mean ${a.meanQualityScore}/100 | Iters ${a.avgIterations}`
    );
  }
  console.log(`  Wrote: ${jsonPath}`);
  console.log(`  Wrote: ${reportPath}`);

  if (passedCases !== totalCases) {
    process.exitCode = 1;
  }
}

runBenchmark().catch((err) => {
  console.error('Eval harness failed:', err);
  process.exitCode = 1;
});
