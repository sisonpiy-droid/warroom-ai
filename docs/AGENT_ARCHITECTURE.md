# WarRoom AI — Agent Architecture & Scoped Capabilities

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03

## Scoped Specialist Agent Registry (`src/lib/platform/appConfig.ts`)
Every agent is registered with explicit capability bounds, allowed tools, approval gates, iteration limits, and timeouts:

| Agent ID | Name | Allowed Tools | Requires Approval For | Bounds | Default Loop |
|---|---|---|---|---|---|
| `wr_account_researcher` | Evidence-Backed Account & Stakeholder Researcher | `ssrf_web_scraper`, `entity_twin_store`, `evidence_register` | `external_crm_sync` | `maxIterations: 4`, `timeoutMs: 25_000` | `A_research` |
| `wr_business_case_modeller` | CFO-Ready Collaborative Business Case Modeller | `deterministic_roi_calculator`, `battlecard_builder` | `send_customer_proposal` | `maxIterations: 3`, `timeoutMs: 20_000` | `G_self_eval` |

## Real Executable Control-Plane Handlers (11 Registered)
Unlike simulated step logs, `src/lib/platform/controlPlane.ts` executes real registered TypeScript handlers with strict dependency output chaining and failure propagation (missing or throwing handlers transition the run to `failed` / `dead_letter`; unsatisfied dependencies transition to `blocked`):

- **Core Platform Handlers (6 — `src/lib/platform/controlPlane.ts`):**
  1. `core.retrieve_context` — Scoped org memory & evidence retrieval + gap detection.
  2. `core.external_research` — SSRF-safe public URL extraction (`safeFetchExternal`) + optional HN Algolia discovery.
  3. `core.audit_evidence` — Contradiction, low-reliability (`< 50`), and zero-evidence uncertainty checks.
  4. `core.synthesize` — Evidence-cited narrative synthesis (Google OpenRouter when available; deterministic synthesis fallback) + episodic memory write.
  5. `core.adversarial_challenge` — Pre-mortem & single-source corroboration challenge generator.
  6. `core.policy_execute` — Enforces explicit `approvedBy` signature when `approvalRequired === true` (`blocked` / `APPROVAL_REQUIRED` otherwise).
- **WarRoom V3 Domain Handlers (5 — `src/lib/agent/v3Handlers.ts`):**
  7. `wr.research_account` — SSRF-safe HTML fetch (`extractHtmlSignals` + `extractCanonicalReadableText`), verified evidence recording, and Account Digital Twin upsert. Fails closed on `SSRF_BLOCKED`.
  8. `wr.map_stakeholders` — Processes stakeholders through `addOrVerifyStakeholder`, enforcing verified-vs-inferred provenance gating (auto-demotes unbacked `verified` requests to `inferred` with warnings).
  9. `wr.build_business_case` — Executes deterministic 4-tier CFO Business Case Lab calculation (`saveOrgCfoBusinessCase`) and records evidence tagged `verified_fact` (`cfo_ready`) or `hypothesis`.
  10. `wr.generate_meeting_brief` — Ingests authorised calendar event payload via `ingestCalendarEventAndBuildBrief`, mapping attendees against verified vs inferred stakeholders.
  11. `wr.record_winloss_learning` — Records 5-dimension win-loss outcome + generates human-review Retrospective Learning Brief with `autoMutatedScoringModels: false`.

## Outreach Studio 7-Node Bounded Critic DAG (`src/lib/agent/engine.ts`)
Dedicated multi-agent outreach pipeline exposed at `POST /api/run`:
1. `orchestrator` — Validates request (`InputValidationError`), checks domain Account Memory, resolves LLM runtime.
2. `scout` — Parallel 4-tool fan-out (SSRF-safe HTML fetch, commercial/security/tech signal extraction, trigger synthesis, evidence indexing `[E1..En]`).
3. `strategist` — Maps 3 buying-committee personas (Champion, Economic Buyer, Technical Blocker) and objection trees.
4. `quantifier` — Runs parallel deterministic ACV-scaled ROI & cost-of-inaction modeling.
5. `writer` — Drafts 4 grounded channels (Day-1 Cold Email, Day-3 LinkedIn DM, Day-7 Executive Memo, Competitive Battlecard).
6. `critic` — Deterministic sentence-level Red-Team Auditor (`src/lib/agent/critic.ts`) scoring 5 weighted dimensions (Evidence Grounding 25, Specificity vs Fluff 20, Persona Fit 20, Unverified Claim Penalty 20, CTA Clarity 15), quarantining fabricated citations/unverified claims/buzzwords and looping up to `maxRetries` (1–3).
7. `exporter` — Compiles HubSpot JSON, 3-step CSV (formula-injection hardened), and Executive Markdown Brief.

**Benchmarked Ablation Justification (`src/data/eval-results.json`, deterministic mode, 22 cases):**
- Single-Shot Draft (No Critic): `7.1%` grounding, `100%` hallucination leakage, mean score `23`.
- 1-Retry Critic: `86.4%` grounding, `45.5%` hallucination leakage, mean score `88.5`.
- WarRoom V3 Bounded Critic DAG (Max 3 Retries): `99.7%` grounding, `0%` hallucination leakage, mean score `100` (`+73.7` avg score lift, `2.64` avg iterations).

## Google-Only OpenRouter Policy & Honest Telemetry
- **Strict Vendor & Infrastructure Pinning (`src/lib/platform/openrouter.ts`):**
  - Endpoint: `https://openrouter.ai/api/v1/chat/completions`.
  - Models: Strictly `google/*` (`isAllowedGoogleModel` / `normalizeGoogleModelId` reject OpenAI, Anthropic, and all non-Google models with `POLICY_BLOCKED`).
  - Provider Routing: `provider: { only: ["google-vertex", "google-ai-studio"], allow_fallbacks: false }`.
  - Verified Model Catalog: `google/gemini-3.7-flash` (default), `google/gemini-3.8-flash`, `google/gemini-3.1-pro-preview` (reasoning), `google/gemini-3.5-flash-lite` (fast), `google/gemma-4-31b-it:free`, `google/gemini-3.1-flash-image`, `google/gemini-3-pro-image`.
- **Task Routing (`src/lib/platform/modelGateway.ts`):**
  - `deterministic_math` -> ALWAYS runs in validated TypeScript (`deterministic-ts-calculator-v2`); LLMs are never sole calculators.
  - `fast_extract` -> `google/gemini-3.5-flash-lite` (when OpenRouter active) with deterministic fallback.
  - `deep_reasoning` -> `google/gemini-3.1-pro-preview` (when OpenRouter active) with deterministic fallback.
- **External Blocker & Honest Telemetry:** The supplied `OPENROUTER_API_KEY` returned `HTTP 401 ("User not found.")` on OpenRouter. All live-LLM paths degrade transparently to deterministic/public-web execution and emit `telemetrySource: 'deterministic_local'`, `tokensInput: null`, `tokensOutput: null`, `costUsd: null` — zero fabricated token or dollar estimates.
