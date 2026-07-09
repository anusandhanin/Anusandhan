import type { AIContext } from "./context.types";

interface CacheEntry<T> { at: number; value: T; }

export class ContextCache {
  private user = new Map<string, CacheEntry<unknown>>();
  private exam = new Map<string, CacheEntry<unknown>>();
  private ctx = new Map<string, CacheEntry<AIContext>>();
  constructor(private ttlMs = 60_000) {}

  private get<T>(map: Map<string, CacheEntry<unknown>>, key: string): T | undefined {
    const entry = map.get(key);
    if (!entry) return undefined;
    if (Date.now() - entry.at > this.ttlMs) { map.delete(key); return undefined; }
    return entry.value as T;
  }
  private set<T>(map: Map<string, CacheEntry<unknown>>, key: string, value: T) {
    map.set(key, { at: Date.now(), value });
  }

  getUser<T>(userId: string, examId: string) { return this.get<T>(this.user, `${userId}|${examId}`); }
  setUser<T>(userId: string, examId: string, v: T) { this.set(this.user, `${userId}|${examId}`, v); }

  getExam<T>(examId: string) { return this.get<T>(this.exam, examId); }
  setExam<T>(examId: string, v: T) { this.set(this.exam, examId, v); }

  getContext(key: string) { return this.get<AIContext>(this.ctx as Map<string, CacheEntry<unknown>>, key); }
  setContext(key: string, v: AIContext) { this.set(this.ctx as Map<string, CacheEntry<unknown>>, key, v); }

  invalidate() { this.user.clear(); this.exam.clear(); this.ctx.clear(); }
}
