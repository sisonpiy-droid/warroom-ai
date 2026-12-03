# WarRoom AI — Data Model & Migrations

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03  
**Primary Migration:** `db/migrations/0002_ascension_v3_normalized.sql` (`SCHEMA_VERSION = '0002_ascension_v3_normalized'`)  
**Migration Runner:** `npm run db:migrate` (`scripts/migrate.mjs`)  
**Persistence Adapter:** `src/lib/platform/db.ts` + `src/lib/platform/store.ts`

## Architectural Upgrade from Legacy Blob
Migration `0002_ascension_v3_normalized.sql` completely replaces the legacy single-row JSONB `ascension_app_state` blob from `0001_ascension_core.sql` with **19 normalized operational relational tables plus `ascension_schema_migrations`** (20 tables total). Test `test/ascension-v3-core.test.mjs` (#6) asserts that the normalized tables exist and that `ascension_app_state` does not exist.

## Normalized Schema Inventory (`0002_ascension_v3_normalized.sql`)

| # | Table | Primary Key / Unique Keys | Purpose |
|---|---|---|---|
| 0 | `ascension_schema_migrations` | `version` | Idempotent migration version tracking (`0002_ascension_v3_normalized`). |
| 1 | `organisations` | `id`, UNIQUE `slug` | Tenant root (`app_slug`, `retention_days`, `settings_json`). |
| 2 | `users` | `id`, UNIQUE `email` | Salted `scrypt` password hashes (`password_hash`, `password_salt`). |
| 3 | `memberships` | `(org_id, user_id)` | Per-org RBAC (`admin`, `partner`, `analyst`, `viewer`) + `restricted_room_ids_json`. |
| 4 | `sessions` | `id`, UNIQUE `token_hash` | SHA-256 hashed session tokens, `csrf_token`, `expires_at` index. |
| 5 | `agent_runs` | `id`, UNIQUE `(org_id, idempotency_key)` | Durable Control Plane runs: state machine, budgets, approvals, `lease_owner`, `lease_expires_at`, `checkpoint_step_index`. |
| 6 | `agent_run_steps` | `id`, UNIQUE `(run_id, step_id)` | Per-step execution records: `handler_key`, `depends_on_json`, `input_json`, `output_json`, `duration_ms`, `telemetry_json`, `error`. |
| 7 | `entities` | `id`, UNIQUE `(org_id, canonical_key)` | Canonicalized Account/Entity Digital Twins with `aliases_json` & longitudinal `snapshots_json`. |
| 8 | `entity_edges` | `id` | Temporal observed vs inferred relationship graph (`epistemic_type`, `confidence`, `evidence_ids_json`, `valid_from`, `valid_until`). |
| 9 | `memory_items` | `id` | 4-layer (`working`, `episodic`, `semantic`, `procedural`) immutable org memory with `superseded_by` lineage & `restricted_room_id`. |
| 10 | `evidence_ledger` | `id` | Epistemic provenance ledger (`classification`, `source_url`, `document_ref`, `excerpt`, `source_reliability`, `cited_evidence_ids_json`, `contradicts_evidence_ids_json`, `content_hash`). |
| 11 | `outcomes` | `id` | Loop E Outcome Ledger separating `metric_basis` (`measured`, `user_reported`, `estimated`, `hypothetical`). |
| 12 | `monitors` | `id` | Loop F external URL monitor configs (`target_url`, `cadence_minutes`, `cron_expression`, `last_status`, `last_http_status`, `last_content_hash`). |
| 13 | `monitor_snapshots` | `id` | Persisted canonical text snapshots (`content_hash`, `extracted_text`, `diff_summary`, `materiality_score`, `fetched_at`). |
| 14 | `notifications` | `id` | Org-scoped `info`/`warning`/`critical` alerts linked to `entity_id`/`run_id`. |
| 15 | `integrations` | `id`, UNIQUE `(org_id, provider)` | Per-org AES-256-GCM encrypted credentials (`encrypted_config`, `key_version`), live verification status (`unconnected`, `connected`, `degraded`, `auth_error`), `field_mapping_json`, `sync_history_json`. |
| 16 | `webhook_deliveries` | `id`, UNIQUE `(org_id, provider, event_id)` | Idempotent webhook/calendar event deduplication ledger (`payload_hash`, `verified`). |
| 17 | `audit_logs` | `id` | Immutable per-org audit trail (`actor_id`, `actor_role`, `action`, `resource_type`, `resource_id`, `details_json`). |
| 18 | `domain_records` | `id`, UNIQUE `(org_id, record_type, entity_key)` | Versioned tenant-scoped domain store for WarRoom V3 artifacts: `cfo_business_case`, `business_case_share`, `meeting_brief`, `win_loss_learning`, and account domain payloads. |
| 19 | `gateway_metrics` | `route_key` | Persistent Model Gateway telemetry (`calls`, `cache_hits`, `fallbacks`, `failures`, `total_latency_ms`). |

## Dual-Mode Database Runtime & External Blocker Status
- **PostgreSQL 15+ (`DATABASE_URL` configured) — *Implemented but externally blocked*:** Connects via `pg.Pool` (`max: 10`), auto-applies `0002_ascension_v3_normalized.sql`, runs real `BEGIN`/`COMMIT`/`ROLLBACK` transactions, and reports `engine: 'postgresql'`, `durableProduction: true` on `GET /api/health`. **Blocker:** No PostgreSQL instance is provisioned in the current environment.
- **Strict Production Fail-Closed Guard (`ASCENSION_STRICT_DB=1`) — *Implemented and verified*:** When `ASCENSION_STRICT_DB=1` and `DATABASE_URL` is unset, `getDb()` throws `DATABASE_NOT_CONFIGURED` instead of falling back to SQLite (proven in `test/ascension-v3-core.test.mjs` #6).
- **Local Normalized SQLite (`node:sqlite`, dev/test) — *Implemented and verified*:** Creates identical normalized tables in `.ascension-data/warroom-ai.v3.sqlite` (or `$ASCENSION_DATA_DIR`, or `/tmp/ascension-v3/` on Vercel) with `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`, and `BEGIN IMMEDIATE` transactions. Reports `durableProduction: false` honestly via `/api/health` and `/api/auth/me`.
