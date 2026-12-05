# WarRoom AI — Enterprise Account Intelligence & CFO Business Case OS

[![Live Production](https://img.shields.io/badge/Live_Production-warroom--ai--lemon.vercel.app-B84A27?style=for-the-badge)](https://warroom-ai-lemon.vercel.app)
[![Tests](https://img.shields.io/badge/Tests-40%2F40_Passing-2F6B4F?style=for-the-badge)](#verification--test-suite)
[![API Routes](https://img.shields.io/badge/API_Routes-25_Endpoints-1E3A8A?style=for-the-badge)](#api-surface)
[![Database](https://img.shields.io/badge/Database-Neon_PostgreSQL-6D28D9?style=for-the-badge)](#system-architecture)
[![AI Gateway](https://img.shields.io/badge/AI_Gateway-Google_AI_Studio_Direct-D97706?style=for-the-badge)](#ai--live-intelligence-gateway)

> **Walk into every executive call with numbers the CFO can edit.**  
> WarRoom AI is a production-deployed B2B revenue intelligence and CFO business-case workbench that constructs persistent Account Digital Twins from live web intelligence (**Firecrawl + Exa + Google Gemini 3.5 Flash**), enforces strict **4-tier epistemic provenance** across every financial input, computes deterministic 3-year NPV/ROI/payback models in pure TypeScript, and issues **expiring HMAC-SHA256 prospect share links** where buyers can stress-test assumptions live.

---

## System Architecture

![WarRoom AI System Architecture Blueprint](docs/architecture.png)

*(Interactive HTML source: [`docs/architecture.html`](docs/architecture.html))*

---

## Core Engineering Pillars

### 1. 7-Node Bounded Agentic DAG & Red-Team Critic
```mermaid
sequenceDiagram
  autonumber
  participant U as Revenue Rep / CFO
  participant API as Next.js 15 App Router (25 Routes)
  participant EXT as Firecrawl + Exa (SSRF-Guarded)
  participant AI as Google AI Studio (3-Key Failover)
  participant MATH as Deterministic TS CFO Engine
  participant DB as Neon PostgreSQL

  U->>API: Create Account Dossier / Deep-Dive
  API->>EXT: Scrape domain markdown (8s) + Neural Search (8s)
  EXT-->>API: Verified URLs + Raw Signals
  API->>AI: 7-Node DAG (Scout → Strategist → Quantifier → Writer → Critic)
  AI-->>API: Citation-checked Synthesis (0 hallucinated URLs)
  API->>MATH: Compute 4-Tier NPV, Payback & 2D Sensitivity
  MATH-->>DB: Persist Org-Scoped Digital Twin + Evidence Ledger
  DB-->>U: Live 4-Tier CFO Chart + Expiring /share/[token] Link
```

### 2. 4-Tier Epistemic Separation (Zero Fabricated ROI)
Every line item in the CFO Business Case Lab (`src/lib/agent/businessCaseLab.ts`) is explicitly classified and tracked:
- **Customer-Provided (`customer_provided`)**: Direct prospect-confirmed headcount, hours, or operating cost.
- **Independently Verified (`independently_verified`)**: Backed by public filings, earnings transcripts, or verified benchmarks.
- **Seller Assumption (`seller_assumption`)**: Editable discovery baseline explicitly flagged for buyer validation.
- **AI Hypothesis (`ai_hypothesis`)**: Modeled uplift capped deterministically by remaining efficiency headroom (`100 - baselineEfficiencyPct`).
- **Boardroom Readiness Gate**: The 4th bar in `WarRoomVisualsV5.tsx` (`Boardroom`) discounts unverified seller/AI assumptions so CFOs immediately see the gap between preliminary hypotheses and customer-confirmed value.

### 3. Security, Privacy & Governance Invariants
- **Strict Empty-Workspace Policy**: Zero hardcoded fake accounts, synthetic deals, or invented savings on initial load.
- **SSRF Fail-Closed Guard**: `assertSafeExternalUrl()` blocks loopback (`127.0.0.1`, `::1`), RFC1918 private subnets, and cloud metadata IPs (`169.254.169.254`) before any Firecrawl or direct fetch.
- **Expiring HMAC-SHA256 Share Links**: `/api/business-cases/share/[token]` verifies cryptographic signature, expiry timestamp, revocation status, and tenant isolation before allowing prospect edits or comments.
- **Verified-vs-Inferred Stakeholder Gating**: Buying-committee seats remain tagged `Inferred` until verified with a real name and source citation.
- **Approval-Gated CRM Sync & Loop E Learning**: Pre-meeting briefs require explicit human approval prior to HubSpot/Salesforce sync; Win-Loss retrospectives (`winLossLearning.ts`) never auto-mutate production playbooks.

---

## AI & Live Intelligence Gateway
- **Primary LLM (`src/lib/platform/geminiDirect.ts`)**: Google AI Studio Direct (`gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-3.1-pro-preview`) with automatic multi-key failover (`GEMINI_API_KEY` + `GEMINI_API_KEY_FALLBACK`) on `401/403/429/5xx`, `16s` timeout bounds, and strict non-Google vendor rejection (`POLICY_BLOCKED`).
- **Secondary & Offline Resilience**: OpenRouter Google-only secondary fallback + deterministic local TypeScript synthesis whenever offline or in CI tests.
- **Live Web Enrichment (`src/lib/agent/liveAccountEnrichment.ts`)**: SSRF-guarded Firecrawl `/v1/scrape` + Exa `/search` with programmatic URL citation verification.

---

## API Surface (`25` App Router Endpoints)
| Domain | Endpoints |
|---|---|
| **Account Digital Twin & Runs** | `GET/POST/PATCH /api/accounts`, `POST /api/run`, `POST /api/monitor/tick` |
| **CFO Business Case & Share** | `GET/POST /api/business-cases`, `GET/POST/DELETE /api/business-cases/share`, `GET/PATCH /api/business-cases/share/[token]` |
| **Meetings, Win-Loss & Outcomes** | `GET/POST/PATCH /api/meeting-briefs`, `GET/POST /api/winloss-learning`, `GET/POST /api/outcomes` |
| **Control Plane & Memory** | `GET/POST /api/control-plane/runs`, `GET/PATCH /api/control-plane/runs/[id]`, `GET/POST /api/memory`, `GET/POST /api/evidence`, `POST /api/assistant`, `POST /api/worker/tick` |
| **Integrations, Auth & Health** | `GET/POST /api/connectors`, `GET/POST /api/integrations`, `POST /api/webhook`, `GET /api/org`, `POST /api/auth/{register,login,logout}`, `GET /api/auth/me`, `GET /api/health`, `POST /api/test-model` |

---

## Verification & Test Suite
```bash
npm install
npm run db:migrate      # Applies Neon PostgreSQL schema migrations (with cold-start skip)
npx tsc --noEmit        # Strict TypeScript check (0 errors)
npm test                # 40/40 PASS (SSRF, HMAC share links, 4-tier CFO math, RBAC, isolation)
npm run eval            # 3-arm reproducible ablation benchmark
npm run eval:ascension  # Unseen adversarial evaluation suite
npm run build           # Production Next.js 15 build
```

## Documentation Index
- [`docs/architecture.html`](docs/architecture.html) & [`docs/architecture.png`](docs/architecture.png) — Interactive & Retina system architecture blueprint
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/AGENT_ARCHITECTURE.md`](docs/AGENT_ARCHITECTURE.md), [`docs/AGENTIC_LOOPS.md`](docs/AGENTIC_LOOPS.md)
- [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md), [`docs/SECURITY.md`](docs/SECURITY.md), [`docs/EVALUATION_REPORT.md`](docs/EVALUATION_REPORT.md)
