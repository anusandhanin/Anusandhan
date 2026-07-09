// Deterministic auto-fix engine for blueprint validation issues.
import type { BlueprintSchema, ValidationResult } from "./validation";

export interface FixPreview {
  id: string;
  action: string;
  title: string;
  description: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  safe: boolean;
}

type Fixer = (bp: BlueprintSchema, result: ValidationResult) => FixPreview | null;

const sum = (o: Record<string, number>) =>
  Object.values(o).reduce((a, b) => a + (b || 0), 0);

const normalize = (o: Record<string, number>) => {
  const total = sum(o);
  if (!total) return o;
  const scale = 100 / total;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o)) out[k] = Math.round((v || 0) * scale);
  const drift = 100 - sum(out);
  if (drift !== 0) {
    const firstKey = Object.keys(out)[0];
    if (firstKey) out[firstKey] += drift;
  }
  return out;
};

const FIXERS: Record<string, Fixer> = {
  align_to_pattern: (bp) => ({
    id: "align_to_pattern",
    action: "align_to_pattern",
    title: "Align to official pattern",
    description: "Match total questions, marks, and duration to the official exam pattern.",
    before: {
      total_questions: bp.total_questions,
      total_marks: bp.total_marks,
      duration_minutes: bp.duration_minutes,
    },
    after: {
      total_questions: bp.total_questions,
      total_marks: bp.total_marks,
      duration_minutes: bp.duration_minutes,
      _will_use: "exam_pattern",
    },
    safe: true,
  }),
  normalize_difficulty_distribution: (bp) => ({
    id: "normalize_difficulty_distribution",
    action: "normalize_difficulty_distribution",
    title: "Rebalance difficulty mix to 100%",
    description: "Scale the difficulty mix so it sums to 100%.",
    before: bp.difficulty_distribution ?? {},
    after: normalize({ ...(bp.difficulty_distribution ?? {}) } as Record<string, number>),
    safe: true,
  }),
  normalize_question_type_distribution: (bp) => ({
    id: "normalize_question_type_distribution",
    action: "normalize_question_type_distribution",
    title: "Rebalance question types to 100%",
    description: "Scale question-type mix so it sums to 100%.",
    before: bp.question_type_distribution ?? {},
    after: normalize({ ...(bp.question_type_distribution ?? {}) }),
    safe: true,
  }),
  normalize_cognitive_distribution: (bp) => ({
    id: "normalize_cognitive_distribution",
    action: "normalize_cognitive_distribution",
    title: "Rebalance Bloom mix to 100%",
    description: "Scale the cognitive distribution so it sums to 100%.",
    before: bp.cognitive_distribution ?? {},
    after: normalize({ ...(bp.cognitive_distribution ?? {}) } as Record<string, number>),
    safe: true,
  }),
  default_difficulty_distribution: (bp) => ({
    id: "default_difficulty_distribution",
    action: "default_difficulty_distribution",
    title: "Seed default difficulty mix",
    description: "Apply a balanced 30/50/20 easy/medium/hard mix.",
    before: bp.difficulty_distribution ?? {},
    after: { easy: 30, medium: 50, hard: 20 },
    safe: true,
  }),
  default_cognitive_distribution: (bp) => ({
    id: "default_cognitive_distribution",
    action: "default_cognitive_distribution",
    title: "Seed default Bloom mix",
    description: "Apply a balanced default cognitive coverage.",
    before: bp.cognitive_distribution ?? {},
    after: { remember: 20, understand: 25, apply: 30, analyze: 15, evaluate: 7, create: 3 },
    safe: true,
  }),
  default_question_type_distribution: (bp) => ({
    id: "default_question_type_distribution",
    action: "default_question_type_distribution",
    title: "Seed default question types",
    description: "Default to 70% MCQ, 20% MSQ, 10% NAT.",
    before: bp.question_type_distribution ?? {},
    after: { MCQ: 70, MSQ: 20, NAT: 10 },
    safe: true,
  }),
  rebalance_sections: (bp) => {
    const secs = bp.sections ?? [];
    const target = bp.total_questions ?? 0;
    const per = secs.length ? Math.floor(target / secs.length) : 0;
    const remainder = target - per * secs.length;
    const after = secs.map((s, i) => ({ ...s, questions: per + (i < remainder ? 1 : 0) }));
    return {
      id: "rebalance_sections",
      action: "rebalance_sections",
      title: "Rebalance section counts",
      description: "Distribute total questions evenly across sections.",
      before: { sections: secs },
      after: { sections: after },
      safe: true,
    };
  },
  expand_duration: (bp) => {
    const q = bp.total_questions ?? 0;
    const suggested = Math.max(bp.duration_minutes ?? 0, Math.ceil((q * 45) / 60));
    return {
      id: "expand_duration",
      action: "expand_duration",
      title: "Expand duration for feasibility",
      description: "Raise duration to allow ≥45s per question.",
      before: { duration_minutes: bp.duration_minutes },
      after: { duration_minutes: suggested },
      safe: true,
    };
  },
  tighten_duration: (bp) => {
    const q = bp.total_questions ?? 0;
    const suggested = Math.max(30, Math.ceil((q * 90) / 60));
    return {
      id: "tighten_duration",
      action: "tighten_duration",
      title: "Tighten duration",
      description: "Trim overly generous duration to ~90s per question.",
      before: { duration_minutes: bp.duration_minutes },
      after: { duration_minutes: suggested },
      safe: false,
    };
  },
  enable_ai_fill: (bp) => {
    const cur = bp.pyq_distribution ?? {};
    return {
      id: "enable_ai_fill",
      action: "enable_ai_fill",
      title: "Allow AI-generated questions",
      description: "Fill shortage using AI-generated items to complete coverage.",
      before: { pyq_distribution: cur },
      after: {
        pyq_distribution: {
          official: cur.official ?? 40,
          memory: cur.memory ?? 20,
          ai: Math.max(40, cur.ai ?? 0),
        },
      },
      safe: false,
    };
  },
  drop_orphan_topics: (bp) => {
    // Preview only — actual list of orphans comes from validation evidence.
    return {
      id: "drop_orphan_topics",
      action: "drop_orphan_topics",
      title: "Drop unmapped topics",
      description: "Remove topics that are not present in the Knowledge Graph.",
      before: { topic_distribution: bp.topic_distribution ?? {} },
      after: { topic_distribution: bp.topic_distribution ?? {}, _pending: "orphans" },
      safe: false,
    };
  },
};

