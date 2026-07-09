// Hybrid Question Retrieval & Intelligent Selection Engine — Core Orchestrator
// Deterministic slice: metadata filtering + scoring + dedup + balancing + selection.
// Semantic retrieval, KG traversal, and provider adapters are pluggable via `providers`.

import { deduplicate } from "./dedup";
import { filterCandidates } from "./filter";
import {
  assembleManifest,
  buildDistribution,
  explainSelection,
  selectBalanced,
} from "./selection";
import { scoreAll } from "./scoring";
import type {
  QuestionCandidate,
  QuestionManifest,
  RetrievalRequest,
  RetrievalTelemetry,
  ScoredCandidate,
  ScoringWeights,
} from "./types";
import { resolveWeights } from "./weights";

export interface CandidateProvider {
  name: string;
  fetch(request: RetrievalRequest): Promise<QuestionCandidate[]>;
}

export interface RetrievalOptions {
  providers: CandidateProvider[];
  weightOverrides?: Partial<ScoringWeights>;
  conceptOverlapThreshold?: number;
  poolCap?: number;
}

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function seedFrom(request: RetrievalRequest): number {
  if (request.constraints?.seed != null) return request.constraints.seed >>> 0;
  const key = `${request.blueprint.exam_id ?? "x"}:${request.blueprint_version ?? 1}:${request.mode}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Retrieve candidates from all providers in parallel, tolerating individual failures. */
export async function retrieveCandidatePool(
  request: RetrievalRequest,
  providers: CandidateProvider[],
): Promise<{ pool: QuestionCandidate[]; degraded: string[] }> {
  const results = await Promise.allSettled(providers.map((p) => p.fetch(request)));
  const degraded: string[] = [];
  const merged: QuestionCandidate[] = [];
  const seen = new Set<string>();

  results.forEach((r, i) => {
    const p = providers[i];
    if (r.status === "rejected") {
      degraded.push(`provider:${p.name}:${String(r.reason)}`);
      return;
    }
    for (const q of r.value) {
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      merged.push(q);
    }
  });

  return { pool: merged, degraded };
}

/** End-to-end retrieval pipeline. */
export async function runRetrieval(
  request: RetrievalRequest,
  options: RetrievalOptions,
): Promise<QuestionManifest> {
  const t0 = now();
  const weights = resolveWeights(request.mode, options.weightOverrides);

  const tRetrieve0 = now();
  const { pool, degraded } = await retrieveCandidatePool(request, options.providers);
  const filtered = filterCandidates(pool, request);
  const capped = options.poolCap ? filtered.slice(0, options.poolCap) : filtered;
  const tRetrieve1 = now();

  const tScore0 = now();
  const scored = scoreAll(capped, request, weights);
  const tScore1 = now();

  const tDedup0 = now();
  const { kept, removed } = deduplicate(scored, {
    conceptOverlapThreshold: options.conceptOverlapThreshold,
  });
  const tDedup1 = now();

  const tBalance0 = now();
  const ranked = kept.sort((a, b) => b.scores.weighted - a.scores.weighted);
  const tBalance1 = now();

  const tSelect0 = now();
  const selected = selectBalanced(ranked, request);
  const distribution = buildDistribution(selected);
  const tSelect1 = now();

  const telemetry: RetrievalTelemetry = {
    retrieval_ms: Math.round(tRetrieve1 - tRetrieve0),
    scoring_ms: Math.round(tScore1 - tScore0),
    dedup_ms: Math.round(tDedup1 - tDedup0),
    balancing_ms: Math.round(tBalance1 - tBalance0),
    selection_ms: Math.round(tSelect1 - tSelect0),
    total_ms: Math.round(now() - t0),
    candidate_count: capped.length,
    post_dedup_count: kept.length,
    final_count: selected.length,
    fallback_used: degraded.length > 0,
    degraded_reasons: degraded,
  };

  return assembleManifest({
    request,
    selected,
    distribution,
    poolSize: capped.length,
    duplicatesRemoved: removed,
    telemetry,
    seed: seedFrom(request),
  });
}

// Reusable stage-level APIs (consumed by future features)
export {
  filterCandidates,
  scoreAll as scoreCandidates,
  deduplicate,
  selectBalanced as selectQuestions,
  explainSelection,
  buildDistribution,
  assembleManifest as generateSelectionManifest,
};
export type { ScoredCandidate };
