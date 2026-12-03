// WarRoom AI — Project Ascension V3 Strict Empty-Workspace Data Policy (Section 3)
// ZERO fake companies, ZERO hardcoded prospect presets, ZERO manufactured ROI profiles.
import type { PresetConfig } from './types.ts';

export const STARTUP_PRESETS: PresetConfig[] = [];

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

export const KNOWN_PROFILES: KnownCompanyProfile[] = [];

export function matchKnownProfile(_companyName: string, _domain: string): KnownCompanyProfile | null {
  return null;
}
