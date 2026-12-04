'use client';

export function SystemArchitectureView() {
  return (
    <div className="space-y-6 pb-10">
      <header className="border-b border-[#E5E0D5] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#85827A]">
              Technical Specification · 7-Node Runtime Blueprint
            </div>
            <h1 className="mt-2 font-serif text-[34px] font-normal leading-[1.12] tracking-[-0.01em] text-[#171614] sm:text-[38px]">
              WarRoom V3 System Architecture
            </h1>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#5A5852]">
              Live HTML Signal Extraction → 7-Node Parallel + Branching DAG → Custom Weighted Red-Team Critic → OpenTelemetry Tracing → SSRF-Guarded Webhooks.
            </p>
          </div>
          <span className="rounded border border-[#E5E0D5] bg-[#FCFBF8] px-2.5 py-1 font-mono text-[11px] text-[#5A5852]">
            docs/architecture.html
          </span>
        </div>
      </header>

      <section className="rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-4 sm:p-5">
        <div className="overflow-x-auto rounded-md border border-[#E5E0D5] bg-[#FFFFFF] p-4">
          <svg
            viewBox="0 0 1160 570"
            className="block w-full min-w-[920px]"
            role="img"
            aria-label="WarRoom V3 System Architecture Diagram"
          >
            <defs>
              <marker id="arch-arr" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#85827A" />
              </marker>
              <marker id="arch-arr-accent" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#B84A27" />
              </marker>
              <marker id="arch-arr-warn" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#9A6700" />
              </marker>
            </defs>

            <rect
              x="252"
              y="22"
              width="884"
              height="526"
              rx="6"
              fill="#F5F3EC"
              stroke="#DDD8CC"
              strokeDasharray="6,4"
            />
            <text x="270" y="44" fill="#85827A" fontSize="10" fontFamily="monospace">
              NEXT.JS 15 SERVERLESS RUNTIME · 7-NODE DAG + POLICY ENGINE + OTEL TRACE EMITTER
            </text>

            <rect
              x="468"
              y="144"
              width="178"
              height="228"
              rx="6"
              fill="#FAF0EC"
              stroke="#B84A27"
              strokeOpacity="0.4"
              strokeDasharray="4,4"
            />
            <text x="557" y="160" fill="#B84A27" fontSize="8.5" fontFamily="monospace" textAnchor="middle">
              PARALLEL (Promise.all)
            </text>

            <rect
              x="672"
              y="144"
              width="312"
              height="228"
              rx="6"
              fill="#FDF8E8"
              stroke="#9A6700"
              strokeOpacity="0.35"
              strokeDasharray="4,4"
            />
            <text x="828" y="160" fill="#9A6700" fontSize="8.5" fontFamily="monospace" textAnchor="middle">
              BOUNDED RED-TEAM CRITIC LOOP (MAX 3)
            </text>

            <line x1="214" y1="96" x2="274" y2="96" stroke="#B84A27" strokeWidth="1.6" markerEnd="url(#arch-arr-accent)" />
            <text x="244" y="88" fill="#5A5852" fontSize="8" fontFamily="monospace" textAnchor="middle">POST /api/run</text>

            <line x1="354" y1="128" x2="354" y2="174" stroke="#85827A" strokeWidth="1.4" markerEnd="url(#arch-arr)" />
            <line x1="354" y1="246" x2="354" y2="282" stroke="#85827A" strokeWidth="1.3" markerEnd="url(#arch-arr)" />
            <path d="M 274 214 L 214 294" fill="none" stroke="#85827A" strokeWidth="1.3" strokeDasharray="4,3" markerEnd="url(#arch-arr)" />

            <path d="M 434 200 C 454 200, 454 204, 480 204" fill="none" stroke="#85827A" strokeWidth="1.4" markerEnd="url(#arch-arr)" />
            <path d="M 434 222 C 454 222, 454 312, 480 312" fill="none" stroke="#85827A" strokeWidth="1.4" markerEnd="url(#arch-arr)" />
            <path d="M 634 204 C 654 204, 654 232, 686 232" fill="none" stroke="#85827A" strokeWidth="1.4" markerEnd="url(#arch-arr)" />
            <path d="M 634 312 C 654 312, 654 256, 686 256" fill="none" stroke="#85827A" strokeWidth="1.4" markerEnd="url(#arch-arr)" />

            <line x1="812" y1="244" x2="844" y2="244" stroke="#B84A27" strokeWidth="1.6" markerEnd="url(#arch-arr-accent)" />
            <line x1="970" y1="244" x2="1004" y2="244" stroke="#5A5852" strokeWidth="1.5" markerEnd="url(#arch-arr)" />

            <path
              d="M 906 282 L 906 340 Q 906 350 896 350 L 758 350 Q 748 350 748 340 L 748 282"
              fill="none"
              stroke="#9A6700"
              strokeWidth="1.5"
              strokeDasharray="4,3"
              markerEnd="url(#arch-arr-warn)"
            />

            <path d="M 1060 282 L 1060 442 L 214 442" fill="none" stroke="#85827A" strokeWidth="1.3" strokeDasharray="5,3" markerEnd="url(#arch-arr)" />
            <text x="640" y="434" fill="#5A5852" fontSize="8.5" fontFamily="monospace" textAnchor="middle">
              POST /api/webhook (HTTPS + Strict SSRF Guard · Slack Block Kit / HubSpot / Zapier)
            </text>

            <rect x="28" y="60" width="186" height="72" rx="6" fill="#FCFBF8" stroke="#B84A27" strokeWidth="1.4" />
            <text x="121" y="84" fill="#171614" fontSize="11.5" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">WarRoom V3 Shell</text>
            <text x="121" y="102" fill="#5A5852" fontSize="9" fontFamily="sans-serif" textAnchor="middle">Workspace · Batch Queue · Cmd+K</text>
            <text x="121" y="118" fill="#85827A" fontSize="8.5" fontFamily="monospace" textAnchor="middle">localStorage Dossiers &amp; Policy</text>

            <rect x="28" y="164" width="186" height="68" rx="6" fill="#FCFBF8" stroke="#DDD8CC" />
            <text x="121" y="188" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">Multi-Provider Router</text>
            <text x="121" y="205" fill="#5A5852" fontSize="8.5" fontFamily="monospace" textAnchor="middle">Gemini · Local Deterministic</text>
            <text x="121" y="220" fill="#85827A" fontSize="8" fontFamily="monospace" textAnchor="middle">POST /api/test-model</text>

            <rect x="28" y="264" width="186" height="68" rx="6" fill="#FCFBF8" stroke="#DDD8CC" />
            <text x="121" y="288" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">Live Target Websites</text>
            <text x="121" y="305" fill="#5A5852" fontSize="8.5" fontFamily="monospace" textAnchor="middle">4s Timeout · SSRF-Guarded</text>
            <text x="121" y="320" fill="#85827A" fontSize="8" fontFamily="monospace" textAnchor="middle">Title · Meta · H1/H2 · Tech</text>

            <rect x="28" y="406" width="186" height="72" rx="6" fill="#FCFBF8" stroke="#DDD8CC" />
            <text x="121" y="430" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">Outbound Webhooks</text>
            <text x="121" y="447" fill="#5A5852" fontSize="8.5" fontFamily="monospace" textAnchor="middle">Slack · HubSpot · Zapier</text>
            <text x="121" y="463" fill="#2F6B4F" fontSize="8" fontFamily="monospace" textAnchor="middle">Dry-Run &amp; Live Dispatch</text>

            <rect x="274" y="64" width="160" height="64" rx="6" fill="#FFFFFF" stroke="#DDD8CC" />
            <text x="354" y="88" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">1. Orchestrator</text>
            <text x="354" y="104" fill="#5A5852" fontSize="8.5" fontFamily="monospace" textAnchor="middle">trc_... · Account Memory</text>
            <text x="354" y="118" fill="#85827A" fontSize="8" fontFamily="monospace" textAnchor="middle">Policy &amp; Prompt Overrides</text>

            <rect x="274" y="174" width="160" height="72" rx="6" fill="#FFFFFF" stroke="#DDD8CC" />
            <text x="354" y="198" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">2. Parallel Scout</text>
            <text x="354" y="214" fill="#5A5852" fontSize="8.5" fontFamily="monospace" textAnchor="middle">Evidence Registry [E1..E6]</text>
            <text x="354" y="230" fill="#2F6B4F" fontSize="8" fontFamily="monospace" textAnchor="middle">Live Verbatim HTML Quotes</text>

            <rect x="274" y="282" width="160" height="90" rx="6" fill="#FCFBF8" stroke="#DDD8CC" />
            <text x="354" y="300" fill="#85827A" fontSize="8.5" fontFamily="monospace" textAnchor="middle">4 CONCURRENT TOOLS</text>
            <text x="354" y="317" fill="#171614" fontSize="8.5" fontFamily="monospace" textAnchor="middle">live_web_fetch</text>
            <text x="354" y="332" fill="#171614" fontSize="8.5" fontFamily="monospace" textAnchor="middle">hiring_signal_scanner</text>
            <text x="354" y="347" fill="#171614" fontSize="8.5" fontFamily="monospace" textAnchor="middle">tech_stack_detector</text>
            <text x="354" y="362" fill="#171614" fontSize="8.5" fontFamily="monospace" textAnchor="middle">funding_news_monitor</text>

            <rect x="480" y="174" width="154" height="66" rx="6" fill="#FFFFFF" stroke="#DDD8CC" />
            <text x="557" y="198" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">3A. Strategist</text>
            <text x="557" y="214" fill="#5A5852" fontSize="8.5" fontFamily="monospace" textAnchor="middle">2×2 Buying Committee</text>
            <text x="557" y="229" fill="#85827A" fontSize="8" fontFamily="monospace" textAnchor="middle">Multi-Branch Objections</text>

            <rect x="480" y="278" width="154" height="66" rx="6" fill="#FFFFFF" stroke="#DDD8CC" />
            <text x="557" y="302" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">3B. ROI Quantifier</text>
            <text x="557" y="318" fill="#5A5852" fontSize="8.5" fontFamily="monospace" textAnchor="middle">ACV → Payback &amp; NPV</text>
            <text x="557" y="333" fill="#85827A" fontSize="8" fontFamily="monospace" textAnchor="middle">Cost of Inaction Math</text>

            <rect x="686" y="206" width="126" height="76" rx="6" fill="#FFFFFF" stroke="#DDD8CC" />
            <text x="749" y="230" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">5. Writer</text>
            <text x="749" y="246" fill="#5A5852" fontSize="8" fontFamily="monospace" textAnchor="middle">Email · DM · Memo</text>
            <text x="749" y="260" fill="#5A5852" fontSize="8" fontFamily="monospace" textAnchor="middle">1-Page Battlecard</text>
            <text x="749" y="274" fill="#B84A27" fontSize="8" fontFamily="monospace" textAnchor="middle">[E#] Grounded</text>

            <rect x="844" y="206" width="126" height="76" rx="6" fill="#FFFFFF" stroke="#B84A27" strokeWidth="1.4" />
            <text x="907" y="230" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">6. Critic Gate</text>
            <text x="907" y="246" fill="#5A5852" fontSize="8" fontFamily="monospace" textAnchor="middle">Custom Rubric (100)</text>
            <text x="907" y="260" fill="#5A5852" fontSize="8" fontFamily="monospace" textAnchor="middle">Claim Audit Matrix</text>
            <text x="907" y="274" fill="#9A6700" fontSize="8" fontFamily="monospace" textAnchor="middle">0-Hallucination Gate</text>

            <rect x="1004" y="206" width="114" height="76" rx="6" fill="#FFFFFF" stroke="#DDD8CC" />
            <text x="1061" y="230" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">7. Exporter</text>
            <text x="1061" y="246" fill="#5A5852" fontSize="8" fontFamily="monospace" textAnchor="middle">HubSpot v3 JSON</text>
            <text x="1061" y="260" fill="#5A5852" fontSize="8" fontFamily="monospace" textAnchor="middle">Batch CSV / JSON</text>
            <text x="1061" y="274" fill="#85827A" fontSize="8" fontFamily="monospace" textAnchor="middle">Exec Brief .md</text>

            <rect x="274" y="468" width="844" height="62" rx="6" fill="#FFFFFF" stroke="#DDD8CC" />
            <text x="696" y="492" fill="#171614" fontSize="11" fontWeight="600" fontFamily="sans-serif" textAnchor="middle">
              Reproducible AI Research Harness · 40 Unit &amp; Integration Tests + 24-Case Suite + 3-Arm Ablation Study
            </text>
            <text x="696" y="512" fill="#5A5852" fontSize="9" fontFamily="monospace" textAnchor="middle">
              Single-Shot (23/100 · 100% leak) → 1-Retry Critic (88.5/100 · 45.5% leak) → WarRoom V3 Bounded DAG (100/100 · 0% leak)
            </text>
          </svg>
        </div>
      </section>

      <div className="grid grid-cols-1 divide-y divide-[#E5E0D5] rounded-md border border-[#E5E0D5] bg-[#FCFBF8] md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="p-5">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">01 · Retrieval</div>
          <div className="mt-1 text-[13.5px] font-semibold text-[#171614]">
            Live Website Intelligence &amp; SSRF Defense
          </div>
          <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#5A5852]">
            Parses real HTML titles, meta descriptions, H1/H2 quotes, pricing/enterprise/security signals, and JS/CDN tech fingerprints within a strict 4-second SSRF-safe envelope.
          </p>
        </div>
        <div className="p-5">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">02 · Verification</div>
          <div className="mt-1 text-[13.5px] font-semibold text-[#171614]">
            Configurable Policy &amp; Claim Quarantine
          </div>
          <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#5A5852]">
            Enforces custom 5-dimension Critic weights and custom banned buzzword lists live on every request, blocking fabricated citations and uncited ROI claims before export.
          </p>
        </div>
        <div className="p-5">
          <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#85827A]">03 · Observability</div>
          <div className="mt-1 text-[13.5px] font-semibold text-[#171614]">
            OpenTelemetry Traces &amp; Outbound Delivery
          </div>
          <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#5A5852]">
            Emits structured trc_/spn_ hierarchies with latency/token/cost Pareto telemetry and delivers verified dossiers via Slack Block Kit, HubSpot Bulk JSON, or Zapier webhooks.
          </p>
        </div>
      </div>
    </div>
  );
}
