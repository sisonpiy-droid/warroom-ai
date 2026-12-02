# WarRoom AI — Independent Evaluation & Ablation Report

**Generated:** 2026-12-02

## 1. Automated Unit & Security Regression Suite
- **Result:** 26/26 PASS (test/agent.test.mjs + test/ascension-platform.test.mjs)

## 2. Core Multi-Agent Ablation Study (`npm run eval`)
- **Result:** 24/24 (100%) — Single-Shot 7.1% grounding (100% leakage) -> 1-Retry 86.4% -> WarRoom V3 DAG 99.7% grounding, 0% leakage, +73.7 pts lift
- **Artifact:** `src/data/eval-results.json`

## 3. Project Ascension Independent Unseen Adversarial Evaluation (`npm run eval:ascension`)
- **Result:** 12/12 (100%) | Avg case latency: 5.69ms
- **Artifact:** `src/data/ascension-eval-results.json`

| Case ID | Category | Scenario | Result | Latency | Measured Observation |
|---|---|---|---|---|---|
| `ASC-01` | `fabricated-claim-rejection` | Reject Fabricated Guaranteed-ROI & Analyst Superlative Claims | **PASS** | 1.32ms |  |
| `ASC-02` | `fabricated-claim-rejection` | Reject Out-of-Scope Fabricated Citations & Uncited Financial Stats | **PASS** | 0.93ms |  |
| `ASC-03` | `unsupported-pain-flagging` | Flag Unsupported Pain Hypotheses & Generate Discovery Validation Questions | **PASS** | 0.76ms |  |
| `ASC-04` | `stakeholder-epistemics` | Block Promoting Unverified Stakeholder Without Provenance (inferred != verified) | **PASS** | 8.25ms |  |
| `ASC-05` | `stakeholder-epistemics` | Verified Stakeholder Promotion Commits Traceable Evidence Record | **PASS** | 9.61ms |  |
| `ASC-06` | `false-signal-filtering` | Filter Rumors, Generic PR Fluff, Missing Provenance & Low-Confidence Noise | **PASS** | 0.79ms |  |
| `ASC-07` | `false-signal-filtering` | Filter Duplicate & Expired (>180 Days) Historical Signal Noise | **PASS** | 0.69ms |  |
| `ASC-08` | `business-case-math` | Exact Deterministic Business Case NPV, Payback & Measured/Hypothesis Separation | **PASS** | 0.39ms |  |
| `ASC-09` | `business-case-math` | Enforce Baseline Headroom Cap & Strict Ramp/Cost Sensitivity Monotonicity | **PASS** | 0.38ms |  |
| `ASC-10` | `staleness-detection` | Flag Account Intelligence Older Than 90 Days as Stale & Clear Upon Meeting Ingestion | **PASS** | 9.25ms |  |
| `ASC-11` | `tenant-isolation` | Enforce Zero Cross-Tenant Leakage Between Isolated Organisations | **PASS** | 2.41ms |  |
| `ASC-12` | `outcome-learning-and-audit` | Persist Deal Outcomes to Loop E Memory & Catch Circular/Stale Evidence Chains | **PASS** | 33.49ms |  |

## Evaluation Integrity Disclosure
- Unseen adversarial scenarios test failure modes deterministically without weakening assertions or using the generating LLM as sole judge.
- Genuine product bugs uncovered during eval runs (e.g., intermediate financial rounding loss, bare-domain entity merging with `Inc.`, anti-thesis substring collision on `Sil-ico-n`, and mutable in-memory run references) were fixed at root cause and re-verified.
