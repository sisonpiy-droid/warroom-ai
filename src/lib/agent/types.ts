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
  /** Optional custom V1 draft override (used for adversarial testing or live critique mode) */
  customDraftOverride?: {
    subject?: string;
    coldEmailBody?: string;
    linkedinDm?: string;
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
  skipWebFetch: boolean;
  customDraftOverride?: {
    subject?: string;
    coldEmailBody?: string;
    linkedinDm?: string;
  };
}

export type EvidenceCategory =
  | 'pricing'
  | 'hiring'
  | 'tech-stack'
  | 'trigger'
  | 'live-web';

export interface EvidenceItem {
  id: string; // e.g., E1, E2, ...
  category: EvidenceCategory;
  claim: string;
  source: string;
  confidence: number; // 0.0 - 1.0
  verified: boolean;
}

export interface ToolCallRecord {
  tool: string;
  input: string;
  status: 'ok' | 'blocked' | 'fallback' | 'skipped';
  latencyMs: number;
  summary: string;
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

export interface ScoutOutput {
  companyName: string;
  domain: string;
  industry: string;
  liveFetch: LiveWebResult;
  pricingModel: string;
  hiringVelocity: string;
  techStack: string[];
  recentTriggers: string[];
  evidence: EvidenceItem[];
  toolCalls: ToolCallRecord[];
}

export type BuyingCommitteeRole =
  | 'Champion'
  | 'Economic Buyer'
  | 'Technical Blocker';

export interface BuyingPersona {
  role: BuyingCommitteeRole;
  title: string;
  painPoints: string[];
  likelyObjection: string;
  winTheme: string;
  citedEvidenceIds: string[];
}

export interface RoiModel {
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

export interface DraftArtifacts {
  version: number;
  coldEmail: {
    subject: string;
    body: string;
  };
  linkedinDm: string;
  battlecard: Battlecard;
  citedEvidenceIds: string[];
  wordCounts: {
    coldEmail: number;
    linkedinDm: number;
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

export interface CriticEvaluation {
  version: number;
  totalScore: number;
  threshold: number;
  passed: boolean;
  dimensions: CriticDimensionScore[];
  bannedBuzzwordsFound: string[];
  invalidCitations: string[];
  ungroundedClaims: string[];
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
  summary: {
    linesAdded: number;
    linesRemoved: number;
    buzzwordsRemoved: number;
    citationsAdded: number;
  };
}

export interface DraftIteration {
  version: number;
  draft: DraftArtifacts;
  critique: CriticEvaluation;
  writerLatencyMs: number;
  criticLatencyMs: number;
  diffFromPrev: DraftDiff | null;
}

export type AgentName =
  | 'Orchestrator'
  | 'Scout'
  | 'Strategist'
  | 'Writer'
  | 'Critic';

export interface TraceEvent {
  id: string;
  step: number;
  agent: AgentName;
  action: string;
  status: 'completed' | 'retry' | 'warning' | 'fallback';
  latencyMs: number;
  detail: string;
  evidenceIds?: string[];
  score?: number;
  iteration?: number;
  toolCalls?: ToolCallRecord[];
  timestamp: string;
}

export interface RunMetrics {
  totalLatencyMs: number;
  evidenceCount: number;
  citationsUsed: number;
  buzzwordsEliminated: number;
  hallucinationsBlocked: number;
  initialScore: number;
  finalScore: number;
  scoreGain: number;
}

export interface RunResult {
  runId: string;
  mode: EngineMode;
  provider: LlmProvider;
  modelUsed: string;
  fallbackReason?: string;
  input: ValidatedRunInput;
  scout: ScoutOutput;
  strategist: StrategistOutput;
  iterations: DraftIteration[];
  finalDraft: DraftArtifacts;
  finalCritique: CriticEvaluation;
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
  criticThreshold: number;
  maxRetries: number;
}
