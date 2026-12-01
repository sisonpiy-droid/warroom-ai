# WarRoom AI V2 — 7-Node Parallel Multi-Agent B2B Revenue & Red-Team Critic Engine

> **Zero-fluff, citation-grounded B2B account intelligence, ROI quantification, and multi-channel outbound generation — powered by a 7-node parallel + branching multi-agent DAG with sentence-level claim quarantine and effortless 1-click executive UX.**

## The Problem
Most "AI SDR" and account-research demos make a single LLM call and spit out generic buzzword soup (*"game-changer"*, *"seamless integration"*, fabricated ROI stats, hallucinated triggers). Buyers ignore it immediately, and revenue leaders cannot trust unverified claims in executive outreach.

**WarRoom AI V2** replaces one-shot generation with a **7-node parallel + branching multi-agent DAG** (`Orchestrator -> 4-Tool Parallel Scout -> [Strategist || ROI Quantifier] -> 4-Artifact Writer ⇄ Sentence-Level Red-Team Critic -> CRM Exporter`) paired with a **Progressive Disclosure UX**: a calm, 1-click Executive Summary upfront and deep interactive DAG/telemetry inspection on demand.

---

## 7-Node Parallel + Branching Multi-Agent DAG

1. **Orchestrator & Account Memory (`src/lib/agent/engine.ts`)**:
   - Validates inputs (`dealSizeAcvUsd`, guardrails, thresholds) and checks Account Memory (server domain cache + client session recall hint) to surface an **Account Memory Recalled** badge on repeat accounts.
2. **Parallel 4-Tool Scout Agent (`src/lib/agent/tools.ts`)**:
   - Executes **4 concurrent tools via `Promise.all`**: `live_web_fetch` (SSRF-guarded, 3.5s timeout), `hiring_signal_scanner`, `tech_stack_detector`, and `funding_news_monitor`.
   - Captures individual tool latencies, token estimates, `$0.00xx` cost telemetry, and raw payloads while emitting a verified Evidence Registry (`[E1]`..`[E6]`).
3. **Parallel Branch A · Strategist Agent (Buying Committee Matrix)**:
   - Maps a 3-persona **Power/Interest 2×2 Matrix** (*Champion*, *Economic Buyer*, *Technical Blocker*) with multi-branch **Objection Trees** and GTM hypotheses.
4. **Parallel Branch B · ROI & Business-Case Quantifier**:
   - Derives ACV-scaled annual savings, 3-year net value, ROI multiple, payback months, and **Monthly/Quarterly Cost of Inaction** grounded directly in Scout signals.
5. **Multi-Channel Grounded Writer Agent**:
   - Generates **4 coordinated artifacts**: **Day-1 Cold Email**, **Day-3 LinkedIn DM**, **Day-7 Executive Memo**, and **1-Page Competitive Battlecard** — every claim tied to `[E#]` citations.
6. **Red-Team Critic & Sentence-Level Claim Audit Gate (`src/lib/agent/critic.ts`)**:
   - Scores every draft on a **5-dimension 0–100 rubric** (`Evidence Grounding`, `Specificity vs Fluff`, `Persona Fit`, `Unverified Claim Penalty`, `CTA Clarity`).
   - Runs a **Sentence-Level Claim-to-Evidence Audit Matrix** (`VERIFIED` / `UNGROUNDED` / `BUZZWORD`) and **Quarantined Claims Remediation Log** across the bounded `V1 -> V2 -> V3` retry loop with a hard zero-hallucination gate.
7. **CRM & Sequence Exporter (`src/lib/agent/exporter.ts`)**:
   - Compiles production-ready **HubSpot v3 Deal Payload JSON**, **RFC-4180 Outreach Sequence CSV** (Day 1 / Day 3 / Day 7), and an **Executive Markdown Brief**.

See [`docs/architecture.html`](docs/architecture.html) (or the in-app **Architecture** tab) for the dark-themed V2 SVG system diagram.

