// Raman Mentor — Student Knowledge Profile.
//
// Structured, evolving snapshot of what the student knows, what they
// struggle with, and how they prefer to learn. Persisted locally and
// updated by session events. No schema changes, no network calls.

const KEY = "anusandhan.raman.mentor.profile.v1";

export type ConfidenceLevel = "high" | "medium" | "low";
export type ExplanationStyle =
  | "short" | "detailed" | "analogy" | "example" | "exam-focused" | "visual" | "step-by-step";

export type ConceptRecord = {
  id: string;
  title: string;
  subject?: string;
  chapter?: string;
  mastery: number;       // 0..1 rolling estimate
  confidence: ConfidenceLevel;
  attempts: number;
  correct: number;
  lastSeenAt: number;
  lastReviewedAt?: number;
  reviewCount: number;
  weak: boolean;
  mastered: boolean;
};

export type MisconceptionRecord = {
  id: string;
  conceptId?: string;
  belief: string;         // what the student thought
  correction: string;     // what Raman clarified
  subject?: string;
  chapter?: string;
  occurrences: number;
  lastSeenAt: number;
  resolved: boolean;
};

export type SubjectStat = {
  subject: string;
  attempts: number;
  correct: number;
  minutes: number;
  lastStudiedAt: number;
  postponedCount: number; // times user skipped/postponed a planned session
  streak: number;         // consecutive days engaged
};

export type StylePreferences = {
  // rolling counters — higher = student engaged more with that style.
  weights: Record<ExplanationStyle, number>;
  preferredLength: "short" | "medium" | "long";
  lastUpdatedAt: number;
};

export type KnowledgeProfile = {
  version: 1;
  updatedAt: number;
  concepts: Record<string, ConceptRecord>;
  misconceptions: Record<string, MisconceptionRecord>;
  subjects: Record<string, SubjectStat>;
  style: StylePreferences;
  totals: {
    sessions: number;
    minutes: number;
    conceptsSeen: number;
  };
};

const DEFAULT_STYLE: StylePreferences = {
  weights: {
    short: 1, detailed: 1, analogy: 1, example: 1,
    "exam-focused": 1, visual: 1, "step-by-step": 1,
  },
  preferredLength: "medium",
  lastUpdatedAt: 0,
};

function empty(): KnowledgeProfile {
  return {
    version: 1,
    updatedAt: 0,
    concepts: {},
    misconceptions: {},
    subjects: {},
    style: { ...DEFAULT_STYLE, weights: { ...DEFAULT_STYLE.weights } },
    totals: { sessions: 0, minutes: 0, conceptsSeen: 0 },
  };
}

export function loadProfile(): KnowledgeProfile {
  if (typeof window === "undefined") return empty();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Partial<KnowledgeProfile>;
    const base = empty();
    return {
      ...base,
      ...parsed,
      concepts: { ...base.concepts, ...(parsed.concepts ?? {}) },
      misconceptions: { ...base.misconceptions, ...(parsed.misconceptions ?? {}) },
      subjects: { ...base.subjects, ...(parsed.subjects ?? {}) },
      style: {
        ...base.style,
        ...(parsed.style ?? {}),
        weights: { ...base.style.weights, ...((parsed.style?.weights as Record<ExplanationStyle, number> | undefined) ?? {}) },
      },
      totals: { ...base.totals, ...(parsed.totals ?? {}) },
    };
  } catch {
    return empty();
  }
}

export function saveProfile(profile: KnowledgeProfile) {
  if (typeof window === "undefined") return;
  try {
    profile.updatedAt = Date.now();
    window.localStorage.setItem(KEY, JSON.stringify(profile));
  } catch { /* ignore quota */ }
}

export function mutateProfile(mutator: (p: KnowledgeProfile) => void): KnowledgeProfile {
  const p = loadProfile();
  mutator(p);
  saveProfile(p);
  return p;
}

// ---------- Concept ops ----------

export function conceptKey(title: string, subject?: string): string {
  const t = title.trim().toLowerCase();
  const s = (subject ?? "").trim().toLowerCase();
  return s ? `${s}::${t}` : t;
}

