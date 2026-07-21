// Ask Raman — per-conversation memory: subject/chapter, discussed concepts,
// timeline milestones, workspace state (scroll, expanded sections).
// Pure localStorage — no server round-trip.

const KEY = "anusandhan.raman.convmem.v1";

export type TimelineKind =
  | "started" | "notes" | "flashcards" | "quiz" | "mindmap"
  | "infographic" | "plan" | "revision" | "upload" | "concept" | "summary";

export type TimelineEvent = {
  id: string;
  kind: TimelineKind;
  label: string;
  at: number;
};

export type WorkspaceState = {
  scrollTop?: number;
  activeTab?: string;
  expandedSources?: string[]; // messageIds
  expandedExplain?: string[];
  openArtifactId?: string;
};

export type ConversationMemory = {
  threadId: string;
  subject?: string;
  chapter?: string;
  concepts: string[];
  goals: string[];
  attachments: number;
  timeline: TimelineEvent[];
  workspace: WorkspaceState;
  lastSummaryAt?: number;
};

type Store = Record<string, ConversationMemory>;

function read(): Store {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(window.localStorage.getItem(KEY) || "{}") as Store; } catch { return {}; }
}
function write(s: Store) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export function getMemory(threadId: string): ConversationMemory {
  const s = read();
  return s[threadId] ?? { threadId, concepts: [], goals: [], attachments: 0, timeline: [], workspace: {} };
}

export function patchMemory(threadId: string, patch: Partial<ConversationMemory>) {
  const s = read();
  const prev = s[threadId] ?? { threadId, concepts: [], goals: [], attachments: 0, timeline: [], workspace: {} };
  s[threadId] = { ...prev, ...patch };
  write(s);
  return s[threadId];
}

export function addConcepts(threadId: string, concepts: string[]) {
  if (!concepts.length) return;
  const m = getMemory(threadId);
  const merged = Array.from(new Set([...m.concepts, ...concepts.map((c) => c.trim()).filter(Boolean)]));
  patchMemory(threadId, { concepts: merged.slice(0, 40) });
}

export function pushTimeline(threadId: string, ev: Omit<TimelineEvent, "id" | "at"> & { at?: number }) {
  const m = getMemory(threadId);
  const id = `${ev.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nextEvent: TimelineEvent = { id, at: ev.at ?? Date.now(), kind: ev.kind, label: ev.label };
  // Dedupe: same kind + label within 60s.
  const dup = m.timeline.some((t) => t.kind === ev.kind && t.label === ev.label && Math.abs(t.at - nextEvent.at) < 60_000);
  if (dup) return;
  patchMemory(threadId, { timeline: [...m.timeline.slice(-80), nextEvent] });
}

export function saveWorkspace(threadId: string, patch: Partial<WorkspaceState>) {
  const m = getMemory(threadId);
  patchMemory(threadId, { workspace: { ...m.workspace, ...patch } });
}

export function deleteMemory(threadId: string) {
  const s = read();
  delete s[threadId];
  write(s);
}
