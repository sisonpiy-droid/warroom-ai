# WarRoom AI — Bounded Agentic Loops (Loops A–G)

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03  
**Runtime Module:** `src/lib/platform/controlPlane.ts` + `src/lib/agent/v3Handlers.ts` + `scripts/worker.mjs`

## Durable Run State Machine
```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> running: Worker Lease Acquired (60s TTL)
  running --> awaiting_approval: Final Step & approvalRequired && !approvedBy
  running --> paused: Operator Pause (lease cleared)
  paused --> queued: Operator Resume
  running --> blocked: Missing Upstream Dependency / Policy Block
  blocked --> queued: Operator Resume or Retry DLQ
  awaiting_approval --> queued: Partner/Admin Approve
  awaiting_approval --> cancelled: Partner/Admin Reject
  running --> failed: Handler Missing / Threw (retryCount < maxRetries)
  running --> dead_letter: retryCount >= maxRetries (default 2)
  failed --> queued: Operator Retry DLQ
  dead_letter --> queued: Operator Retry DLQ
  running --> completed: All Steps Verified or Clean Budget Stop
  running --> cancelled: Operator Cancel
```

## Loops A–G Definitions & Enforcement

| Loop | Default Step Plan (`buildLoopPlan`) | Hard Bounds & Guards | Human Approval & Governance | Status |
|---|---|---|---|---|
| **Loop A: Research (`A_research`)** | `core.retrieve_context` -> `core.external_research` -> `core.audit_evidence` -> `core.synthesize` (or custom `wr.*` chain) | `maxIterations <= 12` (default `6`), `maxElapsedMs <= 180s` (default `60s`), `maxToolCalls <= 40` (default `20`), `MAX_CONCURRENT_RUNS_PER_ORG = 4` | Optional (default OFF) | **Implemented and verified** |
| **Loop B: Adversarial (`B_adversarial`)** | `core.retrieve_context` -> `core.adversarial_challenge` -> `core.synthesize` (+ Outreach 7-node Critic loop) | Bounded iterations; Critic max 3 retries | Optional; required before policy/capital commitment | **Implemented and verified** |
| **Loop C: Decision (`C_decision`)** | `core.retrieve_context` -> `core.adversarial_challenge` -> `core.policy_execute` | Bounded steps + `idempotencyKey` dedup | **Enforced ON by default** (`awaiting_approval`; requires Partner/Admin role via `PATCH /api/control-plane/runs/[id]`) | **Implemented and verified** |
| **Loop D: Execution (`D_execution`)** | `core.retrieve_context` -> `core.policy_execute` | `idempotencyKey` unique per `(org_id, idempotency_key)` + `maxRetries = 2` | **Enforced ON by default** (`APPROVAL_REQUIRED` block if `approvedBy` missing) | **Implemented and verified** |
| **Loop E: Outcome Learning (`E_outcome_learning`)** | `core.retrieve_context` -> `core.synthesize` + `wr.record_winloss_learning` (`/api/winloss-learning`, `/api/outcomes`) | Strictly separates `measured`, `user_reported`, `estimated`, `hypothetical` | **Zero auto-mutation invariant:** `autoMutatedScoringModels: false`; proposals stay `awaiting_human_review` until Partner/Admin review & offline eval | **Implemented and verified** |
| **Loop F: Continuous Monitoring (`F_monitoring`)** | `core.retrieve_context` -> `core.external_research` -> `core.audit_evidence` triggered by `runContinuousMonitorTick` | Daily Vercel cron `0 6 * * *` (`/api/monitor/tick`), SHA-256 canonical text diff, materiality threshold `>= 35`, idempotency `mon_{id}_{hash}`, honest `blocked_waf` | Automatic read-only polling; downstream mutations remain gated | **Implemented and verified** (cron auth requires `CRON_SECRET`) |
| **Loop G: Self-Evaluation (`G_self_eval`)** | `core.retrieve_context` -> `core.audit_evidence` + `auditEvidenceIntegrity` | Bounded audit; reports `0%` evidence coverage honestly when 0 evidence backs claims | Flags stale (`>90d`), circular citations, duplicates, contradictions, unsupported inferences | **Implemented and verified** |

## WarRoom V3 End-to-End 5-Step Account Loop (`wr.*`)
Verified in `test/warroom-v3.test.mjs` (#6), a single durable Control-Plane run chains real domain handlers via `dependencyOutputs`:
1. `wr.research_account` -> SSRF-safe public HTML fetch, verified evidence capture, Account Digital Twin upsert.
2. `wr.map_stakeholders` -> Verified-vs-inferred stakeholder classification gate.
3. `wr.build_business_case` -> Deterministic 4-tier CFO Business Case calculation & persistence.
4. `wr.generate_meeting_brief` -> Authorised calendar event -> evidence-backed Pre-Meeting Brief (`approvalStatus: 'draft'`).
5. `wr.record_winloss_learning` -> Documented deal outcome -> Retrospective Learning Brief (`autoMutatedScoringModels: false`).

## Durable Worker Leases & Crash-Restart Checkpointing
- **Lease Acquisition (`executeRunWithLease`):** Acquires a `60_000ms` (`DEFAULT_LEASE_MS`) lease (`lease_owner`, `lease_expires_at`) on `agent_runs` and extends it per step.
- **Step Checkpointing:** Every step persists `status`, `output_json`, `duration_ms`, `evidence_ids_json`, `telemetry_json`, and increments `checkpoint_step_index` in `agent_runs` / `agent_run_steps`.
- **Recovery (`claimAndExecutePendingRuns`):** Queries `state = 'queued' OR (state = 'running' AND lease_expires_at < NOW())`. Invoked via:
  - Standalone CLI/daemon: `node --import tsx scripts/worker.mjs --once` or `--poll=5000`.
  - Authenticated HTTP/cron endpoint: `GET`/`POST /api/worker/tick`.
- **Verified Recovery Proof:** `test/ascension-v3-core.test.mjs` (#5) executes step 1 (`maxStepsPerTick: 1`), resets the DB connection (simulating process restart), expires the lease, and proves a second worker resumes from step 2 and completes the run.
