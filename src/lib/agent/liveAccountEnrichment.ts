// WarRoom AI — Live Account & Pre-Meeting Intelligence (Firecrawl + Exa + Google AI Studio)
// Enforces:
// 1. SSRF validation (assertSafeExternalUrl) BEFORE any Firecrawl or direct HTML scrape
// 2. Bounded 8s timeouts on Firecrawl (POST https://api.firecrawl.dev/v1/scrape) & Exa (POST https://api.exa.ai/search)
// 3. Direct SSRF-hardened HTML fallback when Firecrawl is unconfigured or unavailable
// 4. Programmatic citation integrity: every LLM-emitted sourceUrl is verified against retrieved URLs
// 5. Clean deterministic fallback when offline or in tests (disableLiveNetwork / disableLiveLlm)

import {
  GEMINI_DIRECT_MODELS,
  callGoogleAiWithFallback,
  isGeminiDirectConfigured,
} from '../platform/geminiDirect';
import { isOpenRouterConfigured } from '../platform/openrouter';
import {
  assertSafeExternalUrl,
  extractCanonicalReadableText,
  safeFetchExternal,
} from '../platform/ssrf';
import type { BuyingSignalCategory, RawBuyingSignal } from './businessCaseModel';

export function isFirecrawlConfigured(): boolean {
  return Boolean(process.env.FIRECRAWL_API_KEY?.trim());
}

export function isExaConfigured(): boolean {
  return Boolean(process.env.EXA_API_KEY?.trim());
}

export interface FirecrawlScrapeResult {
  ok: boolean;
  source: 'firecrawl' | 'direct_ssrf_html' | 'none';
  url: string;
  title: string;
  description: string;
  contentSnippet: string;
  blockedReason?: string;
  error?: string;
}

export interface ExaSearchItem {
  title: string;
  url: string;
  publishedDate?: string;
  highlight: string;
}

export interface ExaSearchResult {
  ok: boolean;
  results: ExaSearchItem[];
  error?: string;
}

export interface LiveAccountIntelligenceResult {
  domain: string;
  companyName: string;
  scrapeSource: FirecrawlScrapeResult['source'];
  firecrawlUsed: boolean;
  exaResultsCount: number;
  llmSynthesized: boolean;
  modelUsed: string;
  citedUrls: string[];
  industrySuggestion?: string;
  executivePriorities: string[];
  buyerPainPoints: Array<{
    hypothesis: string;
    sourceUrl: string;
  }>;
  buyingSignals: RawBuyingSignal[];
  tailoredMeetingQuestions: string[];
  notice?: string;
}

function normalizeHttpUrl(rawDomainOrUrl: string): string {
  const trimmed = (rawDomainOrUrl || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

export async function scrapeDomainWithFirecrawlOrDirect(
  rawDomainOrUrl: string
): Promise<FirecrawlScrapeResult> {
  const targetUrl = normalizeHttpUrl(rawDomainOrUrl);
  if (!targetUrl) {
    return {
      ok: false,
      source: 'none',
      url: '',
      title: '',
      description: '',
      contentSnippet: '',
      error: 'No target domain provided.',
    };
  }

  // Always enforce SSRF guard BEFORE calling Firecrawl or direct fetch
  let safeUrl: string;
  try {
    const parsed = await assertSafeExternalUrl(targetUrl);
    safeUrl = parsed.toString();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SSRF_BLOCKED';
    return {
      ok: false,
      source: 'none',
      url: targetUrl,
      title: '',
      description: '',
      contentSnippet: '',
      blockedReason: msg,
      error: msg,
    };
  }

  const firecrawlKey = process.env.FIRECRAWL_API_KEY?.trim();
  if (firecrawlKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const res = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${firecrawlKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: safeUrl,
          formats: ['markdown'],
          onlyMainContent: true,
        }),
        signal: controller.signal,
      });

      if (res.ok) {
        const json = (await res.json()) as {
          success?: boolean;
          data?: {
            markdown?: string;
            metadata?: {
              title?: string;
              description?: string;
              sourceURL?: string;
            };
          };
        };
        const md = (json.data?.markdown || '').trim();
        const title = (json.data?.metadata?.title || '').trim();
        const description = (json.data?.metadata?.description || '').trim();
        const resolvedUrl = json.data?.metadata?.sourceURL || safeUrl;
        if (md || title || description) {
          return {
            ok: true,
            source: 'firecrawl',
            url: resolvedUrl,
            title,
            description,
            contentSnippet: md.slice(0, 6_000),
          };
        }
      }
    } catch {
      // Fall through cleanly to direct SSRF HTML fetch
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback: direct SSRF-guarded HTML fetch
  const direct = await safeFetchExternal(safeUrl, {
    method: 'GET',
    timeoutMs: 8_000,
    maxBytes: 250_000,
  });

  if (direct.ok && direct.body) {
    const extracted = extractCanonicalReadableText(direct.body);
    return {
      ok: true,
      source: 'direct_ssrf_html',
      url: direct.finalUrl || safeUrl,
      title: extracted.title,
      description: extracted.metaDescription,
      contentSnippet: extracted.text.slice(0, 6_000),
    };
  }

  return {
    ok: false,
    source: 'none',
    url: safeUrl,
    title: '',
    description: '',
    contentSnippet: '',
    blockedReason: direct.blockedReason,
    error: direct.error || 'Unable to scrape target domain.',
  };
}

