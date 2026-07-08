// Mock Architect validation & hardening helpers — server-only.
//
// Pure functions: deterministic hashing, blueprint-integrity checks,
// difficulty/topic balance validation, quality scoring. No LLM calls,
// no I/O. Additive layer — nothing here mutates existing outputs.

import { createHash } from "node:crypto";
import type { QualityScore } from "@/lib/schema/mock";

// Structural typings — permissive to accept both the schema-inferred
// types and legacy interfaces from mock-architect.server.
type MockBlueprint = any;
type MockBundle = any;
type MockQuestion = any;

// ---- Deterministic hashing ----------------------------------------------

/**
 * Stable canonical JSON: sorted object keys so identical logical
 * blueprints hash identically regardless of insertion order.
 */
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",")}}`;
}

export function hashBlueprint(bp: MockBlueprint, seed?: string): string {
  const payload = canonicalJson({ blueprint: bp, seed: seed ?? null });
  return createHash("sha256").update(payload).digest("hex").slice(0, 32);
}

// ---- Distribution helpers ------------------------------------------------

const DIFF_BUCKETS = ["Easy", "Medium", "Hard", "Very Hard"] as const;
type DiffBucket = typeof DIFF_BUCKETS[number];

export function difficultyDistribution(questions: MockQuestion[]): Record<string, number> {
  const total = questions.length || 1;
  const counts: Record<string, number> = { Easy: 0, Medium: 0, Hard: 0, "Very Hard": 0 };
  for (const q of questions) {
    const key = (q.difficulty as string) in counts ? (q.difficulty as string) : "Medium";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const out: Record<string, number> = {};
  for (const b of DIFF_BUCKETS) out[b] = +(counts[b] / total).toFixed(3);
  return out;
}

export function topicDistribution(questions: MockQuestion[]): Record<string, number> {
  const total = questions.length || 1;
  const counts = new Map<string, number>();
  for (const q of questions) counts.set(q.topic, (counts.get(q.topic) ?? 0) + 1);
  const out: Record<string, number> = {};
  for (const [t, c] of counts) out[t] = +(c / total).toFixed(3);
  return out;
}

export function sectionDistribution(questions: MockQuestion[]): Record<string, number> {
  const total = questions.length || 1;
  const counts = new Map<string, number>();
  for (const q of questions) counts.set(q.section, (counts.get(q.section) ?? 0) + 1);
  const out: Record<string, number> = {};
  for (const [s, c] of counts) out[s] = +(c / total).toFixed(3);
  return out;
}

// ---- Validation ----------------------------------------------------------

export interface ValidationOutcome {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

/** Blueprint integrity: totals + section shape. */
export function validateBlueprintIntegrity(bp: MockBlueprint): ValidationOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];
  const sectionTotal = (bp.sections ?? []).reduce((s: any, x: any) => s + x.question_count, 0);
  if (sectionTotal !== bp.total_questions) {
    errors.push(`blueprint sections sum ${sectionTotal} !== total_questions ${bp.total_questions}`);
  }
  const marksTotal = (bp.sections ?? []).reduce(
    (s: number, x: any) => s + x.question_count * x.marks_per_correct, 0,
  );
  if (Math.abs(marksTotal - bp.marks_total) > 0.5) {
    warnings.push(`blueprint marks_total ${bp.marks_total} != computed ${marksTotal}`);
  }
  if (!bp.marking_scheme) errors.push("missing marking_scheme");
  if (!Array.isArray(bp.instructions) || bp.instructions.length === 0) {
    warnings.push("no instructions provided");
  }
  return { ok: errors.length === 0, errors, warnings };
}

/** Difficulty mix vs blueprint (tolerance in fractional points). */
export function validateDifficulty(
  bp: MockBlueprint,
  questions: MockQuestion[],
  tolerance = 0.1,
): ValidationOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];
  const actual = difficultyDistribution(questions);
  // Aggregate expected mix across sections weighted by question_count.
  const total = bp.total_questions || 1;
  const expected: Record<DiffBucket, number> = { Easy: 0, Medium: 0, Hard: 0, "Very Hard": 0 };
  for (const s of bp.sections ?? []) {
    const w = s.question_count / total;
    expected.Easy += (s.difficulty_mix?.easy ?? 0) * w;
    expected.Medium += (s.difficulty_mix?.medium ?? 0) * w;
    expected.Hard += (s.difficulty_mix?.hard ?? 0) * w;
  }
  for (const b of DIFF_BUCKETS) {
    if (b === "Very Hard") continue; // not part of the blueprint mix
    const delta = Math.abs((actual[b] ?? 0) - expected[b]);
    if (delta > tolerance) {
      warnings.push(
        `difficulty ${b}: actual ${actual[b]} vs expected ${expected[b].toFixed(2)} (Δ${delta.toFixed(2)})`,
      );
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

/** Topic coverage vs blueprint topic_coverage. */
export function validateTopicCoverage(
  bp: MockBlueprint,
  questions: MockQuestion[],
  tolerance = 0.15,
): ValidationOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];
  const total = questions.length || 1;
  const actualCounts = new Map<string, number>();
  for (const q of questions) actualCounts.set(q.topic, (actualCounts.get(q.topic) ?? 0) + 1);
  for (const s of bp.sections ?? []) {
    for (const tc of s.topic_coverage ?? []) {
      const expected = tc.questions / total;
      const actual = (actualCounts.get(tc.topic) ?? 0) / total;
      if (Math.abs(actual - expected) > tolerance) {
        warnings.push(
          `topic "${tc.topic}": expected share ${expected.toFixed(2)}, actual ${actual.toFixed(2)}`,
        );
      }
    }
  }
  return { ok: true, errors, warnings };
}

/** Answer-key completeness. */
export function validateAnswerKey(questions: MockQuestion[]): ValidationOutcome {
  const errors: string[] = [];
  const warnings: string[] = [];
  for (const q of questions) {
    if (q.correct === undefined || q.correct === null || (Array.isArray(q.correct) && q.correct.length === 0)) {
      errors.push(`question ${q.id}: missing correct answer`);
    }
    if (!q.explanation) warnings.push(`question ${q.id}: missing explanation`);
    if ((q.type === "MCQ" || q.type === "MSQ") && (!q.options || q.options.length < 2)) {
      errors.push(`question ${q.id}: MCQ/MSQ requires at least 2 options`);
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

// ---- Originality guard ---------------------------------------------------

/**
 * Cheap n-gram overlap check between generated questions and any known
 * PYQ stems the caller wants to guard against. Never touches the network.
 */
export function estimateOriginality(
  questions: MockQuestion[],
  knownStems: string[] = [],
): number {
  if (knownStems.length === 0) return 1;
  const nGrams = (s: string, n = 5) => {
    const toks = s.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(Boolean);
    const out = new Set<string>();
    for (let i = 0; i + n <= toks.length; i++) out.add(toks.slice(i, i + n).join(" "));
    return out;
  };
  const knownGrams = new Set<string>();
  for (const s of knownStems) for (const g of nGrams(s)) knownGrams.add(g);
  let overlap = 0, total = 0;
  for (const q of questions) {
    const grams = nGrams(q.stem);
    total += grams.size || 1;
    for (const g of grams) if (knownGrams.has(g)) overlap++;
  }
  if (total === 0) return 1;
  return +Math.max(0, 1 - overlap / total).toFixed(3);
}

// ---- Quality scoring -----------------------------------------------------

export interface QualityInputs {
  blueprintOk: boolean;
  difficultyOk: boolean;
  topicOk: boolean;
  answerKeyOk: boolean;
  originality: number;        // 0..1
  explanationCoverage: number; // 0..1
  distractorCoverage: number;  // 0..1
}

export function computeQualityScore(inp: QualityInputs): QualityScore {
  const blueprint_match = inp.blueprintOk ? 1 : 0.5;
  const difficulty_balance = inp.difficultyOk ? 1 : 0.6;
  const syllabus_alignment = inp.topicOk ? 1 : 0.7;
  const language_quality = inp.answerKeyOk ? 1 : 0.7;
  const realism = 0.8; // placeholder; refined by future feedback loop
  const explanation_quality = inp.explanationCoverage;
  const distractor_quality = inp.distractorCoverage;
  const originality = inp.originality;
  const overall_score = +(
    (
      blueprint_match * 0.15 +
      difficulty_balance * 0.15 +
      syllabus_alignment * 0.15 +
      explanation_quality * 0.15 +
      distractor_quality * 0.1 +
      originality * 0.2 +
      language_quality * 0.05 +
      realism * 0.05
    )
  ).toFixed(3);
  return {
    syllabus_alignment, blueprint_match, originality,
    distractor_quality, language_quality, realism,
    difficulty_balance, explanation_quality, overall_score,
  };
}

// ---- Aggregate pipeline --------------------------------------------------

export interface HardenedBundleReport {
  blueprintValidation: ValidationOutcome;
  difficultyValidation: ValidationOutcome;
  topicValidation: ValidationOutcome;
  answerKeyValidation: ValidationOutcome;
  quality: QualityScore;
  analytics: {
    difficulty_distribution: Record<string, number>;
    topic_distribution: Record<string, number>;
    section_distribution: Record<string, number>;
    average_difficulty: number;
    average_question_time: number;
    expected_completion_time: number;
    estimated_accuracy_target: number;
  };
  originality: number;
}

const DIFF_SCORE: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3, "Very Hard": 4 };

export function runHardeningPipeline(
  bundle: MockBundle,
  opts?: { knownStems?: string[] },
): HardenedBundleReport {
  const questions = bundle.questions ?? [];
  const bp = bundle.blueprint;
  const blueprintValidation = validateBlueprintIntegrity(bp);
  const difficultyValidation = validateDifficulty(bp, questions);
  const topicValidation = validateTopicCoverage(bp, questions);
  const answerKeyValidation = validateAnswerKey(questions);

  const explanationCoverage = questions.length
    ? questions.filter((q: any) => !!q.explanation).length / questions.length
    : 0;
  const distractorCoverage = questions.length
    ? questions.filter((q: any) => !!q.distractor_reasons && Object.keys(q.distractor_reasons).length > 0).length /
      questions.length
    : 0;
  const originality = estimateOriginality(questions, opts?.knownStems ?? []);

  const quality = computeQualityScore({
    blueprintOk: blueprintValidation.ok,
    difficultyOk: difficultyValidation.warnings.length === 0,
    topicOk: topicValidation.warnings.length === 0,
    answerKeyOk: answerKeyValidation.ok,
    originality,
    explanationCoverage,
    distractorCoverage,
  });

  const diffDist = difficultyDistribution(questions);
  const avgDiff = questions.length
    ? +(
        questions.reduce((s: any, q: any) => s + (DIFF_SCORE[q.difficulty as string] ?? 2), 0) /
        questions.length
      ).toFixed(2)
    : 0;
  const totalTime = questions.reduce((s: any, q: any) => s + (q.expected_time_sec ?? 60), 0);
  const analytics = {
    difficulty_distribution: diffDist,
    topic_distribution: topicDistribution(questions),
    section_distribution: sectionDistribution(questions),
    average_difficulty: avgDiff,
    average_question_time: questions.length ? Math.round(totalTime / questions.length) : 0,
    expected_completion_time: Math.round(totalTime / 60),
    // Rough accuracy target: harder papers => lower target.
    estimated_accuracy_target: +(Math.max(0.4, 0.95 - (avgDiff - 1) * 0.12)).toFixed(2),
  };

  return {
    blueprintValidation, difficultyValidation, topicValidation, answerKeyValidation,
    quality, analytics, originality,
  };
}
