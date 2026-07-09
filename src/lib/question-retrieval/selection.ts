import type {
  BloomLevel,
  DifficultyLevel,
  DistributionSnapshot,
  QuestionManifest,
  RetrievalRequest,
  RetrievalTelemetry,
  RETRIEVAL_VERSION as _v,
  ScoredCandidate,
  SelectionReasoning,
} from "./types";
import { RETRIEVAL_VERSION } from "./types";

function targetCount(request: RetrievalRequest): number {
  return (
    request.blueprint.total_questions ??
    request.target_count ??
    request.blueprint.sections?.reduce((n, s) => n + (s.questions ?? 0), 0) ??
    25
  );
}

function targetDifficultyCounts(
  request: RetrievalRequest,
  total: number,
): Record<DifficultyLevel, number> {
  const dist = request.blueprint.difficulty_distribution;
  const sum = dist
    ? (dist.easy ?? 0) + (dist.medium ?? 0) + (dist.hard ?? 0) + (dist.expert ?? 0)
    : 0;
  if (!dist || sum <= 0) {
    return { easy: Math.round(total * 0.3), medium: Math.round(total * 0.5), hard: Math.round(total * 0.2), expert: 0 };
  }
  const scale = (v?: number) => Math.round(((v ?? 0) / sum) * total);
  return {
    easy: scale(dist.easy),
    medium: scale(dist.medium),
    hard: scale(dist.hard),
    expert: scale(dist.expert),
  };
}

/**
 * Balanced selection: respects difficulty distribution, promotes topic
 * diversity, penalizes concept dominance, guarantees mandatory topics.
 */
export function selectBalanced(
  ranked: ScoredCandidate[],
  request: RetrievalRequest,
): ScoredCandidate[] {
  const total = targetCount(request);
  const diffQuota = targetDifficultyCounts(request, total);
  const filledByDiff: Record<DifficultyLevel, number> = {
    easy: 0,
    medium: 0,
    hard: 0,
    expert: 0,
  };
  const conceptCount = new Map<string, number>();
  const topicCount = new Map<string, number>();
  const maxPerConcept = Math.max(2, Math.ceil(total / 8));
  const maxPerTopic = Math.max(3, Math.ceil(total / 5));

  const mandatory = new Set(request.blueprint.mandatory_topics ?? []);
  const selected: ScoredCandidate[] = [];
  const remaining = [...ranked];

  // Pass 1: satisfy mandatory topics first
  for (const topic of mandatory) {
    const idx = remaining.findIndex((r) => r.candidate.topic === topic);
    if (idx >= 0) {
      const [pick] = remaining.splice(idx, 1);
      selected.push(pick);
      filledByDiff[pick.candidate.difficulty]++;
      topicCount.set(topic, 1);
      for (const c of pick.candidate.concept_ids ?? []) {
        conceptCount.set(c, (conceptCount.get(c) ?? 0) + 1);
      }
    }
  }

  // Pass 2: fill difficulty quotas with balancing
  for (const s of remaining) {
    if (selected.length >= total) break;
    const q = s.candidate;
    const diff = q.difficulty;
    if (filledByDiff[diff] >= (diffQuota[diff] ?? 0) && diffQuota[diff] > 0) {
      continue;
    }
    if (q.topic && (topicCount.get(q.topic) ?? 0) >= maxPerTopic) continue;
    const overloadedConcept = (q.concept_ids ?? []).some(
      (c) => (conceptCount.get(c) ?? 0) >= maxPerConcept,
    );
    if (overloadedConcept) continue;

    selected.push(s);
    filledByDiff[diff]++;
    if (q.topic) topicCount.set(q.topic, (topicCount.get(q.topic) ?? 0) + 1);
    for (const c of q.concept_ids ?? []) {
      conceptCount.set(c, (conceptCount.get(c) ?? 0) + 1);
    }
  }

  // Pass 3: fill any remaining slots ignoring soft balancing
  if (selected.length < total) {
    const chosen = new Set(selected.map((s) => s.candidate.id));
    for (const s of ranked) {
      if (selected.length >= total) break;
      if (!chosen.has(s.candidate.id)) selected.push(s);
    }
  }

  return selected.slice(0, total);
}

