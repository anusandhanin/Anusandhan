// Ask Raman — Learning Artifacts store (localStorage per thread).
// Each artifact is a lightweight record of a generated resource (notes,
// flashcards, quiz, mind map, infographic, study plan) tied to the thread
// and the assistant message it was derived from. All CRUD is synchronous
// and safe on the server (guards `window`).

export type ArtifactKind =
  | "notes"
  | "flashcards"
  | "quiz"
  | "mindmap"
  | "infographic"
  | "plan"
  | "bookmark";

export type Artifact = {
  id: string;
  threadId: string;
  messageId: string;
  kind: ArtifactKind;
  title: string;
  content: string; // markdown / JSON-as-string, depends on kind
  createdAt: number;
  updatedAt: number;
  subject?: string;
  chapter?: string;
  reaction?: "up" | "down";
};

const KEY = "anusandhan.raman.artifacts.v1";

type Store = Record<string, Artifact[]>;

function readStore(): Store {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    return {};
  }
}

function writeStore(store: Store) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* quota — ignore silently */
  }
}

export function listArtifacts(threadId: string): Artifact[] {
  const store = readStore();
  const list = store[threadId] ?? [];
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function findArtifact(
  threadId: string,
  messageId: string,
  kind: ArtifactKind,
): Artifact | null {
  const list = readStore()[threadId] ?? [];
  return list.find((a) => a.messageId === messageId && a.kind === kind) ?? null;
}

export function saveArtifact(a: Artifact) {
  const store = readStore();
  const list = store[a.threadId] ?? [];
  const i = list.findIndex((x) => x.id === a.id);
  if (i >= 0) list[i] = { ...a, updatedAt: Date.now() };
  else list.unshift(a);
  store[a.threadId] = list;
  writeStore(store);
}

export function updateArtifact(id: string, patch: Partial<Artifact>) {
  const store = readStore();
  for (const threadId of Object.keys(store)) {
    const list = store[threadId];
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) {
      list[i] = { ...list[i], ...patch, updatedAt: Date.now() };
      writeStore(store);
      return list[i];
    }
  }
  return null;
}

export function deleteArtifact(id: string) {
  const store = readStore();
  for (const threadId of Object.keys(store)) {
    const before = store[threadId];
    const after = before.filter((x) => x.id !== id);
    if (after.length !== before.length) {
      store[threadId] = after;
      writeStore(store);
      return;
    }
  }
}

export const KIND_META: Record<ArtifactKind, { label: string; icon: string; tone: string; ink: string }> = {
  notes:       { label: "Notes",        icon: "📝", tone: "bg-amber-50 dark:bg-amber-500/10",     ink: "text-amber-700" },
  flashcards:  { label: "Flashcards",   icon: "🃏", tone: "bg-sky-50 dark:bg-sky-500/10",         ink: "text-sky-700" },
  quiz:        { label: "Quiz",         icon: "❓", tone: "bg-rose-50 dark:bg-rose-500/10",       ink: "text-rose-700" },
  mindmap:     { label: "Mind Map",     icon: "🧠", tone: "bg-teal-50 dark:bg-teal-500/10",       ink: "text-teal-700" },
  infographic: { label: "Infographic",  icon: "📊", tone: "bg-indigo-50 dark:bg-indigo-500/10",   ink: "text-indigo-700" },
  plan:        { label: "Study Plan",   icon: "📅", tone: "bg-emerald-50 dark:bg-emerald-500/10", ink: "text-emerald-700" },
  bookmark:    { label: "Bookmark",     icon: "⭐", tone: "bg-slate-50 dark:bg-slate-500/10",     ink: "text-slate-700" },
};
