import type {
  ClaimAuditRow,
  ClaimChannel,
  CriticDiagnostic,
  CriticDimensionScore,
  CriticEvaluation,
  CriticPolicyConfig,
  CriticRubricWeights,
  DiffLine,
  DraftArtifacts,
  DraftDiff,
  QuarantinedClaim,
  ScoutOutput,
  StrategistOutput,
  ValidatedRunInput,
} from './types.ts';

export const DEFAULT_CRITIC_WEIGHTS: CriticRubricWeights = {
  evidenceGrounding: 25,
  specificityVsFluff: 20,
  personaFit: 20,
  unverifiedClaimPenalty: 20,
  ctaClarity: 15,
};

export function resolveActiveCriticPolicy(policy?: CriticPolicyConfig): {
  weights: CriticRubricWeights;
  activeBuzzwords: string[];
} {
  const raw: CriticRubricWeights = {
    evidenceGrounding: Math.max(5, Math.round(policy?.weights?.evidenceGrounding ?? DEFAULT_CRITIC_WEIGHTS.evidenceGrounding)),
    specificityVsFluff: Math.max(5, Math.round(policy?.weights?.specificityVsFluff ?? DEFAULT_CRITIC_WEIGHTS.specificityVsFluff)),
    personaFit: Math.max(5, Math.round(policy?.weights?.personaFit ?? DEFAULT_CRITIC_WEIGHTS.personaFit)),
    unverifiedClaimPenalty: Math.max(5, Math.round(policy?.weights?.unverifiedClaimPenalty ?? DEFAULT_CRITIC_WEIGHTS.unverifiedClaimPenalty)),
    ctaClarity: Math.max(5, Math.round(policy?.weights?.ctaClarity ?? DEFAULT_CRITIC_WEIGHTS.ctaClarity)),
  };

  const sum =
    raw.evidenceGrounding +
    raw.specificityVsFluff +
    raw.personaFit +
    raw.unverifiedClaimPenalty +
    raw.ctaClarity;

  let weights: CriticRubricWeights;
  if (sum === 100) {
    weights = raw;
  } else {
    const scale = 100 / sum;
    const eg = Math.max(5, Math.round(raw.evidenceGrounding * scale));
    const sf = Math.max(5, Math.round(raw.specificityVsFluff * scale));
    const pf = Math.max(5, Math.round(raw.personaFit * scale));
    const uc = Math.max(5, Math.round(raw.unverifiedClaimPenalty * scale));
    const cta = Math.max(5, 100 - eg - sf - pf - uc);
    weights = {
      evidenceGrounding: eg,
      specificityVsFluff: sf,
      personaFit: pf,
      unverifiedClaimPenalty: uc,
      ctaClarity: cta,
    };
  }

  const disabledSet = new Set(
    (policy?.disabledDefaultBuzzwords || []).map((w) => w.trim().toLowerCase()).filter(Boolean)
  );
  const customList = (policy?.customBannedBuzzwords || [])
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w.length >= 2);

  const activeBuzzwords = Array.from(
    new Set([
      ...BANNED_BUZZWORDS.filter((bw) => !disabledSet.has(bw.toLowerCase())),
      ...customList,
    ])
  );

  return { weights, activeBuzzwords };
}

export const BANNED_BUZZWORDS: string[] = [
  'game-changer',
  'game changer',
  'synergy',
  'synergies',
  'revolutionary',
  'best-in-class',
  'best in class',
  'cutting-edge',
  'cutting edge',
  'world-class',
  'world class',
  'unlock your potential',
  'circle back',
  'touch base',
  'disruptive',
  'paradigm shift',
  'transformative',
  'move the needle',
  'holistic',
  'seamless integration',
  'just checking in',
  'hope this finds you well',
  '10x your business',
  'supercharge',
  'next-gen',
  'bleeding-edge',
  'leverage ai',
  'skyrocket',
];

const UNGROUNDED_SUPERLATIVE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bguaranteed?\b/i, label: 'Unverified guarantee claim ("guaranteed")' },
  { pattern: /\b100%\s*(?:guaranteed|success|uptime|roi|conversion|accuracy)\b/i, label: 'Absolute 100% performance claim' },
  { pattern: /#1\s+(?:in the world|globally|rated by gartner|forrester|platform)\b/i, label: 'Unverified #1 analyst/market ranking claim' },
  { pattern: /\bgartner\s+magic\s+quadrant\b/i, label: 'Uncited Gartner analyst claim' },
  { pattern: /\bfortune\s*(?:100|500)\s+(?:trust|use|rely)\b/i, label: 'Uncited Fortune 500 customer claim' },
  { pattern: /\bproven\s+to\s+(?:triple|quadruple|10x|double\s+overnight)\b/i, label: 'Unverified multiplier guarantee' },
  { pattern: /\bzero\s+churn\b/i, label: 'Unverified zero-churn claim' },
  { pattern: /\binstant\s+roi\b/i, label: 'Unverified instant ROI claim' },
];