export function buildDistribution(selected: ScoredCandidate[]): DistributionSnapshot {
  const byDiff: Record<DifficultyLevel, number> = { easy: 0, medium: 0, hard: 0, expert: 0 };
  const byType: Record<string, number> = {};
  const byBloom: Partial<Record<BloomLevel, number>> = {};
  const bySubject: Record<string, number> = {};
  const byTopic: Record<string, number> = {};
  const bySource: Record<string, number> = {};
  let pyq = 0;

  for (const { candidate: q } of selected) {
    byDiff[q.difficulty]++;
    byType[q.question_type] = (byType[q.question_type] ?? 0) + 1;
    if (q.bloom) byBloom[q.bloom] = (byBloom[q.bloom] ?? 0) + 1;
    if (q.subject) bySubject[q.subject] = (bySubject[q.subject] ?? 0) + 1;
    if (q.topic) byTopic[q.topic] = (byTopic[q.topic] ?? 0) + 1;
    bySource[q.source] = (bySource[q.source] ?? 0) + 1;
    if (q.is_pyq) pyq++;
  }

  return {
    by_difficulty: byDiff,
    by_question_type: byType,
    by_bloom: byBloom,
    by_subject: bySubject,
    by_topic: byTopic,
    by_source: bySource,
    pyq_ratio: selected.length ? pyq / selected.length : 0,
  };
}

export function explainSelection(selected: ScoredCandidate[]): SelectionReasoning[] {
  return selected.map((s) => {
    const q = s.candidate;
    const reasons = s.reasons.length ? s.reasons : ["matches blueprint constraints"];
    return {
      question_id: q.id,
      why_selected: reasons.join("; "),
      blueprint_rule: q.topic ? `topic:${q.topic}` : `type:${q.question_type}`,
      addresses_weakness: s.reasons.find((r) => r.includes("weak") || r.includes("mistake")),
      difficulty_justification: `target-aligned difficulty=${q.difficulty} (score ${s.scores.difficulty_match.toFixed(2)})`,
      expected_learning_outcome:
        s.scores.learning_value > 0.7 ? "high learning value" : "reinforcement",
      revision_impact: s.scores.revision_benefit > 0.7 ? "strong revision benefit" : undefined,
      selection_confidence: Math.round(s.scores.confidence * 100),
    };
  });
}

export function assembleManifest(params: {
  request: RetrievalRequest;
  selected: ScoredCandidate[];
  distribution: DistributionSnapshot;
  poolSize: number;
  duplicatesRemoved: number;
  telemetry: RetrievalTelemetry;
  seed: number;
}): QuestionManifest {
  const { request, selected, distribution, poolSize, duplicatesRemoved, telemetry, seed } = params;
  const avgQuality =
    selected.reduce((n, s) => n + s.scores.quality, 0) / Math.max(selected.length, 1);
  const avgConfidence =
    selected.reduce((n, s) => n + s.scores.confidence, 0) / Math.max(selected.length, 1);
  const coverageScore =
    selected.reduce((n, s) => n + s.scores.knowledge_coverage, 0) /
    Math.max(selected.length, 1);
  const balanceScore =
    selected.reduce((n, s) => n + s.scores.blueprint_match, 0) /
    Math.max(selected.length, 1);
  const compliance = Math.min(1, selected.length / Math.max(targetCount(request), 1));

  return {
    manifest_id: `mf_${seed.toString(36)}_${Date.now().toString(36)}`,
    blueprint_version: request.blueprint_version ?? 1,
    retrieval_version: RETRIEVAL_VERSION,
    mode: request.mode,
    seed,
    created_at: new Date().toISOString(),
    question_ids: selected.map((s) => s.candidate.id),
    selection: explainSelection(selected),
    distribution,
    quality: {
      avg_quality: Number(avgQuality.toFixed(3)),
      avg_confidence: Number(avgConfidence.toFixed(3)),
      coverage_score: Number(coverageScore.toFixed(3)),
      balance_score: Number(balanceScore.toFixed(3)),
      compliance_score: Number(compliance.toFixed(3)),
    },
    source_attribution: distribution.by_source,
    candidate_pool_size: poolSize,
    duplicates_removed: duplicatesRemoved,
    telemetry,
  };
}

// re-export for consumers
export { RETRIEVAL_VERSION as VERSION };
export type _RetrievalVersion = typeof _v;
