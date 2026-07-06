// Universal Learning Context — the shared "language" that every Anusandhan
// module (Raman, Notes, Quiz, Flashcards, Mind Map, Mock Test, Revision, …)
// uses to hand off a learning session without the student ever repeating
// themselves.
//
// This module deliberately has ZERO framework coupling so it can be reused
// from any studio, hook, or future backend sync layer. Storage today is
// `sessionStorage` (survives refresh, scoped per-tab); it can be swapped
// for a Supabase-backed store later without changing the public API.
import * as React from "react";

export type LearningSource =
  | "raman"
  | "notes"
  | "quiz"
  | "flashcards"
  | "mindmap"
  | "mock-test"
  | "revision";

export type LearningRecommendation =
  | "notes"
  | "quiz"
  | "flashcards"
  | "mindmap"
  | "mock-test"
  | "revision";

export type Difficulty = "easy" | "medium" | "hard";

export interface UploadedResource {
  id: string;
  name: string;
  url?: string;
  mimeType?: string;
  size?: number;
}

export interface LearningContext {
  id: string;
  source: LearningSource;
  topic: string;
  subject?: string;
  exam?: string;
  classLevel?: string;
  difficulty?: Difficulty;
  language?: string;
  conversationSummary?: string;
  uploadedResources?: UploadedResource[];
  recommendation?: LearningRecommendation;
  metadata?: {
    estimatedStudyTime?: number;
    confidence?: number;
    weakTopics?: string[];
    tags?: string[];
    [key: string]: unknown;
  };
  // Lifecycle
  status?: "created" | "active" | "consumed" | "updated" | "archived";
  createdAt: number;
  updatedAt: number;
  // Modules can enrich this context as the student moves through the journey.
  enrichments?: Partial<Record<LearningSource, Record<string, unknown>>>;
}

// ---------- storage ----------

const STORAGE_KEY = "anusandhan.learning-contexts.v1";
const ACTIVE_KEY = "anusandhan.learning-contexts.active";
const EVENT = "anusandhan:learning-context-change";

type Store = Record<string, LearningContext>;

function isBrowser() {
  return typeof window !== "undefined" && typeof sessionStorage !== "undefined";
}

function readStore(): Store {
  if (!isBrowser()) return {};
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    return {};
  }
}

function writeStore(store: Store) {
  if (!isBrowser()) return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    /* noop */
  }
}

function newId() {
  return `lc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- public API ----------

export function createLearningContext(
  input: Omit<LearningContext, "id" | "createdAt" | "updatedAt" | "status"> & {
    id?: string;
    status?: LearningContext["status"];
  }
): LearningContext {
  const now = Date.now();
  const ctx: LearningContext = {
    id: input.id ?? newId(),
    status: input.status ?? "created",
    createdAt: now,
    updatedAt: now,
    ...input,
  };
  const store = readStore();
  store[ctx.id] = ctx;
  writeStore(store);
  setActiveContextId(ctx.id);
  return ctx;
}

export function getLearningContext(id: string): LearningContext | undefined {
  return readStore()[id];
}

export function updateLearningContext(
  id: string,
  patch: Partial<LearningContext>
): LearningContext | undefined {
  const store = readStore();
  const existing = store[id];
  if (!existing) return undefined;
  const next: LearningContext = {
    ...existing,
    ...patch,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: Date.now(),
    status: patch.status ?? "updated",
  };
  store[id] = next;
  writeStore(store);
  return next;
}

export function enrichLearningContext(
  id: string,
  source: LearningSource,
  data: Record<string, unknown>
): LearningContext | undefined {
  const existing = getLearningContext(id);
  if (!existing) return undefined;
  return updateLearningContext(id, {
    enrichments: {
      ...(existing.enrichments ?? {}),
      [source]: { ...(existing.enrichments?.[source] ?? {}), ...data },
    },
  });
}

export function clearLearningContext(id: string) {
  const store = readStore();
  delete store[id];
  writeStore(store);
  if (getActiveContextId() === id) setActiveContextId(null);
}

export function setActiveContextId(id: string | null) {
  if (!isBrowser()) return;
  try {
    if (id) sessionStorage.setItem(ACTIVE_KEY, id);
    else sessionStorage.removeItem(ACTIVE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch {
    /* noop */
  }
}

export function getActiveContextId(): string | null {
  if (!isBrowser()) return null;
  try {
    return sessionStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

/** Resolve a context from a URL search string (`?contextId=…`) or fall back
 *  to the active session context. */
export function resolveContextFromSearch(
  search: Record<string, unknown> | URLSearchParams | string | undefined
): LearningContext | undefined {
  let contextId: string | undefined;
  if (!search) {
    contextId = getActiveContextId() ?? undefined;
  } else if (typeof search === "string") {
    contextId = new URLSearchParams(search).get("contextId") ?? undefined;
  } else if (search instanceof URLSearchParams) {
    contextId = search.get("contextId") ?? undefined;
  } else {
    const v = (search as Record<string, unknown>).contextId;
    contextId = typeof v === "string" ? v : undefined;
  }
  if (!contextId) contextId = getActiveContextId() ?? undefined;
  return contextId ? getLearningContext(contextId) : undefined;
}

// ---------- React hook ----------

/** Subscribe to a specific context (or the active one when no id given).
 *  Re-renders whenever the store changes. */
export function useLearningContext(id?: string): LearningContext | undefined {
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    if (!isBrowser()) return;
    const onChange = () => setTick((t) => t + 1);
    window.addEventListener(EVENT, onChange as EventListener);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVENT, onChange as EventListener);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  return React.useMemo(() => {
    const targetId = id ?? getActiveContextId() ?? undefined;
    return targetId ? getLearningContext(targetId) : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, tick]);
}

// ---------- helpers ----------

/** Best-effort subject/difficulty detection from free text. Kept intentionally
 *  small — modules can override via explicit fields. */
export function detectSubject(text: string): string | undefined {
  const t = text.toLowerCase();
  if (/\b(photosynth|cell|mitosis|dna|enzyme|organism|biology)\b/.test(t)) return "Biology";
  if (/\b(atom|molecule|reaction|acid|base|organic|chemistry)\b/.test(t)) return "Chemistry";
  if (/\b(force|velocity|newton|gravity|circuit|physics|momentum)\b/.test(t)) return "Physics";
  if (/\b(integral|derivative|matrix|algebra|geometry|calculus|math)\b/.test(t)) return "Mathematics";
  if (/\b(history|revolution|dynasty|empire|world war)\b/.test(t)) return "History";
  if (/\b(economy|market|gdp|inflation|economics)\b/.test(t)) return "Economics";
  return undefined;
}

export function detectDifficulty(text: string): Difficulty | undefined {
  const t = text.toLowerCase();
  if (/\b(basic|beginner|intro|simple|easy|for kids)\b/.test(t)) return "easy";
  if (/\b(advanced|hard|tough|olympiad|jee advanced|iit)\b/.test(t)) return "hard";
  if (/\b(intermediate|medium|standard)\b/.test(t)) return "medium";
  return undefined;
}
