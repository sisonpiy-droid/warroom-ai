# WarRoom AI — System Architecture

**Release:** Project Ascension V3 (`warroom-ai@3.0.0`)  
**Last Verified:** 2026-12-03

## High-Level System Architecture
```mermaid
graph TB
  subgraph Client["Next.js 15 App Router Frontend (2 UI Pages, 13 Views)"]
    MainUI["/ — WarRoomV3App (Accounts, Meetings, Business Case Lab, Win-Loss, Outreach, Integrations, etc.)"]
    ShareUI["/share/[token] — Public Expiring Collaborative Prospect CFO Business Case"]
    Dock["AscensionPlatformDock (Executive / Operator / Advanced + Assistant + Evidence + Control Plane)"]
  end

  subgraph API["Next.js App Router API Layer (25 Server Routes, nodejs runtime)"]
    AuthAPI["/api/auth/{login,logout,me,register} & /api/org"]
    CPAPI["/api/control-plane/runs, /runs/[id], /api/worker/tick"]
    DomainAPI["/api/accounts, /api/business-cases, /share, /share/[token], /api/meeting-briefs, /api/winloss-learning, /api/run"]
    ConnAPI["/api/connectors, /api/integrations, /api/webhook, /api/monitor/tick"]
    IntelAPI["/api/memory, /api/evidence, /api/outcomes, /api/assistant, /api/test-model, /api/health"]
  end

  subgraph Runtime["Core Platform & WarRoom V3 Engines (src/lib/)"]
    AuthMod["platform/auth.ts + crypto.ts (scrypt, HMAC Cookie, RBAC, AES-256-GCM, Webhook HMAC)"]
    CPMod["platform/controlPlane.ts (Loops A-G, 6 core.* + 5 wr.* Handlers, Leases, Checkpoints)"]
    MemEv["platform/memory.ts (4-Layer + TF-IDF) & evidence.ts (Provenance & Cycle/Stale Audit)"]
    LLMMod["platform/openrouter.ts + modelGateway.ts (Google-Only google/* -> google-vertex/google-ai-studio)"]
    DomMod["agent/{accountIntelligence,businessCaseLab,businessCaseShare,crmCalendarConnectors,winLossLearning,v3Handlers,engine,critic,tools}.ts"]
    SSRF["platform/ssrf.ts (DNS Rebinding + RFC1918/Loopback/Metadata Guard)"]
  end

  subgraph Workers["Background & Scheduled Execution"]
    WorkerCLI["scripts/worker.mjs (--once / --poll=5000)"]
    Cron["vercel.json Daily Cron (0 6 * * * -> /api/monitor/tick)"]
  end

  subgraph Storage["Normalized Relational Persistence (Schema 0002_ascension_v3_normalized)"]
    PG["PostgreSQL 15+ (pg.Pool via DATABASE_URL — Production Target)"]
    SQLite["Local Normalized node:sqlite (WAL + FK — Dev/Test Runtime)"]
  end

  Client --> API
  API --> AuthMod
  API --> CPMod
  API --> MemEv
  API --> DomMod
  DomMod --> LLMMod
  DomMod --> SSRF
  CPMod --> SSRF
  CPMod --> LLMMod
  Workers --> CPMod
  AuthMod --> Storage
  CPMod --> Storage
  MemEv --> Storage
  DomMod --> Storage
```

## Route Surface (27 Compiled Routes Verified via `npm run build`)
- **UI Pages (2):**
  - `/` (`src/app/page.tsx`) — Primary multi-view application hosting 13 views (`AppSidebar.tsx`) and `AscensionPlatformDock`.
  - `/share/[token]` (`src/app/share/[token]/page.tsx`) — Standalone prospect-facing CFO Business Case workspace authenticated solely by expiring, revocable HMAC-SHA256 token.
- **API Routes (25):**
  - **Auth & Org (5):** `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/register`, `/api/org`
  - **Control Plane & Workers (4):** `/api/control-plane/runs`, `/api/control-plane/runs/[id]`, `/api/worker/tick`, `/api/monitor/tick`
  - **WarRoom V3 Domain (7):** `/api/accounts`, `/api/business-cases`, `/api/business-cases/share`, `/api/business-cases/share/[token]`, `/api/meeting-briefs`, `/api/winloss-learning`, `/api/run`
  - **Knowledge, Evidence & Assistant (4):** `/api/memory`, `/api/evidence`, `/api/outcomes`, `/api/assistant`
  - **Connectors, Webhooks & Health (5):** `/api/connectors`, `/api/integrations`, `/api/webhook`, `/api/test-model`, `/api/health`

## Core Domain & Platform Modules (`src/lib/`)
- **`src/lib/agent/businessCaseLab.ts`**: Browser-safe deterministic 4-tier epistemic financial engine (`customer_provided`, `independently_verified`, `seller_assumption`, `ai_hypothesis`), Conservative/Base/Aggressive 3-year ROI/NPV/payback math, and 2D sensitivity matrix.
- **`src/lib/agent/businessCaseShare.ts`**: Expiring HMAC-signed prospect links, prospect baseline edits (auto-tagged `customer_provided`), revision logs, comments, and revocation persisted in `domain_records` + `audit_logs`.
- **`src/lib/agent/accountIntelligence.ts` & `businessCaseModel.ts`**: Persistent Account Digital Twins, verified-vs-inferred stakeholder gating, buying-signal noise filter (180-day cutoff), >90-day staleness detection, and battlecards.
- **`src/lib/agent/crmCalendarConnectors.ts`**: Encrypted connector vault integration for Salesforce, HubSpot, Google Calendar, Outlook Calendar, and Apollo; calendar event ingestion -> Pre-Meeting Brief generation -> human approval gate -> CRM sync.
- **`src/lib/agent/winLossLearning.ts`**: 5-dimension Win-Loss outcome recording and human-review-gated Retrospective Learning Briefs (`autoMutatedScoringModels: false`).
- **`src/lib/agent/v3Handlers.ts`**: Registers 5 executable domain handlers (`wr.*`) into the Control Plane runtime.
- **`src/lib/agent/engine.ts`, `critic.ts`, `tools.ts`, `exporter.ts`**: 7-node Outreach Critic convergence DAG (`orchestrator`, `scout`, `strategist`, `quantifier`, `writer`, `critic`, `exporter`) with sentence-level claim quarantine and HubSpot/CSV/Markdown export.
- **`src/lib/platform/db.ts` & `store.ts`**: Normalized 19-operational-table (+ migration ledger) relational layer targeting PostgreSQL (`pg.Pool`) with automatic local `node:sqlite` dev/test adapter and fail-closed `ASCENSION_STRICT_DB=1`.

## Architectural Boundaries & Isolation
- **Server-Only Isolation:** `next.config.ts` declares `serverExternalPackages: ['pg']`, keeping Node/database/crypto/DNS modules strictly out of client bundles.
- **Standalone Product Isolation:** WarRoom AI runs as an independent Next.js 15 application with zero shared runtime memory with any other product; multi-tenant isolation is enforced per `org_id` across all relational tables.
- **Honest External Degradation:** Missing PostgreSQL `DATABASE_URL` reports `sqlite-local-dev` or `unconfigured-ephemeral-preview` via `/api/health` (`durableProduction: false`); invalid/missing `OPENROUTER_API_KEY` falls back transparently to deterministic/public-web execution.
