/**
 * Template metadata overlay — adds difficulty, best-for, study time,
 * popularity, and recently-used flags on top of the raw template registry.
 */

export type Difficulty = "beginner" | "intermediate" | "advanced";

export interface TemplateMeta {
  templateId: string;
  description: string;
  difficulty: Difficulty;
  bestFor: string[];
  estimatedStudyMinutes: number;
  popular?: boolean;
  recentlyUsedAt?: number;
}

const REGISTRY = new Map<string, TemplateMeta>();

export function registerTemplateMeta(meta: TemplateMeta): void {
  REGISTRY.set(meta.templateId, { ...REGISTRY.get(meta.templateId), ...meta });
}

export function getTemplateMeta(templateId: string): TemplateMeta | undefined {
  return REGISTRY.get(templateId);
}

export function markRecentlyUsed(templateId: string, at: number = Date.now()): void {
  const existing = REGISTRY.get(templateId);
  if (existing) REGISTRY.set(templateId, { ...existing, recentlyUsedAt: at });
}

export function listPopular(limit = 6): TemplateMeta[] {
  return Array.from(REGISTRY.values())
    .filter((m) => m.popular)
    .slice(0, limit);
}

export function listRecent(limit = 6): TemplateMeta[] {
  return Array.from(REGISTRY.values())
    .filter((m) => m.recentlyUsedAt)
    .sort((a, b) => (b.recentlyUsedAt ?? 0) - (a.recentlyUsedAt ?? 0))
    .slice(0, limit);
}

// Seed a handful of curated templates so the studio is never empty.
[
  { templateId: "timeline-classic", description: "Chronological events with milestones and dates.", difficulty: "beginner", bestFor: ["History", "Biography"], estimatedStudyMinutes: 12, popular: true },
  { templateId: "mind-map-radial", description: "Central concept with radiating branches for revision.", difficulty: "beginner", bestFor: ["Polity", "Concepts"], estimatedStudyMinutes: 10, popular: true },
  { templateId: "compare-two", description: "Side-by-side comparison of two entities.", difficulty: "intermediate", bestFor: ["Compare/Contrast questions"], estimatedStudyMinutes: 8, popular: true },
  { templateId: "flow-process", description: "Step-by-step process diagram with decision nodes.", difficulty: "intermediate", bestFor: ["Biology", "Chemistry"], estimatedStudyMinutes: 14 },
  { templateId: "formula-sheet", description: "Dense formula reference with worked examples.", difficulty: "advanced", bestFor: ["Physics", "Math"], estimatedStudyMinutes: 20 },
  { templateId: "story-narrative", description: "Visual storytelling for high-retention learning.", difficulty: "beginner", bestFor: ["Any topic"], estimatedStudyMinutes: 10 },
].forEach((m) => registerTemplateMeta(m as TemplateMeta));
