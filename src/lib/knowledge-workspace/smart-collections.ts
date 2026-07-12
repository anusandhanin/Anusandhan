/**
 * Knowledge Workspace — smart collections.
 *
 * Collections are computed views over the user's notes + KG signals. A
 * collection is a predicate + label; membership is derived, never stored.
 * Custom collections are user-defined tag/predicate combos persisted in
 * `localStorage`.
 */

import {
  publishKnowledgeEvent,
  KNOWLEDGE_EVENTS,
} from "./knowledge-events";

export const BUILTIN_COLLECTIONS = [
  "weak-topics",
  "strong-topics",
  "current-subject",
  "recently-studied",
  "needs-revision",
  "exam-important",
  "frequently-opened",
  "ai-generated",
  "reader-highlights",
] as const;

export type BuiltinCollectionId = (typeof BUILTIN_COLLECTIONS)[number];
export type CollectionId = BuiltinCollectionId | `custom:${string}`;

/** Minimal projection of a note used by collection predicates. */
export type CollectionNote = {
  id: string;
  title: string;
  tags: string[];
  origin?: "manual" | "ai" | "reader-selection";
  pinned?: boolean;
  updated_at: string;
  last_opened_at?: string;
  open_count?: number;
  mastery?: number;             // 0..1 – derived from KG
  needs_revision?: boolean;
  is_exam_important?: boolean;
  subject_id?: string;
};

export type CollectionPredicate = (n: CollectionNote, ctx: CollectionContext) => boolean;

export type CollectionContext = {
  now: number;                  // Date.now()
  current_subject_id?: string;
  recent_window_hours?: number; // default 72h
};

export type Collection = {
  id: CollectionId;
  label: string;
  description: string;
  predicate: CollectionPredicate;
  builtin: boolean;
};

const RECENT_WINDOW_HOURS_DEFAULT = 72;

export const BUILTIN_COLLECTION_MAP: Record<BuiltinCollectionId, Collection> = {
  "weak-topics": {
    id: "weak-topics",
    label: "Weak Topics",
    description: "Notes for concepts with mastery below 40%.",
    builtin: true,
    predicate: (n) => typeof n.mastery === "number" && n.mastery < 0.4,
  },
  "strong-topics": {
    id: "strong-topics",
    label: "Strong Topics",
    description: "Notes for concepts with mastery above 80%.",
    builtin: true,
    predicate: (n) => typeof n.mastery === "number" && n.mastery >= 0.8,
  },
  "current-subject": {
    id: "current-subject",
    label: "Current Subject",
    description: "Notes tied to the currently active subject.",
    builtin: true,
    predicate: (n, ctx) => !!ctx.current_subject_id && n.subject_id === ctx.current_subject_id,
  },
  "recently-studied": {
    id: "recently-studied",
    label: "Recently Studied",
    description: "Notes opened in the last few days.",
    builtin: true,
    predicate: (n, ctx) => {
      const winH = ctx.recent_window_hours ?? RECENT_WINDOW_HOURS_DEFAULT;
      const t = n.last_opened_at ? Date.parse(n.last_opened_at) : 0;
      return !!t && ctx.now - t <= winH * 3_600_000;
    },
  },
  "needs-revision": {
    id: "needs-revision",
    label: "Needs Revision",
    description: "Notes flagged for spaced revision.",
    builtin: true,
    predicate: (n) => !!n.needs_revision,
  },
  "exam-important": {
    id: "exam-important",
    label: "Exam Important",
    description: "Notes for high-yield exam concepts.",
    builtin: true,
    predicate: (n) => !!n.is_exam_important,
  },
  "frequently-opened": {
    id: "frequently-opened",
    label: "Frequently Opened",
    description: "Notes opened 5+ times.",
    builtin: true,
    predicate: (n) => (n.open_count ?? 0) >= 5,
  },
  "ai-generated": {
    id: "ai-generated",
    label: "Auto-Generated",
    description: "Notes drafted by Raman.",
    builtin: true,
    predicate: (n) => n.origin === "ai",
  },
  "reader-highlights": {
    id: "reader-highlights",
    label: "Reader Highlights",
    description: "Notes captured from Reader selections.",
    builtin: true,
    predicate: (n) => n.origin === "reader-selection",
  },
};

export type CustomCollectionSpec = {
  id: `custom:${string}`;
  label: string;
  description?: string;
  tags_any?: string[];
  tags_all?: string[];
  pinned_only?: boolean;
};

const CUSTOM_KEY = (uid: string) => `anusandhan.kw.collections.${uid}`;

function readCustom(uid: string): CustomCollectionSpec[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY(uid));
    return raw ? (JSON.parse(raw) as CustomCollectionSpec[]) : [];
  } catch { return []; }
}

function writeCustom(uid: string, specs: CustomCollectionSpec[]): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(CUSTOM_KEY(uid), JSON.stringify(specs)); }
  catch { /* quota */ }
}

export function specToCollection(spec: CustomCollectionSpec): Collection {
  return {
    id: spec.id,
    label: spec.label,
    description: spec.description ?? "",
    builtin: false,
    predicate: (n) => {
      if (spec.pinned_only && !n.pinned) return false;
      if (spec.tags_all && !spec.tags_all.every(t => n.tags.includes(t))) return false;
      if (spec.tags_any && !spec.tags_any.some(t => n.tags.includes(t))) return false;
      return true;
    },
  };
}

export function listCollections(userId: string): Collection[] {
  const builtin = Object.values(BUILTIN_COLLECTION_MAP);
  const custom = readCustom(userId).map(specToCollection);
  return [...builtin, ...custom];
}

export function computeCollectionMembership(
  userId: string,
  notes: CollectionNote[],
  ctx: Partial<CollectionContext> = {},
): Record<CollectionId, string[]> {
  const fullCtx: CollectionContext = { now: Date.now(), ...ctx };
  const collections = listCollections(userId);
  const out: Record<string, string[]> = {};
  for (const c of collections) {
    out[c.id] = notes.filter(n => c.predicate(n, fullCtx)).map(n => n.id);
  }
  return out as Record<CollectionId, string[]>;
}

export function saveCustomCollection(userId: string, spec: CustomCollectionSpec): void {
  const all = readCustom(userId).filter(s => s.id !== spec.id);
  all.push(spec);
  writeCustom(userId, all);
  publishKnowledgeEvent({
    user_id: userId,
    name: KNOWLEDGE_EVENTS.CollectionUpdated,
    payload: { collection_id: spec.id, action: "upsert" },
  });
}

export function deleteCustomCollection(userId: string, id: `custom:${string}`): void {
  const all = readCustom(userId).filter(s => s.id !== id);
  writeCustom(userId, all);
  publishKnowledgeEvent({
    user_id: userId,
    name: KNOWLEDGE_EVENTS.CollectionUpdated,
    payload: { collection_id: id, action: "delete" },
  });
}
