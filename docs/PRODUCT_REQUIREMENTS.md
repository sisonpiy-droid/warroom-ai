# WarRoom AI — Product Requirements Document (PRD)

**Date:** 2026-12-02

## Functional Requirements & Verification Matrix
| Feature | Business Problem | Impl Status | Backend | Frontend | Integration | Agent Workflow | Test Status | Dependencies | Known Limitations |
|---|---|---|---|---|---|---|---|---|---|
| Persistent Account Digital Twin & Stakeholder Gating | Maintain longitudinal account memory and never present inferred contacts as verified | Implemented | GET/POST/PATCH /api/accounts | AccountIntelligenceStudio | Persisted per org + Evidence Ledger | Loop A + Loop G | Unit + ASC-04/05/10 PASS | None | Live LinkedIn enrichment requires licensed provider credentials |
| Editable Deterministic Customer Business Case Engine | Build CFO-credible ROI cases separating customer-measured inputs from seller hypotheses | Implemented | POST/PATCH /api/accounts | AccountIntelligenceStudio (Business Case tab) | Pure TypeScript Conservative/Base/Upside NPV & Payback | ModelGateway deterministic_math | Unit + ASC-01/08/09 PASS | None | Multi-year tax/depreciation modeling outside scope |
| Buying-Signal Filter, Battlecards & Meeting Prep | Strip PR fluff/rumors and prepare evidence-backed discovery & objection handling | Implemented | POST /api/run & /api/accounts | Workspace + AccountIntelligenceStudio | SSRF live web scrape + meeting notes ingestion | Loop B (Critic Convergence) | Unit #1-19 + ASC-02/03/06/07 PASS | None | Live CRM writeback (Salesforce/HubSpot OAuth) requires customer keys; JSON/CSV export ready |
| Multi-Tenant Auth, RBAC, Control Plane & Assistant | Enforce org separation, durable workflows, and outcome learning Loop E | Implemented | /api/{auth,org,control-plane,memory,evidence,assistant} | AscensionPlatformDock | HttpOnly HMAC cookies + PostgreSQL schema | Loops A–G | Unit + ASC-11/12 PASS | Set DATABASE_URL & AUTH_SECRET in prod | SSO/SAML not yet wired |


## Progressive Disclosure UX Requirements (Implemented)
1. **Executive Layer (`executive`):** Verdicts, key risks, discrepancy banners, and high-level impact KPIs.
2. **Operator Layer (`operator`):** Full editing, document intake, comparison matrices, hypothesis/experiment/prevention management, and team collaboration.
3. **Advanced Intelligence Layer (`advanced`):** Agent Control Plane runs, OpenTelemetry spans, 4-layer memory graph search, evidence integrity audits, and unseen evaluation diagnostics.

## Non-Functional Requirements
- **Strict Tenant Isolation:** Every API route resolves `principal.orgId` server-side and filters all reads/writes/searches strictly by `orgId` and `restrictedRoomIds`.
- **Bounded Execution:** Every agentic loop enforces `maxIterations`, `maxElapsedMs`, `maxToolCalls`, and `idempotencyKey` deduplication.
- **Deterministic Math:** Zero reliance on LLMs as sole calculators for financial, unit-economics, or operational KPIs.
- **Graceful Honesty:** Missing credentials or upstream HTTP failures surface transparent notices; live data is never replaced silently with fabricated values.
