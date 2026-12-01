'use client';

export function ArchitectureTab() {
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-cyan-400" />
              <h2 className="text-base font-bold text-white">
                WarRoom AI — Agentic Loop &amp; System Architecture
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Bounded 4-agent state machine with SSRF-guarded live web fetch,
              evidence registry, dual-mode LLM/deterministic engine, and red-team
              self-critique loop.
            </p>
          </div>
          <span className="rounded border border-slate-700 bg-[#070B14] px-2.5 py-1 font-mono text-[11px] text-slate-300">
            Standalone HTML copy: docs/architecture.html
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#020617] p-4">
          <svg
            viewBox="0 0 1120 660"
            className="block w-full min-w-[920px] font-mono"
            role="img"
            aria-label="WarRoom AI System Architecture Diagram"
          >
            <defs>
              <pattern
                id="warroom-grid"
                width="40"
                height="40"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 40 0 L 0 0 0 40"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="0.6"
                />
              </pattern>
              <marker
                id="arr-cyan"
                markerWidth="9"
                markerHeight="7"
                refX="8"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 9 3.5, 0 7" fill="#22d3ee" />
              </marker>
              <marker
                id="arr-emerald"
                markerWidth="9"
                markerHeight="7"
                refX="8"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 9 3.5, 0 7" fill="#34d399" />
              </marker>
              <marker
                id="arr-rose"
                markerWidth="9"
                markerHeight="7"
                refX="8"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 9 3.5, 0 7" fill="#fb7185" />
              </marker>
              <marker
                id="arr-orange"
                markerWidth="9"
                markerHeight="7"
                refX="8"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 9 3.5, 0 7" fill="#fb923c" />
              </marker>
              <marker
                id="arr-violet"
                markerWidth="9"
                markerHeight="7"
                refX="8"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 9 3.5, 0 7" fill="#a78bfa" />
              </marker>
            </defs>

            {/* Grid Background */}
            <rect width="1120" height="660" fill="url(#warroom-grid)" />

            {/* Region Boundary: Next.js Vercel Serverless Runtime */}
            <rect
              x="260"
              y="32"
              width="825"
              height="528"
              rx="12"
              fill="rgba(251, 191, 36, 0.04)"
              stroke="#fbbf24"
              strokeWidth="1.2"
              strokeDasharray="8,4"
            />
            <text
              x="276"
              y="54"
              fill="#fbbf24"
              fontSize="10"
              fontWeight="600"
            >
              Vercel Serverless Runtime · Next.js 15 App Router (Zero External DB)
            </text>

            {/* Security Guardrail Boundary around Red-Team Critic Loop */}
            <rect
              x="640"
              y="186"
              width="420"
              height="245"
              rx="10"
              fill="rgba(136, 19, 55, 0.08)"
              stroke="#fb7185"
              strokeWidth="1.2"
              strokeDasharray="4,4"
            />
            <text
              x="654"
              y="204"
              fill="#fb7185"
              fontSize="9"
              fontWeight="600"
            >
              BOUNDED SELF-CRITIQUE RETRY LOOP (max 3 iterations · Gate &gt;= 85)
            </text>

            {/* ==================== ARROWS (DRAWN EARLY / BEHIND BOXES) ==================== */}
            {/* Mission Control UI -> POST /api/run */}
            <line
              x1="210"
              y1="130"
              x2="288"
              y2="130"
              stroke="#22d3ee"
              strokeWidth="1.8"
              markerEnd="url(#arr-cyan)"
            />
            <text x="248" y="121" fill="#22d3ee" fontSize="8" textAnchor="middle">
              POST /api/run
            </text>

            {/* BYOK Modal -> API Route (dashed security flow) */}
            <path
              d="M 120 265 L 120 210 Q 120 195 135 195 L 330 195 L 330 164"
              fill="none"
              stroke="#fb7185"
              strokeWidth="1.4"
              strokeDasharray="5,4"
              markerEnd="url(#arr-rose)"
            />
            <text x="225" y="188" fill="#fb7185" fontSize="8" textAnchor="middle">
              x-llm-api-key (RAM only)
            </text>

            {/* API Route -> Scout */}
            <line
              x1="360"
              y1="160"
              x2="360"
              y2="226"
              stroke="#34d399"
              strokeWidth="1.6"
              markerEnd="url(#arr-emerald)"
            />

            {/* Scout -> Live Web Fetch (External) */}
            <path
              d="M 290 265 L 220 265 L 220 390 L 195 390"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="1.4"
              strokeDasharray="4,3"
            />
            <line
              x1="290"
              y1="265"
              x2="212"
              y2="380"
              stroke="#fb7185"
              strokeWidth="1.4"
              strokeDasharray="4,4"
              markerEnd="url(#arr-rose)"
            />
            <text x="242" y="340" fill="#fb7185" fontSize="8" textAnchor="middle">
              SSRF Guard
            </text>

            {/* Scout -> Evidence Registry */}
            <line
              x1="360"
              y1="295"
              x2="360"
              y2="348"
              stroke="#a78bfa"
              strokeWidth="1.6"
              markerEnd="url(#arr-violet)"
            />
            <text x="394" y="325" fill="#a78bfa" fontSize="8">
              [E1..E6]
            </text>

            {/* Scout -> Strategist */}
            <line
              x1="435"
              y1="260"
              x2="478"
              y2="260"
              stroke="#34d399"
              strokeWidth="1.6"
              markerEnd="url(#arr-emerald)"
            />

            {/* Evidence Registry -> Strategist & Writer */}
            <path
              d="M 435 385 L 545 385 L 545 298"
              fill="none"
              stroke="#a78bfa"
              strokeWidth="1.4"
              strokeDasharray="4,3"
              markerEnd="url(#arr-violet)"
            />

            {/* Strategist -> Writer */}
            <line
              x1="615"
              y1="260"
              x2="668"
              y2="260"
              stroke="#34d399"
              strokeWidth="1.6"
              markerEnd="url(#arr-emerald)"
            />

            {/* Writer -> Critic */}
            <line
              x1="820"
              y1="260"
              x2="878"
              y2="260"
              stroke="#fb923c"
              strokeWidth="1.8"
              markerEnd="url(#arr-orange)"
            />
            <text x="849" y="251" fill="#fb923c" fontSize="8" textAnchor="middle">
              V1/V2/V3
            </text>

            {/* Critic REJECT Feedback Bus -> Writer */}
            <path
              d="M 960 295 L 960 370 Q 960 385 945 385 L 755 385 Q 740 385 740 370 L 740 298"
              fill="none"
              stroke="#fb7185"
              strokeWidth="1.8"
              strokeDasharray="5,3"
              markerEnd="url(#arr-rose)"
            />

            {/* Critic PASS -> Trace & Response Bus -> UI */}
            <path
              d="M 960 225 L 960 130 L 455 130"
              fill="none"
              stroke="#34d399"
              strokeWidth="1.6"
              markerEnd="url(#arr-emerald)"
            />
            <text x="720" y="121" fill="#34d399" fontSize="8" textAnchor="middle">
              PASS (&gt;=85) · Final Outreach, Battlecard, Diff &amp; Trace JSON
            </text>

            {/* Dual-Mode LLM Router -> Strategist & Writer */}
            <path
              d="M 650 478 L 545 478 L 545 298"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="1.3"
              strokeDasharray="4,3"
            />
            <path
              d="M 760 478 L 760 432"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="1.3"
              strokeDasharray="4,3"
            />

            {/* ==================== COMPONENTS (DOUBLE-RECT MASKING) ==================== */}

            {/* Frontend: Mission Control UI */}
            <rect x="30" y="90" width="180" height="80" rx="6" fill="#0f172a" />
            <rect
              x="30"
              y="90"
              width="180"
              height="80"
              rx="6"
              fill="rgba(8, 51, 68, 0.45)"
              stroke="#22d3ee"
              strokeWidth="1.5"
            />
            <text x="120" y="116" fill="white" fontSize="12" fontWeight="700" textAnchor="middle">
              Mission Control UI
            </text>
            <text x="120" y="134" fill="#94a3b8" fontSize="9" textAnchor="middle">
              React 19 + Tailwind
            </text>
            <text x="120" y="152" fill="#22d3ee" fontSize="8" textAnchor="middle">
              Presets · Trace · Diff · Evals
            </text>

            {/* Security: BYOK Key Modal */}
            <rect x="30" y="265" width="180" height="65" rx="6" fill="#0f172a" />
            <rect
              x="30"
              y="265"
              width="180"
              height="65"
              rx="6"
              fill="rgba(136, 19, 55, 0.4)"
              stroke="#fb7185"
              strokeWidth="1.5"
            />
            <text x="120" y="290" fill="white" fontSize="11" fontWeight="600" textAnchor="middle">
              BYOK Key Vault (Client)
            </text>
            <text x="120" y="307" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              Gemini / OpenAI · Never Stored
            </text>

            {/* External: Target Company Website */}
            <rect x="30" y="380" width="180" height="65" rx="6" fill="#0f172a" />
            <rect
              x="30"
              y="380"
              width="180"
              height="65"
              rx="6"
              fill="rgba(30, 41, 59, 0.55)"
              stroke="#94a3b8"
              strokeWidth="1.5"
            />
            <text x="120" y="405" fill="white" fontSize="11" fontWeight="600" textAnchor="middle">
              Target Domain HTML
            </text>
            <text x="120" y="422" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              Live Web Fetch (3.5s timeout)
            </text>

            {/* Backend: API Orchestrator */}
            <rect x="290" y="96" width="165" height="64" rx="6" fill="#0f172a" />
            <rect
              x="290"
              y="96"
              width="165"
              height="64"
              rx="6"
              fill="rgba(6, 78, 59, 0.45)"
              stroke="#34d399"
              strokeWidth="1.5"
            />
            <text x="372" y="121" fill="white" fontSize="11" fontWeight="700" textAnchor="middle">
              /api/run Orchestrator
            </text>
            <text x="372" y="138" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              Validator · Trace · Telemetry
            </text>

            {/* Agent 1: Scout */}
            <rect x="290" y="228" width="145" height="68" rx="6" fill="#0f172a" />
            <rect
              x="290"
              y="228"
              width="145"
              height="68"
              rx="6"
              fill="rgba(6, 78, 59, 0.45)"
              stroke="#34d399"
              strokeWidth="1.5"
            />
            <text x="362" y="252" fill="white" fontSize="11" fontWeight="700" textAnchor="middle">
              1. Scout Agent
            </text>
            <text x="362" y="269" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              Pricing · Hiring · Stack
            </text>
            <text x="362" y="284" fill="#34d399" fontSize="8" textAnchor="middle">
              live_web_fetch + signals
            </text>

            {/* Store: Evidence Registry */}
            <rect x="290" y="350" width="145" height="68" rx="6" fill="#0f172a" />
            <rect
              x="290"
              y="350"
              width="145"
              height="68"
              rx="6"
              fill="rgba(76, 29, 149, 0.45)"
              stroke="#a78bfa"
              strokeWidth="1.5"
            />
            <text x="362" y="375" fill="white" fontSize="11" fontWeight="700" textAnchor="middle">
              Evidence Registry
            </text>
            <text x="362" y="392" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              Cited IDs [E1]..[E6]
            </text>
            <text x="362" y="407" fill="#a78bfa" fontSize="8" textAnchor="middle">
              Confidence &amp; Sources
            </text>

            {/* Agent 2: Strategist */}
            <rect x="480" y="228" width="135" height="68" rx="6" fill="#0f172a" />
            <rect
              x="480"
              y="228"
              width="135"
              height="68"
              rx="6"
              fill="rgba(6, 78, 59, 0.45)"
              stroke="#34d399"
              strokeWidth="1.5"
            />
            <text x="547" y="252" fill="white" fontSize="11" fontWeight="700" textAnchor="middle">
              2. Strategist
            </text>
            <text x="547" y="269" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              3 Personas + ROI Math
            </text>
            <text x="547" y="284" fill="#34d399" fontSize="8" textAnchor="middle">
              Hypotheses &amp; Objections
            </text>

            {/* Agent 3: Writer */}
            <rect x="670" y="228" width="150" height="68" rx="6" fill="#0f172a" />
            <rect
              x="670"
              y="228"
              width="150"
              height="68"
              rx="6"
              fill="rgba(6, 78, 59, 0.45)"
              stroke="#34d399"
              strokeWidth="1.5"
            />
            <text x="745" y="252" fill="white" fontSize="11" fontWeight="700" textAnchor="middle">
              3. Writer Agent
            </text>
            <text x="745" y="269" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              Email · DM · Battlecard
            </text>
            <text x="745" y="284" fill="#34d399" fontSize="8" textAnchor="middle">
              Strict [E#] Grounding
            </text>

            {/* Agent 4: Red-Team Critic */}
            <rect x="880" y="228" width="160" height="68" rx="6" fill="#0f172a" />
            <rect
              x="880"
              y="228"
              width="160"
              height="68"
              rx="6"
              fill="rgba(136, 19, 55, 0.45)"
              stroke="#fb7185"
              strokeWidth="1.5"
            />
            <text x="960" y="252" fill="white" fontSize="11" fontWeight="700" textAnchor="middle">
              4. Red-Team Critic
            </text>
            <text x="960" y="269" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              5-Dim Rubric (0-100)
            </text>
            <text x="960" y="284" fill="#fb7185" fontSize="8" textAnchor="middle">
              Buzzwords + Hallucinations
            </text>

            {/* Feedback Bus Pill inside loop gap */}
            <rect x="772" y="366" width="160" height="36" rx="6" fill="#0f172a" />
            <rect
              x="772"
              y="366"
              width="160"
              height="36"
              rx="6"
              fill="rgba(251, 146, 60, 0.3)"
              stroke="#fb923c"
              strokeWidth="1.4"
            />
            <text x="852" y="382" fill="#fed7aa" fontSize="9" fontWeight="600" textAnchor="middle">
              Critique &amp; Diff Bus
            </text>
            <text x="852" y="395" fill="#94a3b8" fontSize="7.5" textAnchor="middle">
              Required Fixes + V1→V3 Diff
            </text>

            {/* Dual-Mode Engine Router */}
            <rect x="650" y="466" width="400" height="68" rx="6" fill="#0f172a" />
            <rect
              x="650"
              y="466"
              width="400"
              height="68"
              rx="6"
              fill="rgba(120, 53, 15, 0.32)"
              stroke="#fbbf24"
              strokeWidth="1.5"
            />
            <text x="850" y="490" fill="white" fontSize="11" fontWeight="700" textAnchor="middle">
              Dual-Mode Execution Router
            </text>
            <text x="850" y="507" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              Live LLM (Gemini 2.0 Flash / GPT-4o-mini) ⇄ Auto Fallback
            </text>
            <text x="850" y="522" fill="#fbbf24" fontSize="8" textAnchor="middle">
              Default: Hybrid Deterministic State Machine (Zero Cold-Start Keys)
            </text>

            {/* Eval & Test Suite Store */}
            <rect x="290" y="466" width="320" height="68" rx="6" fill="#0f172a" />
            <rect
              x="290"
              y="466"
              width="320"
              height="68"
              rx="6"
              fill="rgba(76, 29, 149, 0.4)"
              stroke="#a78bfa"
              strokeWidth="1.5"
            />
            <text x="450" y="490" fill="white" fontSize="11" fontWeight="700" textAnchor="middle">
              20-Case Eval &amp; Test Harness
            </text>
            <text x="450" y="507" fill="#94a3b8" fontSize="8.5" textAnchor="middle">
              npm test (node --test) · npm run eval (eval-results.json)
            </text>
            <text x="450" y="522" fill="#a78bfa" fontSize="8" textAnchor="middle">
              Adversarial Hallucinations · Fluff Traps · Boundary Tests
            </text>

            {/* ==================== LEGEND (PLACED BELOW ALL BOUNDARIES, Y > 580) ==================== */}
            <rect
              x="30"
              y="584"
              width="1055"
              height="56"
              rx="8"
              fill="#0f172a"
              stroke="#1e293b"
              strokeWidth="1"
            />
            <text x="50" y="616" fill="white" fontSize="10" fontWeight="700">
              LEGEND
            </text>

            <rect x="125" y="606" width="14" height="12" rx="2" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.2" />
            <text x="146" y="616" fill="#94a3b8" fontSize="9">Frontend UI</text>

            <rect x="240" y="606" width="14" height="12" rx="2" fill="rgba(6, 78, 59, 0.45)" stroke="#34d399" strokeWidth="1.2" />
            <text x="261" y="616" fill="#94a3b8" fontSize="9">Agent / API</text>

            <rect x="355" y="606" width="14" height="12" rx="2" fill="rgba(76, 29, 149, 0.45)" stroke="#a78bfa" strokeWidth="1.2" />
            <text x="376" y="616" fill="#94a3b8" fontSize="9">Evidence / Eval Data</text>

            <rect x="520" y="606" width="14" height="12" rx="2" fill="rgba(136, 19, 55, 0.45)" stroke="#fb7185" strokeWidth="1.2" />
            <text x="541" y="616" fill="#94a3b8" fontSize="9">Critic / Security</text>

            <rect x="665" y="606" width="14" height="12" rx="2" fill="rgba(251, 146, 60, 0.3)" stroke="#fb923c" strokeWidth="1.2" />
            <text x="686" y="616" fill="#94a3b8" fontSize="9">Feedback Bus</text>

            <rect x="795" y="606" width="14" height="12" rx="2" fill="rgba(120, 53, 15, 0.35)" stroke="#fbbf24" strokeWidth="1.2" />
            <text x="816" y="616" fill="#94a3b8" fontSize="9">Runtime / LLM Router</text>

            <rect x="960" y="606" width="14" height="12" rx="2" fill="rgba(30, 41, 59, 0.55)" stroke="#94a3b8" strokeWidth="1.2" />
            <text x="981" y="616" fill="#94a3b8" fontSize="9">External Target</text>
          </svg>
        </div>
      </div>

      {/* 3 Architecture Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Evidence-First Grounding
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>• Scout assigns immutable IDs [E1]..[E6] before drafting starts.</li>
            <li>• SSRF guard blocks loopback &amp; private IPs on live web fetch.</li>
            <li>• Clickable citations trace every sentence back to its source.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Red-Team Critic Gate
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>• 5-dimension 0–100 rubric enforces zero hallucinations &amp; fluff.</li>
            <li>• Hard guardrail blocks fake [E99] citations &amp; uncited stats.</li>
            <li>• Bounded retry loop caps latency &amp; cost at max 3 iterations.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Zero-DB Dual-Mode Engine
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>• Works out-of-the-box on Vercel with zero API keys or DB.</li>
            <li>• BYOK unlocks live Gemini 2.0 Flash / OpenAI GPT-4o-mini.</li>
            <li>• Provider failures cleanly fall back to deterministic engine.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
