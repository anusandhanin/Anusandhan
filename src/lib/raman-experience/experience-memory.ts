/**
 * Experience Memory — per-user long-term preference cache.
 *
 * Additive facade on top of whatever durable memory store the platform
 * uses. In this slice we keep an in-memory map with configurable
 * persistence hooks; downstream slices swap the adapter for Supabase /
 * KV without touching consumers.
 */

export type RamanMemory = {
  user_id: string;
  language?: string;
  explanation_style?: "brief" | "standard" | "deep";
  preferred_difficulty?: "easy" | "medium" | "hard" | "expert";
  presentation_style?: "visual" | "textual" | "mixed" | "example-heavy" | "socratic";
  study_habits?: {
    preferred_hours?: number[];
    session_length_min?: number;
    workload_min?: number;
  };
  long_term_notes?: string[];
  last_topics?: string[];
  updated_at: string;
};

type MemoryAdapter = {
  load: (user_id: string) => Promise<RamanMemory | null> | RamanMemory | null;
  save: (memory: RamanMemory) => Promise<void> | void;
};

const memoryCache = new Map<string, RamanMemory>();
let adapter: MemoryAdapter | null = null;

export function configureRamanMemoryAdapter(a: MemoryAdapter | null): void { adapter = a; }

export async function loadMemory(user_id: string): Promise<RamanMemory> {
  const cached = memoryCache.get(user_id);
  if (cached) return cached;
  if (adapter) {
    const loaded = await adapter.load(user_id);
    if (loaded) { memoryCache.set(user_id, loaded); return loaded; }
  }
  const fresh: RamanMemory = { user_id, updated_at: new Date().toISOString() };
  memoryCache.set(user_id, fresh);
  return fresh;
}

export async function updateMemory(
  user_id: string, patch: Partial<Omit<RamanMemory, "user_id" | "updated_at">>,
): Promise<RamanMemory> {
  const current = await loadMemory(user_id);
  const next: RamanMemory = {
    ...current, ...patch,
    study_habits: { ...(current.study_habits ?? {}), ...(patch.study_habits ?? {}) },
    updated_at: new Date().toISOString(),
  };
  memoryCache.set(user_id, next);
  if (adapter) await adapter.save(next);
  return next;
}

export function rememberTopic(user_id: string, topic: string): void {
  const m = memoryCache.get(user_id);
  if (!m) return;
  const next = [topic, ...(m.last_topics ?? []).filter((t) => t !== topic)].slice(0, 10);
  m.last_topics = next;
  m.updated_at = new Date().toISOString();
}

export function _resetRamanMemoryForTests(): void { memoryCache.clear(); adapter = null; }
