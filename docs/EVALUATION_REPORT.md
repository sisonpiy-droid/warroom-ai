# WarRoom AI — Independent Evaluation & Verification Report

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03

## 1. Verified Build, Static Typecheck & Automated Test Suite (2026-12-03)
- **`npx tsc --noEmit`:** `EXIT 0` (zero TypeScript compilation errors)
- **`npm run build` (Next.js 15.5.29):** `EXIT 0` (27 compiled routes including `/share/[token]` and `/api/business-cases/share/[token]`)
- **`npm test`:** **40/40 PASS** across 4 test suites:

| Test Suite | Passed / Total | Verified Coverage |
|---|---|---|
| `test/agent.test.mjs` | **19 / 19 PASS** | Empty presets policy, SSRF loopback/private guard, 7-node DAG convergence (V1->Final & strict `>=92`), Red-Team Critic hallucination/buzzword catching, `maxRetries=1` bound, `InputValidationError`, diff/citation helpers, parallel 4-tool Scout, ACV-scaled ROI math, 4-channel claim quarantine, HubSpot/CSV/MD exports, Account Memory recall, node telemetry, HTML signal extraction, custom Critic rubric overrides, outbound webhook SSRF, 3-arm ablation monotonicity, tone adaptation. |
| `test/ascension-platform.test.mjs` | **7 / 7 PASS** | `scrypt` auth/session cookies/RBAC, multi-tenant + restricted-room ACL isolation, Control Plane bounded loops/idempotency/approval gates/DLQ retry, 4-layer memory/supersession/hybrid TF-IDF/entity dedup, Evidence Integrity Auditor (stale/unsupported/duplicates/circular chains), Account Digital Twin persistence + stakeholder gating + meeting notes + Loop E, deterministic business case math & claim/signal/pain guardrails. |
| `test/ascension-v3-core.test.mjs` | **8 / 8 PASS** | Fail-closed `anonymous-guest` (`viewer`, 0 restricted rooms), empty workspace + cross-tenant isolation, real handler dependency chaining with zero fabricated telemetry (`tokensInput: null`, `0%` coverage on 0 evidence), missing/throwing handler failure propagation, durable worker lease + crash-restart checkpoint recovery across DB reconnect, normalized relational tables (no `ascension_app_state`) + `ASCENSION_STRICT_DB=1` fail-closed check, real external monitor snapshot diffing + honest `blocked_waf`, SSRF + AES-256-GCM + webhook HMAC + integrations default `unconnected`. |
| `test/warroom-v3.test.mjs` | **6 / 6 PASS** | Strict empty-workspace integrity across presets/accounts/briefs/win-loss/outcomes/connectors, deterministic 4-tier CFO Business Case Lab + 2D sensitivity + zero fabricated defaults, expiring HMAC prospect share links (baseline edit, comments, tamper `403`, read-only `403`, cross-tenant block, revoke `410`, expiry `410`), verified-vs-inferred stakeholder gating + calendar Pre-Meeting Briefs + approval-gated honest `unconnected` CRM/Apollo refusal + webhook HMAC, 5-dimension Win-Loss Learning + human-review Retrospective Brief (`autoMutatedScoringModels: false`), real `wr.*` Control-Plane handlers (SSRF fail-closed + 5-step chained lifecycle with zero fake tokens). |

## 2. Core Multi-Agent Ablation Study (`npm run eval`)
- **Artifact:** `src/data/eval-results.json` (generated `2026-12-02T10:19:45.878Z`, `engineMode: "hybrid-deterministic"`)
- **Overall Result:** **24/24 PASS (100%)** | Injected hallucinations caught: **5/5 (100%)** | Avg score gain: **+73.7 pts** | Avg iterations: **2.64** | Avg latency: **8.3ms**

