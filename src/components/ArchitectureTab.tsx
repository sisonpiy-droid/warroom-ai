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
                WarRoom AI V2 — 7-Node Parallel + Branching Multi-Agent DAG
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Account Memory Orchestrator → 4-Tool Parallel Scout → Parallel Buying Committee || ROI Quantifier → 4-Artifact Writer ⇄ Sentence-Level Red-Team Critic → CRM Exporter.
            </p>
          </div>
          <span className="rounded border border-slate-700 bg-[#070B14] px-2.5 py-1 font-mono text-[11px] text-slate-300">
            Standalone HTML copy: docs/architecture.html
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#020617] p-4">
          <svg
            viewBox="0 0 1180 710"
            className="block w-full min-w-[960px] font-mono"
            role="img"
            aria-label="WarRoom AI V2 7-Node Multi-Agent DAG Architecture Diagram"
          >
            <defs>
              <pattern id="warroom-grid-v2" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.6" />
              </pattern>
              <marker id="arr-cyan" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 9 3.5, 0 7" fill="#22d3ee" />
              </marker>
              <marker id="arr-emerald" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 9 3.5, 0 7" fill="#34d399" />
              </marker>
              <marker id="arr-rose" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 9 3.5, 0 7" fill="#fb7185" />
              </marker>
              <marker id="arr-orange" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 9 3.5, 0 7" fill="#fb923c" />
              </marker>
              <marker id="arr-violet" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 9 3.5, 0 7" fill="#a78bfa" />
              </marker>
              <marker id="arr-amber" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
                <polygon points="0 0, 9 3.5, 0 7" fill="#fbbf24" />
              </marker>
            </defs>

            <rect width="1180" height="710" fill="url(#warroom-grid-v2)" />

            {/* Vercel Runtime Region */}
            <rect
              x="248"
              y="26"
              width="904"
              height="584"
              rx="12"
              fill="rgba(251, 191, 36, 0.03)"
              stroke="#fbbf24"
              strokeWidth="1.2"
              strokeDasharray="8,4"
            />
            <text x="264" y="47" fill="#fbbf24" fontSize="10" fontWeight="600">
              Vercel Serverless Runtime · Next.js 15 App Router · 7-Node Parallel + Branching Multi-Agent DAG
            </text>

            {/* Parallel Branch Frame: Strategist || Quantifier */}
            <rect
              x="466"
              y="148"
              width="180"
              height="244"
              rx="10"
              fill="rgba(167, 139, 250, 0.06)"
              stroke="#a78bfa"
              strokeWidth="1.1"
              strokeDasharray="5,4"
            />
            <text x="556" y="164" fill="#a78bfa" fontSize="8.5" fontWeight="600" textAnchor="middle">
              PARALLEL BRANCH (Promise.all)
            </text>

            {/* Bounded Critic Loop Frame */}
            <rect
              x="674"
              y="148"
              width="318"
              height="244"
              rx="10"
              fill="rgba(136, 19, 55, 0.08)"
              stroke="#fb7185"
              strokeWidth="1.2"
              strokeDasharray="4,4"
            />
            <text x="833" y="164" fill="#fb7185" fontSize="8.5" fontWeight="600" textAnchor="middle">
              BOUNDED SELF-CRITIQUE &amp; QUARANTINE LOOP (max 3)
            </text>

            {/* ==================== EDGES ==================== */}
            {/* UI -> Node 1 Orchestrator */}
            <line x1="210" y1="100" x2="270" y2="100" stroke="#22d3ee" strokeWidth="1.8" markerEnd="url(#arr-cyan)" />
            <text x="240" y="92" fill="#22d3ee" fontSize="8" textAnchor="middle">POST /api/run</text>

            {/* BYOK -> Orchestrator */}
            <path d="M 120 220 L 120 156 Q 120 144 132 144 L 315 144 L 315 134" fill="none" stroke="#fb7185" strokeWidth="1.3" strokeDasharray="5,3" markerEnd="url(#arr-rose)" />
            <text x="206" y="138" fill="#fb7185" fontSize="7.5" textAnchor="middle">x-llm-api-key (RAM only)</text>

            {/* Node 1 Orchestrator -> Node 2 Scout */}
            <line x1="352" y1="132" x2="352" y2="178" stroke="#34d399" strokeWidth="1.7" markerEnd="url(#arr-emerald)" />

            {/* Node 2 Scout -> Target Domain HTML (SSRF Guard) */}
            <path d="M 272 222 L 212 328" fill="none" stroke="#fb7185" strokeWidth="1.4" strokeDasharray="4,4" markerEnd="url(#arr-rose)" />
            <text x="230" y="294" fill="#fb7185" fontSize="8" textAnchor="middle">SSRF Guard</text>

            {/* Node 2 Scout -> 4 Parallel Tools */}
            <line x1="352" y1="252" x2="352" y2="294" stroke="#22d3ee" strokeWidth="1.5" markerEnd="url(#arr-cyan)" />
            <text x="396" y="278" fill="#22d3ee" fontSize="8">Promise.all(4)</text>

            {/* Node 2 Scout -> Node 3A Strategist & Node 3B Quantifier */}
            <path d="M 434 206 C 452 206, 456 212, 478 212" fill="none" stroke="#a78bfa" strokeWidth="1.6" markerEnd="url(#arr-violet)" />
            <path d="M 434 228 C 454 228, 456 322, 478 322" fill="none" stroke="#34d399" strokeWidth="1.6" markerEnd="url(#arr-emerald)" />

            {/* Node 3A & 3B -> Node 5 Writer */}
            <path d="M 632 212 C 656 212, 656 238, 686 238" fill="none" stroke="#a78bfa" strokeWidth="1.6" markerEnd="url(#arr-violet)" />
            <path d="M 632 322 C 656 322, 656 266, 686 266" fill="none" stroke="#34d399" strokeWidth="1.6" markerEnd="url(#arr-emerald)" />

            {/* Node 5 Writer -> Node 6 Critic */}
            <line x1="816" y1="252" x2="846" y2="252" stroke="#fb923c" strokeWidth="1.8" markerEnd="url(#arr-orange)" />
            <text x="831" y="244" fill="#fb923c" fontSize="7.5" textAnchor="middle">V1..V3</text>

            {/* Node 6 Critic REJECT Retry Arc -> Node 5 Writer */}
            <path
              d="M 914 290 L 914 352 Q 914 366 900 366 L 764 366 Q 750 366 750 352 L 750 292"
              fill="none"
              stroke="#fb7185"
              strokeWidth="1.8"
              strokeDasharray="5,3"
              markerEnd="url(#arr-rose)"
            />

            {/* Node 6 Critic PASS -> Node 7 Exporter */}
            <line x1="978" y1="252" x2="1012" y2="252" stroke="#34d399" strokeWidth="1.8" markerEnd="url(#arr-emerald)" />
            <text x="995" y="242" fill="#34d399" fontSize="7.5" textAnchor="middle">PASS</text>

            {/* Node 7 Exporter -> Response Bus back to Orchestrator */}
            <path d="M 1076 212 L 1076 100 L 438 100" fill="none" stroke="#fbbf24" strokeWidth="1.6" markerEnd="url(#arr-amber)" />
            <text x="760" y="92" fill="#fbbf24" fontSize="8" textAnchor="middle">
              HubSpot JSON · Sequence CSV · Exec Brief · Claim Audit · Cost &amp; Token Telemetry
            </text>

            {/* ==================== NODES ==================== */}
            {/* UI */}
            <rect x="28" y="62" width="182" height="76" rx="8" fill="#0f172a" />
            <rect x="28" y="62" width="182" height="76" rx="8" fill="rgba(8, 51, 68, 0.45)" stroke="#22d3ee" strokeWidth="1.5" />
            <text x="119" y="88" fill="white" fontSize="11.5" fontWeight="700" textAnchor="middle">Mission Control V2</text>
            <text x="119" y="105" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Exec Summary ⇄ Deep Telemetry</text>
            <text x="119" y="122" fill="#22d3ee" fontSize="8" textAnchor="middle">Live DAG · A/B Compare · Evals</text>

            {/* BYOK */}
            <rect x="28" y="220" width="182" height="62" rx="8" fill="#0f172a" />
            <rect x="28" y="220" width="182" height="62" rx="8" fill="rgba(136, 19, 55, 0.4)" stroke="#fb7185" strokeWidth="1.5" />
            <text x="119" y="245" fill="white" fontSize="10.5" fontWeight="600" textAnchor="middle">BYOK Key Vault (Client)</text>
            <text x="119" y="262" fill="#94a3b8" fontSize="8" textAnchor="middle">Gemini / OpenAI · Session RAM</text>

            {/* External Target */}
            <rect x="28" y="316" width="182" height="62" rx="8" fill="#0f172a" />
            <rect x="28" y="316" width="182" height="62" rx="8" fill="rgba(30, 41, 59, 0.55)" stroke="#94a3b8" strokeWidth="1.5" />
            <text x="119" y="341" fill="white" fontSize="10.5" fontWeight="600" textAnchor="middle">Target Domain HTML</text>
            <text x="119" y="358" fill="#94a3b8" fontSize="8" textAnchor="middle">Live Fetch (3.5s · No Loopback)</text>

            {/* Node 1: Orchestrator & Memory */}
            <rect x="272" y="68" width="164" height="64" rx="8" fill="#0f172a" />
            <rect x="272" y="68" width="164" height="64" rx="8" fill="rgba(6, 78, 59, 0.45)" stroke="#34d399" strokeWidth="1.5" />
            <text x="354" y="92" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">1. Orchestrator</text>
            <text x="354" y="108" fill="#94a3b8" fontSize="8" textAnchor="middle">Account Memory Recall</text>
            <text x="354" y="122" fill="#34d399" fontSize="7.5" textAnchor="middle">ACV · Guardrails · Trace</text>

            {/* Node 2: Parallel Scout */}
            <rect x="272" y="180" width="162" height="72" rx="8" fill="#0f172a" />
            <rect x="272" y="180" width="162" height="72" rx="8" fill="rgba(8, 51, 68, 0.5)" stroke="#22d3ee" strokeWidth="1.5" />
            <text x="353" y="204" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">2. Parallel Scout</text>
            <text x="353" y="220" fill="#94a3b8" fontSize="8" textAnchor="middle">Evidence Registry [E1..E6]</text>
            <text x="353" y="236" fill="#22d3ee" fontSize="7.5" textAnchor="middle">4 Concurrent Signal Tools</text>

            {/* 4 Parallel Scout Tool Box */}
            <rect x="272" y="296" width="162" height="96" rx="8" fill="#0f172a" />
            <rect x="272" y="296" width="162" height="96" rx="8" fill="rgba(76, 29, 149, 0.35)" stroke="#a78bfa" strokeWidth="1.3" />
            <text x="353" y="314" fill="#c4b5fd" fontSize="8.5" fontWeight="700" textAnchor="middle">4 PARALLEL TOOLS</text>
            <text x="353" y="331" fill="#e2e8f0" fontSize="8" textAnchor="middle">• live_web_fetch</text>
            <text x="353" y="346" fill="#e2e8f0" fontSize="8" textAnchor="middle">• hiring_signal_scanner</text>
            <text x="353" y="361" fill="#e2e8f0" fontSize="8" textAnchor="middle">• tech_stack_detector</text>
            <text x="353" y="376" fill="#e2e8f0" fontSize="8" textAnchor="middle">• funding_news_monitor</text>

            {/* Node 3A: Strategist */}
            <rect x="480" y="178" width="152" height="72" rx="8" fill="#0f172a" />
            <rect x="480" y="178" width="152" height="72" rx="8" fill="rgba(76, 29, 149, 0.45)" stroke="#a78bfa" strokeWidth="1.5" />
            <text x="556" y="202" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">3A. Strategist</text>
            <text x="556" y="218" fill="#94a3b8" fontSize="8" textAnchor="middle">Power/Interest Matrix</text>
            <text x="556" y="234" fill="#c4b5fd" fontSize="7.5" textAnchor="middle">3 Personas + Objection Trees</text>

            {/* Node 3B: Quantifier */}
            <rect x="480" y="286" width="152" height="72" rx="8" fill="#0f172a" />
            <rect x="480" y="286" width="152" height="72" rx="8" fill="rgba(6, 78, 59, 0.45)" stroke="#34d399" strokeWidth="1.5" />
            <text x="556" y="310" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">3B. ROI Quantifier</text>
            <text x="556" y="326" fill="#94a3b8" fontSize="8" textAnchor="middle">ACV → Annual Savings</text>
            <text x="556" y="342" fill="#34d399" fontSize="7.5" textAnchor="middle">Payback &amp; Cost of Inaction</text>

            {/* Node 5: Writer */}
            <rect x="688" y="212" width="128" height="78" rx="8" fill="#0f172a" />
            <rect x="688" y="212" width="128" height="78" rx="8" fill="rgba(8, 51, 68, 0.5)" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="752" y="236" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">5. Writer</text>
            <text x="752" y="252" fill="#94a3b8" fontSize="7.5" textAnchor="middle">D1 Email · D3 DM</text>
            <text x="752" y="266" fill="#94a3b8" fontSize="7.5" textAnchor="middle">D7 Memo · Battlecard</text>
            <text x="752" y="281" fill="#38bdf8" fontSize="7.5" textAnchor="middle">Strict [E#] Grounded</text>

            {/* Node 6: Red-Team Critic */}
            <rect x="848" y="212" width="130" height="78" rx="8" fill="#0f172a" />
            <rect x="848" y="212" width="130" height="78" rx="8" fill="rgba(136, 19, 55, 0.48)" stroke="#fb7185" strokeWidth="1.5" />
            <text x="913" y="236" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">6. Red-Team Critic</text>
            <text x="913" y="252" fill="#94a3b8" fontSize="7.5" textAnchor="middle">5-Dim Rubric (0–100)</text>
            <text x="913" y="266" fill="#fda4af" fontSize="7.5" textAnchor="middle">Claim Audit Matrix</text>
            <text x="913" y="281" fill="#fb7185" fontSize="7.5" textAnchor="middle">Quarantine Gate</text>

            {/* Retry Bus Label */}
            <rect x="756" y="348" width="154" height="32" rx="6" fill="#0f172a" />
            <rect x="756" y="348" width="154" height="32" rx="6" fill="rgba(251, 146, 60, 0.25)" stroke="#fb923c" strokeWidth="1.2" />
            <text x="833" y="362" fill="#fed7aa" fontSize="8" fontWeight="700" textAnchor="middle">Quarantine &amp; Diff Bus</text>
            <text x="833" y="374" fill="#94a3b8" fontSize="7" textAnchor="middle">Fixes + V1→V3 Diff</text>

            {/* Node 7: CRM Exporter */}
            <rect x="1014" y="212" width="122" height="78" rx="8" fill="#0f172a" />
            <rect x="1014" y="212" width="122" height="78" rx="8" fill="rgba(120, 53, 15, 0.4)" stroke="#fbbf24" strokeWidth="1.5" />
            <text x="1075" y="236" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">7. Exporter</text>
            <text x="1075" y="252" fill="#fde68a" fontSize="7.5" textAnchor="middle">HubSpot Deal JSON</text>
            <text x="1075" y="266" fill="#fde68a" fontSize="7.5" textAnchor="middle">Outreach Seq CSV</text>
            <text x="1075" y="281" fill="#fbbf24" fontSize="7.5" textAnchor="middle">Exec Brief .md</text>

            {/* Bottom Infrastructure Strip inside Runtime */}
            <rect x="272" y="426" width="380" height="68" rx="8" fill="#0f172a" />
            <rect x="272" y="426" width="380" height="68" rx="8" fill="rgba(76, 29, 149, 0.35)" stroke="#a78bfa" strokeWidth="1.4" />
            <text x="462" y="450" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">24-Case V2 Eval &amp; 14-Test Harness</text>
            <text x="462" y="467" fill="#94a3b8" fontSize="8" textAnchor="middle">npm test (14 tests) · npm run eval (24/24 · 100% pass)</text>
            <text x="462" y="482" fill="#c4b5fd" fontSize="7.5" textAnchor="middle">Parallel Tools · ROI Math · 4-Channel Grounding · Claim Quarantine</text>

            <rect x="674" y="426" width="462" height="68" rx="8" fill="#0f172a" />
            <rect x="674" y="426" width="462" height="68" rx="8" fill="rgba(120, 53, 15, 0.3)" stroke="#fbbf24" strokeWidth="1.4" />
            <text x="905" y="450" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">Dual-Mode Router + Cost &amp; Token Telemetry</text>
            <text x="905" y="467" fill="#94a3b8" fontSize="8" textAnchor="middle">Live LLM (Gemini 2.0 Flash / GPT-4o-mini) ⇄ Auto Fallback to V2 State Machine</text>
            <text x="905" y="482" fill="#fbbf24" fontSize="7.5" textAnchor="middle">Per-Node Latency, Tokens In/Out, $0.00xx Cost Waterfall &amp; A/B Session Compare</text>

            {/* Account Memory Strip */}
            <rect x="272" y="514" width="864" height="72" rx="8" fill="#0f172a" />
            <rect x="272" y="514" width="864" height="72" rx="8" fill="rgba(6, 78, 59, 0.25)" stroke="#34d399" strokeWidth="1.2" />
            <text x="704" y="538" fill="white" fontSize="10.5" fontWeight="700" textAnchor="middle">Zero-DB Account Memory &amp; Session A/B Comparison Layer</text>
            <text x="704" y="556" fill="#94a3b8" fontSize="8.5" textAnchor="middle">Server Domain Memory Cache + Client Session History Hint → Instant Account Recall Badge &amp; Side-by-Side Run Comparison</text>
            <text x="704" y="573" fill="#34d399" fontSize="8" textAnchor="middle">Zero external database required · Instant Vercel deployment · Deterministic reproducibility</text>

            {/* Legend */}
            <rect x="28" y="632" width="1124" height="54" rx="8" fill="#0f172a" stroke="#1e293b" strokeWidth="1" />
            <text x="48" y="663" fill="white" fontSize="10" fontWeight="700">LEGEND</text>

            <rect x="120" y="653" width="14" height="12" rx="2" fill="rgba(8, 51, 68, 0.5)" stroke="#22d3ee" strokeWidth="1.2" />
            <text x="141" y="663" fill="#94a3b8" fontSize="9">UI / Scout / Writer</text>

            <rect x="278" y="653" width="14" height="12" rx="2" fill="rgba(6, 78, 59, 0.45)" stroke="#34d399" strokeWidth="1.2" />
            <text x="299" y="663" fill="#94a3b8" fontSize="9">Orchestrator / ROI / Memory</text>

            <rect x="478" y="653" width="14" height="12" rx="2" fill="rgba(76, 29, 149, 0.45)" stroke="#a78bfa" strokeWidth="1.2" />
            <text x="499" y="663" fill="#94a3b8" fontSize="9">Strategist / Tools / Evals</text>

            <rect x="668" y="653" width="14" height="12" rx="2" fill="rgba(136, 19, 55, 0.48)" stroke="#fb7185" strokeWidth="1.2" />
            <text x="689" y="663" fill="#94a3b8" fontSize="9">Red-Team Critic / Security</text>

            <rect x="862" y="653" width="14" height="12" rx="2" fill="rgba(120, 53, 15, 0.4)" stroke="#fbbf24" strokeWidth="1.2" />
            <text x="883" y="663" fill="#94a3b8" fontSize="9">Exporter / Telemetry</text>
          </svg>
        </div>
      </div>

      {/* 3 V2 Architecture Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Parallel Fan-Out &amp; Branching DAG
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>• Scout runs 4 tools concurrently via Promise.all with individual latency/cost tracking.</li>
            <li>• Buying Committee Matrix and ROI Quantifier execute as parallel branches before Writer.</li>
            <li>• Clicking any node in Live Mission Control opens its raw JSON payload &amp; waterfall.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Sentence-Level Claim Quarantine
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>• Audits every sentence across Day-1 Email, Day-3 DM, Day-7 Memo, and Battlecard.</li>
            <li>• Tags claims VERIFIED, UNGROUNDED, or BUZZWORD with a remediation log across V1→V3.</li>
            <li>• Hard zero-hallucination gate blocks fake [E99] citations and uncited stats.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Production CRM Exports &amp; Memory
            </h3>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li>• Node 7 compiles HubSpot v3 Deal JSON, RFC-4180 Sequence CSV, and Exec Brief .md.</li>
            <li>• Account Memory recalls repeat domains with previous score &amp; buyer angle baselines.</li>
            <li>• Session History enables side-by-side A/B Run Comparison across gates or ACVs.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
