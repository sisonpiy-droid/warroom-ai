# WarRoom AI — Integrations & External Credentials Matrix

**Date:** 2026-12-02

## Active Built-In Integrations (Verified Live Without Paid Keys)
- **Outbound Signed Webhooks (`/api/webhook`):** HMAC-SHA256 signed payloads with strict SSRF protection and dry-run preview (Slack / CRM / PagerDuty / Linear formats).
- **BYOK LLM Providers (`/api/test-model` & `modelGateway.ts`):** OpenAI, Google Gemini, Anthropic, and built-in deterministic local engine.
- **Scheduled Monitoring (`vercel.json`):** 6-hour cron trigger wired to `/api/monitor/tick`.
- **Structured Data Import/Export:** CSV, JSON, printable HTML, and Markdown exports (formula-injection & XSS hardened).


## Required External Credentials for Full Enterprise Production
- `DATABASE_URL` and `AUTH_SECRET` for durable PostgreSQL & persistent sessions.
- Optional BYOK LLM keys (`GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`).
- CRM/Enrichment connectors (HubSpot/Salesforce OAuth, Clearbit/Apollo): export & signed webhook contracts live; automated two-way sync requires customer keys.
