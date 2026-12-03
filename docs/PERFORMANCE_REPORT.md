# WarRoom AI — Performance & Observability Report

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03

## 1. Verified Deterministic Local Measurements
Only real measurements produced by recorded repository artifacts and local builds are reported here:

| Measurement | Verified Value | Source Artifact / Command | Conditions |
|---|---|---|---|
| **Core Outreach DAG Eval Latency (24 cases)** | `8.3ms` mean (`4.1ms` bounded-DAG 22-case mean; `2.4ms` single-shot; `3.9ms` 1-retry) | `src/data/eval-results.json` (`npm run eval`) | Local deterministic mode (`hybrid-deterministic`, no external LLM RTT) |
| **Unseen Adversarial Eval Latency (12 cases)** | `6.22ms` mean (range `0.18ms`–`38.38ms`) | `src/data/ascension-eval-results.json` (`npm run eval:ascension`) | Local `node:sqlite` + pure deterministic TypeScript |
| **Deterministic 4-Tier CFO Math** | Sub-millisecond (`0.18ms`–`0.28ms` in `ASC-08`/`ASC-09`) | `src/lib/agent/businessCaseLab.ts` | Browser-safe pure TypeScript; instant recalculation on `/share/[token]` |
| **Production Build & Bundle Hygiene** | `EXIT 0`, 27 compiled routes | `npm run build` (Next.js 15.5.29) | `serverExternalPackages: ['pg']` isolates Node DB/crypto/DNS modules from client bundles |

## 2. Runtime Performance & Concurrency Controls (Implemented)
- **Database Pooling & WAL Concurrency (`src/lib/platform/db.ts`):**
  - PostgreSQL mode uses `pg.Pool` (`max: 10` connections) with real SQL transactions (`BEGIN`/`COMMIT`/`ROLLBACK`) and indexed lookup tables (`idx_agent_runs_org_state`, `idx_agent_runs_lease`, `idx_run_steps_run`, `idx_evidence_org_entity`, `idx_domain_records_lookup`, `idx_monitor_snapshots_monitor`).
  - Local `node:sqlite` mode enables `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON`, `PRAGMA busy_timeout = 5000`, and `BEGIN IMMEDIATE` transactions.
- **Control Plane Concurrency & Execution Bounds (`src/lib/platform/controlPlane.ts`):**
  - Per-org concurrent running workflow cap: `MAX_CONCURRENT_RUNS_PER_ORG = 4`.
  - Hard run budgets: `maxIterations <= 12`, `maxElapsedMs <= 180_000`, `maxToolCalls <= 40`.
  - Worker lease TTL: `DEFAULT_LEASE_MS = 60_000`; batch claim limit `maxRuns = 5` per tick.
- **Network & Fetch Guardrails (`src/lib/platform/ssrf.ts`, `openrouter.ts`, `webhook.ts`):**
  - External fetches enforce abort timeouts (`7s–15s`) and a `350_000`-byte response cap; outbound webhooks enforce a `5s` timeout with `redirect: 'error'`.
- **Model Gateway Caching & Telemetry (`src/lib/platform/modelGateway.ts`):**
  - In-memory SHA-256 keyed TTL response cache plus persistent SQL counters in `gateway_metrics` (`calls`, `cache_hits`, `fallbacks`, `failures`, `total_latency_ms`), exposed via `GET /api/org` (`gatewayMetrics`).

## 3. Observability & Honest Telemetry
- **Zero Fabricated Telemetry:** Control-Plane steps record actual wall-clock `duration_ms` and report `telemetrySource: 'deterministic_local'` with `tokensInput: null`, `tokensOutput: null`, `costUsd: null` whenever deterministic handlers execute. Provider token counts populate only when OpenRouter returns `usage.prompt_tokens` / `usage.completion_tokens` (`telemetrySource: 'provider_reported'`).
- **Audit & Traceability:** Every state change writes to `audit_logs`; Outreach DAG runs emit structured `TraceEvent` / `NodeTelemetry` span records (`spanId`, `parentSpanId`); `GET /api/health` surfaces `storageMode`, `schemaVersion`, `databaseStatus`, `openRouterConfigured`, `registeredHandlers`, and `authSecretConfigured`.

## 4. Unmeasured / Externally Blocked Performance Areas (Honest Disclosure)
- **Live Google-via-OpenRouter LLM Latency (P50/P95) & Token Cost — *Implemented but externally blocked*:** Not measured because the supplied `OPENROUTER_API_KEY` returned `HTTP 401`.
- **PostgreSQL Multi-Tenant Load & Concurrency Benchmarks — *Not implemented / Externally blocked*:** No provisioned PostgreSQL instance or synthetic multi-user load test (e.g., k6/Artillery) has been executed yet. Note also that `loadPlatformState()` in `src/lib/platform/store.ts` currently hydrates bounded slices across tables (`LIMIT 200` runs, `LIMIT 500` memories/evidence); high-volume multi-tenant production workloads should progressively migrate hot read paths to direct per-org SQL queries (as already implemented for `domain_records`, `integrations`, `monitor_snapshots`, and `claimAndExecutePendingRuns`).
