// Canonical Mock schema — single source of truth for every mock test
// generated inside Anusandhan. Permissive by design: every object uses
// `.passthrough()` and most fields are optional so existing bundles
// validate as-is and future consumers can add fields additively.

import { z } from "zod";

export const MOCK_SCHEMA_VERSION = "1.0";
export const MOCK_BLUEPRINT_VERSION = "1.0";

// ---- Primitives ----------------------------------------------------------

export const MockModeSchema = z.enum([
  "full", "sectional", "topic", "pyq_style",
  "adaptive", "personalized", "custom_upload",
]);

export const DifficultySchema = z.enum(["Easy", "Medium", "Hard", "Very Hard"]);

export const QuestionTypeSchema = z.enum([
  "MCQ", "MSQ", "TrueFalse", "AssertionReason", "CaseStudy",
  "StatementBased", "Numerical", "FillBlank", "Descriptive",
  "Diagram", "Match", "Comprehension", "Coding", "Proof",
  "Subjective", "Practical", "Lab", "Viva",
]);

// ---- Question sub-blocks -------------------------------------------------

export const MockOptionSchema = z
  .object({
    key: z.string(),                 // "A", "B", "C", "D"
    text: z.string(),
    is_correct: z.boolean().optional(),
  })
  .passthrough();

export const AnswerExplanationSchema = z
  .object({
    correct_reason: z.string().optional(),
    distractor_reasons: z.record(z.string(), z.string()).optional(),
    shortcut: z.string().optional(),
    memory_trick: z.string().optional(),
    concept_tested: z.string().optional(),
    reference_topic: z.string().optional(),
    common_mistakes: z.array(z.string()).optional(),
  })
  .passthrough();

export const AnswerKeyItemSchema = z
  .object({
    question_id: z.string(),
    correct: z.union([z.string(), z.array(z.string())]),
    marks: z.number(),
    negative_marks: z.number(),
    explanation: AnswerExplanationSchema.optional(),
  })
  .passthrough();

export const ProvenanceSchema = z
  .object({
    kind: z
      .enum(["generated", "derived_from_pattern", "uploaded_blueprint", "human_verified"])
      .default("generated"),
    inspired_by: z.array(z.string()).optional(),   // pattern/blueprint ids
    generator: z.string().optional(),              // model or agent id
    human_verified: z.boolean().default(false),
  })
  .passthrough();

export const ReviewFlagsSchema = z
  .object({
    ambiguous: z.boolean().default(false),
    low_confidence: z.boolean().default(false),
    requires_manual_review: z.boolean().default(false),
    ai_confidence: z.number().min(0).max(1).optional(),
    notes: z.array(z.string()).optional(),
  })
  .passthrough();

export const QuestionMetaSchema = z
  .object({
    cognitive_level: z.string().optional(),
    bloom_level: z.string().optional(),
    source: z.string().optional(),
    pyq_similarity_score: z.number().min(0).max(1).optional(),
    originality_score: z.number().min(0).max(1).optional(),
  })
  .passthrough();

// ---- Question ------------------------------------------------------------

export const MockQuestionSchema = z
  .object({
    id: z.string(),
    section: z.string(),
    type: QuestionTypeSchema.or(z.string()),   // permissive for custom types
    topic: z.string(),
    subtopic: z.string().optional(),
    concept_tested: z.string().optional(),
    difficulty: DifficultySchema.or(z.string()),
    language: z.string().optional(),
    stem: z.string(),
    options: z.array(z.union([z.string(), MockOptionSchema])).optional(),
    correct: z.union([z.string(), z.array(z.string())]),
    marks: z.number(),
    negative_marks: z.number().default(0),
    expected_time_sec: z.number().optional(),
    fast_time_sec: z.number().optional(),
    explanation: z.string().optional(),
    distractor_reasons: z.record(z.string(), z.string()).optional(),
    shortcut: z.string().optional(),
    memory_trick: z.string().optional(),
    bloom_level: z.string().optional(),
    reference_topic: z.string().optional(),
    meta: QuestionMetaSchema.optional(),
    provenance: ProvenanceSchema.optional(),
    review_flags: ReviewFlagsSchema.optional(),
  })
  .passthrough();

// ---- Blueprint -----------------------------------------------------------

export const BlueprintSectionSchema = z
  .object({
    name: z.string(),
    question_count: z.number().int().nonnegative(),
    marks_per_correct: z.number(),
    negative_marks: z.number().default(0),
    time_minutes: z.number(),
    question_types: z.array(z.string()).default([]),
    difficulty_mix: z
      .object({ easy: z.number(), medium: z.number(), hard: z.number() })
      .passthrough(),
    topic_coverage: z
      .array(
        z.object({ topic: z.string(), questions: z.number().int() }).passthrough(),
      )
      .default([]),
  })
  .passthrough();

export const MarkingSchemeSchema = z
  .object({
    correct: z.number(),
    incorrect: z.number(),
    unattempted: z.number().default(0),
    partial: z.number().optional(),
  })
  .passthrough();

export const MockBlueprintSchema = z
  .object({
    exam: z.string(),
    mode: MockModeSchema.or(z.string()),
    total_questions: z.number().int(),
    duration_minutes: z.number(),
    marks_total: z.number(),
    language: z.string().default("English"),
    sections: z.array(BlueprintSectionSchema).default([]),
    instructions: z.array(z.string()).default([]),
    marking_scheme: MarkingSchemeSchema,
    calculator_allowed: z.boolean().optional(),
    rough_sheet: z.boolean().optional(),
    submission_rules: z.array(z.string()).optional(),
  })
  .passthrough();

