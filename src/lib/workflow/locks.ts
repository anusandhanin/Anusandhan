import type { LockManager } from "./contracts";
import type { Lock } from "./types";
import { DEFAULT_LOCK_TTL_MS } from "./constants";

class InMemoryLockManager implements LockManager {
  private locks = new Map<string, Lock>();

  async acquire(key: string, owner: string, ttl_ms = DEFAULT_LOCK_TTL_MS) {
    const now = Date.now();
    const existing = this.locks.get(key);
    if (existing && Date.parse(existing.expires_at) > now && existing.owner !== owner) {
      return null;
    }
    const lock: Lock = {
      key,
      owner,
      acquired_at: new Date(now).toISOString(),
      expires_at: new Date(now + ttl_ms).toISOString(),
    };
    this.locks.set(key, lock);
    return lock;
  }

  async release(key: string, owner: string) {
    const l = this.locks.get(key);
    if (l && l.owner === owner) this.locks.delete(key);
  }

  async isLocked(key: string) {
    const l = this.locks.get(key);
    return !!l && Date.parse(l.expires_at) > Date.now();
  }
}

export const lockManager: LockManager = new InMemoryLockManager();
export { InMemoryLockManager };
