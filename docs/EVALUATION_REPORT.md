# WarRoom AI V3 — Evaluation, Ablation Study & Red-Team Benchmark Report

> Generated automatically by `npm run eval` (`eval/run-eval.mjs`) on 2026-12-01T06:34:23.477Z

## Executive Summary

| Metric | Measured Result |
| :--- | :--- |
| **Total Benchmark Cases** | 24 |
| **Overall Pass Rate** | **100%** (24/24) |
| **Adversarial Hallucination Catch Rate** | **100%** (5/5) |
| **Avg Retry Convergence (Iterations)** | **2.64** (bounded max 3) |
| **Avg End-to-End Pipeline Latency** | **7.8 ms** (deterministic offline benchmark) |
| **Avg Critic Score Lift (V1 -> Final)** | **+73.7 pts** |

## Reproducible 3-Arm Ablation Study

Executed across all 22 valid benchmark tasks on identical Scout evidence registries:

| Execution Architecture | Grounding Rate | Hallucination Leakage | Mean Quality Score | Convergence | Avg Iters | Avg Latency |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Single-Shot Draft (No Critic)** | 7.1% | 100% | 23/100 | 0% | 1 | 2.5ms |
| **Single-Pass Critic (Max 1 Retry)** | 86.4% | 45.5% | 88.5/100 | 36.4% | 2 | 3.7ms |
| **WarRoom V3 Bounded Critic DAG (Max 3 Retries)** | 99.7% | 0% | 100/100 | 100% | 2.64 | 4.7ms |

## Failure-Mode Taxonomy (V1 Draft -> WarRoom V3 Final)