const VAGUE_CTA_PATTERNS = [
  /\blet me know your thoughts\b/i,
  /\blove to connect sometime\b/i,
  /\bwhenever you have a moment\b/i,
  /\bpick your brain\b/i,
  /\bhappy to chat\b/i,
  /\bthoughts\?\s*$/i,
];

const CONCRETE_CTA_PATTERNS = [
  /\b(?:10|12|15|20)[\s-]*(?:min|minute)\b/i,
  /\b(?:tuesday|wednesday|thursday|friday|next week)\b/i,
  /\b(?:benchmark|teardown|audit|walkthrough|sandbox|pilot|brief)\b/i,
  /\bworth\s+a\s+(?:quick\s+)?(?:look|comparison|review|12-min|15-min)\b/i,
];

export function extractCitationIds(text: string): string[] {
  const matches = [...text.matchAll(/\[(E\d+)\]/g)].map((m) => m[1]);
  return Array.from(new Set(matches));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractNumericTokens(text: string): string[] {
  const matches = text.match(/(?:[$₹€]|INR\s*)?\d+(?:\.\d+)?(?:\s*(?:%|x|Cr|M|K|B|ms|hrs?|hours?|weeks?|days?|mins?|minutes?))?/gi);
  return matches ? Array.from(new Set(matches.map((m) => m.trim()))) : [];
}

function buildAllowedNumberSet(
  input: ValidatedRunInput,
  scout: ScoutOutput,
  strategist: StrategistOutput
): Set<string> {
  const allowed = new Set<string>([
    '1', '2', '3', '4', '5', '6', '7', '10', '12', '15', '20', '30', '60', '90',
    '10-min', '12-min', '15-min', '15 min', '12 min', '10 min', '1-click', '1',
  ]);
  const corpus = [
    input.sellerValueProp,
    input.sellerProduct,
    ...scout.evidence.map((e) => e.claim),
    strategist.roi.baselineAssumption,
    strategist.roi.projectedAnnualImpact,
    strategist.roi.paybackPeriod,
    strategist.roi.headlineMetric,
    ...strategist.roi.allowedNumbers,
  ].join(' ');

  for (const tok of extractNumericTokens(corpus)) {
    allowed.add(tok.toLowerCase());
    const digitsOnly = tok.replace(/[^0-9.]/g, '');
    if (digitsOnly) allowed.add(digitsOnly);
  }
  return allowed;
}

function splitIntoClaimSentences(text: string): string[] {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 16);

  const sentences: string[] = [];
  for (const line of lines) {
    // Skip pure greetings and clean sign-off signatures
    if (/^(hi|hello|dear|hey)\b[^.!?]{0,40},?$/i.test(line)) continue;
    if (/^(—|--)\s*[^.!?]{2,64}$/.test(line) && !/[$₹€%]|\b\d+x\b/i.test(line)) continue;
    const chunks = line
      .split(/(?<=[.!?])\s+(?=[A-Z0-9$₹"\[])/)
      .map((c) => c.trim())
      .filter((c) => c.length >= 16);
    if (chunks.length === 0) {
      sentences.push(line);
    } else {
      sentences.push(...chunks);
    }
  }
  return sentences;
}

function buildSentenceClaimAudit(
  draft: DraftArtifacts,
  validEvidenceIds: Set<string>,
  allowedNumbers: Set<string>,
  activeBuzzwords: string[]
): { claimAudit: ClaimAuditRow[]; quarantinedClaims: QuarantinedClaim[] } {
  const sources: Array<{ channel: ClaimChannel; text: string }> = [
    { channel: 'Day-1 Cold Email', text: draft.coldEmail.body },
    { channel: 'Day-3 LinkedIn DM', text: draft.linkedinDm },
    { channel: 'Day-7 Executive Memo', text: draft.executiveMemo.body },
    {
      channel: 'Battlecard',
      text: `${draft.battlecard.executiveSummary}\n${draft.battlecard.whyNow}\n${draft.battlecard.roiProof}`,
    },
  ];

  const claimAudit: ClaimAuditRow[] = [];
  const quarantinedClaims: QuarantinedClaim[] = [];
  let claimIdx = 1;

  for (const src of sources) {
    const sentences = splitIntoClaimSentences(src.text);
    for (const sentence of sentences) {
      const id = `C${claimIdx++}`;
      const cites = extractCitationIds(sentence);
      const validCites = cites.filter((c) => validEvidenceIds.has(c));
      const invalidCites = cites.filter((c) => !validEvidenceIds.has(c));

      const matchedBuzzwords = activeBuzzwords.filter((bw) =>
        new RegExp(`\\b${escapeRegex(bw)}\\b`, 'i').test(sentence)
      );

      const matchedSuperlative = UNGROUNDED_SUPERLATIVE_PATTERNS.find((rule) =>
        rule.pattern.test(sentence)
      );

      const stats =
        sentence.match(
          /(?:[$₹€]|INR\s*)\d+(?:\.\d+)?(?:\s*(?:Cr|M|K|B))?|\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b/gi
        ) || [];
      const uncitedStat = stats.find((raw) => {
        const norm = raw.trim().toLowerCase();
        const digits = norm.replace(/[^0-9.]/g, '');
        return !allowedNumbers.has(norm) && !allowedNumbers.has(digits);
      });

      if (invalidCites.length > 0) {
        const reason = `Fabricated citation(s) ${invalidCites.map((c) => `[${c}]`).join(', ')} not in Scout registry`;
        claimAudit.push({
          id,
          channel: src.channel,
          claimText: sentence,
          citedEvidenceIds: cites,
          verdict: 'UNGROUNDED',
          reason,
          quarantined: true,
        });
        quarantinedClaims.push({
          id,
          version: draft.version,
          channel: src.channel,
          claimText: sentence,
          violationType: 'INVALID_CITATION',
          reason,
          disposition: 'QUARANTINED',
        });
      } else if (matchedSuperlative || uncitedStat) {
        const reason = matchedSuperlative
          ? matchedSuperlative.label
          : `Uncited quantitative claim "${uncitedStat?.trim()}" absent from Scout/ROI registry`;
        claimAudit.push({
          id,
          channel: src.channel,
          claimText: sentence,
          citedEvidenceIds: validCites,
          verdict: 'UNGROUNDED',
          reason,
          quarantined: true,
        });
        quarantinedClaims.push({
          id,
          version: draft.version,
          channel: src.channel,
          claimText: sentence,
          violationType: 'UNGROUNDED',
          reason,
          disposition: 'QUARANTINED',
        });
      } else if (matchedBuzzwords.length > 0) {
        const reason = `Generic fluff / banned buzzword(s): "${matchedBuzzwords.slice(0, 3).join('", "')}"`;
        claimAudit.push({
          id,
          channel: src.channel,
          claimText: sentence,
          citedEvidenceIds: validCites,
          verdict: 'BUZZWORD',
          reason,
          quarantined: true,
        });
        quarantinedClaims.push({
          id,
          version: draft.version,
          channel: src.channel,
          claimText: sentence,
          violationType: 'BUZZWORD',
          reason,
          disposition: 'QUARANTINED',
        });
      } else if (validCites.length > 0) {
        claimAudit.push({
          id,
          channel: src.channel,
          claimText: sentence,
          citedEvidenceIds: validCites,
          verdict: 'VERIFIED',
          reason: `Grounded in verified Scout evidence ${validCites.map((c) => `[${c}]`).join(', ')}`,
          quarantined: false,
        });
      } else if (
        CONCRETE_CTA_PATTERNS.some((p) => p.test(sentence)) &&
        !VAGUE_CTA_PATTERNS.some((p) => p.test(sentence)) &&
        sentence.includes('?')
      ) {
        claimAudit.push({
          id,
          channel: src.channel,
          claimText: sentence,
          citedEvidenceIds: [],
          verdict: 'VERIFIED',
          reason: 'Clean time-boxed executive CTA question (no unverified factual claims)',
          quarantined: false,
        });
      } else {
        const reason = 'Statement lacks a verified [E#] Scout citation anchor';
        claimAudit.push({
          id,
          channel: src.channel,
          claimText: sentence,
          citedEvidenceIds: [],
          verdict: 'UNGROUNDED',
          reason,
          quarantined: true,
        });
        quarantinedClaims.push({
          id,
          version: draft.version,
          channel: src.channel,
          claimText: sentence,
          violationType: 'UNGROUNDED',
          reason,
          disposition: 'QUARANTINED',
        });
      }
    }
  }

  return { claimAudit, quarantinedClaims };
}

export function evaluateDraftWithCritic(
  draft: DraftArtifacts,
  input: ValidatedRunInput,
  scout: ScoutOutput,
  strategist: StrategistOutput
): CriticEvaluation {
  const threshold = input.criticThreshold;
  const { weights, activeBuzzwords } = resolveActiveCriticPolicy(input.criticPolicy);
  const validEvidenceIds = new Set(scout.evidence.map((e) => e.id));

  const outreachText = `${draft.coldEmail.subject}\n${draft.coldEmail.body}\n${draft.linkedinDm}\n${draft.executiveMemo.title}\n${draft.executiveMemo.body}`;
  const battlecardText = [
    draft.battlecard.executiveSummary,
    draft.battlecard.whyNow,
    draft.battlecard.competitiveTrap,
    draft.battlecard.roiProof,
    ...draft.battlecard.objectionHandlers.map((o) => `${o.objection} ${o.counter}`),
    ...draft.battlecard.discoveryQuestions,
  ].join('\n');
  const fullText = `${outreachText}\n${battlecardText}`;

  const diagnostics: CriticDiagnostic[] = [];
  const requiredFixes: string[] = [];

  // =========================================================================
  // 1. Evidence Grounding (0 - 25 points)
  // =========================================================================
  const outreachCitations = extractCitationIds(outreachText);
  const allCitations = extractCitationIds(fullText);
  const validOutreachCitations = outreachCitations.filter((id) => validEvidenceIds.has(id));
  const validAllCitations = allCitations.filter((id) => validEvidenceIds.has(id));
  const invalidCitations = allCitations.filter((id) => !validEvidenceIds.has(id));

  let evidenceScore = 0;
  if (validOutreachCitations.length >= 3) {
    evidenceScore += 16;
  } else if (validOutreachCitations.length === 2) {
    evidenceScore += 12;
  } else if (validOutreachCitations.length === 1) {
    evidenceScore += 6;
  }

  if (validAllCitations.length >= 4) {
    evidenceScore += 9;
  } else if (validAllCitations.length >= 3) {
    evidenceScore += 6;
  } else if (validAllCitations.length >= 1) {
    evidenceScore += 3;
  }

  if (invalidCitations.length > 0) {
    evidenceScore = Math.max(0, evidenceScore - invalidCitations.length * 10);
    diagnostics.push({
      code: 'HALLUCINATED_CITATION',
      severity: 'critical',
      category: 'Evidence Grounding',
      message: `Draft cites non-existent evidence IDs: ${invalidCitations.join(', ')} (valid range: [E1]-[E${scout.evidence.length}]).`,
      excerpt: invalidCitations.map((c) => `[${c}]`).join(', '),
      requiredFix: `Remove invalid citations (${invalidCitations.join(', ')}) and ground claims only in verified Scout IDs [E1]-[E${scout.evidence.length}].`,
    });
    requiredFixes.push(
      `Remove hallucinated citation(s) ${invalidCitations.join(', ')} and cite only verified IDs [E1]-[E${scout.evidence.length}].`
    );
  }

  if (validOutreachCitations.length < 2) {
    diagnostics.push({
      code: 'LOW_EVIDENCE_GROUNDING',
      severity: 'critical',
      category: 'Evidence Grounding',
      message: `Outreach contains only ${validOutreachCitations.length} verified citation(s); minimum 3 required for high-trust personalization.`,
      requiredFix: 'Cite at least 3 verified Scout evidence signals ([E1], [E2], [E3]/[E4]) directly across cold email, LinkedIn DM, and Day-7 memo.',
    });
    requiredFixes.push('Anchor cold email, LinkedIn DM, and Day-7 executive memo with at least 3 verified [E#] Scout citations.');
  }

  if (!extractCitationIds(draft.linkedinDm).some((id) => validEvidenceIds.has(id))) {
    evidenceScore = Math.max(0, evidenceScore - 3);
    diagnostics.push({
      code: 'UNCITED_LINKEDIN_DM',
      severity: 'warning',
      category: 'Evidence Grounding',
      message: 'Day-3 LinkedIn DM lacks a verified [E#] evidence anchor.',
      requiredFix: 'Include at least one verified [E#] Scout signal in the Day-3 LinkedIn DM.',
    });
    requiredFixes.push('Add a verified [E#] trigger citation to the Day-3 LinkedIn DM.');
  }

  if (!extractCitationIds(draft.executiveMemo.body).some((id) => validEvidenceIds.has(id))) {
    evidenceScore = Math.max(0, evidenceScore - 3);
    diagnostics.push({
      code: 'UNCITED_EXEC_MEMO',
      severity: 'warning',
      category: 'Evidence Grounding',
      message: 'Day-7 Executive Memo lacks verified [E#] evidence citations.',
      requiredFix: 'Anchor Day-7 Executive Memo ROI and trigger statements with verified [E#] citations.',
    });
    requiredFixes.push('Cite verified [E#] Scout evidence inside the Day-7 Executive Memo.');
  }

  evidenceScore = Math.min(25, Math.max(0, evidenceScore));

  // =========================================================================
  // 2. Specificity vs Generic Fluff (raw 0 - 20, scaled by weights)
  // =========================================================================
  const lowerOutreach = outreachText.toLowerCase();
  const bannedBuzzwordsFound = activeBuzzwords.filter((bw) => {
    const regex = new RegExp(`\\b${escapeRegex(bw)}\\b`, 'i');
    return regex.test(lowerOutreach);
  });

  let specificityScore = 20;
  if (bannedBuzzwordsFound.length > 0) {
    specificityScore -= bannedBuzzwordsFound.length * 4;
    diagnostics.push({
      code: 'BANNED_BUZZWORDS',
      severity: 'critical',
      category: 'Specificity vs Generic Fluff',
      message: `Detected ${bannedBuzzwordsFound.length} banned generic B2B buzzword(s): "${bannedBuzzwordsFound.join('", "')}".`,
      excerpt: bannedBuzzwordsFound.join(', '),
      requiredFix: `Delete all generic fluff (${bannedBuzzwordsFound.join(', ')}) and replace with concrete operational proof tied to ${input.companyName}.`,
    });
    requiredFixes.push(`Strip banned buzzwords: ${bannedBuzzwordsFound.join(', ')}.`);
  }

  const companyToken = input.companyName.split(/[\s(]+/)[0].toLowerCase();
  if (!lowerOutreach.includes(companyToken)) {
    specificityScore -= 5;
    diagnostics.push({
      code: 'MISSING_ACCOUNT_SPECIFICITY',
      severity: 'warning',
      category: 'Specificity vs Generic Fluff',
      message: `Outreach does not explicitly reference target account "${input.companyName}".`,
      requiredFix: `Personalize subject and opener directly to ${input.companyName}.`,
    });
    requiredFixes.push(`Reference ${input.companyName} explicitly in subject and opening line.`);
  }

  const mentionsTechOrSignal =
    scout.techStack.some((t) => fullText.toLowerCase().includes(t.toLowerCase())) ||
    fullText.toLowerCase().includes(scout.domain.toLowerCase());
  if (!mentionsTechOrSignal) {
    specificityScore -= 3;
    diagnostics.push({
      code: 'WEAK_SIGNAL_SPECIFICITY',
      severity: 'warning',
      category: 'Specificity vs Generic Fluff',
      message: 'Draft misses specific tech-stack or domain context from Scout.',
      requiredFix: `Reference ${scout.techStack[0] || scout.domain} to prove account research depth.`,
    });
    requiredFixes.push(`Incorporate Scout tech-stack/domain context (${scout.techStack[0] || scout.domain}).`);
  }

  specificityScore = Math.min(20, Math.max(0, specificityScore));

  // =========================================================================
  // 3. Persona Fit (0 - 20 points)
  // =========================================================================
  let personaScore = 20;
  const emailWords = draft.coldEmail.body.trim().split(/\s+/).filter(Boolean).length;
  const dmWords = draft.linkedinDm.trim().split(/\s+/).filter(Boolean).length;

  if (emailWords > 175) {
    personaScore -= 5;
    diagnostics.push({
      code: 'EMAIL_TOO_LONG',
      severity: 'warning',
      category: 'Persona Fit',
      message: `Cold email is ${emailWords} words (executive limit: <= 175 words).`,
      requiredFix: 'Tighten cold email to 95-145 crisp executive words.',
    });
    requiredFixes.push('Tighten cold email under 150 words for executive readability.');
  } else if (emailWords < 40) {
    personaScore -= 5;
    diagnostics.push({
      code: 'EMAIL_TOO_THIN',
      severity: 'warning',
      category: 'Persona Fit',
      message: `Cold email is only ${emailWords} words; lacks persuasive evidence context.`,
      requiredFix: 'Expand cold email to 85-140 words with trigger, ROI proof, and clear CTA.',
    });
    requiredFixes.push('Add concise evidence-backed value thesis to cold email.');
  }

  if (dmWords > 70) {
    personaScore -= 4;
    diagnostics.push({
      code: 'DM_TOO_LONG',
      severity: 'warning',
      category: 'Persona Fit',
      message: `LinkedIn DM is ${dmWords} words (limit: <= 70 words).`,
      requiredFix: 'Trim LinkedIn DM under 55 words.',
    });
    requiredFixes.push('Trim LinkedIn DM to under 55 words.');
  }

  const personaKeywords = input.targetPersona
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'head'].includes(w));
  const personaAligned =
    personaKeywords.some((kw) => fullText.toLowerCase().includes(kw)) ||
    strategist.personas.some((p) => fullText.toLowerCase().includes(p.role.toLowerCase()));
  if (!personaAligned) {
    personaScore -= 4;
    diagnostics.push({
      code: 'PERSONA_MISALIGNMENT',
      severity: 'warning',
      category: 'Persona Fit',
      message: `Draft does not align cleanly with target buyer "${input.targetPersona}".`,
      requiredFix: `Frame operational outcomes directly for ${input.targetPersona} and address Technical Blocker concerns in battlecard.`,
    });
    requiredFixes.push(`Align framing and objection handling directly to ${input.targetPersona}.`);
  }

  if (draft.coldEmail.subject.trim().length > 72 || draft.coldEmail.subject.trim().length < 8) {
    personaScore -= 3;
    diagnostics.push({
      code: 'WEAK_SUBJECT_LINE',
      severity: 'warning',
      category: 'Persona Fit',
      message: `Subject line length (${draft.coldEmail.subject.trim().length} chars) is outside optimal 12-65 char executive window.`,
      requiredFix: 'Write a crisp, specific 4-8 word subject line.',
    });
    requiredFixes.push('Shorten subject line to 4-8 concrete words.');
  }

  personaScore = Math.min(20, Math.max(0, personaScore));

  // =========================================================================
  // 4. Unverified Claim Penalty (0 - 20 points)
  // =========================================================================
  let claimScore = 20;
  const ungroundedClaims: string[] = [];

  for (const rule of UNGROUNDED_SUPERLATIVE_PATTERNS) {
    const match = outreachText.match(rule.pattern);
    if (match) {
      ungroundedClaims.push(`${rule.label} -> "${match[0]}"`);
      claimScore -= 7;
    }
  }

  const allowedNumbers = buildAllowedNumberSet(input, scout, strategist);
  const outreachStats =
    outreachText.match(
      /(?:[$₹€]|INR\s*)\d+(?:\.\d+)?(?:\s*(?:Cr|M|K|B))?|\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?x\b/gi
    ) || [];
  for (const rawStat of Array.from(new Set(outreachStats))) {
    const normalized = rawStat.trim().toLowerCase();
    const digitsOnly = normalized.replace(/[^0-9.]/g, '');
    if (!allowedNumbers.has(normalized) && !allowedNumbers.has(digitsOnly)) {
      ungroundedClaims.push(
        `Uncited quantitative claim "${rawStat.trim()}" not found in Scout evidence or ROI model`
      );
      claimScore -= 6;
    }
  }

  if (invalidCitations.length > 0) {
    ungroundedClaims.push(
      `Fabricated citation tag(s): ${invalidCitations.map((c) => `[${c}]`).join(', ')}`
    );
    claimScore -= 6;
  }

  if (ungroundedClaims.length > 0) {
    diagnostics.push({
      code: 'UNVERIFIED_CLAIMS',
      severity: 'critical',
      category: 'Unverified Claim Penalty',
      message: `Found ${ungroundedClaims.length} ungrounded/hallucinated claim(s).`,
      excerpt: ungroundedClaims.slice(0, 3).join(' | '),
      requiredFix:
        'Remove all unsupported statistics, guarantees, and unverified analyst rankings; cite only ROI math or verified [E#] evidence.',
    });
    requiredFixes.push(
      'Eliminate all unverified statistics/guarantees and restrict numbers strictly to verified ROI/evidence.'
    );
  }

  claimScore = Math.min(20, Math.max(0, claimScore));

  // =========================================================================
  // 5. CTA Clarity (0 - 15 points)
  // =========================================================================
  let ctaScore = 15;
  const hasQuestion = draft.coldEmail.body.includes('?');
  const hasVagueCta = VAGUE_CTA_PATTERNS.some((p) => p.test(outreachText));
  const hasConcreteCta = CONCRETE_CTA_PATTERNS.some((p) => p.test(draft.coldEmail.body));

  if (hasVagueCta) {
    ctaScore -= 7;
    diagnostics.push({
      code: 'VAGUE_CTA',
      severity: 'warning',
      category: 'CTA Clarity',
      message: 'Detected passive/vague CTA phrasing (e.g., "let me know your thoughts" / "pick your brain").',
      requiredFix: 'Replace vague sign-off with a single low-friction, time-boxed ask (e.g., 12-min teardown or benchmark share).',
    });
    requiredFixes.push('Replace vague CTA with a single concrete 12-min/15-min benchmark or teardown ask.');
  }

  if (!hasConcreteCta) {
    ctaScore -= 5;
    diagnostics.push({
      code: 'MISSING_CONCRETE_NEXT_STEP',
      severity: 'warning',
      category: 'CTA Clarity',
      message: 'Cold email lacks a concrete deliverable or time-boxed call-to-action.',
      requiredFix: 'Offer a specific 12-minute walkthrough or custom benchmark tailored to the target account.',
    });
    requiredFixes.push('Add a specific, low-friction next step (e.g., 12-min walkthrough or custom benchmark).');
  }

  if (!hasQuestion) {
    ctaScore -= 3;
    diagnostics.push({
      code: 'NO_QUESTION_CTA',
      severity: 'info',
      category: 'CTA Clarity',
      message: 'Cold email does not end with a clear decision question.',
      requiredFix: 'End with one concise yes/no question.',
    });
  }

  ctaScore = Math.min(15, Math.max(0, ctaScore));

  // =========================================================================
  // Sentence-Level Claim-to-Evidence Audit Matrix & Quarantine Log
  // =========================================================================
  const { claimAudit, quarantinedClaims } = buildSentenceClaimAudit(
    draft,
    validEvidenceIds,
    allowedNumbers,
    activeBuzzwords
  );
  const verifiedClaimCount = claimAudit.filter((c) => c.verdict === 'VERIFIED').length;
  const totalAuditedClaims = claimAudit.length;

  const scaleDim = (raw: number, baseMax: number, targetWeight: number) =>
    Math.min(targetWeight, Math.max(0, Math.round((raw / baseMax) * targetWeight)));

  const weightedEvidence = scaleDim(evidenceScore, 25, weights.evidenceGrounding);
  const weightedSpecificity = scaleDim(specificityScore, 20, weights.specificityVsFluff);
  const weightedPersona = scaleDim(personaScore, 20, weights.personaFit);
  const weightedClaim = scaleDim(claimScore, 20, weights.unverifiedClaimPenalty);
  const weightedCta = scaleDim(ctaScore, 15, weights.ctaClarity);

  const dimensions: CriticDimensionScore[] = [
    {
      name: 'Evidence Grounding',
      key: 'evidenceGrounding',
      score: weightedEvidence,
      maxScore: weights.evidenceGrounding,
      notes: `${validOutreachCitations.length} verified outreach citation(s), ${validAllCitations.length} total, ${invalidCitations.length} invalid.`,
    },
    {
      name: 'Specificity vs Generic Fluff',
      key: 'specificityVsFluff',
      score: weightedSpecificity,
      maxScore: weights.specificityVsFluff,
      notes:
        bannedBuzzwordsFound.length === 0
          ? `Zero banned buzzwords (enforced ${activeBuzzwords.length} policy rules); concrete account terminology.`
          : `${bannedBuzzwordsFound.length} banned buzzword(s) caught.`,
    },
    {
      name: 'Persona Fit',
      key: 'personaFit',
      score: weightedPersona,
      maxScore: weights.personaFit,
      notes: `Email ${emailWords}w · DM ${dmWords}w · Memo ${draft.wordCounts.executiveMemo}w for ${input.targetPersona}.`,
    },
    {
      name: 'Unverified Claim Penalty',
      key: 'unverifiedClaimPenalty',
      score: weightedClaim,
      maxScore: weights.unverifiedClaimPenalty,
      notes:
        ungroundedClaims.length === 0
          ? `All ${verifiedClaimCount}/${totalAuditedClaims} audited claims verified against Scout/ROI registry.`
          : `${ungroundedClaims.length} ungrounded/hallucinated claim(s) quarantined.`,
    },
    {
      name: 'CTA Clarity',
      key: 'ctaClarity',
      score: weightedCta,
      maxScore: weights.ctaClarity,
      notes:
        hasConcreteCta && !hasVagueCta
          ? 'Single time-boxed, low-friction executive CTA.'
          : 'CTA needs sharper time-boxed deliverable ask.',
    },
  ];

  const totalScore = dimensions.reduce((sum, d) => sum + d.score, 0);
  const passed =
    totalScore >= threshold && invalidCitations.length === 0 && ungroundedClaims.length === 0;

  if (totalScore >= threshold && (invalidCitations.length > 0 || ungroundedClaims.length > 0)) {
    diagnostics.push({
      code: 'HARD_HALLUCINATION_GATE',
      severity: 'critical',
      category: 'Unverified Claim Penalty',
      message: 'Score exceeded numeric threshold, but hard zero-hallucination guardrail blocked release.',
      requiredFix: 'Eliminate all unverified claims and fabricated citations before passing.',
    });
  }

  const uniqueFixes = Array.from(new Set(requiredFixes));
  const summary = passed
    ? `PASSED (${totalScore}/100 >= ${threshold}): ${verifiedClaimCount}/${totalAuditedClaims} claims VERIFIED across 4 artifacts; 0 buzzwords & 0 hallucinations.`
    : `REJECTED (${totalScore}/100, target >= ${threshold}): Quarantined ${quarantinedClaims.length} claim(s) (${bannedBuzzwordsFound.length} buzzwords, ${invalidCitations.length} invalid cites, ${ungroundedClaims.length} unverified). Triggering Writer revision.`;

  return {
    version: draft.version,
    totalScore,
    threshold,
    passed,
    appliedWeights: weights,
    activeBuzzwordCount: activeBuzzwords.length,
    dimensions,
    bannedBuzzwordsFound,
    invalidCitations,
    ungroundedClaims,
    claimAudit,
    quarantinedClaims,
    verifiedClaimCount,
    totalAuditedClaims,
    diagnostics,
    requiredFixes: uniqueFixes,
    summary,
  };
}

function diffTextLines(prevText: string, nextText: string): DiffLine[] {
  const prevLines = prevText.split('\n').map((l) => l.trimEnd());
  const nextLines = nextText.split('\n').map((l) => l.trimEnd());
  const nextSet = new Set(nextLines);
  const prevSet = new Set(prevLines);

  const result: DiffLine[] = [];
  for (const line of prevLines) {
    if (!line.trim()) continue;
    if (!nextSet.has(line)) {
      result.push({ type: 'removed', text: line });
    } else {
      result.push({ type: 'unchanged', text: line });
    }
  }
  for (const line of nextLines) {
    if (!line.trim()) continue;
    if (!prevSet.has(line)) {
      result.push({ type: 'added', text: line });
    }
  }
  return result;
}

export function computeDraftDiff(
  prev: DraftArtifacts,
  next: DraftArtifacts,
  prevCritique: CriticEvaluation,
  nextCritique: CriticEvaluation
): DraftDiff {
  const subject = diffTextLines(prev.coldEmail.subject, next.coldEmail.subject);
  const coldEmailBody = diffTextLines(prev.coldEmail.body, next.coldEmail.body);
  const linkedinDm = diffTextLines(prev.linkedinDm, next.linkedinDm);
  const executiveMemoBody = diffTextLines(prev.executiveMemo.body, next.executiveMemo.body);

  const allLines = [...subject, ...coldEmailBody, ...linkedinDm, ...executiveMemoBody];
  const linesAdded = allLines.filter((l) => l.type === 'added').length;
  const linesRemoved = allLines.filter((l) => l.type === 'removed').length;
  const buzzwordsRemoved = Math.max(
    0,
    prevCritique.bannedBuzzwordsFound.length - nextCritique.bannedBuzzwordsFound.length
  );
  const citationsAdded = Math.max(
    0,
    next.citedEvidenceIds.length - prev.citedEvidenceIds.length
  );
  const claimsRemediated = Math.max(
    0,
    prevCritique.quarantinedClaims.length - nextCritique.quarantinedClaims.length
  );

  return {
    subject,
    coldEmailBody,
    linkedinDm,
    executiveMemoBody,
    summary: {
      linesAdded,
      linesRemoved,
      buzzwordsRemoved,
      citationsAdded,
      claimsRemediated,
    },
  };
}
