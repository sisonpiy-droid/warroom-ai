# WarRoom AI — Changelog

## [3.0.0 — Project Ascension V3] — 2026-12-03
### Added
- **Normalized Relational Schema (`db/migrations/0002_ascension_v3_normalized.sql`):** Replaced legacy single-row `ascension_app_state` JSONB blob with 19 normalized operational tables plus `ascension_schema_migrations`, backed by `pg.Pool` (`DATABASE_URL`) and local normalized `node:sqlite` (WAL + FK) with fail-closed `ASCENSION_STRICT_DB=1` (`src/lib/platform/db.ts`, `src/lib/platform/store.ts`, `scripts/migrate.mjs`).
- **Real Executable Agent Runtime & Durable Worker (`src/lib/platform/controlPlane.ts`, `src/lib/agent/v3Handlers.ts`, `scripts/worker.mjs`, `/api/worker/tick`):** Registered 11 real step handlers (`6 core.*` + `5 wr.*`: `wr.research_account`, `wr.map_stakeholders`, `wr.build_business_case`, `wr.generate_meeting_brief`, `wr.record_winloss_learning`) with dependency output chaining, failure propagation, 60-second worker leases, crash-restart checkpoint recovery, and zero fabricated token/cost telemetry.
- **4-Tier Epistemic CFO Business Case Laboratory (`src/lib/agent/businessCaseLab.ts`, `/api/business-cases`, `BusinessCaseLabView.tsx`):** Enforced `customer_provided`, `independently_verified`, `seller_assumption`, and `ai_hypothesis` line-item provenance, zero fabricated baseline savings (`$0` default), Conservative/Base/Aggressive 3-year ROI/NPV/payback modeling, 2D sensitivity matrix, and explicit pilot-hypothesis disclosure.
- **Expiring HMAC-Signed Collaborative Prospect Share Links (`src/lib/agent/businessCaseShare.ts`, `/api/business-cases/share`, `/api/business-cases/share/[token]`, `/share/[token]`):** Added cryptographically signed, expiring, revocable prospect links supporting live customer baseline edits (auto-tagged `customer_provided`), revision tracking, review comments, and tenant isolation.
- **CRM, Calendar & Enrichment Connectors + Pre-Meeting Briefs (`src/lib/agent/crmCalendarConnectors.ts`, `/api/connectors`, `/api/meeting-briefs`, `MeetingsBriefsView.tsx`, `IntegrationsView.tsx`):** Added AES-256-GCM encrypted connector vault for Salesforce, HubSpot, Google Calendar, Outlook Calendar, and Apollo (honestly defaulting to `unconnected`), calendar event ingestion with HMAC verification, attendee stakeholder reconciliation, and approval-gated CRM sync.
- **Human-Review-Gated Win-Loss Learning Loop (`src/lib/agent/winLossLearning.ts`, `/api/winloss-learning`, `WinLossLearningView.tsx`):** Added 5-dimension win-loss outcome recording and Retrospective Learning Brief generation with enforced `autoMutatedScoringModels: false` governance.
- **Google-Only OpenRouter AI Gateway (`src/lib/platform/openrouter.ts`, `src/lib/platform/modelGateway.ts`, `src/lib/agent/llm.ts`):** Enforced `google/*` models only, pinned to `["google-vertex", "google-ai-studio"]` with `allow_fallbacks: false`, degrading gracefully to deterministic/public-web execution when unavailable.
- **Real External Continuous Monitoring (`src/lib/platform/monitor.ts`, `vercel.json`):** Added `monitor_snapshots` SHA-256 canonical text diffing, materiality scoring (`>= 35`), honest `blocked_waf` reporting, and daily UTC 06:00 Vercel cron (`0 6 * * *`).
- **Expanded Verification Suite (`test/ascension-v3-core.test.mjs`, `test/warroom-v3.test.mjs`):** Expanded automated test suite to **40/40 PASS** across 4 suites, verified `npx tsc --noEmit` (`EXIT 0`), and verified Next.js 15.5.29 production build (`EXIT 0`, 27 compiled routes).
- **Section 19 Documentation Suite (`docs/`):** Updated 14 core architecture, security, evaluation, deployment, and audit docs and added `docs/PRODUCT_READINESS.md` with explicit external blocker disclosures.

### Security & Integrity Fixes
- Eliminated unauthenticated admin fallback: anonymous callers strictly resolve to read-only `anonymous-guest` (`viewer`, zero restricted rooms).
- Enforced Strict Empty-Workspace Data Policy: zero hardcoded preset companies, stakeholders, meetings, or synthetic ROI defaults (`STARTUP_PRESETS = []`, `KNOWN_PROFILES = []`).
- Added DNS-rebinding SSRF protection (`src/lib/platform/ssrf.ts`), AES-256-GCM credential encryption, timing-safe webhook/share HMAC verification, and same-origin checks (`verifySameOriginRequest`) on V3 mutation endpoints.

## [Ascension 2.x / Initial Platform Preview] — 2026-12-02
- Introduced initial shared platform concepts (`0001_ascension_core.sql`), Account Digital Twin foundation, 4-layer memory, Evidence Integrity Auditor, and deterministic ablation (`24/24`) + unseen adversarial (`12/12`) eval harnesses.

## [V1.0 — V2.0] — 2026-12-01
- Initial WarRoom AI 7-node Outreach Critic DAG, SSRF-hardened outbound webhooks, security headers, and `How to Use` onboarding.
