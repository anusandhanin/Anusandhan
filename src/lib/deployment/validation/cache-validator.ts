import type { Probe } from "../types";
import { runProbes } from "./runner";

export interface CacheStatus {
  redisReachable: boolean;
  hitRatio: number;
  ttlPolicyConfigured: boolean;
  invalidationOk: boolean;
  distributedOk: boolean;
  warmed: boolean;
}

export function cacheProbes(s: CacheStatus): Probe[] {
  return [
    { id: "cache.redis", name: "Redis reachable", run: () => ({ id: "cache.redis", name: "Redis reachable", status: s.redisReachable ? "pass" : "fail", durationMs: 0 }) },
    { id: "cache.hit", name: "Hit ratio", run: () => ({ id: "cache.hit", name: "Hit ratio", status: s.hitRatio > 0.7 ? "pass" : s.hitRatio > 0.4 ? "warn" : "fail", durationMs: 0, details: { hitRatio: s.hitRatio } }) },
    { id: "cache.ttl", name: "TTL policy", run: () => ({ id: "cache.ttl", name: "TTL policy", status: s.ttlPolicyConfigured ? "pass" : "warn", durationMs: 0 }) },
    { id: "cache.invalidate", name: "Invalidation", run: () => ({ id: "cache.invalidate", name: "Invalidation", status: s.invalidationOk ? "pass" : "fail", durationMs: 0 }) },
    { id: "cache.dist", name: "Distributed", run: () => ({ id: "cache.dist", name: "Distributed", status: s.distributedOk ? "pass" : "warn", durationMs: 0 }) },
    { id: "cache.warm", name: "Warmed", run: () => ({ id: "cache.warm", name: "Warmed", status: s.warmed ? "pass" : "warn", durationMs: 0 }) },
  ];
}
export const validateCache = (s: CacheStatus) => runProbes("cache", cacheProbes(s));
