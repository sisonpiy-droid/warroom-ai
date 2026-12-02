# WarRoom AI — Known Limitations & Honest Gaps

**Date:** 2026-12-02

## Current Technical & Operational Limitations
- WarRoom AI never sends unsolicited outbound emails or executes external CRM mutations autonomously without explicit human export/webhook trigger.
- Prospect websites behind strict bot WAFs fall back cleanly with explicit notice rather than fabricating quotes.
- Serverless preview without `DATABASE_URL` uses ephemeral `/tmp/ascension-data/`.

## External Credentials / Dependencies Still Required for Full Enterprise Integration
- `DATABASE_URL` and `AUTH_SECRET` for durable PostgreSQL & persistent sessions.
- Optional BYOK LLM keys (`GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`).
- CRM/Enrichment connectors (HubSpot/Salesforce OAuth, Clearbit/Apollo): export & signed webhook contracts live; automated two-way sync requires customer keys.