export function generateFixes(
  bp: BlueprintSchema,
  results: ValidationResult[],
): FixPreview[] {
  const previews: FixPreview[] = [];
  for (const r of results) {
    if (!r.autoFixAvailable || !r.autoFixAction) continue;
    const fixer = FIXERS[r.autoFixAction];
    if (!fixer) continue;
    const preview = fixer(bp, r);
    if (preview) previews.push(preview);
  }
  return previews;
}

export function applyFixes(bp: BlueprintSchema, fixes: FixPreview[]): BlueprintSchema {
  let next: BlueprintSchema = { ...bp };
  for (const f of fixes) {
    switch (f.action) {
      case "normalize_difficulty_distribution":
      case "default_difficulty_distribution":
        next = { ...next, difficulty_distribution: f.after as BlueprintSchema["difficulty_distribution"] };
        break;
      case "normalize_question_type_distribution":
      case "default_question_type_distribution":
        next = { ...next, question_type_distribution: f.after as Record<string, number> };
        break;
      case "normalize_cognitive_distribution":
      case "default_cognitive_distribution":
        next = { ...next, cognitive_distribution: f.after as BlueprintSchema["cognitive_distribution"] };
        break;
      case "rebalance_sections":
        next = { ...next, sections: (f.after as { sections: BlueprintSchema["sections"] }).sections };
        break;
      case "expand_duration":
      case "tighten_duration":
        next = { ...next, duration_minutes: (f.after as { duration_minutes: number }).duration_minutes };
        break;
      case "enable_ai_fill":
        next = { ...next, pyq_distribution: (f.after as { pyq_distribution: BlueprintSchema["pyq_distribution"] }).pyq_distribution };
        break;
      // align_to_pattern & drop_orphan_topics require context — no-op in pure apply.
      default:
        break;
    }
  }
  return next;
}
