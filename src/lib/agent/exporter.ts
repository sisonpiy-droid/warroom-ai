import type {
  DraftArtifacts,
  ExportArtifacts,
  RoiModel,
  RunResult,
  ScoutOutput,
  StrategistOutput,
  ValidatedRunInput,
} from './types.ts';

function csvEscape(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatUsd(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(2)}M`;
  }
  if (amount >= 1_000) {
    return `$${Math.round(amount / 1_000).toLocaleString('en-US')}K`;
  }
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

export function buildExportArtifacts(
  input: ValidatedRunInput,
  scout: ScoutOutput,
  strategist: StrategistOutput,
  finalDraft: DraftArtifacts,
  finalScore: number
): ExportArtifacts {
  const roi: RoiModel = strategist.roi;
  const champion = strategist.personas.find((p) => p.role === 'Champion');
  const econBuyer = strategist.personas.find((p) => p.role === 'Economic Buyer');
  const blocker = strategist.personas.find((p) => p.role === 'Technical Blocker');

  // 1. HubSpot CRM v3 Deal Payload
  const hubspotDealPayload: ExportArtifacts['hubspotDealPayload'] = {
    objectType: 'deals',
    apiEndpoint: 'POST https://api.hubapi.com/crm/v3/objects/deals',
    properties: {
      dealname: `${input.companyName} — ${input.sellerProduct}`,
      amount: roi.dealSizeAcvUsd,
      pipeline: 'default',
      dealstage: 'qualifiedtobuy',
      warroom_account_domain: scout.domain,
      warroom_industry: scout.industry,
      warroom_critic_score: finalScore,
      warroom_annual_savings_usd: roi.annualSavingsUsd,
      warroom_roi_multiple: `${roi.roiMultiple.toFixed(1)}x`,
      warroom_payback_months: roi.paybackMonths,
      warroom_monthly_cost_of_inaction_usd: roi.monthlyCostOfInactionUsd,
      warroom_verified_citations: finalDraft.citedEvidenceIds.map((id) => `[${id}]`).join(', '),
      warroom_champion_title: champion?.title || input.targetPersona,
      warroom_economic_buyer: econBuyer?.title || 'CFO',
      warroom_technical_blocker: blocker?.title || 'VP of Engineering',
      warroom_primary_trigger: scout.recentTriggers[0] || '',
    },
    associations: strategist.personas.map((p) => ({
      toObjectType: 'contacts',
      role: p.role,
      title: p.title,
    })),
    engagementNotes: [
      {
        day: finalDraft.coldEmail.day,
        channel: 'Cold Email',
        subject: finalDraft.coldEmail.subject,
        body: finalDraft.coldEmail.body,
      },
      {
        day: finalDraft.linkedinDay,
        channel: 'LinkedIn DM',
        subject: `LinkedIn Touch — ${input.targetPersona}`,
        body: finalDraft.linkedinDm,
      },
      {
        day: finalDraft.executiveMemo.day,
        channel: 'Executive Memo',
        subject: finalDraft.executiveMemo.title,
        body: finalDraft.executiveMemo.body,
      },
    ],
  };

  // 2. Outreach Sequence CSV (RFC-4180 compliant)
  const csvHeaders = [
    'Step',
    'Day',
    'Channel',
    'Target_Account',
    'Target_Persona',
    'Subject_Or_Title',
    'Message_Body',
    'Verified_Citations',
    'Critic_Score',
  ];

  const extractCites = (text: string) =>
    Array.from(new Set([...text.matchAll(/\[(E\d+)\]/g)].map((m) => `[${m[1]}]`))).join(' ');

  const csvRows = [
    [
      1,
      `Day ${finalDraft.coldEmail.day}`,
      'Cold Email',
      input.companyName,
      input.targetPersona,
      finalDraft.coldEmail.subject,
      finalDraft.coldEmail.body,
      extractCites(`${finalDraft.coldEmail.subject} ${finalDraft.coldEmail.body}`),
      finalScore,
    ],
    [
      2,
      `Day ${finalDraft.linkedinDay}`,
      'LinkedIn DM',
      input.companyName,
      input.targetPersona,
      `LinkedIn Follow-Up (${scout.domain})`,
      finalDraft.linkedinDm,
      extractCites(finalDraft.linkedinDm),
      finalScore,
    ],
    [
      3,
      `Day ${finalDraft.executiveMemo.day}`,
      'Executive Memo',
      input.companyName,
      finalDraft.executiveMemo.recipient,
      finalDraft.executiveMemo.title,
      finalDraft.executiveMemo.body,
      extractCites(`${finalDraft.executiveMemo.title} ${finalDraft.executiveMemo.body}`),
      finalScore,
    ],
  ];

  const outreachSequenceCsv = [
    csvHeaders.map(csvEscape).join(','),
    ...csvRows.map((row) => row.map(csvEscape).join(',')),
  ].join('\n');

  // 3. Executive Markdown Brief
  const executiveMarkdownBrief = [
    `# WarRoom AI Account Brief — ${input.companyName}`,
    '',
    `> **Product:** ${input.sellerProduct} | **Target Persona:** ${input.targetPersona} | **Critic Score:** ${finalScore}/100 | **Deal ACV:** ${formatUsd(roi.dealSizeAcvUsd)}`,
    '',
    '## 1. Quantified Business Case & Cost of Inaction',
    '',
    '| Metric | Value |',
    '| :--- | :--- |',
    `| Target Deal ACV | ${formatUsd(roi.dealSizeAcvUsd)} / yr |`,
    `| Projected Annual Savings | **${formatUsd(roi.annualSavingsUsd)} / yr** (${roi.roiMultiple.toFixed(1)}x ROI) |`,
    `| Estimated Payback Period | **${roi.paybackMonths} months** (${roi.paybackPeriod}) |`,
    `| Monthly Cost of Inaction | **${formatUsd(roi.monthlyCostOfInactionUsd)} / mo** (${formatUsd(roi.quarterlyCostOfInactionUsd)} / qtr) |`,
    `| 3-Year Net Value | ${formatUsd(roi.threeYearNpvUsd)} |`,
    '',
    `**Baseline:** ${roi.baselineAssumption}`,
    '',
    '## 2. Buying Committee Power/Interest Matrix',
    '',
    '| Role | Title | Power | Interest | Stance | Primary Win Theme |',
    '| :--- | :--- | :---: | :---: | :---: | :--- |',
    ...strategist.personas.map(
      (p) =>
        `| **${p.role}** | ${p.title} | ${p.powerScore}/100 | ${p.interestScore}/100 | ${p.stance} | ${p.winTheme} |`
    ),
    '',
    '## 3. Coordinated Multi-Channel Sequence',
    '',
    `### Day 1 — Cold Email`,
    `**Subject:** ${finalDraft.coldEmail.subject}`,
    '',
    finalDraft.coldEmail.body,
    '',
    `### Day 3 — LinkedIn DM`,
    finalDraft.linkedinDm,
    '',
    `### Day 7 — Executive Memo (${finalDraft.executiveMemo.recipient})`,
    `**${finalDraft.executiveMemo.title}**`,
    '',
    finalDraft.executiveMemo.body,
    '',
    '## 4. 1-Page Competitive Battlecard',
    `- **Executive Summary:** ${finalDraft.battlecard.executiveSummary}`,
    `- **Why Now:** ${finalDraft.battlecard.whyNow}`,
    `- **Competitive Trap:** ${finalDraft.battlecard.competitiveTrap}`,
    `- **ROI Proof:** ${finalDraft.battlecard.roiProof}`,
    '',
    '## 5. Verified Scout Evidence Appendix',
    ...scout.evidence.map(
      (e) => `- **[${e.id}]** (${e.category} · ${Math.round(e.confidence * 100)}% conf · \`${e.toolName}\`): ${e.claim} — _${e.source}_`
    ),
    '',
  ].join('\n');

  return {
    hubspotDealPayload,
    outreachSequenceCsv,
    executiveMarkdownBrief,
  };
}

