# WarRoom AI — Known Limitations & Honest Gaps

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03

## 1. External Blockers (Implemented in Code, Blocked Externally)
1. **OpenRouter Live LLM Auth (`HTTP 401`) — *Implemented but externally blocked*:**
   - The supplied `OPENROUTER_API_KEY` returned `HTTP 401 ("User not found.")` on OpenRouter.
   - Code strictly enforces Google-only models (`google/*`) pinned to `["google-vertex", "google-ai-studio"]` (`allow_fallbacks: false`) in `src/lib/platform/openrouter.ts`, and degrades transparently to deterministic/public-web execution. Live LLM quality, latency, and token telemetry remain unverified until a valid key is provisioned.
2. **Managed PostgreSQL Provisioning (`DATABASE_URL`) — *Implemented but externally blocked*:**
   - No managed PostgreSQL instance is provisioned in the current environment.
   - Migration `db/migrations/0002_ascension_v3_normalized.sql` (19 normalized operational tables + `ascension_schema_migrations`), `pg.Pool` adapter, and `ASCENSION_STRICT_DB=1` fail-closed guard are implemented and verified, while dev/test runs on normalized local `node:sqlite`. On Vercel without `DATABASE_URL`, SQLite writes to ephemeral `/tmp/ascension-v3/` (`durableProduction: false`).
3. **External CRM, Calendar & Enrichment Credentials — *Implemented but externally blocked*:**
   - Salesforce, HubSpot, Google Calendar, Outlook Calendar, Apollo (`/api/connectors`), and the 14-provider platform vault (`/api/integrations`) default honestly to `unconnected` until tenant credentials are saved (AES-256-GCM encrypted) and pass live HTTP probe verification. Unconnected connectors never fake sync success.

## 2. Partially Implemented Capabilities
- **Uniform CSRF / Same-Origin Checks (`src/lib/platform/crypto.ts`):** `verifySameOriginRequest` is enforced on 9 V3 mutation routes (`/api/org`, `/api/control-plane/runs`, `/api/monitor/tick`, `/api/integrations`, `/api/connectors`, `/api/business-cases`, `/api/business-cases/share`, `/api/meeting-briefs`, `/api/winloss-learning`). Six legacy mutation routes (`/api/accounts`, `/api/memory`, `/api/evidence`, `/api/outcomes`, `/api/assistant`, `/api/control-plane/runs/[id]`) plus `/api/auth/*` currently rely on `SameSite=Lax` HttpOnly cookies; `sessions.csrf_token` is issued but not yet validated via request headers.
- **Hot-Path State Hydration (`src/lib/platform/store.ts`):** While `domain_records`, `integrations`, `monitor_snapshots`, and `claimAndExecutePendingRuns` query SQL directly per org, `loadPlatformState()` still hydrates bounded table slices (`LIMIT 200` runs, `LIMIT 500` memories/evidence) for legacy platform helpers and should be refactored to per-org SQL queries before high-scale multi-tenant load.
- **Ephemeral Dev Fallbacks for Missing Secrets:** If `AUTH_SECRET`, `CREDENTIAL_ENCRYPTION_KEY`, or `SHARE_LINK_SECRET` are omitted in production, the runtime falls back to process-local/default signing keys that invalidate sessions or break cross-instance share links across cold starts.

## 3. Not Implemented
- **Enterprise SSO / SAML / OIDC:** Password (`scrypt`) + HMAC HttpOnly session auth only.
- **Interactive OAuth2 Browser Redirect Flows:** Connectors accept verified OAuth2 Bearer / Private App / API key tokens directly rather than performing browser OAuth callback handshakes.
- **Automated Tenant Purge Endpoint (`DELETE /api/org`):** `GET /api/org?export=1` exists, but `DELETE /api/org` is not currently mounted in `src/app/api/org/route.ts`.
- **Multi-User Production Load Testing & Live-LLM Benchmarks:** Not executed until PostgreSQL and valid `OPENROUTER_API_KEY` are available.

## 4. Operational & Product Boundaries (Intentionally Deferred with Justification)
- **Bot/WAF-Protected Websites:** Target domains behind Cloudflare/WAF returning HTTP 403/429 are reported honestly as `blocked_waf` / `unreachable` — WarRoom AI never bypasses access controls or fabricates quotes.
- **Meeting-Prep Time Savings:** Any prep-time reduction target (e.g., 2h -> 15m) is explicitly labeled a **pilot hypothesis** until backed by measured baseline vs. actual logs in the Outcome Ledger (`/api/outcomes`).
- **No Autonomous Scoring Mutation:** Win-Loss Learning (Loop E) emits proposals with `autoMutatedScoringModels: false`; human Partner/Admin review and offline evaluation are required before changing rubrics or prompts.
- **Hybrid TF-IDF Instead of Dense Embeddings (`pgvector`):** Chosen intentionally for deterministic sub-10ms local retrieval without external embedding dependencies; `pgvector` upgrade deferred post-PostgreSQL provisioning.
- **No Autonomous External Sending:** WarRoom AI never sends unsolicited cold emails or mutates CRM records without explicit human approval and connected credentials.
