/**
 * Flashcards V5 — upcoming card preload + explanation cache.
 *
 * A lightweight in-memory LRU keyed by card id. Consumers call
 * `primeUpcoming(queue, index)` right after a card is rated so the
 * next two cards' Raman explanations start streaming in the background.
 * `readCachedExplanation(id)` returns instantly on cache hits, avoiding
 * the perception of a network round-trip during rating.
 */

type Loader = (cardId: string) => Promise<string>;

const cache = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();
const MAX = 32;

function set(id: string, value: string): void {
  if (cache.has(id)) cache.delete(id);
  cache.set(id, value);
  while (cache.size > MAX) {
    const first = cache.keys().next().value;
    if (first === undefined) break;
    cache.delete(first);
  }
}

export function readCachedExplanation(id: string): string | null {
  return cache.get(id) ?? null;
}

export async function loadExplanation(id: string, loader: Loader): Promise<string> {
  const hit = cache.get(id);
  if (hit) return hit;
  const flying = inflight.get(id);
  if (flying) return flying;
  const p = loader(id)
    .then((v) => {
      set(id, v);
      inflight.delete(id);
      return v;
    })
    .catch((err) => {
      inflight.delete(id);
      throw err;
    });
  inflight.set(id, p);
  return p;
}

/** Warm the next two cards' explanations. Errors are swallowed. */
export function primeUpcoming(
  ids: string[],
  currentIndex: number,
  loader: Loader,
  lookahead = 2,
): void {
  for (let i = 1; i <= lookahead; i++) {
    const id = ids[currentIndex + i];
    if (!id) break;
    if (cache.has(id) || inflight.has(id)) continue;
    // Fire-and-forget; do not await.
    void loadExplanation(id, loader).catch(() => {
      /* silent — best-effort warm */
    });
  }
}

/** Test/dev helper to clear the cache between sessions. */
export function _resetExplanationCache(): void {
  cache.clear();
  inflight.clear();
}
