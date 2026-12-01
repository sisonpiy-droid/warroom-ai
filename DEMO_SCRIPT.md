# WarRoom AI — 60-Second Demo Script

Use this script for live founder/recruiter walkthroughs or a 60-second Loom recording.

---

## 0:00 – 0:10 · The Hook (Mission Control Overview)
- **On screen:** Open WarRoom AI (`Live Mission Control` tab, **Razorpay → D2C Checkout** preset already executed).
- **Say:** *"Standard AI sales tools run one prompt and ship generic buzzwords or hallucinated stats. WarRoom AI is a 4-agent self-critiquing loop — Scout, Strategist, Writer, and Red-Team Critic — that refuses to release outreach until every claim is grounded in verified evidence."*

## 0:10 – 0:25 · Live Bounded Retry Loop & Score Progression
- **Action:** Point to the left **Execution Timeline** (`V1: 31 → V2: 96`, `+65 pts`, `CONVERGED`) and click the **Critic Rubric & V1→V2 Diff** sub-tab.
- **Say:** *"Watch what happened: Scout extracted 5–6 cited signals `[E1]` through `[E6]` via live web fetch and signal tools. Writer generated V1, and the Red-Team Critic scored it 31/100 across 5 dimensions — catching banned buzzwords like 'game-changer' and an unverified '250% instant ROI' claim — then forced a rewrite. In the side-by-side diff, every buzzword and ungrounded claim is stripped, and V2 converges at 96/100."*

## 0:25 – 0:38 · Live Red-Team Hallucination Injection
- **Action:** Click **Linear → Engineering Orgs** preset, slide **Critic Pass Gate** to `92`, check **`Red-Team Inject [E99]`**, and click **Run WarRoom Loop**.
- **Say:** *"Let's attack our own agent live. I'll inject a fabricated citation `[E99]` and a fake '500% guaranteed ROI' claim with a strict 92-point gate. The Critic immediately blocks `[E99]` on V1, iterates through V2, and converges on V3 with zero hallucinations."*

## 0:38 – 0:48 · Interactive Citations & Deliverables
- **Action:** Switch to **Outreach & Battlecard** and click any `[E3]` or `[E4]` badge inside the Cold Email or 1-Page Battlecard.
- **Say:** *"Every `[E#]` chip in the cold email, LinkedIn DM, and 1-page sales battlecard links back to Scout's exact source and confidence score. Everything exports cleanly as JSON."*

## 0:48 – 0:60 · Real Evals, Architecture & BYOK Live Mode
- **Action:** Click the **Evals & Benchmarks** tab (show **100% pass rate across 20 cases**, **100% hallucination catch rate**), flash the **Architecture** SVG tab, and briefly click **BYOK API Key**.
- **Say:** *"Behind the UI sits a 20-case automated red-team benchmark with 100% hallucination catch rate and zero external database dependencies. It works instantly in Hybrid Deterministic mode, or plug in a Gemini/OpenAI key via BYOK for live LLM execution with automatic fallback."*
