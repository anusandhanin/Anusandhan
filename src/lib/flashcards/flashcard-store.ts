/**
 * Flashcards — canonical types + offline-first store.
 *
 * Cards persist to `localStorage` today; a DB adapter can slot behind
 * `FlashcardStore` without changing callers. Pure data — no React, no
 * editor coupling.
 */

import { publishFlashcardEvent, FLASHCARD_EVENTS } from "./flashcard-events";

export const CARD_TYPES = [
  "basic",           // Q/A
  "definition",
  "formula",
  "image",
  "diagram",
  "code",
  "mcq",
  "true-false",
  "cloze",
  "fill-blanks",
  "timeline",
  "comparison",
] as const;

export type CardType = (typeof CARD_TYPES)[number];

export type CardOrigin = "manual" | "ai" | "reader-selection" | "import";

export type CardSourceRef = {
  document_id?: string;
  chapter_id?: string;
  topic?: string;
  paragraph_index?: number;
  note_id?: string;
  pyq_id?: string;
  mock_id?: string;
  concept_id?: string;
  quote?: string;
  captured_at: string;
};

export type MCQOption = { id: string; text: string; correct: boolean };

/** Type-specific payload. Kept as a discriminated union so the editor can
 *  render the right surface without a generic bag of unknowns. */
export type CardContent =
  | { type: "basic";        question: string; answer: string; hint?: string; explanation?: string }
  | { type: "definition";   term: string; definition: string; example?: string }
  | { type: "formula";      name: string; latex: string; variables?: string; use_case?: string }
  | { type: "image";        prompt: string; image_url: string; answer: string }
  | { type: "diagram";      prompt: string; diagram_url: string; labels: string[] }
  | { type: "code";         prompt: string; language: string; code: string; expected_output?: string }
  | { type: "mcq";          question: string; options: MCQOption[]; explanation?: string }
  | { type: "true-false";   statement: string; correct: boolean; explanation?: string }
  | { type: "cloze";        text: string; blanks: string[]; hint?: string }
  | { type: "fill-blanks";  prompt: string; answers: string[] }
  | { type: "timeline";     prompt: string; events: Array<{ when: string; label: string }> }
  | { type: "comparison";   prompt: string; left: string; right: string; differences: string[] };

export type ReviewState = {
  ease: number;              // 1.3 .. 3.0 (SM-2)
  interval_days: number;     // last successful interval
  repetition: number;        // consecutive correct
  last_reviewed_at?: string; // ISO
  due_at: string;            // ISO
  lapses: number;
  streak: number;
  mastered: boolean;
};

export type Flashcard = {
  id: string;
  user_id: string;
  deck_id?: string;
  content: CardContent;
  origin: CardOrigin;
  sources: CardSourceRef[];
  tags: string[];
  pinned: boolean;
  archived: boolean;
  priority?: "low" | "normal" | "high";
  concept_ids: string[];
  subject_id?: string;
  chapter_id?: string;
  topic?: string;
  review: ReviewState;
  created_at: string;
  updated_at: string;
  version: number;
};

const KEY = (uid: string) => `anusandhan.flashcards.${uid}`;

function readAll(uid: string): Record<string, Flashcard> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY(uid));
    return raw ? (JSON.parse(raw) as Record<string, Flashcard>) : {};
  } catch { return {}; }
}

function writeAll(uid: string, all: Record<string, Flashcard>): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY(uid), JSON.stringify(all)); }
  catch { /* quota */ }
}

