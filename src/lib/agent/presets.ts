import type { PresetConfig } from './types.ts';

export const STARTUP_PRESETS: PresetConfig[] = [
  {
    id: 'razorpay-d2c',
    label: 'Razorpay -> D2C Checkout',
    badge: 'FinTech / D2C',
    tagline: 'Cut COD RTO & checkout drop-off for high-volume Indian D2C brands',
    companyName: 'Honasa Consumer (Mamaearth)',
    companyUrl: 'https://mamaearth.in',
    sellerProduct: 'Razorpay Magic Checkout',
    sellerValueProp:
      '1-click pre-filled checkout with UPI Turbo and ML-powered COD RTO risk scoring that lifts prepaid conversion by 28% and cuts return-to-origin losses.',
    targetPersona: 'VP of Growth & E-Commerce',
    criticThreshold: 85,
    maxRetries: 3,
  },
  {
    id: 'linear-eng',
    label: 'Linear -> Engineering Orgs',
    badge: 'DevTools / PLG',
    tagline: 'Replace sluggish Jira workflows with sub-50ms sprint execution',
    companyName: 'Vercel',
    companyUrl: 'https://vercel.com',
    sellerProduct: 'Linear Enterprise',
    sellerValueProp:
      'Sub-50ms issue tracking, bi-directional GitHub PR sync, automated Slack triage, and zero-bloat roadmap cycles that reclaim 6 hours per engineer per week.',
    targetPersona: 'VP of Engineering',
    criticThreshold: 85,
    maxRetries: 3,
  },
  {
    id: 'zepto-cpg',
    label: 'Zepto -> CPG Brands',
    badge: 'Quick-Commerce',
    tagline: 'Unlock 10-minute SKU demand heatmaps & high-ROAS dark-store ads',
    companyName: 'Hindustan Unilever Digital',
    companyUrl: 'https://www.hul.co.in',
    sellerProduct: 'Zepto Brand Ads & Dark-Store Pulse',
    sellerValueProp:
      'Real-time pin-code SKU stockout alerts, hyperlocal shelf-share telemetry, and sponsored search placement across 900+ dark stores delivering 4.2x verified ROAS.',
    targetPersona: 'Head of Quick-Commerce & Digital Trade',
    criticThreshold: 85,
    maxRetries: 3,
  },
  {
    id: 'postman-fintech',
    label: 'Postman -> Enterprise FinTech',
    badge: 'API Platform',
    tagline: 'Enforce OpenAPI governance & cut partner onboarding time by 45%',
    companyName: 'Stripe',
    companyUrl: 'https://stripe.com',
    sellerProduct: 'Postman Enterprise API Governance',
    sellerValueProp:
      'Automated OpenAPI spec linting, private API network discovery, and pre-release contract testing that prevents breaking schema changes and cuts partner integration time by 45%.',
    targetPersona: 'VP of Platform Engineering & Developer Experience',
    criticThreshold: 85,
    maxRetries: 3,
  },
];

export interface KnownCompanyProfile {
  matchTokens: string[];
  industry: string;
  pricingModel: string;
  hiringVelocity: string;
  techStack: string[];
  recentTriggers: string[];
  championTitle: string;
  economicBuyerTitle: string;
  technicalBlockerTitle: string;
  roiBaseline: string;
  roiImpact: string;
  roiPayback: string;
  roiHeadline: string;
  roiNumbers: string[];
}

