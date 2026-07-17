/**
 * RC8 — Cross-feature memory bridge.
 *
 * Subscribes to the RC6 cross-feature bus and translates events into
 * three additive side-effects:
 *   1. Continuity — update the "where was I?" snapshot.
 *   2. Learning memory — a lightweight recency map so Raman & Home can
 *      answer "what did I just do?" without loading every subsystem.
 *   3. Recommendation-cache invalidation — signal Home/Classroom that
 *      the ranked list changed.
 *
 * The bridge is registered once on app boot from AppShell. Feature code
 * keeps emitting via `emitCrossFeature`; no feature needs to know about
 * orchestration.
 */
import { onCrossFeature, type CrossFeatureEvent, type CrossFeatureEventName } from "@/lib/rc6/cross-feature";
import { recordContinuity, type ContinuityEntry } from "@/lib/rc7/continuity";

type MemoryEntry = { kind: string; ref?: string; at: string };
const RECENT_MEMORY = new Map<string, MemoryEntry[]>(); // userId -> ring
const RECENT_MAX = 20;

const invalidationListeners = new Set<(userId: string) => void>();

export function onRecommendationInvalidated(fn: (userId: string) => void): () => void {
  invalidationListeners.add(fn);
  return () => invalidationListeners.delete(fn);
}

function invalidate(userId: string): void {
  invalidationListeners.forEach((fn) => { try { fn(userId); } catch { /* isolate */ } });
}

function remember(userId: string, entry: MemoryEntry): void {
  const list = RECENT_MEMORY.get(userId) ?? [];
  list.unshift(entry);
  if (list.length > RECENT_MAX) list.length = RECENT_MAX;
  RECENT_MEMORY.set(userId, list);
}

export function recentMemory(userId: string): ReadonlyArray<MemoryEntry> {
  return RECENT_MEMORY.get(userId) ?? [];
}

/** Handlers keyed by event name. Additive — new events can be handled
 *  without touching the register function. */
const HANDLERS: Partial<Record<CrossFeatureEventName, (e: CrossFeatureEvent) => void>> = {
  "reader.highlight_saved": (e) => {
    const p = e.payload as { chapterId?: string; chapterTitle?: string; href?: string; progress?: number };
    if (p?.chapterId && p.chapterTitle && p.href) {
      const entry: ContinuityEntry = {
        kind: "chapter", id: p.chapterId, title: p.chapterTitle,
        href: p.href, updatedAt: e.at, progress: p.progress,
      };
      recordContinuity(e.userId, entry);
    }
    remember(e.userId, { kind: "reader", ref: p?.chapterId, at: e.at });
  },
  "note.created":   (e) => remember(e.userId, { kind: "note", at: e.at }),
  "note.updated":   (e) => remember(e.userId, { kind: "note", at: e.at }),
  "quiz.completed": (e) => remember(e.userId, { kind: "quiz", at: e.at }),
  "flashcard.reviewed": (e) => remember(e.userId, { kind: "flashcard", at: e.at }),
  "mock.mistake_logged": (e) => remember(e.userId, { kind: "mock", at: e.at }),
  "pyq.attempted":  (e) => remember(e.userId, { kind: "pyq", at: e.at }),
  "revision.completed": (e) => remember(e.userId, { kind: "revision", at: e.at }),
  "planner.completed":  (e) => remember(e.userId, { kind: "planner", at: e.at }),
  "raman.conversation_ended": (e) => {
    const p = e.payload as { conversationId?: string; title?: string; href?: string };
    if (p?.conversationId && p.title && p.href) {
      recordContinuity(e.userId, {
        kind: "conversation", id: p.conversationId, title: p.title,
        href: p.href, updatedAt: e.at,
      });
    }
    remember(e.userId, { kind: "raman", ref: p?.conversationId, at: e.at });
  },
};

let installed = false;
const unsubs: Array<() => void> = [];

/** Idempotent. Safe to call from AppShell effect. */
export function installContextBroadcast(): void {
  if (installed) return;
  installed = true;
  (Object.keys(HANDLERS) as CrossFeatureEventName[]).forEach((name) => {
    const handler = HANDLERS[name]!;
    unsubs.push(onCrossFeature(name, (e) => {
      handler(e);
      invalidate(e.userId);
    }));
  });
}

export function _uninstallContextBroadcastForTests(): void {
  unsubs.splice(0).forEach((u) => u());
  RECENT_MEMORY.clear();
  invalidationListeners.clear();
  installed = false;
}