export function buildBatchOutreachCsv(runs: RunResult[]): string {
  const headers = [
    'Company',
    'Domain',
    'Target_Persona',
    'Deal_ACV_USD',
    'Projected_Annual_Savings_USD',
    'Payback_Months',
    'Critic_Score',
    'Verified_Claims',
    'Day1_Subject',
    'Day1_Cold_Email',
    'Day3_LinkedIn_DM',
    'Day7_Memo_Title',
    'Day7_Executive_Memo',
    'Trace_ID',
  ];

  const rows = runs.map((r) => [
    r.input.companyName,
    r.scout.domain,
    r.input.targetPersona,
    r.strategist.roi.dealSizeAcvUsd,
    r.strategist.roi.annualSavingsUsd,
    r.strategist.roi.paybackMonths,
    r.finalCritique.totalScore,
    `${r.finalCritique.verifiedClaimCount}/${r.finalCritique.totalAuditedClaims}`,
    r.finalDraft.coldEmail.subject,
    r.finalDraft.coldEmail.body,
    r.finalDraft.linkedinDm,
    r.finalDraft.executiveMemo.title,
    r.finalDraft.executiveMemo.body,
    r.traceId,
  ]);

  return [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ].join('\n');
}

export function buildBatchHubSpotJson(runs: RunResult[]): Record<string, unknown> {
  return {
    apiEndpoint: 'POST https://api.hubapi.com/crm/v3/objects/deals/batch/create',
    generatedAt: new Date().toISOString(),
    count: runs.length,
    inputs: runs.map((r) => ({
      properties: r.exports.hubspotDealPayload.properties,
      associations: r.exports.hubspotDealPayload.associations,
      engagementNotes: r.exports.hubspotDealPayload.engagementNotes,
      traceId: r.traceId,
    })),
  };
}
