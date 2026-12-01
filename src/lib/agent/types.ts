export type EngineMode =
  | 'live-llm'
  | 'hybrid-deterministic'
  | 'fallback-deterministic';

export type LlmProvider = 'gemini' | 'openai' | 'none';

export interface LlmConfig {
  provider: LlmProvider;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}

export interface RunRequest {
  companyName: string;
  companyUrl?: string;
  sellerProduct: string;
  sellerValueProp: string;
  targetPersona?: string;
  criticThreshold?: number;
  maxRetries?: number;
  /** Target annual contract value in USD used by ROI & Business-Case Quantifier */
  dealSizeAcvUsd?: number;
  /** Optional custom V1 draft override (used for adversarial testing or live critique mode) */
  customDraftOverride?: {
    subject?: string;
    coldEmailBody?: string;
    linkedinDm?: string;
    executiveMemoBody?: string;
  };
  /** Optional prior client-side account memory hint (supports serverless recall) */
  priorMemoryHint?: {
    priorRunCount: number;
    lastRunAt: string;
    lastScore: number;
    priorBuyerAngle?: string;
  };
  /** When true, skips live HTTP fetch (useful in offline unit tests/evals) */
  skipWebFetch?: boolean;
  llmConfig?: LlmConfig;
}

export interface ValidatedRunInput {
  companyName: string;
  companyUrl: string;
  domain: string;
  sellerProduct: string;
  sellerValueProp: string;
  targetPersona: string;
  criticThreshold: number;
  maxRetries: number;
  dealSizeAcvUsd: number;
  skipWebFetch: boolean;
  customDraftOverride?: {
    subject?: string;
    coldEmailBody?: string;
    linkedinDm?: string;
    executiveMemoBody?: string;
  };
  priorMemoryHint?: {
    priorRunCount: number;
    lastRunAt: string;
    lastScore: number;
    priorBuyerAngle?: string;
  };
}

export type EvidenceCategory =
  | 'pricing'
  | 'hiring'
  | 'tech-stack'
  | 'funding-news'
  | 'trigger'
  | 'live-web';

export type ScoutToolName =
  | 'live_web_fetch'
  | 'hiring_signal_scanner'
  | 'tech_stack_detector'
  | 'funding_news_monitor';

export interface EvidenceItem {
  id: string; // e.g., E1, E2, ...
  category: EvidenceCategory;
  claim: string;
  source: string;
  toolName: ScoutToolName;
  confidence: number; // 0.0 - 1.0
  verified: boolean;
}

export interface ToolCallRecord {
  tool: ScoutToolName | string;
  input: string;
  status: 'ok' | 'blocked' | 'fallback' | 'skipped';
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  summary: string;
  payload: Record<string, unknown>;
}

export interface LiveWebResult {
  attempted: boolean;
  reachable: boolean;
  status: 'fetched' | 'blocked-ssrf' | 'timeout' | 'unreachable' | 'skipped';
  httpStatus?: number;
  title?: string;
  metaDescription?: string;
  headings: string[];
  detectedKeywords: string[];
  latencyMs: number;
  note: string;
}

export interface HiringSignalResult {
  openRolesCount: number;
  topDepartments: string[];
  urgencyScore: number; // 0 - 100
  velocitySummary: string;
  keyRoles: string[];
  latencyMs: number;
}

export interface TechStackResult {
  stack: string[];
  cloudProvider: string;
  apiMaturity: 'High' | 'Moderate' | 'Emerging';
  integrationSurface: string;
  latencyMs: number;
}

export interface FundingNewsResult {
  stage: string;
  recentMomentum: string;
  triggers: string[];
  budgetSignal: 'Expanding' | 'Efficiency-Focused' | 'Selective';
  latencyMs: number;
}

export interface ScoutOutput {
  companyName: string;
  domain: string;
  industry: string;
  liveFetch: LiveWebResult;
  hiringSignals: HiringSignalResult;
  techSignals: TechStackResult;
  fundingSignals: FundingNewsResult;
  pricingModel: string;
  hiringVelocity: string;
  techStack: string[];
  recentTriggers: string[];
  evidence: EvidenceItem[];
  toolCalls: ToolCallRecord[];
  parallelWallTimeMs: number;
}

