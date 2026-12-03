# WarRoom AI — Deployment & Operations Guide

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03  
**Framework:** Next.js 15.5.29 (`nodejs` runtime API routes, `serverExternalPackages: ['pg']`)

## 1. Environment Variables

| Variable | Required in Prod | Default / Behavior When Unset | Purpose |
|---|---|---|---|
| `DATABASE_URL` | **Yes (Production)** | Local `node:sqlite` (`.ascension-data/warroom-ai.v3.sqlite` or `/tmp/ascension-v3/` on Vercel; `durableProduction: false`) | PostgreSQL 15+ connection string (`pg.Pool`, `max: 10`; TLS enabled for non-localhost). |
| `ASCENSION_STRICT_DB` | **Yes (`1`)** | Unset allows SQLite dev fallback | Set `ASCENSION_STRICT_DB=1` to fail closed with `DATABASE_NOT_CONFIGURED` if `DATABASE_URL` is missing. |
| `AUTH_SECRET` | **Yes (>=32 chars)** | Ephemeral per-process random secret | HMAC-SHA256 signing key for `HttpOnly` session cookies (and fallback for share/credential keys). |
| `CREDENTIAL_ENCRYPTION_KEY` | **Yes (>=32 chars)** | Falls back to `AUTH_SECRET` or ephemeral dev key | Master key for AES-256-GCM integration credential vault (`CREDENTIAL_ENCRYPTION_KEY_V2` supported for key rotation). |
| `SHARE_LINK_SECRET` | **Recommended (>=32 chars)** | Falls back to `AUTH_SECRET` or dev default | Server HMAC signing secret for expiring prospect business-case share tokens (`/share/[token]`). |
| `OPENROUTER_API_KEY` | **Required for live Google LLM** | Graceful deterministic / public-web execution | OpenRouter key restricted in code to `google/*` models pinned to `["google-vertex", "google-ai-studio"]` with `allow_fallbacks: false`. |
| `CRON_SECRET` | **Yes for scheduled cron/worker ticks** | Rejects scheduler `Bearer` auth | Timing-safe Bearer secret authorizing Vercel Cron / external schedulers on `/api/monitor/tick` and `/api/worker/tick`. |
| `ASCENSION_DATA_DIR` | Optional (Local/CI) | `<cwd>/.ascension-data` | Override directory for local `node:sqlite` file in dev/test. |

## 2. Database Migration (`0002_ascension_v3_normalized.sql`)
```bash
npm ci
DATABASE_URL="postgresql://..." npm run db:migrate
```
- `scripts/migrate.mjs` applies `db/migrations/0002_ascension_v3_normalized.sql` (19 normalized operational tables + `ascension_schema_migrations`) idempotently.
- When `DATABASE_URL` is unset, `npm run db:migrate` exits `0` with a notice and local dev auto-initializes identical normalized SQLite tables via `src/lib/platform/db.ts`.

## 3. Verification & Build Commands
```bash
npx tsc --noEmit           # Verified EXIT 0 (2026-12-03)
npm test                   # Verified 40/40 PASS across 4 test suites (2026-12-03)
npm run eval               # Optional: 24-case deterministic outreach ablation suite
npm run eval:ascension     # Optional: 12-case deterministic unseen adversarial suite
npm run build              # Verified EXIT 0 — 27 compiled routes (Next.js 15.5.29)
```

## 4. Background Worker & Scheduled Monitoring
- **Vercel Cron (`vercel.json`):** Configured daily at `0 6 * * *` (UTC 06:00) targeting `GET /api/monitor/tick` with `Authorization: Bearer ${CRON_SECRET}`.
- **Persistent Background Worker Daemon (`scripts/worker.mjs`):**
  ```bash
  # Process one pending/expired-lease batch and exit:
  node --import tsx scripts/worker.mjs --once

  # Run long-lived polling worker daemon (5s interval):
  node --import tsx scripts/worker.mjs --poll=5000
  ```
- **Serverless Worker Tick:** Schedule an authenticated `GET` or `POST` to `/api/worker/tick` with `Authorization: Bearer ${CRON_SECRET}` if not hosting a standalone worker container.

## 5. Post-Deploy Health Verification
Inspect `GET /api/health` (`HTTP 200`) and verify:
- `status: "ok"`, `version: "3.0.0"`, `llmPolicy: "google-only-openrouter"`
- `schemaVersion: "0002_ascension_v3_normalized"`
- `databaseStatus.engine === "postgresql"` and `databaseStatus.durableProduction === true` (after provisioning `DATABASE_URL`)
- `authSecretConfigured === true` and `openRouterConfigured === true` (plus `POST /api/test-model` returning `ok: true` once a valid funded `OPENROUTER_API_KEY` is supplied)
- `registeredHandlers` includes all 11 handlers (`6 core.*` + `5 wr.*`).
