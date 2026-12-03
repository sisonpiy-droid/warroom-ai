# WarRoom AI — Integrations & External Credentials Matrix

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03

## Honesty & Credential Security Invariants
- **Default Unconnected Invariant:** Every CRM, calendar, and enrichment connector defaults strictly to `status: 'unconnected'` (`hasCredentials: false`) until tenant credentials are saved and pass a live HTTP verification probe (`configureWarRoomConnector` / `configureAndTestIntegration`). Unconnected connectors never display green/connected status or fake a successful CRM sync (`test/warroom-v3.test.mjs` #1 & #4; `test/ascension-v3-core.test.mjs` #8).
- **Encrypted Credential Vault (`src/lib/platform/crypto.ts`):** Saved per-org secrets are encrypted at rest with AES-256-GCM (`v1:<iv>:<tag>:<ciphertext>`) in the `integrations` table (`encrypted_config`, `key_version`). Webhook secrets are stored as SHA-256 hashes (`webhook_secret_hash`).

## Integration Status Matrix

| Integration / Surface | Implementation | Status | Verification / Blocker Details |
|---|---|---|---|
| **Google-Only OpenRouter AI Gateway** (`google/*` -> `["google-vertex", "google-ai-studio"]`, `allow_fallbacks: false`) | `src/lib/platform/openrouter.ts`, `src/lib/platform/modelGateway.ts`, `src/lib/agent/llm.ts`, `POST /api/test-model` | **Implemented but externally blocked** | Supplied `OPENROUTER_API_KEY` returned `HTTP 401 ("User not found.")`. Rejects non-Google models with `POLICY_BLOCKED`; degrades gracefully to deterministic/public-web execution. |
| **Salesforce CRM** (`instanceUrl` + OAuth2 Bearer `accessToken`) | `src/lib/agent/crmCalendarConnectors.ts`, `/api/connectors` | **Implemented but externally blocked** | Verifies `{instanceUrl}/services/data/v61.0/limits`; syncs human-approved briefs & CFO cases to `/services/data/v61.0/sobjects/Task`. Defaults `unconnected` until org credentials are configured. |
| **HubSpot CRM** (Private App Bearer `accessToken`) | `src/lib/agent/crmCalendarConnectors.ts`, `/api/connectors` | **Implemented but externally blocked** | Verifies `api.hubapi.com/crm/v3/objects/deals?limit=1`; syncs human-approved briefs & CFO cases to `/crm/v3/objects/notes`. Defaults `unconnected`. |
| **Google Calendar** (OAuth2 `accessToken` + webhook/event ingest) | `src/lib/agent/crmCalendarConnectors.ts`, `/api/connectors`, `/api/meeting-briefs` | **Implemented and verified** (event ingest -> brief + HMAC verify); **Implemented but externally blocked** (live OAuth polling) | Verifies `googleapis.com/calendar/v3/users/me/calendarList?maxResults=1`; idempotent delivery tracking in `webhook_deliveries`. Defaults `unconnected`. |
| **Microsoft Outlook Calendar** (Graph OAuth2 `accessToken` + event ingest) | `src/lib/agent/crmCalendarConnectors.ts`, `/api/connectors`, `/api/meeting-briefs` | **Implemented and verified** (event ingest -> brief); **Implemented but externally blocked** (live Graph API) | Verifies `graph.microsoft.com/v1.0/me/calendars?$top=1`. Defaults `unconnected`. |
| **Apollo Enrichment** (`apiKey` -> `X-Api-Key`) | `src/lib/agent/crmCalendarConnectors.ts`, `PATCH /api/connectors` (`action: 'enrich_apollo'`) | **Implemented but externally blocked** | Verifies `api.apollo.io/v1/auth/health`; enriches contacts tagged `independently_verified` via `/v1/people/match`. Defaults `unconnected` and refuses fake matches. |
| **Platform Integration Vault (14 Catalog Providers)** (`affinity`, `attio`, `hubspot`, `salesforce`, `zendesk`, `freshdesk`, `intercom`, `pagerduty`, `slack`, `google_drive`, `carta`, `docsend`, `gong`, `google_calendar`) | `src/lib/platform/integrations.ts`, `/api/integrations` | **Implemented but externally blocked** | Encrypted storage, field mappings, live HTTP verification probes, and disconnect flow verified (`test/ascension-v3-core.test.mjs` #8); requires org credentials. |
| **SSRF-Hardened Public Web Retrieval & Monitoring** | `src/lib/platform/ssrf.ts`, `src/lib/agent/tools.ts`, `src/lib/platform/monitor.ts` | **Implemented and verified** | Works without paid API keys; blocks loopback/RFC1918/metadata/DNS rebinding; reports WAF 403/429 honestly as `blocked_waf`. |
| **Outbound Webhooks (`slack` / `hubspot` / `zapier`)** | `src/app/api/webhook/route.ts`, `src/lib/agent/webhook.ts` | **Implemented and verified** | HTTPS-only SSRF check, `redirect: 'error'`, dry-run payload compiler, live delivery on explicit user trigger (`test/agent.test.mjs` #17). |
| **Structured Data Exports (HubSpot JSON, 3-Step CSV, Markdown)** | `src/lib/agent/exporter.ts`, `GET /api/outcomes?format=markdown`, `GET /api/org?export=1` | **Implemented and verified** | Formula-injection hardened CSV and sanitized exports verified (`test/agent.test.mjs` #12). |
| **Scheduled Cron Monitoring (`0 6 * * *`)** | `vercel.json`, `GET`/`POST /api/monitor/tick`, `GET`/`POST /api/worker/tick` | **Implemented and verified** (requires `CRON_SECRET` in deployed environment) | Daily UTC 06:00 schedule in `vercel.json`; timing-safe `Bearer ${CRON_SECRET}` scheduler auth. |
| **Interactive OAuth2 Browser Redirect Flows & SSO/SAML** | Not yet wired | **Not implemented** | Connectors accept verified OAuth2 Bearer access tokens / Private App tokens via encrypted vault; interactive browser OAuth dance and SAML SSO remain unimplemented. |

## Required Production Credentials
- **Core Runtime:** `DATABASE_URL` (PostgreSQL 15+), `ASCENSION_STRICT_DB=1`, `AUTH_SECRET` (>=32 chars), `CREDENTIAL_ENCRYPTION_KEY` (>=32 chars), `SHARE_LINK_SECRET`, `CRON_SECRET`.
- **Live Google LLM:** Funded, valid `OPENROUTER_API_KEY` (only `google/*` models routed to Google Vertex / AI Studio).
- **Per-Tenant Connectors (Optional, via `/api/connectors` or `/api/integrations`):** Customer Salesforce, HubSpot, Google Calendar, Outlook Calendar, or Apollo tokens.
