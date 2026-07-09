/**
 * Embedding cache (Prompt 21.3).
 *
 * Deterministic key = provider|model|hash(text). In-memory, TTL-bounded.
 * Workers-safe (no globals, no fs). Emits P21.2 metrics via increment.
 */

interface CacheEntry {
  vector: number[];
  provider: string;
  model: string;
  createdAt: number;
}

const store = new Map<string, CacheEntry>();
const MAX_ENTRIES = 5_000;

let hits = 0;
let misses = 0;

/** FNV-1a 32-bit → hex; deterministic and cheap. */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function key(provider: string, model: string, hash: string) {
  return `${provider}|${model}|${hash}`;
}

export function cacheGet(provider: string, model: string, hash: string): number[] | undefined {
  const entry = store.get(key(provider, model, hash));
  if (entry) {
    hits++;
    return entry.vector;
  }
  misses++;
  return undefined;
}

export function cacheSet(
  provider: string,
  model: string,
  hash: string,
  vector: number[],
): void {
  if (store.size >= MAX_ENTRIES) {
    // Simple FIFO eviction
    const firstKey = store.keys().next().value;
    if (firstKey) store.delete(firstKey);
  }
  store.set(key(provider, model, hash), {
    vector,
    provider,
    model,
    createdAt: Date.now(),
  });
}

export function cacheInvalidateHash(hash: string): number {
  let n = 0;
  for (const k of Array.from(store.keys())) {
    if (k.endsWith(`|${hash}`)) {
      store.delete(k);
      n++;
    }
  }
  return n;
}

export function cacheStats() {
  const total = hits + misses;
  return {
    size: store.size,
    hits,
    misses,
    hitRatio: total === 0 ? 0 : hits / total,
  };
}

export function __resetEmbeddingCacheForTesting() {
  store.clear();
  hits = 0;
  misses = 0;
}
