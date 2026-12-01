import { formatUsd } from './exporter.ts';
import type { RunResult, WebhookFormat } from './types.ts';

const PRIVATE_OR_METADATA_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /\.localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./, // CGNAT 100.64.0.0/10
  /^0\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^\[?::ffff:(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/i,
  /^\[?(fc|fd)[0-9a-f]{2}:/i, // IPv6 ULA
  /^\[?fe80:/i, // IPv6 link-local
  /\.local$/i,
  /\.internal$/i,
  /\.lan$/i,
  /\.corp$/i,
  /^metadata\.google\.internal$/i,
  /^metadata\.azure\.internal$/i,
  /^instance-data$/i,
];

function isNumericOrObfuscatedIp(hostname: string): boolean {
  const bare = hostname.replace(/^\[|\]$/g, '');
  // Pure decimal integer IP (e.g. http://2130706433) or hex IP (0x7f000001)
  if (/^\d+$/.test(bare) || /^0x[0-9a-f]+$/i.test(bare)) {
    return true;
  }
  // Octal/hex dotted quad (e.g. 0177.0.0.1)
  if (/^0\d+\./.test(bare)) {
    return true;
  }
  return false;
}

export interface SsrfValidationResult {
  safe: boolean;
  normalizedUrl: string;
  hostname: string;
  reason?: string;
}

export function validatePublicUrlStrict(rawUrl: string): SsrfValidationResult {
  const cleaned = (rawUrl || '').trim();
  if (!cleaned) {
    return {
      safe: false,
      normalizedUrl: '',
      hostname: '',
      reason: 'URL is empty.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return {
      safe: false,
      normalizedUrl: cleaned,
      hostname: '',
      reason: 'Malformed URL — must include http:// or https:// protocol.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      safe: false,
      normalizedUrl: parsed.toString(),
      hostname: parsed.hostname,
      reason: `Unsupported protocol "${parsed.protocol}" — only http(s) allowed.`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      safe: false,
      normalizedUrl: parsed.toString(),
      hostname: parsed.hostname,
      reason: 'Embedded URL credentials are blocked by SSRF policy.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || !hostname.includes('.')) {
    return {
      safe: false,
      normalizedUrl: parsed.toString(),
      hostname,
      reason: 'Single-label or empty hostname blocked by SSRF policy.',
    };
  }

  if (isNumericOrObfuscatedIp(hostname)) {
    return {
      safe: false,
      normalizedUrl: parsed.toString(),
      hostname,
      reason: 'Obfuscated/numeric IP host blocked by SSRF policy.',
    };
  }

  if (PRIVATE_OR_METADATA_HOST_PATTERNS.some((pattern) => pattern.test(hostname))) {
    return {
      safe: false,
      normalizedUrl: parsed.toString(),
      hostname,
      reason: `Private, loopback, or cloud metadata host "${hostname}" blocked by SSRF guard.`,
    };
  }

  return {
    safe: true,
    normalizedUrl: parsed.toString(),
    hostname,
  };
}

export function validateWebhookUrl(rawUrl: string): SsrfValidationResult {
  const base = validatePublicUrlStrict(rawUrl);
  if (!base.safe) return base;
  const parsed = new URL(base.normalizedUrl);
  if (parsed.protocol !== 'https:') {
    return {
      safe: false,
      normalizedUrl: base.normalizedUrl,
      hostname: base.hostname,
      reason: 'Outbound webhooks require HTTPS (TLS) endpoints.',
    };
  }
  return base;
}

export function buildWebhookPayload(
  format: WebhookFormat,
  run: RunResult
): Record<string, unknown> {
  const roi = run.strategist.roi;
  const liveQuote = run.scout.liveFetch.extractedQuotes[0]?.text;

  if (format === 'slack') {
    return {
      text: `WarRoom AI Brief Ready: ${run.input.companyName} (${run.finalCritique.totalScore}/100 Critic Score)`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `Account Dossier: ${run.input.companyName}`,
          },
        },
        {
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: `*Domain:* ${run.scout.domain}  ·  *Trace:* \`${run.traceId}\`  ·  *Critic Score:* *${run.finalCritique.totalScore}/100* (${run.finalCritique.verifiedClaimCount}/${run.finalCritique.totalAuditedClaims} verified)`,
            },
          ],
        },
        {
          type: 'section',
          fields: [
            {
              type: 'mrkdwn',
              text: `*Projected Annual Value*\n${formatUsd(roi.annualSavingsUsd)}/yr (${roi.roiMultiple}x ROI)`,
            },
            {
              type: 'mrkdwn',
              text: `*Payback & Delay Cost*\n${roi.paybackMonths} mo · ${formatUsd(roi.monthlyCostOfInactionUsd)}/mo`,
            },
            {
              type: 'mrkdwn',
              text: `*Target Persona*\n${run.input.targetPersona}`,
            },
            {
              type: 'mrkdwn',
              text: `*Primary Trigger [E4]*\n${run.scout.recentTriggers[0] || 'Active expansion'}`,
            },
          ],
        },
        ...(liveQuote
          ? [
              {
                type: 'section',
                text: {
                  type: 'mrkdwn',
                  text: `*Live Website Signal [E6]*\n> "${liveQuote}"`,
                },
              },
            ]
          : []),
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Day-1 Cold Email — ${run.finalDraft.coldEmail.subject}*\n\`\`\`\n${run.finalDraft.coldEmail.body}\n\`\`\``,
          },
        },
      ],
    };
  }

  if (format === 'hubspot') {
    return {
      source: 'warroom-ai-v3',
      traceId: run.traceId,
      deal: run.exports.hubspotDealPayload,
    };
  }

  // Zapier / Generic GTM automation JSON
  return {
    event: 'warroom.dossier.completed',
    version: '3.0.0',
    runId: run.runId,
    traceId: run.traceId,
    createdAt: run.createdAt,
    account: {
      companyName: run.input.companyName,
      domain: run.scout.domain,
      industry: run.scout.industry,
      liveFetchStatus: run.scout.liveFetch.status,
      liveTitle: run.scout.liveFetch.title ?? null,
    },
    businessCase: {
      acvUsd: roi.dealSizeAcvUsd,
      annualSavingsUsd: roi.annualSavingsUsd,
      roiMultiple: roi.roiMultiple,
      paybackMonths: roi.paybackMonths,
      monthlyCostOfInactionUsd: roi.monthlyCostOfInactionUsd,
    },
    qualityGate: {
      criticScore: run.finalCritique.totalScore,
      threshold: run.input.criticThreshold,
      converged: run.converged,
      iterations: run.totalIterations,
      verifiedClaims: run.finalCritique.verifiedClaimCount,
      totalClaims: run.finalCritique.totalAuditedClaims,
    },
    outreach: {
      day1Subject: run.finalDraft.coldEmail.subject,
      day1EmailBody: run.finalDraft.coldEmail.body,
      day3LinkedinDm: run.finalDraft.linkedinDm,
      day7MemoTitle: run.finalDraft.executiveMemo.title,
      day7MemoBody: run.finalDraft.executiveMemo.body,
    },
    evidence: run.scout.evidence.map((e) => ({
      id: e.id,
      category: e.category,
      claim: e.claim,
      source: e.source,
      liveExtracted: Boolean(e.liveExtracted),
    })),
  };
}
