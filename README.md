# WarRoom AI — Self-Critiquing B2B Revenue & Account-Research Agentic Loop

> **Zero-fluff, citation-grounded B2B account intelligence and outbound generation with an automated Red-Team Critic retry loop.**

## The Problem
Most "AI SDR" and sales-research demos make a single LLM call and spit out generic buzzword soup (*"game-changer"*, *"seamless integration"*, fabricated ROI stats, hallucinated triggers). Buyers ignore it immediately, and revenue leaders cannot trust unverified claims in executive outreach.

**WarRoom AI** replaces one-shot generation with a **bounded 4-agent self-critiquing loop** (`Scout -> Strategist -> Writer ⇄ Red-Team Critic`, max 3 iterations) that enforces strict evidence citations (`[E1]`..`[E6]`), blocks banned buzzwords and hallucinated stats, and exposes the full `V1 -> V2 -> V3` score progression, diff, and trace telemetry.

---

## Agentic Loop Architecture

1. **Scout Agent (`src/lib/agent/tools.ts`)**:
   - Executes an SSRF-guarded live web fetch (`live_web_fetch`, 3.5s timeout, blocks private/loopback IPs) + structured startup signal extraction (`extract_startup_signals`).
   - Emits a verified Evidence Registry (`[E1]`..`[E6]`) covering pricing model, hiring velocity, tech stack, recent triggers, and live homepage positioning.
2. **Strategist Agent (`src/lib/agent/engine.ts` / `llm.ts`)**:
   - Maps a 3-persona **Buying Committee** (*Champion*, *Economic Buyer*, *Technical Blocker*), GTM hypotheses, and conservative quantified ROI math grounded in Scout evidence.
3. **Writer Agent (`src/lib/agent/engine.ts` / `llm.ts`)**:
   - Generates a personalized **Cold Email**, **LinkedIn DM**, and **1-Page Sales Battlecard** anchored strictly to Scout's `[E#]` citations.
4. **Red-Team Critic Agent (`src/lib/agent/critic.ts`)**:
   - Scores every draft on a **5-dimension 0–100 rubric**:
     - `Evidence Grounding` (0–25)
     - `Specificity vs Generic Fluff` (0–20)
     - `Persona Fit` (0–20)
     - `Unverified Claim Penalty` (0–20)
     - `CTA Clarity` (0–15)
   - Enforces a **hard zero-hallucination gate**: fabricated citations (`[E99]`), unverified guarantees (`guaranteed`, `100% ROI`, `#1 in the world`), or uncited statistics fail the draft even if the raw score crosses threshold, returning exact `requiredFixes` to the Writer until `score >= threshold` or `maxRetries` (1–3) is reached.

See [`docs/architecture.html`](docs/architecture.html) (or the in-app **Architecture** tab) for the interactive dark-themed SVG system diagram.

---

## Real Benchmark & Red-Team Eval Metrics

Generated directly by running `npm run eval` (`eval/run-eval.mjs` -> `src/data/eval-results.json` & `docs/EVALUATION_REPORT.md`):

| Metric | Measured Result |
| :--- | :--- |
| **Total Benchmark Cases** | **20** (4 presets, 4 custom accounts, 4 adversarial hallucinations, 3 fluff traps, 2 missing-evidence, 3 boundary/SSRF) |
| **Overall Pass Rate** | **100.0%** (20/20) |
| **Adversarial Hallucination Catch Rate** | **100.0%** (4/4 caught in V1 & eliminated by Final) |
| **Avg Retry Convergence** | **2.17 iterations** (bounded max 3) |
| **Avg Critic Score Lift (V1 -> Final)** | **+57.4 pts** |
| **Avg Deterministic Pipeline Latency** | **1.6 ms** |

---

## Dual-Mode Execution Engine

- **Hybrid Deterministic Mode (Default — Zero Keys, Zero DB)**: Runs a full executable TypeScript agent state machine on any target company/URL/pitch. Evaluates V1 drafts through the real 5-dimension Red-Team Critic rubric, flags buzzwords/ungrounded claims, and iteratively revises to converge `>= 85/100` with full trace telemetry and V1→Final diffs. Ideal for instant zero-cold-start Vercel demos.
- **Live LLM Mode (BYOK or Env Vars)**: Set `GEMINI_API_KEY` or `OPENAI_API_KEY` in `.env.local` (or enter a session-only key in the **BYOK API Key** UI modal) to run live **Gemini 2.0 Flash** or **OpenAI `gpt-4o-mini`** structured JSON calls for Strategist & Writer, still protected by the deterministic Red-Team Critic guardrail and automatic fallback on any upstream error (`401`/`429`/`5xx`/timeout).

---

## Local Setup & Verification

```bash
npm install
npm test        # 8 unit & integration tests via node --test
npm run eval    # Runs 20-case benchmark -> src/data/eval-results.json + docs/EVALUATION_REPORT.md
npm run build   # Production Next.js 15 TypeScript + bundle verification
npm run dev     # Launch Mission Control at http://localhost:3000
```

### API Endpoints
- `POST /api/run` — Runs the 4-agent WarRoom pipeline. Accepts optional BYOK headers (`x-llm-provider`, `x-llm-api-key`, `x-llm-model`) or `llmConfig` in JSON body.
- `GET /api/health` — Returns service status and active default engine mode.

---

## Tech Stack
- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript (strict)
- **Styling**: Tailwind CSS v3 + `lucide-react` + JetBrains Mono / Inter
- **Deployment**: Zero external database, Vercel serverless ready
