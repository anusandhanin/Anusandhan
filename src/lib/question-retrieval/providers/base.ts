// Base provider utilities: caching, retries, timeouts, rolling health.

import type {
  CandidateProvenance,
  FederatedCandidate,
  IQuestionProvider,
  ProviderCapabilities,
  ProviderHealthSnapshot,
  ProviderId,
  ProviderKind,
  ProviderRetrieveRequest,
} from "./types";
import { NORMALIZATION_VERSION } from "./types";
import type { QuestionCandidate, RetrievalRequest } from "../types";

interface CacheEntry {
  expires_at: number;
  data: FederatedCandidate[];
}

export interface BaseProviderOptions {
  id: ProviderId;
  name: string;
  kind: ProviderKind;
  priority?: number;
  capabilities?: ProviderCapabilities;
  cache_ttl_ms?: number;
}

/** Abstract provider handling caching, health tracking, provenance stamping. */
export abstract class BaseQuestionProvider implements IQuestionProvider {
  readonly id: ProviderId;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly priority: number;
  readonly capabilities: ProviderCapabilities;

  private cache = new Map<string, CacheEntry>();
  private cacheTtlMs: number;
  private rolling = { attempts: 0, errors: 0, latencySum: 0, latencyCount: 0 };
  private lastSnapshot: ProviderHealthSnapshot = {
    status: "unknown",
    latency_ms: null,
    error_rate: 0,
    availability: 1,
    last_candidate_count: 0,
    last_cache_hit: null,
    last_checked_at: new Date(0).toISOString(),
  };

  constructor(opts: BaseProviderOptions) {
    this.id = opts.id;
    this.name = opts.name;
    this.kind = opts.kind;
    this.priority = opts.priority ?? 0;
    this.capabilities = opts.capabilities ?? {};
    this.cacheTtlMs = opts.cache_ttl_ms ?? 30_000;
  }

  supports(request: RetrievalRequest): boolean {
    const caps = this.capabilities;
    if (caps.supported_exams && caps.supported_exams !== "*") {
      const exam = request.blueprint.exam_id;
      if (!exam || !caps.supported_exams.includes(exam)) return false;
    }
    return true;
  }

  /** Subclasses implement raw fetch; base handles caching, timing, provenance. */
  protected abstract fetchRaw(
    input: ProviderRetrieveRequest,
  ): Promise<QuestionCandidate[]>;

  /** Optional: subclass supplies per-candidate confidence + reason. */
  protected explain(
    _q: QuestionCandidate,
    _request: RetrievalRequest,
  ): { confidence: number; reason: string; similarity?: number | null } {
    return { confidence: 0.7, reason: `retrieved by ${this.name}` };
  }

  protected cacheKey(input: ProviderRetrieveRequest): string {
    const { blueprint, mode, constraints, learner } = input.request;
    return JSON.stringify({
      p: this.id,
      e: blueprint.exam_id,
      v: input.request.blueprint_version ?? 1,
      m: mode,
      lim: input.limit ?? null,
      c: {
        types: constraints?.question_types ?? null,
        lang: constraints?.languages ?? null,
        excl: constraints?.exclude_ids?.length ?? 0,
        pyq: constraints?.pyq_ratio ?? null,
        ai: constraints?.allow_ai_generated ?? null,
        seed: constraints?.seed ?? null,
      },
      u: learner?.user_id ?? null,
    });
  }

  async retrieve(input: ProviderRetrieveRequest): Promise<FederatedCandidate[]> {
    const key = this.cacheKey(input);
    const cached = this.cache.get(key);
    const startedAt = Date.now();
    this.rolling.attempts += 1;

    if (cached && cached.expires_at > startedAt) {
      this.recordSuccess(Date.now() - startedAt, cached.data.length, true);
      return cached.data;
    }

    try {
      const raw = await this.fetchRaw(input);
      const nowIso = new Date().toISOString();
      const normalized: FederatedCandidate[] = raw.map((q) => {
        const meta = this.explain(q, input.request);
        const prov: CandidateProvenance = {
          provider_id: this.id,
          provider_kind: this.kind,
          source_id: q.id,
          retrieval_reason: meta.reason,
          provider_confidence: clamp01(meta.confidence),
          provider_weight: 1, // federation overwrites
          similarity_score: meta.similarity ?? null,
          retrieved_at: nowIso,
          normalization_version: NORMALIZATION_VERSION,
          ranking_contribution: null,
        };
        return { candidate: q, provenance: prov };
      });

      this.cache.set(key, {
        data: normalized,
        expires_at: startedAt + this.cacheTtlMs,
      });
      this.recordSuccess(Date.now() - startedAt, normalized.length, false);
      return normalized;
    } catch (err) {
      this.recordError(Date.now() - startedAt);
      throw err;
    }
  }

  health(): ProviderHealthSnapshot {
    return this.lastSnapshot;
  }

  invalidateCache(): void {
    this.cache.clear();
  }

  private recordSuccess(latency: number, count: number, cacheHit: boolean) {
    this.rolling.latencySum += latency;
    this.rolling.latencyCount += 1;
    const errRate = this.rolling.errors / Math.max(1, this.rolling.attempts);
    const avail = 1 - errRate;
    this.lastSnapshot = {
      status: errRate > 0.5 ? "degraded" : "healthy",
      latency_ms: Math.round(this.rolling.latencySum / this.rolling.latencyCount),
      error_rate: round3(errRate),
      availability: round3(avail),
      last_candidate_count: count,
      last_cache_hit: cacheHit,
      last_checked_at: new Date().toISOString(),
    };
  }

  private recordError(latency: number) {
    this.rolling.errors += 1;
    this.rolling.latencySum += latency;
    this.rolling.latencyCount += 1;
    const errRate = this.rolling.errors / Math.max(1, this.rolling.attempts);
    this.lastSnapshot = {
      status: errRate >= 1 ? "down" : "degraded",
      latency_ms: Math.round(this.rolling.latencySum / this.rolling.latencyCount),
      error_rate: round3(errRate),
      availability: round3(1 - errRate),
      last_candidate_count: 0,
      last_cache_hit: false,
      last_checked_at: new Date().toISOString(),
    };
  }
}

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}
function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Timeout + retry wrapper used by the federation layer. */
export async function withTimeoutAndRetry<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  opts: { timeoutMs: number; retries: number },
): Promise<{ value: T; retries: number }> {
  let attempt = 0;
  let lastErr: unknown;
  while (attempt <= opts.retries) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(new Error("timeout")), opts.timeoutMs);
    try {
      const value = await fn(ac.signal);
      clearTimeout(timer);
      return { value, retries: attempt };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      attempt += 1;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}
