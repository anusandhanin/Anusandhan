import type {
  QuestionCandidate,
  RetrievalConstraints,
  RetrievalRequest,
} from "./types";

/** Fast deterministic metadata filter. Runs before scoring. */
export function filterCandidates(
  candidates: QuestionCandidate[],
  request: RetrievalRequest,
): QuestionCandidate[] {
  const { blueprint, constraints } = request;
  const c: RetrievalConstraints = constraints ?? {};
  const excluded = new Set(c.exclude_ids ?? []);
  const included = c.include_ids?.length ? new Set(c.include_ids) : null;
  const allowedTypes = c.question_types?.length
    ? new Set(c.question_types)
    : null;
  const allowedLangs = c.languages?.length ? new Set(c.languages) : null;
  const approval = new Set(c.approval_status ?? ["approved"]);
  const excludedTopics = new Set(blueprint.excluded_topics ?? []);
  const mandatoryTopics = blueprint.mandatory_topics ?? [];

  return candidates.filter((q) => {
    if (excluded.has(q.id)) return false;
    if (included && !included.has(q.id)) return false;
    if (blueprint.exam_id && q.exam_id && q.exam_id !== blueprint.exam_id) return false;
    if (allowedTypes && !allowedTypes.has(q.question_type)) return false;
    if (allowedLangs && q.language && !allowedLangs.has(q.language)) return false;
    if (q.approval_status && !approval.has(q.approval_status as "draft" | "review" | "approved")) {
      return false;
    }
    if (c.allow_ai_generated === false && q.source === "ai_generated") return false;
    if (c.min_marks != null && q.marks < c.min_marks) return false;
    if (c.max_marks != null && q.marks > c.max_marks) return false;
    if (c.min_estimated_time != null && (q.estimated_time_seconds ?? 0) < c.min_estimated_time) {
      return false;
    }
    if (c.max_estimated_time != null && (q.estimated_time_seconds ?? Infinity) > c.max_estimated_time) {
      return false;
    }
    if (q.topic && excludedTopics.has(q.topic)) return false;
    // mandatory topics do not exclude here — they influence scoring/selection.
    void mandatoryTopics;
    return true;
  });
}