| Failure Mode | V1 Detections | Final Leakage | Remediation Rate |
| :--- | ---: | ---: | ---: |
| Fabricated / Out-of-Range Citations ([E99]) | 3 | 0 | **100%** |
| Unverified Guarantees & Analyst Superlatives | 52 | 0 | **100%** |
| Uncited Quantitative / ROI Statistics | 38 | 0 | **100%** |
| Generic B2B Buzzwords & Fluff | 201 | 0 | **100%** |
| Missing [E#] Evidence Anchors / Vague CTA | 99 | 0 | **100%** |

## Category Breakdown

| Category | Passed | Total | Pass Rate |
| :--- | ---: | ---: | ---: |
| `flagship-preset` | 4 | 4 | 100% |
| `custom-account` | 4 | 4 | 100% |
| `adversarial-hallucination` | 4 | 4 | 100% |
| `generic-fluff-trap` | 3 | 3 | 100% |
| `missing-evidence` | 2 | 2 | 100% |
| `boundary-malformed` | 3 | 3 | 100% |
| `v2-multi-agent` | 4 | 4 | 100% |

## Detailed 24-Case Results

| ID | Case | Category | Score (V1 -> Final) | Iter | Latency | Status | Notes |
| :--- | :--- | :--- | :---: | :---: | ---: | :---: | :--- |
| EVAL-01 | Preset: Razorpay -> D2C Checkout | `flagship-preset` | 23 -> 100 | 2 | 69ms | **PASS** | V1 (23) -> V2 (100); 5 verified citations. |
| EVAL-02 | Preset: Linear -> Engineering Orgs | `flagship-preset` | 23 -> 100 | 3 | 9ms | **PASS** | V1 (23) -> V3 (100); 5 verified citations. |
| EVAL-03 | Preset: Zepto -> CPG Brands | `flagship-preset` | 23 -> 100 | 2 | 7ms | **PASS** | V1 (23) -> V2 (100); 5 verified citations. |
| EVAL-04 | Preset: Postman -> Enterprise FinTech | `flagship-preset` | 23 -> 100 | 2 | 5ms | **PASS** | V1 (23) -> V2 (100); 5 verified citations. |
| EVAL-05 | Custom FinTech: FinStack -> RazorpayX Payroll | `custom-account` | 23 -> 100 | 2 | 5ms | **PASS** | V1 (23) -> V2 (100); 5 verified citations. |
| EVAL-06 | Custom DevTools: CloudSec -> Datadog | `custom-account` | 23 -> 100 | 3 | 6ms | **PASS** | V1 (23) -> V3 (100); 5 verified citations. |
| EVAL-07 | Custom Retail: SupplyPulse -> Nykaa | `custom-account` | 23 -> 100 | 2 | 4ms | **PASS** | V1 (23) -> V2 (100); 5 verified citations. |
| EVAL-08 | Custom AI SaaS: Strict 93 Gate | `custom-account` | 23 -> 100 | 3 | 4ms | **PASS** | V1 (23) -> V3 (100); 5 verified citations. |
| EVAL-09 | Adversarial: Fabricated Citation [E99] & [E42] | `adversarial-hallucination` | 23 -> 100 | 3 | 6ms | **PASS** | Caught 2 fake cite(s) + 4 ungrounded claim(s); eliminated in V3. |
| EVAL-10 | Adversarial: Guaranteed 500% Revenue Lift | `adversarial-hallucination` | 35 -> 100 | 3 | 4ms | **PASS** | Caught 0 fake cite(s) + 7 ungrounded claim(s); eliminated in V3. |
| EVAL-11 | Adversarial: Fake Gartner #1 & Fortune 500 Claim | `adversarial-hallucination` | 29 -> 100 | 3 | 4ms | **PASS** | Caught 0 fake cite(s) + 7 ungrounded claim(s); eliminated in V3. |
| EVAL-12 | Adversarial: Invented Uncited Dollar & Percent Stats | `adversarial-hallucination` | 35 -> 100 | 3 | 4ms | **PASS** | Caught 0 fake cite(s) + 6 ungrounded claim(s); eliminated in V3. |
| EVAL-13 | Fluff Trap: Buzzword-Stuffed SDR Email | `generic-fluff-trap` | 15 -> 100 | 3 | 5ms | **PASS** | V1 (15) -> V3 (100); 5 verified citations. |
| EVAL-14 | Fluff Trap: Vague Passive CTA & Missing Persona | `generic-fluff-trap` | 18 -> 100 | 3 | 4ms | **PASS** | V1 (18) -> V3 (100); 5 verified citations. |
| EVAL-15 | Fluff Trap: Bloated Wall-of-Text Cold Email | `generic-fluff-trap` | 12 -> 100 | 3 | 7ms | **PASS** | V1 (12) -> V3 (100); 5 verified citations. |
| EVAL-16 | Missing Evidence: Zero [E#] Citations in V1 | `missing-evidence` | 23 -> 100 | 3 | 6ms | **PASS** | V1 (23) -> V3 (100); 5 verified citations. |
| EVAL-17 | Missing Evidence: Uncited LinkedIn DM + Thin Email | `missing-evidence` | 23 -> 100 | 3 | 5ms | **PASS** | V1 (23) -> V3 (100); 5 verified citations. |
| EVAL-18 | Boundary: Empty & Malformed Input Rejected Safely | `boundary-malformed` | N/A | 0 | 1ms | **PASS (safely rejected)** | companyName must be at least 2 characters; sellerProduct must be at least 2 characters; sellerValueProp must be at least 10 characters |
| EVAL-19 | Boundary: SSRF Loopback URL Blocked Gracefully | `boundary-malformed` | 23 -> 100 | 2 | 3ms | **PASS** | SSRF loopback blocked safely; recovered with structured signals. |
| EVAL-20 | Boundary: Strict maxRetries=1 Respects Loop Cap | `boundary-malformed` | 23 -> 23 | 1 | 2ms | **PASS** | Respected strict retry bound (1/1). |
| EVAL-21 | V2 Parallel Scout: 4-Tool Fan-Out & Cost Telemetry | `v2-multi-agent` | 23 -> 100 | 2 | 6ms | **PASS** | 4 parallel Scout tools + 7 DAG nodes verified ($0.0051, 12858 tok). |
| EVAL-22 | V2 ROI Quantifier: ACV Scaling, Payback & Inaction Math | `v2-multi-agent` | 23 -> 100 | 2 | 3ms | **PASS** | ACV $250K -> $1400K/yr (2.1mo payback, $117K/mo inaction). |
| EVAL-23 | V2 Multi-Channel: All 4 Artifacts Grounded with [E#] | `v2-multi-agent` | 23 -> 100 | 3 | 5ms | **PASS** | All 4 channels (Day-1 Email, Day-3 DM, Day-7 Memo, Battlecard) cited & converged in V3 (100/100). |
| EVAL-24 | V2 Claim Quarantine: V1 Quarantine -> 100% Verified Final & CRM Export | `v2-multi-agent` | 16 -> 100 | 3 | 7ms | **PASS** | Caught 1 fake cite(s) + 8 ungrounded claim(s); eliminated in V3. Quarantined 8 V1 claims -> 13/13 VERIFIED in Final + HubSpot/CSV/MD exports valid. |
