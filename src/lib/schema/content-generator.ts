// Canonical Content Generator schema — v1.0 frozen public contract.
// Every consumer (Studios, Raman, Mock Architect handoffs, Daily Challenge,
// Revision Packs, Study Plans, Notes, Flashcards, Mobile) depends on this.

import { z } from "zod";

export const ContentTypeSchema = z.enum([
  "chapter_notes",
  "short_notes",
  "revision_notes",
  "last_minute_notes",
  "one_pager",
  "cheat_sheet",
  "memory_notes",
  "formula_sheet",
  "mind_map",
  "flowchart",
  "comparison_table",
  "practice_questions",
  "topic_test",
  "mixed_test",
  "mcq",
  "msq",
  "numerical",
  "assertion_reason",
  "case_based",
  "statement_based",
  "true_false",
  "fill_blanks",
  "match_following",
  "short_answer",
  "long_answer",
  "mock_paper",
  "daily_challenge",
  "flashcards",
  "revision_pack",
  "study_plan",
  "interview_prep",
  "essay",
  "current_affairs",
  "coding_problem",
]);

export const DifficultySchema = z.enum([
  "beginner", "easy", "moderate", "exam_level", "advanced", "olympiad", "interview", "research",
]);

export const LanguageSchema = z.enum(["english", "hindi", "hinglish", "bilingual"]);
export const StudentLevelSchema = z.enum(["weak", "average", "advanced"]);

export const ContentInputSchema = z.object({
  exam: z.string(),
  subject: z.string(),
  topic: z.string(),
  subtopic: z.string().optional(),
  content_type: ContentTypeSchema,
  difficulty: DifficultySchema.default("exam_level"),
  language: LanguageSchema.default("english"),
  time_available_min: z.number().positive().optional(),
  learning_objective: z.string().optional(),
  student_level: StudentLevelSchema.default("average"),
  pyq_trends: z.array(z.string()).default([]),
  weak_topics: z.array(z.string()).default([]),
  explanation_style: z.string().optional(),
  question_count: z.number().int().positive().optional(),
  current_affairs: z.array(z.string()).default([]),
}).passthrough();

export const ContentSectionSchema = z.object({
  heading: z.string(),
  body: z.string(),
  bullets: z.array(z.string()).optional(),
}).passthrough();

export const ContentExampleSchema = z.object({
  title: z.string(),
  problem: z.string(),
  solution: z.string(),
  steps: z.array(z.string()).optional(),
}).passthrough();

export const ContentQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  kind: ContentTypeSchema,
  difficulty: DifficultySchema,
  options: z.array(z.string()).optional(),
  answer: z.string(),
  explanation: z.string(),
  pyq_year: z.number().optional(),
}).passthrough();

export const VisualHintSchema = z.object({
  kind: z.enum([
    "mind_map","infographic","table","diagram","timeline","flowchart","concept_map","comparison_chart","tree",
  ]),
  title: z.string(),
  spec: z.string(),
}).passthrough();

export const ContentMetadataSchema = z.object({
  schema_version: z.literal("1.0"),
  generated_at: z.string(),
  generator_version: z.string(),
  confidence: z.number().min(0).max(1),
  source_agents: z.array(z.string()),
});

export const GeneratedContentSchema = z.object({
  title: z.string(),
  exam: z.string(),
  subject: z.string(),
  topic: z.string(),
  subtopic: z.string().optional(),
  difficulty: DifficultySchema,
  language: LanguageSchema,
  learning_objective: z.string(),
  estimated_study_time_min: z.number(),
  sections: z.array(ContentSectionSchema),
  examples: z.array(ContentExampleSchema),
  practice_questions: z.array(ContentQuestionSchema),
  key_takeaways: z.array(z.string()),
  revision_tips: z.array(z.string()),
  common_mistakes: z.array(z.string()),
  shortcuts: z.array(z.string()),
  memory_tricks: z.array(z.string()),
  pyq_connections: z.array(z.string()),
  related_topics: z.array(z.string()),
  next_lesson: z.string().nullable(),
  visuals: z.array(VisualHintSchema),
  prompt: z.string(),
  meta: ContentMetadataSchema,
}).passthrough();

export type ContentType = z.infer<typeof ContentTypeSchema>;
export type Difficulty = z.infer<typeof DifficultySchema>;
export type Language = z.infer<typeof LanguageSchema>;
export type StudentLevel = z.infer<typeof StudentLevelSchema>;
export type ContentInput = z.infer<typeof ContentInputSchema>;
export type ContentSection = z.infer<typeof ContentSectionSchema>;
export type ContentExample = z.infer<typeof ContentExampleSchema>;
export type ContentQuestion = z.infer<typeof ContentQuestionSchema>;
export type VisualHint = z.infer<typeof VisualHintSchema>;
export type ContentMetadata = z.infer<typeof ContentMetadataSchema>;
export type GeneratedContent = z.infer<typeof GeneratedContentSchema>;

export const CONTENT_SCHEMA_VERSION = "1.0" as const;
export const CONTENT_GENERATOR_VERSION = "1.0.0" as const;

export function validateGeneratedContent(input: unknown): GeneratedContent {
  return GeneratedContentSchema.parse(input);
}
export function safeParseGeneratedContent(input: unknown) {
  return GeneratedContentSchema.safeParse(input);
}
