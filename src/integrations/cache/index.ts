/**
 * Distributed cache integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface CacheProvider {
  id: string;
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlMs?: number): Promise<void>;
  del(key: string): Promise<void>;
}

export const cacheNotImplemented = () => {
  throw new Error("Distributed cache integration not implemented yet");
};