export const MockInstructionsSchema = z.array(z.string());

// ---- Overview / meta -----------------------------------------------------

export const MockOverviewSchema = z
  .object({
    exam: z.string(),
    mode: MockModeSchema.or(z.string()),
    total_questions: z.number().int(),
    duration_minutes: z.number(),
    marks_total: z.number(),
    language: z.string(),
    version: z.string().optional(),
    generated_at: z.string(),
  })
  .passthrough();

export const MockMetadataSchema = z
  .object({
    schema_version: z.string().default(MOCK_SCHEMA_VERSION),
    blueprint_version: z.string().default(MOCK_BLUEPRINT_VERSION),
    generated_at: z.string(),
    exam_id: z.string().optional(),
    exam_name: z.string(),
    subject: z.string().optional(),
    topic: z.string().optional(),
    mode: MockModeSchema.or(z.string()),
    blueprint_hash: z.string(),
    seed: z.string().optional(),
  })
  .passthrough();

// ---- Analytics / time / recommendations ----------------------------------

export const TimeEstimateSchema = z
  .object({
    ideal_minutes: z.number(),
    average_minutes: z.number(),
    fast_minutes: z.number(),
    lengthy_warning: z.boolean(),
  })
  .passthrough();

export const AnalyticsSchemaSchema = z
  .object({
    per_question: z.array(z.string()).default([]),
    per_section: z.array(z.string()).default([]),
    overall: z.array(z.string()).default([]),
    // Machine-readable summary metrics
    average_difficulty: z.number().optional(),
    expected_completion_time: z.number().optional(),
    average_question_time: z.number().optional(),
    topic_distribution: z.record(z.string(), z.number()).optional(),
    difficulty_distribution: z.record(z.string(), z.number()).optional(),
    section_distribution: z.record(z.string(), z.number()).optional(),
    estimated_accuracy_target: z.number().optional(),
  })
  .passthrough();

export const RecommendationSchemaSchema = z.array(z.string());

// ---- Quality + diagnostics ----------------------------------------------

export const QualityScoreSchema = z
  .object({
    syllabus_alignment: z.number().min(0).max(1).optional(),
    blueprint_match: z.number().min(0).max(1).optional(),
    originality: z.number().min(0).max(1).optional(),
    distractor_quality: z.number().min(0).max(1).optional(),
    language_quality: z.number().min(0).max(1).optional(),
    realism: z.number().min(0).max(1).optional(),
    difficulty_balance: z.number().min(0).max(1).optional(),
    explanation_quality: z.number().min(0).max(1).optional(),
    overall_score: z.number().min(0).max(1),
  })
  .passthrough();

export const AnswerKeySchema = z.array(AnswerKeyItemSchema);

export const DiagnosticsSchema = z
  .object({
    generation_time_ms: z.number().optional(),
    validation_time_ms: z.number().optional(),
    tokens_used: z.number().optional(),
    model_name: z.string().optional(),
    retry_count: z.number().int().nonnegative().optional(),
    generation_seed: z.string().optional(),
    validation_warnings: z.array(z.string()).optional(),
    validation_errors: z.array(z.string()).optional(),
  })
  .passthrough();

// ---- Root bundle ---------------------------------------------------------

export const MockBundleSchema = z
  .object({
    overview: MockOverviewSchema,
    blueprint: MockBlueprintSchema,
    instructions: MockInstructionsSchema,
    questions: z.array(MockQuestionSchema),
    time_estimate: TimeEstimateSchema,
    analytics_schema: AnalyticsSchemaSchema,
    ai_recommendations: RecommendationSchemaSchema,
    // Additive hardening fields (all optional for backward compat)
    meta: MockMetadataSchema.optional(),
    answer_key: AnswerKeySchema.optional(),
    quality_score: QualityScoreSchema.optional(),
    diagnostics: DiagnosticsSchema.optional(),
  })
  .passthrough();

// ---- Inferred types ------------------------------------------------------

export type MockMode = z.infer<typeof MockModeSchema>;
export type MockOption = z.infer<typeof MockOptionSchema>;
export type MockQuestion = z.infer<typeof MockQuestionSchema>;
export type BlueprintSection = z.infer<typeof BlueprintSectionSchema>;
export type MockBlueprint = z.infer<typeof MockBlueprintSchema>;
export type MockInstructions = z.infer<typeof MockInstructionsSchema>;
export type MockOverview = z.infer<typeof MockOverviewSchema>;
export type MockMetadata = z.infer<typeof MockMetadataSchema>;
export type AnswerExplanation = z.infer<typeof AnswerExplanationSchema>;
export type AnswerKeyItem = z.infer<typeof AnswerKeyItemSchema>;
export type AnswerKey = z.infer<typeof AnswerKeySchema>;
export type TimeEstimate = z.infer<typeof TimeEstimateSchema>;
export type AnalyticsSchema = z.infer<typeof AnalyticsSchemaSchema>;
export type RecommendationSchema = z.infer<typeof RecommendationSchemaSchema>;
export type QualityScore = z.infer<typeof QualityScoreSchema>;
export type Provenance = z.infer<typeof ProvenanceSchema>;
export type ReviewFlags = z.infer<typeof ReviewFlagsSchema>;
export type Diagnostics = z.infer<typeof DiagnosticsSchema>;
export type MockBundle = z.infer<typeof MockBundleSchema>;