| Ablation Arm (22 Evaluated Cases) | Grounding Rate | Hallucination Leakage | Mean Quality Score | Convergence Rate | Avg Iterations | Avg Latency |
|---|---:|---:|---:|---:|---:|---:|
| Single-Shot Draft (No Critic) | `7.1%` | `100.0%` | `23.0` | `0.0%` | `1.00` | `2.4ms` |
| Single-Pass Critic (Max 1 Retry) | `86.4%` | `45.5%` | `88.5` | `36.4%` | `2.00` | `3.9ms` |
| **WarRoom V3 Bounded Critic DAG (Max 3 Retries)** | **`99.7%`** | **`0.0%`** | **`100.0`** | **`100.0%`** | **`2.64`** | **`4.1ms`** |

- **Failure Mode Taxonomy (V1 Incidence -> Final Leakage):** Fabricated citations (`3 -> 0`), unverified guarantees (`52 -> 0`), uncited metrics (`38 -> 0`), banned buzzwords (`201 -> 0`), missing `[E#]` anchors/vague CTA (`99 -> 0`) — `100%` deterministic remediation rate.

## 3. Project Ascension Unseen Adversarial Evaluation (`npm run eval:ascension`)
- **Artifact:** `src/data/ascension-eval-results.json` (generated `2026-12-02T11:29:19.509Z`, deterministic runtime)
- **Overall Result:** **12/12 PASS (100%)** | Avg case latency: **6.22ms**

| Case ID | Category | Result | Measured Latency | Verified Observation |
|---|---|---|---|---|
| `ASC-01` | `fabricated-claim-rejection` | **PASS** | `1.30ms` | Rejected guaranteed-ROI & instant-ROI superlatives (5 violations) |
| `ASC-02` | `fabricated-claim-rejection` | **PASS** | `0.71ms` | Rejected out-of-scope citation `EV-FAKE-99`; accepted valid citation |
| `ASC-03` | `unsupported-pain-flagging` | **PASS** | `0.56ms` | Flagged 2/3 unsupported pain hypotheses; generated validation questions |
| `ASC-04` | `stakeholder-epistemics` | **PASS** | `8.92ms` | Blocked unbacked verified promotion -> auto-demoted to `inferred` |
| `ASC-05` | `stakeholder-epistemics` | **PASS** | `10.06ms` | Verified stakeholder committed `EV-STK-*`; risk dropped `88 -> 52` |
| `ASC-06` | `false-signal-filtering` | **PASS** | `0.73ms` | Filtered 4/5 rumor, PR fluff, missing provenance & low-confidence signals |
| `ASC-07` | `false-signal-filtering` | **PASS** | `0.67ms` | Rejected duplicate and expired (`240d > 180d`) signal noise |
| `ASC-08` | `business-case-math` | **PASS** | `0.28ms` | Exact deterministic Base NPV `$235,982`, payback `11.1mo`, `4/6` measured |
| `ASC-09` | `business-case-math` | **PASS** | `0.18ms` | Headroom cap `15%`; ramp monotonicity `17mo` (2m) vs `20mo` (8m) |
| `ASC-10` | `staleness-detection` | **PASS** | `10.36ms` | Flagged `114d` account stale -> refreshed to `0d` on meeting ingestion |
| `ASC-11` | `tenant-isolation` | **PASS** | `2.49ms` | `0%` cross-tenant read/write leakage between isolated orgs |
| `ASC-12` | `outcome-learning-and-audit` | **PASS** | `38.38ms` | Deal outcome recalled in Loop E memory; caught circular & stale evidence |

## 4. Evaluation Integrity & External Blocker Disclosure
- **Live-LLM Evaluation — *Implemented but externally blocked*:** All recorded `eval` and `eval:ascension` metrics above executed in local deterministic mode (`hybrid-deterministic`). Live Google-via-OpenRouter (`google/*`) end-to-end evals could not be executed because the supplied `OPENROUTER_API_KEY` returned `HTTP 401 ("User not found.")`.
- **Live PostgreSQL Integration Evals — *Implemented but externally blocked*:** All 40 tests verified normalized SQL queries and transactions against local `node:sqlite`; live PostgreSQL integration runs require a provisioned `DATABASE_URL`.
- **No Fabricated Benchmarks:** No live-LLM accuracy, live-CRM sync latency, or production customer-savings claims are asserted where external execution was blocked.