export const KNOWN_PROFILES: KnownCompanyProfile[] = [
  {
    matchTokens: ['mamaearth', 'honasa', 'd2c', 'nykaa', 'boat', 'sugar'],
    industry: 'D2C Consumer Commerce',
    pricingModel: 'High-SKU D2C storefront + marketplace omnichannel (60%+ COD mix in Tier-2/3)',
    hiringVelocity: '14 active Growth, Retention & Checkout Engineering roles in Gurugram/Bengaluru',
    techStack: ['Shopify Plus', 'React Storefront', 'Meta CAPI', 'Shiprocket', 'AWS CloudFront'],
    recentTriggers: [
      'Expanding multi-brand D2C portfolio across Tier-2/3 pin codes where COD RTO spikes',
      'Margin focus post-IPO driving aggressive CAC payback and prepaid conversion mandates',
    ],
    championTitle: 'VP of Growth & E-Commerce',
    economicBuyerTitle: 'Chief Financial Officer (CFO)',
    technicalBlockerTitle: 'Head of Storefront Engineering',
    roiBaseline: '2.4M monthly storefront sessions with 38% checkout abandonment and 19% COD RTO',
    roiImpact: 'INR 11.4 Cr annualized net margin recovery from 28% prepaid conversion lift',
    roiPayback: '5 weeks post-rollout',
    roiHeadline: '28% prepaid lift & INR 11.4 Cr margin recovery',
    roiNumbers: ['28%', '19%', '38%', '2.4M', '11.4', '5 weeks'],
  },
  {
    matchTokens: ['vercel', 'nextjs', 'netlify', 'supabase', 'datadog', 'cloudflare'],
    industry: 'Cloud Infrastructure & Developer Platforms',
    pricingModel: 'Usage-based PLG tiers + Enterprise annual commits with custom SLAs',
    hiringVelocity: '29 open Staff Infrastructure, DX, and Enterprise Solutions roles across US/EU',
    techStack: ['Next.js', 'Turborepo', 'Rust', 'Go', 'GitHub Actions', 'Slack Enterprise'],
    recentTriggers: [
      'Rapid multi-product shipping cadence across AI SDK, Edge Network, and Enterprise security',
      'Engineering leadership standardizing sprint triage across distributed product pods',
    ],
    championTitle: 'VP of Engineering',
    economicBuyerTitle: 'Chief Technology Officer (CTO)',
    technicalBlockerTitle: 'Director of Developer Productivity & IT Security',
    roiBaseline: '180 product engineers losing ~6 hours/week to ticket triage and stale Jira syncs',
    roiImpact: '$1.35M annualized engineering velocity reclaimed across 180 seats',
    roiPayback: '6 weeks',
    roiHeadline: '6 hrs/eng/wk reclaimed ($1.35M annual velocity)',
    roiNumbers: ['50ms', '6 hours', '6', '180', '$1.35M', '6 weeks'],
  },
  {
    matchTokens: ['hul', 'unilever', 'itc', 'nestle', 'marico', 'dabur', 'cpg', 'fmcg'],
    industry: 'Enterprise CPG & Omnichannel Retail',
    pricingModel: 'Distributor + modern trade + rapidly scaling 10-minute quick-commerce channel',
    hiringVelocity: '19 open Quick-Commerce Key Account, Retail Media & Demand Planning roles in Mumbai/Bengaluru',
    techStack: ['SAP S/4HANA', 'Salesforce Commerce', 'Snowflake', 'Power BI', 'Retail Media APIs'],
    recentTriggers: [
      'Quick-commerce now driving double-digit share of urban impulse & personal care refills',
      'Regional pin-code stockouts eroding share-of-search during weekend demand spikes',
    ],
    championTitle: 'Head of Quick-Commerce & Digital Trade',
    economicBuyerTitle: 'VP of E-Commerce & Trade Marketing',
    technicalBlockerTitle: 'Director of Enterprise Data & MarTech',
    roiBaseline: 'INR 45 Cr quarterly quick-commerce GMV with 14% unobserved dark-store stockout loss',
    roiImpact: 'INR 18.9 Cr incremental quarterly GMV at 4.2x verified ROAS',
    roiPayback: '4 weeks',
    roiHeadline: '4.2x verified ROAS & INR 18.9 Cr incremental GMV',
    roiNumbers: ['900+', '4.2x', '10-minute', '14%', '45', '18.9', '4 weeks'],
  },
  {
    matchTokens: ['stripe', 'adyen', 'plaid', 'brex', 'checkout', 'fin'],
    industry: 'Enterprise FinTech & Payments Infrastructure',
    pricingModel: 'Transaction volume take-rate + enterprise platform and API add-on modules',
    hiringVelocity: '42 active Platform API, Developer Experience, and Partner Engineering openings',
    techStack: ['Ruby', 'Go', 'OpenAPI 3.1', 'gRPC', 'Kubernetes', 'Terraform'],
    recentTriggers: [
      'Expanding modular billing, treasury, and embedded finance API surfaces across global teams',
      'Strict enterprise SLA commitments requiring zero breaking schema regressions per release',
    ],
    championTitle: 'VP of Platform Engineering & Developer Experience',
    economicBuyerTitle: 'SVP of Engineering / CTO',
    technicalBlockerTitle: 'Principal Security & API Architecture Lead',
    roiBaseline: '320 API engineers managing 140+ partner-facing endpoints with 18-day average partner onboarding',
    roiImpact: '$2.1M annual engineering & partner-onboarding acceleration (45% faster integration)',
    roiPayback: '7 weeks',
    roiHeadline: '45% faster partner integration ($2.1M annual value)',
    roiNumbers: ['45%', '320', '140+', '18-day', '$2.1M', '7 weeks'],
  },
];

export function matchKnownProfile(companyName: string, domain: string): KnownCompanyProfile | null {
  const haystack = `${companyName} ${domain}`.toLowerCase();
  for (const profile of KNOWN_PROFILES) {
    if (profile.matchTokens.some((token) => haystack.includes(token))) {
      return profile;
    }
  }
  return null;
}