function genId(): string {
  return `card_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function defaultReviewState(now = new Date()): ReviewState {
  return {
    ease: 2.5,
    interval_days: 0,
    repetition: 0,
    due_at: now.toISOString(),
    lapses: 0,
    streak: 0,
    mastered: false,
  };
}

export type CreateCardInput = {
  user_id: string;
  content: CardContent;
  origin?: CardOrigin;
  sources?: CardSourceRef[];
  tags?: string[];
  concept_ids?: string[];
  deck_id?: string;
  subject_id?: string;
  chapter_id?: string;
  topic?: string;
  correlation_id?: string;
};

export class FlashcardStore {
  constructor(private userId: string) {}

  list(opts: { include_archived?: boolean } = {}): Flashcard[] {
    return Object.values(readAll(this.userId))
      .filter(c => opts.include_archived ? true : !c.archived)
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
        || b.updated_at.localeCompare(a.updated_at));
  }

  get(id: string): Flashcard | null { return readAll(this.userId)[id] ?? null; }

  create(input: CreateCardInput): Flashcard {
    const now = new Date().toISOString();
    const card: Flashcard = {
      id: genId(),
      user_id: input.user_id,
      deck_id: input.deck_id,
      content: input.content,
      origin: input.origin ?? "manual",
      sources: input.sources ?? [],
      tags: input.tags ?? [],
      pinned: false,
      archived: false,
      concept_ids: input.concept_ids ?? [],
      subject_id: input.subject_id,
      chapter_id: input.chapter_id,
      topic: input.topic,
      review: defaultReviewState(),
      created_at: now,
      updated_at: now,
      version: 1,
    };
    const all = readAll(this.userId);
    all[card.id] = card;
    writeAll(this.userId, all);
    publishFlashcardEvent({
      user_id: input.user_id,
      name: FLASHCARD_EVENTS.Created,
      correlation_id: input.correlation_id,
      payload: { card_id: card.id, card_type: card.content.type, origin: card.origin, concept_ids: card.concept_ids },
    });
    return card;
  }

  update(id: string, patch: Partial<Omit<Flashcard, "id" | "user_id" | "created_at" | "version">>, opts: { correlation_id?: string } = {}): Flashcard | null {
    const all = readAll(this.userId);
    const prev = all[id];
    if (!prev) return null;
    const next: Flashcard = {
      ...prev,
      ...patch,
      id: prev.id,
      user_id: prev.user_id,
      created_at: prev.created_at,
      updated_at: new Date().toISOString(),
      version: prev.version + 1,
    };
    all[id] = next;
    writeAll(this.userId, all);
    publishFlashcardEvent({
      user_id: prev.user_id,
      name: FLASHCARD_EVENTS.Updated,
      correlation_id: opts.correlation_id,
      payload: { card_id: id, card_type: next.content.type },
    });
    return next;
  }

  archive(id: string, opts: { correlation_id?: string } = {}): Flashcard | null {
    const c = this.update(id, { archived: true });
    if (c) publishFlashcardEvent({
      user_id: c.user_id,
      name: FLASHCARD_EVENTS.Archived,
      correlation_id: opts.correlation_id,
      payload: { card_id: id },
    });
    return c;
  }

  duplicate(id: string): Flashcard | null {
    const src = this.get(id);
    if (!src) return null;
    return this.create({
      user_id: src.user_id,
      content: src.content,
      origin: "manual",
      sources: src.sources,
      tags: src.tags,
      concept_ids: src.concept_ids,
      deck_id: src.deck_id,
      subject_id: src.subject_id,
      chapter_id: src.chapter_id,
      topic: src.topic,
    });
  }

  /** Merge two cards' tags/concept refs into the target; archives the source. */
  merge(targetId: string, sourceId: string): Flashcard | null {
    const target = this.get(targetId);
    const source = this.get(sourceId);
    if (!target || !source) return null;
    const tags = Array.from(new Set([...target.tags, ...source.tags]));
    const concept_ids = Array.from(new Set([...target.concept_ids, ...source.concept_ids]));
    const sources = [...target.sources, ...source.sources];
    const merged = this.update(targetId, { tags, concept_ids, sources });
    this.archive(sourceId);
    return merged;
  }

  /** Split a cloze card into per-blank cards. Returns the created cards. */
  split(id: string): Flashcard[] {
    const src = this.get(id);
    if (!src || src.content.type !== "cloze") return [];
    const created: Flashcard[] = [];
    src.content.blanks.forEach((blank, i) => {
      const c = this.create({
        user_id: src.user_id,
        content: {
          type: "basic",
          question: src.content.type === "cloze"
            ? src.content.text.replace(/\{\{c\d+::([^}]+)\}\}/g, (_, m, off) => off === i ? "____" : m)
            : "",
          answer: blank,
          hint: src.content.type === "cloze" ? src.content.hint : undefined,
        },
        origin: src.origin,
        sources: src.sources,
        tags: src.tags,
        concept_ids: src.concept_ids,
        deck_id: src.deck_id,
        subject_id: src.subject_id,
        chapter_id: src.chapter_id,
        topic: src.topic,
      });
      created.push(c);
    });
    this.archive(id);
    return created;
  }

  bulkInsert(cards: Flashcard[]): void {
    const all = readAll(this.userId);
    for (const c of cards) all[c.id] = c;
    writeAll(this.userId, all);
  }
}
