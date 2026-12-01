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
    dealSizeAcvUsd: 140000,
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
    dealSizeAcvUsd: 180000,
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
    dealSizeAcvUsd: 220000,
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
    dealSizeAcvUsd: 260000,
    criticThreshold: 85,
    maxRetries: 3,
  },
];

export interface KnownCompanyProfile {
  matchTokens: string[];
  industry: string;
  pricingModel: string;
  hiringVelocity: string;
  openRolesCount: number;
  topDepartments: string[];
  hiringUrgencyScore: number;
  keyRoles: string[];
  techStack: string[];
  cloudProvider: string;
  apiMaturity: 'High' | 'Moderate' | 'Emerging';
  integrationSurface: string;
  fundingStage: string;
  fundingMomentum: string;
  budgetSignal: 'Expanding' | 'Efficiency-Focused' | 'Selective';
  recentTriggers: string[];
  championTitle: string;
  economicBuyerTitle: string;
  technicalBlockerTitle: string;
  roiBaseline: string;
  roiMultiplier: number;
  roiNumbers: string[];
}

export const KNOWN_PROFILES: KnownCompanyProfile[] = [
  {
    matchTokens: ['mamaearth', 'honasa', 'd2c', 'nykaa', 'boat', 'sugar'],
    industry: 'D2C Consumer Commerce',
    pricingModel: 'High-SKU D2C storefront + marketplace omnichannel (60%+ COD mix in Tier-2/3)',
    hiringVelocity: '14 active Growth, Retention & Checkout Engineering roles in Gurugram/Bengaluru',
    openRolesCount: 14,
    topDepartments: ['Growth & CRO', 'Storefront Engineering', 'Retention Analytics'],
    hiringUrgencyScore: 86,
    keyRoles: ['Staff Checkout Engineer', 'Lead Growth PM', 'Senior Analytics Engineer'],
    techStack: ['Shopify Plus', 'React Storefront', 'Meta CAPI', 'Shiprocket', 'AWS CloudFront'],
    cloudProvider: 'AWS (ap-south-1)',
    apiMaturity: 'High',
    integrationSurface: 'Shopify Plus Checkout Extensibility + Webhook Risk APIs',
    fundingStage: 'Public (NSE: HONASA) — Post-IPO EBITDA Focus',
    fundingMomentum: 'Multi-brand portfolio scaling across Tier-2/3 pin codes with strict EBITDA targets',
    budgetSignal: 'Efficiency-Focused',
    recentTriggers: [
      'Expanding multi-brand D2C portfolio across Tier-2/3 pin codes where COD RTO spikes',
      'Margin focus post-IPO driving aggressive CAC payback and prepaid conversion mandates',
    ],
    championTitle: 'VP of Growth & E-Commerce',
    economicBuyerTitle: 'Chief Financial Officer (CFO)',
    technicalBlockerTitle: 'Head of Storefront Engineering',
    roiBaseline: '2.4M monthly storefront sessions with 38% checkout abandonment and 19% COD RTO',
    roiMultiplier: 4.8,
    roiNumbers: ['28%', '19%', '38%', '2.4M', '60%'],
  },
  {
    matchTokens: ['vercel', 'nextjs', 'netlify', 'supabase', 'datadog', 'cloudflare'],
    industry: 'Cloud Infrastructure & Developer Platforms',
    pricingModel: 'Usage-based PLG tiers + Enterprise annual commits with custom SLAs',
    hiringVelocity: '29 open Staff Infrastructure, DX, and Enterprise Solutions roles across US/EU',
    openRolesCount: 29,
    topDepartments: ['Core Infrastructure', 'Developer Experience', 'AI SDK & Security'],
    hiringUrgencyScore: 91,
    keyRoles: ['Staff DX Engineer', 'Engineering Manager — Runtime', 'Enterprise Security Lead'],
    techStack: ['Next.js', 'Turborepo', 'Rust', 'Go', 'GitHub Actions', 'Slack Enterprise'],
    cloudProvider: 'Multi-Region Edge + AWS',
    apiMaturity: 'High',
    integrationSurface: 'GitHub Enterprise Webhooks + Slack Workflow API + SCIM/SAML SSO',
    fundingStage: 'Series E ($250M @ $3.25B Valuation)',
    fundingMomentum: 'Accelerating multi-product AI SDK and Enterprise Edge platform shipping velocity',
    budgetSignal: 'Expanding',
    recentTriggers: [
      'Rapid multi-product shipping cadence across AI SDK, Edge Network, and Enterprise security',
      'Engineering leadership standardizing sprint triage across distributed product pods',
    ],
    championTitle: 'VP of Engineering',
    economicBuyerTitle: 'Chief Technology Officer (CTO)',
    technicalBlockerTitle: 'Director of Developer Productivity & IT Security',
    roiBaseline: '180 product engineers losing ~6 hours/week to ticket triage and stale Jira syncs',
    roiMultiplier: 5.2,
    roiNumbers: ['50ms', '6 hours', '6', '180', '29'],
  },
  {
    matchTokens: ['hul', 'unilever', 'itc', 'nestle', 'marico', 'dabur', 'cpg', 'fmcg'],
    industry: 'Enterprise CPG & Omnichannel Retail',
    pricingModel: 'Distributor + modern trade + rapidly scaling 10-minute quick-commerce channel',
    hiringVelocity: '19 open Quick-Commerce Key Account, Retail Media & Demand Planning roles in Mumbai/Bengaluru',
    openRolesCount: 19,
    topDepartments: ['Quick-Commerce Trade', 'Retail Media', 'Demand Planning'],
    hiringUrgencyScore: 84,
    keyRoles: ['National Q-Comm Key Account Lead', 'Retail Media Manager', 'Data Engineering Lead'],
    techStack: ['SAP S/4HANA', 'Salesforce Commerce', 'Snowflake', 'Power BI', 'Retail Media APIs'],
    cloudProvider: 'Azure + Snowflake Data Cloud',
    apiMaturity: 'Moderate',
    integrationSurface: 'Snowflake Clean Room + Retail Media Reporting Connectors',
    fundingStage: 'Public Large-Cap FMCG — Digital Trade Expansion',
    fundingMomentum: 'Shifting urban personal-care media mix toward 10-minute dark-store commerce',
    budgetSignal: 'Expanding',
    recentTriggers: [
      'Quick-commerce now driving double-digit share of urban impulse & personal care refills',
      'Regional pin-code stockouts eroding share-of-search during weekend demand spikes',
    ],
    championTitle: 'Head of Quick-Commerce & Digital Trade',
    economicBuyerTitle: 'VP of E-Commerce & Trade Marketing',
    technicalBlockerTitle: 'Director of Enterprise Data & MarTech',
    roiBaseline: '14% unobserved dark-store stockout loss across top urban quick-commerce pin codes',
    roiMultiplier: 4.5,
    roiNumbers: ['900+', '4.2x', '10-minute', '14%', '19'],
  },
  {
    matchTokens: ['stripe', 'adyen', 'plaid', 'brex', 'checkout', 'fin'],
    industry: 'Enterprise FinTech & Payments Infrastructure',
    pricingModel: 'Transaction volume take-rate + enterprise platform and API add-on modules',
    hiringVelocity: '42 active Platform API, Developer Experience, and Partner Engineering openings',
    openRolesCount: 42,
    topDepartments: ['Platform APIs', 'Developer Experience', 'Partner Engineering'],
    hiringUrgencyScore: 93,
    keyRoles: ['Principal API Governance Architect', 'Staff DX Engineer', 'Partner Solutions Lead'],
    techStack: ['Ruby', 'Go', 'OpenAPI 3.1', 'gRPC', 'Kubernetes', 'Terraform'],
    cloudProvider: 'AWS Multi-Region + Private VPC',
    apiMaturity: 'High',
    integrationSurface: 'OpenAPI 3.1 CI Linting + Private API Catalog + Partner Sandbox Pipelines',
    fundingStage: 'Late-Stage Private ($65B+ Valuation — Profitable)',
    fundingMomentum: 'Expanding modular billing, treasury, and embedded finance APIs globally',
    budgetSignal: 'Expanding',
    recentTriggers: [
      'Expanding modular billing, treasury, and embedded finance API surfaces across global teams',
      'Strict enterprise SLA commitments requiring zero breaking schema regressions per release',
    ],
    championTitle: 'VP of Platform Engineering & Developer Experience',
    economicBuyerTitle: 'SVP of Engineering / CTO',
    technicalBlockerTitle: 'Principal Security & API Architecture Lead',
    roiBaseline: '320 API engineers managing 140+ partner-facing endpoints with 18-day average partner onboarding',
    roiMultiplier: 5.5,
    roiNumbers: ['45%', '320', '140+', '18-day', '42'],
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
