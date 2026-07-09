// Candidate Federation Layer — parallel provider execution, normalization,
// provenance stamping, weighting, deduplication, health tracking.

import { withTimeoutAndRetry } from "./base";
import type {
  FederatedCandidate,
  FederationConfig,
  FederationResult,
  IQuestionProvider,
  ProviderExecutionReport,
  ProviderId,
} from "./types";
import type { RetrievalRequest } from "../types";

const DEFAULT_WEIGHTS: Record<string, number> = {
  question_bank: 1.0,
  pyq: 1.3,
  ai_generated: 0.9,
  knowledge_graph: 0.8,
  embedding: 0.7,
};

export function resolveProviderWeight(
  providerId: ProviderId,
  examId: string | null | undefined,
  config: FederationConfig,
): number {
  const cfg = config.weights[providerId];
  if (cfg) {
    if (examId && cfg.by_exam && examId in cfg.by_exam) return cfg.by_exam[examId];
    return cfg.default;
  }
  return DEFAULT_WEIGHTS[providerId] ?? 1;
}

export interface FederationOptions extends Partial<FederationConfig> {}

/**
 * Runs every eligible provider in parallel, tolerating per-provider failures,
 * stamps effective weights + provenance, and dedupes by candidate id.
 */
export async function federateCandidates(
  providers: IQuestionProvider[],
  request: RetrievalRequest,
  options: FederationOptions = {},
): Promise<FederationResult> {
  const config: FederationConfig = {
    weights: options.weights ?? {},
    per_provider_timeout_ms: options.per_provider_timeout_ms ?? 4000,
    per_provider_retries: options.per_provider_retries ?? 1,
    overall_timeout_ms: options.overall_timeout_ms ?? 8000,
    cache_ttl_ms: options.cache_ttl_ms,
    min_providers_required: options.min_providers_required ?? 1,
  };

  const eligible = providers
    .filter((p) => {
      try {
        return p.supports(request);
      } catch {
        return false;
      }
    })
    .sort((a, b) => b.priority - a.priority);

  const t0 = Date.now();
  const reports: ProviderExecutionReport[] = [];

  const overallAbort = new AbortController();
  const overallTimer = setTimeout(
    () => overallAbort.abort(new Error("federation-timeout")),
    config.overall_timeout_ms,
  );

  const settled = await Promise.allSettled(
    eligible.map(async (provider) => {
      const start = Date.now();
      let retries = 0;
      try {
        const { value, retries: r } = await withTimeoutAndRetry(
          (signal) =>
            provider.retrieve({
              request,
              signal,
            }),
          {
            timeoutMs: config.per_provider_timeout_ms!,
            retries: config.per_provider_retries!,
          },
        );
        retries = r;
        const latency = Date.now() - start;
        const health = provider.health();
        reports.push({
          provider_id: provider.id,
          name: provider.name,
          status: value.length ? "ok" : "empty",
          latency_ms: latency,
          retries,
          candidate_count: value.length,
          cache_hit: health.last_cache_hit ?? false,
        });
        return { provider, value };
      } catch (err) {
        const latency = Date.now() - start;
        const message = err instanceof Error ? err.message : String(err);
        reports.push({
          provider_id: provider.id,
          name: provider.name,
          status: message === "timeout" ? "timeout" : "error",
          latency_ms: latency,
          retries,
          candidate_count: 0,
          cache_hit: false,
          error: message,
        });
        return null;
      }
    }),
  );

  clearTimeout(overallTimer);
  const federation_ms = Date.now() - t0;

  const tNorm0 = Date.now();
  const merged = new Map<string, FederatedCandidate>();
  const successfulProviders = new Set<ProviderId>();

  for (const s of settled) {
    if (s.status !== "fulfilled" || !s.value) continue;
    const { provider, value } = s.value;
    const weight = resolveProviderWeight(
      provider.id,
      request.blueprint.exam_id,
      config,
    );
    successfulProviders.add(provider.id);

    for (const fc of value) {
      const stamped: FederatedCandidate = {
        candidate: fc.candidate,
        provenance: {
          ...fc.provenance,
          provider_weight: weight,
        },
      };
      const existing = merged.get(fc.candidate.id);
      if (!existing) {
        merged.set(fc.candidate.id, stamped);
        continue;
      }
      // Tie-break: prefer higher (weight * confidence)
      const existingScore =
        existing.provenance.provider_weight *
        existing.provenance.provider_confidence;
      const incomingScore =
        stamped.provenance.provider_weight *
        stamped.provenance.provider_confidence;
      if (incomingScore > existingScore) merged.set(fc.candidate.id, stamped);
    }
  }

  const normalization_ms = Date.now() - tNorm0;
  const degraded =
    successfulProviders.size < eligible.length ||
    successfulProviders.size < (config.min_providers_required ?? 1);

  return {
    candidates: Array.from(merged.values()),
    reports,
    federation_ms,
    normalization_ms,
    degraded,
  };
}

/** Snapshot health for observability dashboards. */
export function snapshotProviderHealth(providers: IQuestionProvider[]) {
  return providers.map((p) => ({
    provider_id: p.id,
    name: p.name,
    kind: p.kind,
    priority: p.priority,
    ...p.health(),
  }));
}
