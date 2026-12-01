'use client';

export function SystemArchitectureView() {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#f7f8f8]">
              WarRoom V3 — Enterprise Multi-Agent Revenue Intelligence Architecture
            </h2>
            <p className="mt-0.5 text-[12px] text-[#8a8f98]">
              Live HTML Signal Extraction → 7-Node Parallel + Branching DAG → Custom Weighted Red-Team Critic → OpenTelemetry Tracing → SSRF-Guarded Webhooks.
            </p>
          </div>
          <span className="rounded border border-white/[0.07] bg-[#08090a] px-2.5 py-1 font-mono text-[11px] text-[#8a8f98]">
            docs/architecture.html
          </span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-white/[0.06] bg-[#08090a] p-4">
          <svg
            viewBox="0 0 1160 570"
            className="block w-full min-w-[920px]"
            role="img"
            aria-label="WarRoom V3 System Architecture Diagram"
          >
            <defs>
              <marker id="arch-arr" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="rgba(255,255,255,0.32)" />
              </marker>
              <marker id="arch-arr-indigo" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#7170ff" />
              </marker>
              <marker id="arch-arr-warn" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#f59e0b" />
              </marker>
            </defs>

            <rect
              x="252"
              y="22"
              width="884"
              height="526"
              rx="10"
              fill="rgba(255,255,255,0.015)"
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="6,4"
            />
            <text x="270" y="44" fill="#8a8f98" fontSize="10.5" fontFamily="monospace">
              NEXT.JS 15 SERVERLESS RUNTIME · 7-NODE DAG + POLICY ENGINE + OTEL TRACE EMITTER
            </text>

            <rect
              x="468"
              y="144"
              width="178"
              height="228"
              rx="8"
              fill="rgba(94,106,210,0.05)"
              stroke="rgba(113,112,255,0.28)"
              strokeDasharray="4,4"
            />
            <text x="557" y="160" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">
              PARALLEL (Promise.all)
            </text>

            <rect
              x="672"
              y="144"
              width="312"
              height="228"
              rx="8"
              fill="rgba(255,255,255,0.02)"
              stroke="rgba(255,255,255,0.12)"
              strokeDasharray="4,4"
            />
            <text x="828" y="160" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">
              BOUNDED RED-TEAM CRITIC LOOP (MAX 3)
            </text>

            <line x1="214" y1="96" x2="274" y2="96" stroke="#7170ff" strokeWidth="1.6" markerEnd="url(#arch-arr-indigo)" />
            <text x="244" y="88" fill="#8a8f98" fontSize="8" fontFamily="monospace" textAnchor="middle">POST /api/run</text>

            <line x1="354" y1="128" x2="354" y2="174" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" markerEnd="url(#arch-arr)" />
            <line x1="354" y1="246" x2="354" y2="282" stroke="rgba(255,255,255,0.25)" strokeWidth="1.3" markerEnd="url(#arch-arr)" />
            <path d="M 274 214 L 214 294" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.3" strokeDasharray="4,3" markerEnd="url(#arch-arr)" />

            <path d="M 434 200 C 454 200, 454 204, 480 204" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" markerEnd="url(#arch-arr)" />
            <path d="M 434 222 C 454 222, 454 312, 480 312" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" markerEnd="url(#arch-arr)" />
            <path d="M 634 204 C 654 204, 654 232, 686 232" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" markerEnd="url(#arch-arr)" />
            <path d="M 634 312 C 654 312, 654 256, 686 256" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.4" markerEnd="url(#arch-arr)" />

            <line x1="812" y1="244" x2="844" y2="244" stroke="#7170ff" strokeWidth="1.6" markerEnd="url(#arch-arr-indigo)" />
            <line x1="970" y1="244" x2="1004" y2="244" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" markerEnd="url(#arch-arr)" />

            <path
              d="M 906 282 L 906 340 Q 906 350 896 350 L 758 350 Q 748 350 748 340 L 748 282"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeDasharray="4,3"
              markerEnd="url(#arch-arr-warn)"
            />

            <path d="M 1060 282 L 1060 442 L 214 442" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.3" strokeDasharray="5,3" markerEnd="url(#arch-arr)" />
            <text x="640" y="434" fill="#62666d" fontSize="8.5" fontFamily="monospace" textAnchor="middle">
              POST /api/webhook (HTTPS + Strict SSRF Guard · Slack Block Kit / HubSpot / Zapier)
            </text>

            <rect x="28" y="60" width="186" height="72" rx="7" fill="#191a1b" stroke="#7170ff" strokeWidth="1.2" />
            <text x="121" y="84" fill="#f7f8f8" fontSize="11.5" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">WarRoom V3 Shell</text>
            <text x="121" y="102" fill="#8a8f98" fontSize="9" fontFamily="Inter, sans-serif" textAnchor="middle">Workspace · Batch Queue · Cmd+K</text>
            <text x="121" y="118" fill="#62666d" fontSize="8.5" fontFamily="monospace" textAnchor="middle">localStorage Dossiers &amp; Policy</text>

            <rect x="28" y="164" width="186" height="68" rx="7" fill="#0f1011" stroke="rgba(255,255,255,0.09)" />
            <text x="121" y="188" fill="#f7f8f8" fontSize="11" fontWeight="500" fontFamily="Inter, sans-serif" textAnchor="middle">Multi-Provider Router</text>
            <text x="121" y="205" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">Gemini 2.5 · OpenAI · Claude</text>
            <text x="121" y="220" fill="#62666d" fontSize="8" fontFamily="monospace" textAnchor="middle">POST /api/test-model</text>

            <rect x="28" y="264" width="186" height="68" rx="7" fill="#0f1011" stroke="rgba(255,255,255,0.09)" />
            <text x="121" y="288" fill="#f7f8f8" fontSize="11" fontWeight="500" fontFamily="Inter, sans-serif" textAnchor="middle">Live Target Websites</text>
            <text x="121" y="305" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">4s Timeout · SSRF-Guarded</text>
            <text x="121" y="320" fill="#62666d" fontSize="8" fontFamily="monospace" textAnchor="middle">Title · Meta · H1/H2 · Tech</text>

            <rect x="28" y="406" width="186" height="72" rx="7" fill="#0f1011" stroke="rgba(255,255,255,0.09)" />
            <text x="121" y="430" fill="#f7f8f8" fontSize="11" fontWeight="500" fontFamily="Inter, sans-serif" textAnchor="middle">Outbound Webhooks</text>
            <text x="121" y="447" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">Slack · HubSpot · Zapier</text>
            <text x="121" y="463" fill="#10b981" fontSize="8" fontFamily="monospace" textAnchor="middle">Dry-Run &amp; Live Dispatch</text>

            <rect x="274" y="64" width="160" height="64" rx="7" fill="#191a1b" stroke="rgba(255,255,255,0.1)" />
            <text x="354" y="88" fill="#f7f8f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">1. Orchestrator</text>
            <text x="354" y="104" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">trc_... · Account Memory</text>
            <text x="354" y="118" fill="#62666d" fontSize="8" fontFamily="monospace" textAnchor="middle">Policy &amp; Prompt Overrides</text>

            <rect x="274" y="174" width="160" height="72" rx="7" fill="#191a1b" stroke="rgba(255,255,255,0.1)" />
            <text x="354" y="198" fill="#f7f8f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">2. Parallel Scout</text>
            <text x="354" y="214" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">Evidence Registry [E1..E6]</text>
            <text x="354" y="230" fill="#10b981" fontSize="8" fontFamily="monospace" textAnchor="middle">Live Verbatim HTML Quotes</text>

            <rect x="274" y="282" width="160" height="90" rx="7" fill="#0f1011" stroke="rgba(255,255,255,0.08)" />
            <text x="354" y="300" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">4 CONCURRENT TOOLS</text>
            <text x="354" y="317" fill="#d0d6e0" fontSize="8.5" fontFamily="monospace" textAnchor="middle">live_web_fetch</text>
            <text x="354" y="332" fill="#d0d6e0" fontSize="8.5" fontFamily="monospace" textAnchor="middle">hiring_signal_scanner</text>
            <text x="354" y="347" fill="#d0d6e0" fontSize="8.5" fontFamily="monospace" textAnchor="middle">tech_stack_detector</text>
            <text x="354" y="362" fill="#d0d6e0" fontSize="8.5" fontFamily="monospace" textAnchor="middle">funding_news_monitor</text>

            <rect x="480" y="174" width="154" height="66" rx="7" fill="#191a1b" stroke="rgba(255,255,255,0.1)" />
            <text x="557" y="198" fill="#f7f8f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">3A. Strategist</text>
            <text x="557" y="214" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">2×2 Buying Committee</text>
            <text x="557" y="229" fill="#62666d" fontSize="8" fontFamily="monospace" textAnchor="middle">Multi-Branch Objections</text>

            <rect x="480" y="278" width="154" height="66" rx="7" fill="#191a1b" stroke="rgba(255,255,255,0.1)" />
            <text x="557" y="302" fill="#f7f8f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">3B. ROI Quantifier</text>
            <text x="557" y="318" fill="#8a8f98" fontSize="8.5" fontFamily="monospace" textAnchor="middle">ACV → Payback &amp; NPV</text>
            <text x="557" y="333" fill="#62666d" fontSize="8" fontFamily="monospace" textAnchor="middle">Cost of Inaction Math</text>

            <rect x="686" y="206" width="126" height="76" rx="7" fill="#191a1b" stroke="rgba(255,255,255,0.1)" />
            <text x="749" y="230" fill="#f7f8f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">5. Writer</text>
            <text x="749" y="246" fill="#8a8f98" fontSize="8" fontFamily="monospace" textAnchor="middle">Email · DM · Memo</text>
            <text x="749" y="260" fill="#8a8f98" fontSize="8" fontFamily="monospace" textAnchor="middle">1-Page Battlecard</text>
            <text x="749" y="274" fill="#7170ff" fontSize="8" fontFamily="monospace" textAnchor="middle">[E#] Grounded</text>

            <rect x="844" y="206" width="126" height="76" rx="7" fill="#191a1b" stroke="#7170ff" strokeWidth="1.2" />
            <text x="907" y="230" fill="#f7f8f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">6. Critic Gate</text>
            <text x="907" y="246" fill="#8a8f98" fontSize="8" fontFamily="monospace" textAnchor="middle">Custom Rubric (100)</text>
            <text x="907" y="260" fill="#8a8f98" fontSize="8" fontFamily="monospace" textAnchor="middle">Claim Audit Matrix</text>
            <text x="907" y="274" fill="#f59e0b" fontSize="8" fontFamily="monospace" textAnchor="middle">0-Hallucination Gate</text>

            <rect x="1004" y="206" width="114" height="76" rx="7" fill="#191a1b" stroke="rgba(255,255,255,0.1)" />
            <text x="1061" y="230" fill="#f7f8f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">7. Exporter</text>
            <text x="1061" y="246" fill="#8a8f98" fontSize="8" fontFamily="monospace" textAnchor="middle">HubSpot v3 JSON</text>
            <text x="1061" y="260" fill="#8a8f98" fontSize="8" fontFamily="monospace" textAnchor="middle">Batch CSV / JSON</text>
            <text x="1061" y="274" fill="#62666d" fontSize="8" fontFamily="monospace" textAnchor="middle">Exec Brief .md</text>

            <rect x="274" y="468" width="844" height="62" rx="7" fill="#0f1011" stroke="rgba(255,255,255,0.08)" />
            <text x="696" y="492" fill="#f7f8f8" fontSize="11" fontWeight="600" fontFamily="Inter, sans-serif" textAnchor="middle">
              Reproducible AI Research Harness · 18 Unit Tests + 24-Case Suite + 3-Arm Ablation Study
            </text>
            <text x="696" y="512" fill="#8a8f98" fontSize="9" fontFamily="monospace" textAnchor="middle">
              Single-Shot (23/100 · 100% leak) → 1-Retry Critic (88.5/100 · 45.5% leak) → WarRoom V3 Bounded DAG (100/100 · 0% leak)
            </text>
          </svg>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
          <div className="text-[12px] font-medium text-[#f7f8f8]">
            Live Website Intelligence &amp; SSRF Defense
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#8a8f98]">
            Parses real HTML titles, meta descriptions, H1/H2 quotes, pricing/enterprise/security signals, and JS/CDN tech fingerprints within a strict 4-second SSRF-safe envelope.
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
          <div className="text-[12px] font-medium text-[#f7f8f8]">
            Configurable Policy &amp; Claim Quarantine
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#8a8f98]">
            Enforces custom 5-dimension Critic weights and custom banned buzzword lists live on every request, blocking fabricated citations and uncited ROI claims before export.
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.07] bg-[#0f1011] p-4">
          <div className="text-[12px] font-medium text-[#f7f8f8]">
            OpenTelemetry Traces &amp; Outbound Delivery
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#8a8f98]">
            Emits structured trc_/spn_ hierarchies with latency/token/cost Pareto telemetry and delivers verified dossiers via Slack Block Kit, HubSpot Bulk JSON, or Zapier webhooks.
          </p>
        </div>
      </div>
    </div>
  );
}