export type BuyingCommitteeRole =
  | 'Champion'
  | 'Economic Buyer'
  | 'Technical Blocker';

export interface ObjectionBranch {
  trigger: string;
  objection: string;
  rootCause: string;
  rebuttal: string;
  proofEvidenceIds: string[];
}

export interface BuyingPersona {
  role: BuyingCommitteeRole;
  title: string;
  powerScore: number; // 1 - 100
  interestScore: number; // 1 - 100
  stance: 'Advocate' | 'Neutral' | 'Skeptical';
  painPoints: string[];
  likelyObjection: string;
  winTheme: string;
  objectionTree: ObjectionBranch[];
  citedEvidenceIds: string[];
}

export interface RoiAssumption {
  label: string;
  value: string;
  sourceEvidenceId: string;
}

export interface RoiModel {
  dealSizeAcvUsd: number;
  annualSavingsUsd: number;
  threeYearNpvUsd: number;
  roiMultiple: number;
  paybackMonths: number;
  monthlyCostOfInactionUsd: number;
  quarterlyCostOfInactionUsd: number;
  confidenceBand: 'Conservative' | 'Base' | 'Aggressive';
  assumptions: RoiAssumption[];
  baselineAssumption: string;
  projectedAnnualImpact: string;
  paybackPeriod: string;
  headlineMetric: string;
  allowedNumbers: string[];
  citedEvidenceIds: string[];
}

export interface StrategistOutput {
  targetAngle: string;
  personas: BuyingPersona[];
  hypotheses: string[];
  roi: RoiModel;
}

export interface Battlecard {
  executiveSummary: string;
  whyNow: string;
  competitiveTrap: string;
  objectionHandlers: Array<{
    objection: string;
    counter: string;
  }>;
  discoveryQuestions: string[];
  roiProof: string;
}

export interface ExecutiveMemo {
  day: number;
  title: string;
  recipient: string;
  body: string;
  keyMetrics: string[];
}

export interface DraftArtifacts {
  version: number;
  coldEmail: {
    day: number;
    subject: string;
    body: string;
  };
  linkedinDm: string;
  linkedinDay: number;
  executiveMemo: ExecutiveMemo;
  battlecard: Battlecard;
  citedEvidenceIds: string[];
  wordCounts: {
    coldEmail: number;
    linkedinDm: number;
    executiveMemo: number;
  };
}

export interface CriticDimensionScore {
  name: string;
  key:
    | 'evidenceGrounding'
    | 'specificityVsFluff'
    | 'personaFit'
    | 'unverifiedClaimPenalty'
    | 'ctaClarity';
  score: number;
  maxScore: number;
  notes: string;
}

export interface CriticDiagnostic {
  code: string;
  severity: 'critical' | 'warning' | 'info';
  category: string;
  message: string;
  excerpt?: string;
  requiredFix: string;
}

export type ClaimVerdict = 'VERIFIED' | 'UNGROUNDED' | 'BUZZWORD';

export type ClaimChannel =
  | 'Day-1 Cold Email'
  | 'Day-3 LinkedIn DM'
  | 'Day-7 Executive Memo'
  | 'Battlecard';

export interface ClaimAuditRow {
  id: string;
  channel: ClaimChannel;
  claimText: string;
  citedEvidenceIds: string[];
  verdict: ClaimVerdict;
  reason: string;
  quarantined: boolean;
}

export interface QuarantinedClaim {
  id: string;
  version: number;
  channel: ClaimChannel;
  claimText: string;
  violationType: 'UNGROUNDED' | 'BUZZWORD' | 'INVALID_CITATION';
  reason: string;
  disposition: 'QUARANTINED' | 'REMEDIATED';
}

export interface CriticEvaluation {
  version: number;
  totalScore: number;
  threshold: number;
  passed: boolean;
  dimensions: CriticDimensionScore[];
  bannedBuzzwordsFound: string[];
  invalidCitations: string[];
  ungroundedClaims: string[];
  claimAudit: ClaimAuditRow[];
  quarantinedClaims: QuarantinedClaim[];
  verifiedClaimCount: number;
  totalAuditedClaims: number;
  diagnostics: CriticDiagnostic[];
  requiredFixes: string[];
  summary: string;
}

