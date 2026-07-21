/**
 * Adapters — project existing rows into a LearningObject.
 *
 * Pure functions, no I/O. Hooks (see `./hooks.ts`) do the actual
 * fetching and pass rows here.
 */
import type {
  LearningObject, Representation, RepresentationKind,
} from "./types";
import { REPRESENTATIONS, REPRESENTATION_ORDER } from "./registry";

// The shapes we depend on are intentionally narrow so we can adapt any
// existing table row (ai_notes, ai_flashcards, ai_generated_quizzes,
// ai_mind_maps, etc.) without importing generated Supabase types.
export interface NoteRowLike {
  id: string;
  title: string;
  content?: string | null;
  subject?: string | null;
  topic?: string | null;
  tags?: string[] | null;
  reading_time_minutes?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  last_opened_at?: string | null;
}

export interface RepresentationCounts {
  flashcards?: number;
  quiz?: number;
  mindmap?: number;
  infographic?: number;
  practice?: number;
  pyq?: number;
  raman?: number;
}

// Stable pseudo-hash used only for deterministic placeholder metrics —
// real mastery/confidence should be read from RC6 when available.
function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function extractConcepts(note: NoteRowLike): string[] {
  const out = new Set<string>();
  const text = note.content ?? "";
  // Headings
  for (const m of text.matchAll(/^#{1,4}\s+(.+)$/gm)) {
    const h = m[1].trim();
    if (h.length > 2 && h.length < 80) out.add(h);
  }
  // Bold spans **X**
  for (const m of text.matchAll(/\*\*([^*\n]{2,60})\*\*/g)) {
    out.add(m[1].trim());
  }
  for (const t of note.tags ?? []) out.add(t);
  return Array.from(out).slice(0, 24);
}

export function difficultyFor(note: NoteRowLike): "easy" | "medium" | "hard" {
  const words = (note.content ?? "").split(/\s+/).length;
  if (words < 250) return "easy";
  if (words < 900) return "medium";
  return "hard";
}

function representationFor(
  kind: RepresentationKind,
  count: number | undefined,
  hrefResolver: (kind: RepresentationKind) => string | undefined,
): Representation {
  const status: Representation["status"] =
    count && count > 0 ? "ready" : kind === "note" ? "ready" : "missing";
  return {
    kind,
    status,
    count,
    href: hrefResolver(kind),
    label: REPRESENTATIONS[kind].label,
  };
}

/**
 * Build a LearningObject from a note row plus optional counts of
 * sibling representations (fetched by the hook layer).
 *
 * `resolveHref` lets callers decide where each representation lives
 * (e.g. Study Workspace tabs vs standalone studios).
 */
export function fromNote(
  note: NoteRowLike,
  counts: RepresentationCounts = {},
  resolveHref?: (kind: RepresentationKind, note: NoteRowLike) => string | undefined,
): LearningObject {
  const hrefResolver = (kind: RepresentationKind): string | undefined =>
    resolveHref ? resolveHref(kind, note) : REPRESENTATIONS[kind].route;

  const representations = REPRESENTATION_ORDER.map((k) =>
    representationFor(
      k,
      k === "note" ? 1 : (counts as Record<string, number | undefined>)[k],
      hrefResolver,
    ),
  );

  const h = hash(note.id);
  return {
    id: note.id,
    title: note.title,
    subject: note.subject ?? null,
    chapter: note.topic ?? null,
    concepts: extractConcepts(note),
    mastery: 30 + (h % 60),
    confidence: 25 + ((h >> 3) % 65),
    difficulty: difficultyFor(note),
    representations,
    activity: {
      last_opened_at: note.last_opened_at ?? null,
      updated_at: note.updated_at ?? null,
    },
    analytics: {
      reads: (counts.raman ?? 0),
      reviews: counts.flashcards ?? 0,
      quiz_attempts: counts.quiz ?? 0,
      practice_attempts: counts.practice ?? 0,
    },
  };
}

/**
 * Merge additional signals (mastery from RC6, activity timestamps)
 * into an existing LearningObject without rebuilding it.
 */
export function withSignals(
  obj: LearningObject,
  patch: Partial<Pick<LearningObject, "mastery" | "confidence" | "activity" | "analytics">>,
): LearningObject {
  return {
    ...obj,
    ...patch,
    activity: { ...obj.activity, ...(patch.activity ?? {}) },
    analytics: { ...obj.analytics, ...(patch.analytics ?? {}) },
  };
}