---

## Effortless Progressive Disclosure UX

- **1-Click Hero Launchpad**: Pick one of 4 startup presets (or click **Custom Target**) and hit **Launch Autonomous WarRoom**. Advanced controls (Critic Gate slider, Max Retries, Deal Size ACV, Red-Team Inject `[E99]`) live cleanly inside a collapsible **Engine Controls** drawer.
- **Interactive Live Multi-Agent DAG SVG**: ~2.5s animated streaming playback (`Skip` / `Replay`), pulsing rose/amber retry arc when Critic rejects V1, and **click-any-node** inspection drawer showing raw JSON payloads, parallel tool telemetry, and latency/token/cost waterfall.
- **Executive Summary vs Deep Telemetry Toggle**: Non-technical reviewers get ROI, Payback, Critic Lift, and 4 grounded outreach artifacts in 5 seconds; technical reviewers can switch to Deep Telemetry for the Claim Audit Matrix, Power/Interest 2×2 Matrix, Objection Trees, Token Waterfall, CRM Exports, and **Side-by-Side A/B Run Comparison**.

---

## Real V2 Benchmark & Red-Team Eval Metrics

Generated directly by running `npm run eval` (`eval/run-eval.mjs` -> `src/data/eval-results.json` & `docs/EVALUATION_REPORT.md`):

| Metric | Measured V2 Result |
| :--- | :--- |
| **Total Benchmark Cases** | **24** (4 presets, 4 custom accounts, 4 adversarial hallucinations, 3 fluff traps, 2 missing-evidence, 3 boundary/SSRF, 4 V2 multi-agent) |
| **Overall Pass Rate** | **100.0%** (24/24) |
| **Adversarial Hallucination Catch Rate** | **100.0%** (5/5 caught in V1 & eliminated by Final) |
| **Avg Retry Convergence** | **2.18 iterations** (bounded max 3) |
| **Avg Critic Score Lift (V1 -> Final)** | **+73.7 pts** |
| **Avg Deterministic Pipeline Latency** | **5.7 ms** |

---

## Dual-Mode Execution Engine

- **Hybrid Deterministic Mode (Default — Zero Keys, Zero DB)**: Runs the full executable 7-node TypeScript DAG on any company/URL/pitch with real Red-Team Critic scoring, sentence-level claim quarantine, `$0.00xx` cost estimation, and V1→Final diffs. Ideal for instant zero-cold-start Vercel demos.
- **Live LLM Mode (BYOK or Env Vars)**: Set `GEMINI_API_KEY` or `OPENAI_API_KEY` in `.env.local` (or enter a session-only key in the **BYOK API Key** modal) to run live **Gemini 2.0 Flash** or **OpenAI `gpt-4o-mini`** calls, still guarded by the deterministic Red-Team Critic and automatic fallback on any upstream error (`401`/`429`/`5xx`/timeout).

---

## Local Setup & Verification

```bash
npm install
npm test        # 14 unit & integration tests via node --test
npm run eval    # Runs 24-case V2 benchmark -> src/data/eval-results.json + docs/EVALUATION_REPORT.md
npm run build   # Production Next.js 15 TypeScript + bundle verification
npm run dev     # Launch Mission Control at http://localhost:3000
```

### API Endpoints
- `POST /api/run` — Runs the 7-node WarRoom V2 DAG. Accepts optional `dealSizeAcvUsd`, `priorMemoryHint`, and BYOK headers (`x-llm-provider`, `x-llm-api-key`, `x-llm-model`).
- `GET /api/health` — Returns service status (`v2.0.0`, 7 DAG nodes) and active default engine mode.

---

## Tech Stack
- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript (strict)
- **Styling**: Tailwind CSS v3 + `lucide-react` + JetBrains Mono / Inter
- **Deployment**: Zero external database, Vercel serverless ready
