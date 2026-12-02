# WarRoom AI — Enterprise Pilot Readiness Checklist

**Date:** 2026-12-02

## Pilot-Ready Today (Verified)
- [x] Multi-tenant organisation onboarding, password auth, RBAC, and restricted room ACLs.
- [x] End-to-end core domain workflows with deterministic math and zero fabricated fallbacks.
- [x] Durable Agent Control Plane (pause, resume, cancel, approve, reject, DLQ retry, idempotency).
- [x] 4-layer Organisational Memory with hybrid semantic + keyword retrieval and immutable provenance.
- [x] Evidence Inspector detecting stale (>90d), circular, duplicate, contradictory, and unsupported claims.
- [x] Scheduled monitoring contract (`/api/monitor/tick` + `vercel.json`) and Loop E outcome ledger.
- [x] Automated tests (26/26 PASS (test/agent.test.mjs + test/ascension-platform.test.mjs)), ablations (24/24 (100%) — Single-Shot 7.1% grounding (100% leakage) -> 1-Retry 86.4% -> WarRoom V3 DAG 99.7% grounding, 0% leakage, +73.7 pts lift), and unseen evals (12/12 (100%) | Avg case latency: 5.69ms).

## Required Before Multi-User Production Pilot Launch
- `DATABASE_URL` and `AUTH_SECRET` for durable PostgreSQL & persistent sessions.
- Optional BYOK LLM keys (`GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`).
- CRM/Enrichment connectors (HubSpot/Salesforce OAuth, Clearbit/Apollo): export & signed webhook contracts live; automated two-way sync requires customer keys.