export function upsertConcept(input: {
  title: string;
  subject?: string;
  chapter?: string;
  correct?: boolean | null;      // null = viewed, not answered
  reviewed?: boolean;
  masteryDelta?: number;         // additive nudge (-1..1)
}): ConceptRecord {
  const key = conceptKey(input.title, input.subject);
  const now = Date.now();
  const p = loadProfile();
  const existing = p.concepts[key];
  const attempts = (existing?.attempts ?? 0) + (input.correct != null ? 1 : 0);
  const correct = (existing?.correct ?? 0) + (input.correct === true ? 1 : 0);
  let mastery = existing?.mastery ?? 0.4;
  if (input.correct === true) mastery = Math.min(1, mastery + 0.08);
  else if (input.correct === false) mastery = Math.max(0, mastery - 0.12);
  if (input.masteryDelta) mastery = Math.max(0, Math.min(1, mastery + input.masteryDelta));
  const confidence: ConfidenceLevel = mastery >= 0.75 ? "high" : mastery >= 0.45 ? "medium" : "low";
  const next: ConceptRecord = {
    id: existing?.id ?? key,
    title: input.title.trim(),
    subject: input.subject ?? existing?.subject,
    chapter: input.chapter ?? existing?.chapter,
    mastery,
    confidence,
    attempts,
    correct,
    lastSeenAt: now,
    lastReviewedAt: input.reviewed ? now : existing?.lastReviewedAt,
    reviewCount: (existing?.reviewCount ?? 0) + (input.reviewed ? 1 : 0),
    weak: mastery < 0.4,
    mastered: mastery >= 0.85,
  };
  p.concepts[key] = next;
  if (!existing) p.totals.conceptsSeen += 1;
  saveProfile(p);
  return next;
}

export function listWeakConcepts(limit = 10): ConceptRecord[] {
  return Object.values(loadProfile().concepts)
    .filter((c) => c.weak || c.confidence === "low")
    .sort((a, b) => a.mastery - b.mastery || (b.lastSeenAt - a.lastSeenAt))
    .slice(0, limit);
}

export function listMasteredConcepts(limit = 10): ConceptRecord[] {
  return Object.values(loadProfile().concepts)
    .filter((c) => c.mastered)
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    .slice(0, limit);
}

export function getConcept(title: string, subject?: string): ConceptRecord | null {
  return loadProfile().concepts[conceptKey(title, subject)] ?? null;
}

// ---------- Subject stats ----------

export function recordSubjectActivity(input: {
  subject: string;
  minutes?: number;
  correct?: number;
  attempts?: number;
  postponed?: boolean;
}): SubjectStat {
  const p = loadProfile();
  const key = input.subject.trim().toLowerCase();
  const now = Date.now();
  const prev = p.subjects[key] ?? {
    subject: input.subject.trim(),
    attempts: 0, correct: 0, minutes: 0,
    lastStudiedAt: 0, postponedCount: 0, streak: 0,
  };
  const dayMs = 24 * 60 * 60 * 1000;
  const daysSince = prev.lastStudiedAt ? Math.floor((now - prev.lastStudiedAt) / dayMs) : Infinity;
  const streak = daysSince <= 1 ? prev.streak + (daysSince === 1 ? 1 : 0) || prev.streak || 1 : 1;
  const next: SubjectStat = {
    ...prev,
    attempts: prev.attempts + (input.attempts ?? 0),
    correct: prev.correct + (input.correct ?? 0),
    minutes: prev.minutes + (input.minutes ?? 0),
    lastStudiedAt: input.postponed ? prev.lastStudiedAt : now,
    postponedCount: prev.postponedCount + (input.postponed ? 1 : 0),
    streak: input.postponed ? prev.streak : streak,
  };
  p.subjects[key] = next;
  saveProfile(p);
  return next;
}

// ---------- Style ops ----------

export function reinforceStyle(style: ExplanationStyle, delta = 1) {
  mutateProfile((p) => {
    p.style.weights[style] = (p.style.weights[style] ?? 1) + delta;
    p.style.lastUpdatedAt = Date.now();
  });
}

export function setPreferredLength(length: StylePreferences["preferredLength"]) {
  mutateProfile((p) => {
    p.style.preferredLength = length;
    p.style.lastUpdatedAt = Date.now();
  });
}

export function topStyles(k = 3): ExplanationStyle[] {
  const w = loadProfile().style.weights;
  return (Object.keys(w) as ExplanationStyle[])
    .sort((a, b) => (w[b] ?? 0) - (w[a] ?? 0))
    .slice(0, k);
}

// ---------- Reset (used by privacy controls) ----------
export function resetProfile() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}
