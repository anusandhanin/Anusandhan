/**
 * In-memory remote configuration cache (P22.1).
 *
 * Server functions hydrate the cache from `beta_remote_config` on demand
 * and callers read with a strongly-typed default. Values are plain JSON —
 * never store secrets here.
 */

const store = new Map<string, unknown>();

export function setRemoteConfig(key: string, value: unknown): void {
  store.set(key, value);
}

export function getRemoteConfig<T>(key: string, fallback: T): T {
  if (!store.has(key)) return fallback;
  return store.get(key) as T;
}

export function hydrateRemoteConfig(entries: Array<{ key: string; value: unknown }>): void {
  store.clear();
  for (const e of entries) store.set(e.key, e.value);
}

export function listRemoteConfig(): Array<{ key: string; value: unknown }> {
  return [...store.entries()].map(([key, value]) => ({ key, value }));
}

export function __resetRemoteConfigForTesting(): void {
  store.clear();
}