export interface DiffLine {
  type: 'removed' | 'added' | 'unchanged';
  text: string;
}

export interface DraftDiff {
  subject: DiffLine[];
  coldEmailBody: DiffLine[];
  linkedinDm: DiffLine[];
  executiveMemoBody: DiffLine[];
  summary: {
    linesAdded: number;
    linesRemoved: number;
    buzzwordsRemoved: number;
    citationsAdded: number;
    claimsRemediated: number;
  };
}

export interface DraftIteration {
  version: number;
  draft: DraftArtifacts;
  critique: CriticEvaluation;
  writerLatencyMs: number;
  criticLatencyMs: number;
  writerTokensIn: number;
  writerTokensOut: number;
  writerCostUsd: number;
  criticTokensIn: number;
  criticTokensOut: number;
  criticCostUsd: number;
  diffFromPrev: DraftDiff | null;
}

export type DagNodeId =
  | 'orchestrator'
  | 'scout'
  | 'strategist'
  | 'quantifier'
  | 'writer'
  | 'critic'
  | 'exporter';

export type AgentName =
  | 'Orchestrator'
  | 'Scout'
  | 'Strategist'
  | 'Quantifier'
  | 'Writer'
  | 'Critic'
  | 'Exporter';

export interface NodeTelemetry {
  nodeId: DagNodeId;
  agent: AgentName;
  label: string;
  status: 'completed' | 'retry' | 'warning' | 'fallback';
  startOffsetMs: number;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  iterations?: number;
  summary: string;
  payload: Record<string, unknown>;
}

export interface TraceEvent {
  id: string;
  step: number;
  nodeId: DagNodeId;
  agent: AgentName;
  action: string;
  status: 'completed' | 'retry' | 'warning' | 'fallback';
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  detail: string;
  evidenceIds?: string[];
  score?: number;
  iteration?: number;
  toolCalls?: ToolCallRecord[];
  timestamp: string;
}

export interface AccountMemoryRecord {
  domain: string;
  recalled: boolean;
  priorRunCount: number;
  lastRunAt?: string;
  lastScore?: number;
  priorBuyerAngle?: string;
  deltaNote: string;
}

export interface ExportArtifacts {
  hubspotDealPayload: {
    objectType: 'deals';
    apiEndpoint: string;
    properties: Record<string, string | number>;
    associations: Array<{ toObjectType: string; role: string; title: string }>;
    engagementNotes: Array<{ day: number; channel: string; subject: string; body: string }>;
  };
  outreachSequenceCsv: string;
  executiveMarkdownBrief: string;
}

export interface RunMetrics {
  totalLatencyMs: number;
  evidenceCount: number;
  citationsUsed: number;
  parallelToolsRun: number;
  buzzwordsEliminated: number;
  hallucinationsBlocked: number;
  claimsAudited: number;
  claimsQuarantinedV1: number;
  claimsVerifiedFinal: number;
  initialScore: number;
  finalScore: number;
  scoreGain: number;
  totalTokensIn: number;
  totalTokensOut: number;
  totalCostUsd: number;
  billingMode: 'estimated-llm-equivalent' | 'live-llm';
}

export interface RunResult {
  runId: string;
  versionTag: 'v2.0';
  mode: EngineMode;
  provider: LlmProvider;
  modelUsed: string;
  fallbackReason?: string;
  input: ValidatedRunInput;
  accountMemory: AccountMemoryRecord;
  scout: ScoutOutput;
  strategist: StrategistOutput;
  iterations: DraftIteration[];
  finalDraft: DraftArtifacts;
  finalCritique: CriticEvaluation;
  exports: ExportArtifacts;
  dagNodes: NodeTelemetry[];
  converged: boolean;
  totalIterations: number;
  scoreProgression: number[];
  trace: TraceEvent[];
  metrics: RunMetrics;
  createdAt: string;
}

export interface PresetConfig {
  id: string;
  label: string;
  badge: string;
  tagline: string;
  companyName: string;
  companyUrl: string;
  sellerProduct: string;
  sellerValueProp: string;
  targetPersona: string;
  dealSizeAcvUsd: number;
  criticThreshold: number;
  maxRetries: number;
}
