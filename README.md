# WarRoom AI — Project Ascension Autonomous B2B AI SaaS

**Live Production Deployment:** https://warroom-ai-lemon.vercel.app  
**Repository:** https://github.com/sisonpiy-droid/warroom-ai  
**Portfolio Priority Allocation:** 10% (Continuous Account Intelligence & Strategic Revenue Workflows)  
**Last Verified:** 2026-12-02

## Overview
A continuously operating B2B account intelligence and strategic revenue workflow platform that builds persistent Account Digital Twins, verifies buying signals, maps stakeholders with strict verified-vs-inferred provenance, models editable customer business cases without fabricating ROI, and prepares grounded executive meeting briefs, battlecards, and objection rebuttals.

## Verified Engineering Status (2026-12-02)
- **Unit & Security Test Suite:** 26/26 PASS (test/agent.test.mjs + test/ascension-platform.test.mjs)
- **Core Ablation Benchmark (`npm run eval`):** 24/24 (100%) — Single-Shot 7.1% grounding (100% leakage) -> 1-Retry 86.4% -> WarRoom V3 DAG 99.7% grounding, 0% leakage, +73.7 pts lift
- **Unseen Adversarial Evaluation (`npm run eval:ascension`):** 12/12 (100%) | Avg case latency: 5.69ms
- **Database Migrations (`npm run db:migrate`):** `db/migrations/0001_ascension_core.sql` verified (PostgreSQL 15+ when `DATABASE_URL` is set; atomic durable local JSON-WAL fallback otherwise).
- **API Endpoints Implemented:** 17 server-side App Router endpoints.

## Quickstart
```bash
npm install
npm run db:migrate        # Applies PostgreSQL migrations if DATABASE_URL set
npm test                  # Runs full unit, RBAC, tenant-isolation & domain tests
npm run eval              # Runs reproducible 3-arm ablation benchmark
npm run eval:ascension    # Runs independent unseen adversarial evaluation suite
npm run build             # Production Next.js 15 build
npm run dev               # Local development server on http://localhost:3000
```

## Architecture Snapshot
```mermaid
flowchart LR
  UI["Next.js 15 Workspace + AscensionPlatformDock (Exec / Ops / Adv)"] --> API["App Router API Layer (17 Routes)"]
  API --> Auth["HMAC HttpOnly Auth + RBAC + Restricted Rooms"]
  API --> CP["Agent Control Plane (Bounded Loops A-G, Pause/Approve/DLQ)"]
  API --> Domain["WarRoom AI Domain Engines (Deterministic Math + Specialist Agents)"]
  CP --> Mem["4-Layer Org Memory + Hybrid TF-IDF Entity Graph"]
  Domain --> Ev["Evidence & Provenance Ledger (9 Epistemic Classes)"]
  Mem --> Store["Dual-Mode Store: PostgreSQL (DATABASE_URL) / Atomic JSON-WAL"]
  Ev --> Store
```

## Capability Matrix
| Feature | Business Problem | Impl Status | Backend | Frontend | Integration | Agent Workflow | Test Status | Dependencies | Known Limitations |
|---|---|---|---|---|---|---|---|---|---|
| Persistent Account Digital Twin & Stakeholder Gating | Maintain longitudinal account memory and never present inferred contacts as verified | Implemented | GET/POST/PATCH /api/accounts | AccountIntelligenceStudio | Persisted per org + Evidence Ledger | Loop A + Loop G | Unit + ASC-04/05/10 PASS | None | Live LinkedIn enrichment requires licensed provider credentials |
| Editable Deterministic Customer Business Case Engine | Build CFO-credible ROI cases separating customer-measured inputs from seller hypotheses | Implemented | POST/PATCH /api/accounts | AccountIntelligenceStudio (Business Case tab) | Pure TypeScript Conservative/Base/Upside NPV & Payback | ModelGateway deterministic_math | Unit + ASC-01/08/09 PASS | None | Multi-year tax/depreciation modeling outside scope |
| Buying-Signal Filter, Battlecards & Meeting Prep | Strip PR fluff/rumors and prepare evidence-backed discovery & objection handling | Implemented | POST /api/run & /api/accounts | Workspace + AccountIntelligenceStudio | SSRF live web scrape + meeting notes ingestion | Loop B (Critic Convergence) | Unit #1-19 + ASC-02/03/06/07 PASS | None | Live CRM writeback (Salesforce/HubSpot OAuth) requires customer keys; JSON/CSV export ready |
| Multi-Tenant Auth, RBAC, Control Plane & Assistant | Enforce org separation, durable workflows, and outcome learning Loop E | Implemented | /api/{auth,org,control-plane,memory,evidence,assistant} | AscensionPlatformDock | HttpOnly HMAC cookies + PostgreSQL schema | Loops A–G | Unit + ASC-11/12 PASS | Set DATABASE_URL & AUTH_SECRET in prod | SSO/SAML not yet wired |


## Documentation Index (`docs/`)
See [`docs/PRODUCT_VISION.md`](docs/PRODUCT_VISION.md), [`docs/COMPETITIVE_RESEARCH.md`](docs/COMPETITIVE_RESEARCH.md), [`docs/CURRENT_STATE_AUDIT.md`](docs/CURRENT_STATE_AUDIT.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/AGENT_ARCHITECTURE.md`](docs/AGENT_ARCHITECTURE.md), [`docs/AGENTIC_LOOPS.md`](docs/AGENTIC_LOOPS.md), [`docs/MEMORY_ARCHITECTURE.md`](docs/MEMORY_ARCHITECTURE.md), [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md), [`docs/SECURITY.md`](docs/SECURITY.md), [`docs/EVALUATION_REPORT.md`](docs/EVALUATION_REPORT.md), and [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md).