export async function searchAccountViaExa(
  companyName: string,
  domain: string,
  focusTopic?: string
): Promise<ExaSearchResult> {
  const exaKey = process.env.EXA_API_KEY?.trim();
  if (!exaKey) {
    return { ok: false, results: [], error: 'EXA_API_KEY not configured.' };
  }

  const queryParts = [
    companyName.trim(),
    domain.trim(),
    focusTopic?.trim() ||
      'enterprise strategy executive priorities funding product launch hiring challenges',
  ].filter(Boolean);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);

  try {
    const res = await fetch('https://api.exa.ai/search', {
      method: 'POST',
      headers: {
        'x-api-key': exaKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: queryParts.join(' '),
        numResults: 5,
        type: 'neural',
        contents: {
          highlights: {
            numSentences: 3,
            highlightsPerUrl: 2,
          },
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return { ok: false, results: [], error: `Exa API HTTP ${res.status}` };
    }

    const json = (await res.json()) as {
      results?: Array<{
        title?: string;
        url?: string;
        publishedDate?: string;
        highlights?: string[];
        text?: string;
      }>;
    };

    const items: ExaSearchItem[] = [];
    for (const r of json.results ?? []) {
      const url = typeof r.url === 'string' ? r.url.trim() : '';
      if (!/^https?:\/\//i.test(url)) continue;
      const title = (r.title || url).trim();
      const highlight = Array.isArray(r.highlights) && r.highlights.length > 0
        ? r.highlights.join(' ').replace(/\s+/g, ' ').trim()
        : (r.text || '').replace(/\s+/g, ' ').trim();
      items.push({
        title: title.slice(0, 180),
        url,
        publishedDate: r.publishedDate,
        highlight: highlight.slice(0, 600),
      });
    }

    return { ok: true, results: items };
  } catch (err) {
    return {
      ok: false,
      results: [],
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Exa search timed out after 8000ms.'
          : err instanceof Error
            ? err.message
            : 'Exa search failed.',
    };
  } finally {
    clearTimeout(timer);
  }
}

const VALID_SIGNAL_CATEGORIES = new Set<BuyingSignalCategory>([
  'hiring',
  'funding',
  'tech_change',
  'exec_change',
  'security_compliance',
  'expansion',
  'meeting_mention',
]);

function stripJsonFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function runLiveAccountIntelligence(params: {
  companyName: string;
  domain: string;
  meetingTitle?: string;
  agendaNotes?: string;
  disableLiveNetwork?: boolean;
  disableLiveLlm?: boolean;
}): Promise<LiveAccountIntelligenceResult> {
  const cleanCompany = params.companyName.trim() || params.domain.trim();
  const cleanDomain = params.domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');

  if (params.disableLiveNetwork || !cleanDomain) {
    return {
      domain: cleanDomain,
      companyName: cleanCompany,
      scrapeSource: 'none',
      firecrawlUsed: false,
      exaResultsCount: 0,
      llmSynthesized: false,
      modelUsed: 'deterministic-local',
      citedUrls: [],
      executivePriorities: [],
      buyerPainPoints: [],
      buyingSignals: [],
      tailoredMeetingQuestions: [],
      notice: params.disableLiveNetwork
        ? 'Live network enrichment disabled.'
        : 'No domain provided for live enrichment.',
    };
  }

  const [scrapeRes, exaRes] = await Promise.all([
    scrapeDomainWithFirecrawlOrDirect(cleanDomain),
    searchAccountViaExa(cleanCompany, cleanDomain, params.meetingTitle || params.agendaNotes),
  ]);

  // If SSRF blocked the domain outright, abort without leaking or synthesizing
  if (scrapeRes.blockedReason) {
    throw new Error(scrapeRes.blockedReason);
  }

  const retrievedSources: Array<{ url: string; label: string; snippet: string }> = [];
  if (scrapeRes.ok && scrapeRes.url) {
    retrievedSources.push({
      url: scrapeRes.url,
      label: scrapeRes.title || `${cleanCompany} Website (${scrapeRes.source})`,
      snippet: `${scrapeRes.description ? `${scrapeRes.description}. ` : ''}${scrapeRes.contentSnippet}`.slice(0, 2400),
    });
  }
  for (const item of exaRes.results) {
    retrievedSources.push({
      url: item.url,
      label: item.title,
      snippet: item.highlight,
    });
  }

  const allowedUrls = new Set(retrievedSources.map((s) => s.url));
  const citedUrls = Array.from(allowedUrls);

  // Build deterministic baseline signals from retrieved web sources (never fabricated)
  const deterministicSignals: RawBuyingSignal[] = [];
  if (scrapeRes.ok && (scrapeRes.title || scrapeRes.description)) {
    const desc = (scrapeRes.description || scrapeRes.contentSnippet).replace(/\s+/g, ' ').trim();
    if (desc.length >= 16) {
      deterministicSignals.push({
        category: 'expansion',
        signalText: `${cleanCompany} public positioning (${scrapeRes.title || cleanDomain}): ${desc.slice(0, 200)}`,
        sourceRef: `${scrapeRes.source === 'firecrawl' ? 'Firecrawl' : 'Public Site'} — ${scrapeRes.url}`,
        sourceUrl: scrapeRes.url,
        confidence: 78,
        verified: false,
      });
    }
  }
  for (const item of exaRes.results.slice(0, 3)) {
    const text = item.highlight || item.title;
    if (text.length >= 16) {
      deterministicSignals.push({
        category: /\b(hire|hiring|careers|open roles)\b/i.test(text)
          ? 'hiring'
          : /\b(series|funding|raised|valuation|ipo)\b/i.test(text)
            ? 'funding'
            : /\b(soc\s*2|iso|security|compliance|gdpr)\b/i.test(text)
              ? 'security_compliance'
              : /\b(ceo|cfo|cto|vp|appointed|chief)\b/i.test(text)
                ? 'exec_change'
                : 'expansion',
        signalText: `${item.title}: ${text.slice(0, 180)}`,
        sourceRef: `Exa Search — ${item.title.slice(0, 80)}`,
        sourceUrl: item.url,
        observedAt: item.publishedDate,
        confidence: 76,
        verified: false,
      });
    }
  }

  if (
    retrievedSources.length === 0 ||
    params.disableLiveLlm === true ||
    (!isGeminiDirectConfigured() && !isOpenRouterConfigured())
  ) {
    return {
      domain: cleanDomain,
      companyName: cleanCompany,
      scrapeSource: scrapeRes.source,
      firecrawlUsed: scrapeRes.source === 'firecrawl',
      exaResultsCount: exaRes.results.length,
      llmSynthesized: false,
      modelUsed: 'deterministic-local',
      citedUrls,
      executivePriorities: exaRes.results.slice(0, 3).map((r) => `${r.title} (${r.url})`),
      buyerPainPoints: [],
      buyingSignals: deterministicSignals,
      tailoredMeetingQuestions:
        retrievedSources.length > 0
          ? [
              `Based on ${cleanCompany}'s public positioning on ${cleanDomain}, which operational workflow is the highest-priority bottleneck this quarter?`,
            ]
          : [],
      notice:
        retrievedSources.length === 0
          ? 'Live web scrape/search returned no accessible public sources; preserved existing workspace state.'
          : undefined,
    };
  }

  const llmRes = await callGoogleAiWithFallback({
    model: GEMINI_DIRECT_MODELS.default,
    tier: 'default',
    jsonMode: true,
    temperature: 0.15,
    maxTokens: 1100,
    timeoutMs: 14_000,
    systemPrompt:
      'You are an institutional B2B enterprise account analyst. Synthesize ONLY from the retrieved public sources below. ' +
      'Every sourceUrl MUST be copied verbatim from the provided sources list — NEVER invent URLs, private financial figures, or unverified claims. ' +
      'Return strict JSON with keys: industry (string), executivePriorities (string[], max 4), ' +
      'buyerPainPoints ({hypothesis: string, sourceUrl: string}[], max 4), ' +
      'buyingSignals ({category: "hiring"|"funding"|"tech_change"|"exec_change"|"security_compliance"|"expansion", signalText: string, sourceRef: string, sourceUrl: string}[], max 4), ' +
      'tailoredMeetingQuestions (string[], max 4).',
    userPrompt: JSON.stringify({
      companyName: cleanCompany,
      domain: cleanDomain,
      meetingContext: params.meetingTitle
        ? { title: params.meetingTitle, agenda: params.agendaNotes || '' }
        : undefined,
      retrievedSources: retrievedSources.slice(0, 6),
    }),
  });

  if (!llmRes.ok || !llmRes.text) {
    return {
      domain: cleanDomain,
      companyName: cleanCompany,
      scrapeSource: scrapeRes.source,
      firecrawlUsed: scrapeRes.source === 'firecrawl',
      exaResultsCount: exaRes.results.length,
      llmSynthesized: false,
      modelUsed: 'deterministic-local',
      citedUrls,
      executivePriorities: exaRes.results.slice(0, 3).map((r) => `${r.title} (${r.url})`),
      buyerPainPoints: [],
      buyingSignals: deterministicSignals,
      tailoredMeetingQuestions: [],
      notice: `Live web sources retrieved (${retrievedSources.length}); Gemini synthesis unavailable (${llmRes.error || 'timeout'}), used deterministic extraction.`,
    };
  }

  try {
    const parsed = JSON.parse(stripJsonFence(llmRes.text)) as {
      industry?: string;
      executivePriorities?: string[];
      buyerPainPoints?: Array<{ hypothesis?: string; sourceUrl?: string }>;
      buyingSignals?: Array<{
        category?: string;
        signalText?: string;
        sourceRef?: string;
        sourceUrl?: string;
      }>;
      tailoredMeetingQuestions?: string[];
    };

    const fallbackUrl = citedUrls[0] || '';

    // Programmatically strip/replace any ungrounded LLM-emitted URLs
    const validatedSignals: RawBuyingSignal[] = [];
    for (const sig of parsed.buyingSignals ?? []) {
      const text = (sig.signalText || '').trim();
      if (text.length < 14) continue;
      const rawUrl = (sig.sourceUrl || '').trim();
      const groundedUrl = allowedUrls.has(rawUrl) ? rawUrl : fallbackUrl;
      if (!groundedUrl) continue;
      const cat = (sig.category || 'expansion').trim() as BuyingSignalCategory;
      validatedSignals.push({
        category: VALID_SIGNAL_CATEGORIES.has(cat) ? cat : 'expansion',
        signalText: text.slice(0, 260),
        sourceRef: (sig.sourceRef || `Live Web Intel (${cleanDomain})`).trim().slice(0, 120),
        sourceUrl: groundedUrl,
        confidence: 78,
        verified: false, // Epistemic ceiling: scraped web/press claims are company/secondary reported, not audited facts
      });
    }

    const validatedPains: Array<{ hypothesis: string; sourceUrl: string }> = [];
    for (const p of parsed.buyerPainPoints ?? []) {
      const hyp = (p.hypothesis || '').trim();
      if (hyp.length < 12) continue;
      const rawUrl = (p.sourceUrl || '').trim();
      const groundedUrl = allowedUrls.has(rawUrl) ? rawUrl : fallbackUrl;
      if (!groundedUrl) continue;
      validatedPains.push({
        hypothesis: hyp.slice(0, 240),
        sourceUrl: groundedUrl,
      });
    }

    const executivePriorities = (parsed.executivePriorities ?? [])
      .map((s) => String(s).trim())
      .filter((s) => s.length >= 8)
      .slice(0, 4);

    const tailoredMeetingQuestions = (parsed.tailoredMeetingQuestions ?? [])
      .map((q) => String(q).trim())
      .filter((q) => q.length >= 12)
      .slice(0, 4);

    return {
      domain: cleanDomain,
      companyName: cleanCompany,
      scrapeSource: scrapeRes.source,
      firecrawlUsed: scrapeRes.source === 'firecrawl',
      exaResultsCount: exaRes.results.length,
      llmSynthesized: true,
      modelUsed: llmRes.modelUsed,
      citedUrls,
      industrySuggestion: parsed.industry?.trim() || undefined,
      executivePriorities,
      buyerPainPoints: validatedPains,
      buyingSignals: validatedSignals.length > 0 ? validatedSignals : deterministicSignals,
      tailoredMeetingQuestions,
    };
  } catch {
    return {
      domain: cleanDomain,
      companyName: cleanCompany,
      scrapeSource: scrapeRes.source,
      firecrawlUsed: scrapeRes.source === 'firecrawl',
      exaResultsCount: exaRes.results.length,
      llmSynthesized: false,
      modelUsed: 'deterministic-local',
      citedUrls,
      executivePriorities: exaRes.results.slice(0, 3).map((r) => `${r.title} (${r.url})`),
      buyerPainPoints: [],
      buyingSignals: deterministicSignals,
      tailoredMeetingQuestions: [],
      notice: 'Gemini synthesis JSON malformed; fell back to deterministic source extraction.',
    };
  }
}
