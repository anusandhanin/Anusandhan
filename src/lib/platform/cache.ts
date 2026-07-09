/**
 * Cache primitives — memory + distributed interface.
 * TTL + LRU eviction, tag-based invalidation, warming hooks.
 */
export interface CacheProvider {
  name: string;
  get<T = unknown>(key: string): Promise<T | undefined>;
  set<T = unknown>(key: string, value: T, ttl_ms?: number): Promise<void>;
  delete(key: string): Promise<void>;
  invalidateTag(tag: string): Promise<void>;
  size(): Promise<number>;
  clear(): Promise<void>;
}

type Entry = { value: unknown; expires_at: number; tags: string[]; lastUsed: number };

export class MemoryCache implements CacheProvider {
  readonly name = "memory";
  private store = new Map<string, Entry>();
  constructor(private maxEntries = 1000, private defaultTtlMs = 60_000) {}

  async get<T>(key: string): Promise<T | undefined> {
    const e = this.store.get(key);
    if (!e) return undefined;
    if (e.expires_at <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    e.lastUsed = Date.now();
    return e.value as T;
  }
  async set<T>(key: string, value: T, ttl_ms?: number, tags: string[] = []) {
    if (this.store.size >= this.maxEntries) this.evict();
    this.store.set(key, {
      value,
      expires_at: Date.now() + (ttl_ms ?? this.defaultTtlMs),
      tags,
      lastUsed: Date.now(),
    });
  }
  async delete(key: string) {
    this.store.delete(key);
  }
  async invalidateTag(tag: string) {
    for (const [k, e] of this.store) if (e.tags.includes(tag)) this.store.delete(k);
  }
  async size() {
    return this.store.size;
  }
  async clear() {
    this.store.clear();
  }
  private evict() {
    let oldestKey: string | undefined;
    let oldest = Infinity;
    for (const [k, e] of this.store) {
      if (e.lastUsed < oldest) {
        oldest = e.lastUsed;
        oldestKey = k;
      }
    }
    if (oldestKey) this.store.delete(oldestKey);
  }
}

const providers = new Map<string, CacheProvider>();
providers.set("memory", new MemoryCache());

export function registerCache(provider: CacheProvider, asDefault = false) {
  providers.set(provider.name, provider);
  if (asDefault) providers.set("default", provider);
}
export function getCache(name = "default"): CacheProvider {
  return providers.get(name) ?? providers.get("memory")!;
}

export async function warmCache(
  cache: CacheProvider,
  entries: Array<{ key: string; value: unknown; ttl_ms?: number }>,
) {
  for (const e of entries) await cache.set(e.key, e.value, e.ttl_ms);
}
