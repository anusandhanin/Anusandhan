// Canonical Zod schema for the Anusandhan syllabus knowledge graph.
//
// This is the single source of truth for the shape produced by the
// Syllabus Builder Agent and consumed by every downstream AI feature
// (Raman, Knowledge Provider, Mock Architect, Quiz Generator, Flashcards,
// Mind Maps, Notes Generator, Revision Engine, Analytics, Daily Challenge,
// PYQ Intelligence, Recommendation Engine).
//
// Backward compatibility rules:
//  - Every field is either optional or additive.
//  - All object schemas use `.passthrough()` so unknown fields are preserved.
//  - Never remove a field. Only add new optional ones and bump schema_version.
//  - Business logic MUST NOT live here — only structural validation.

import { z } from "zod";

export const SYLLABUS_SCHEMA_VERSION = "2.0";

// ---- Primitives ------------------------------------------------------------

export const DifficultySchema = z.enum(["Easy", "Medium", "Hard", "Very Hard"]);
export const PrioritySchema = z.enum(["P0", "P1", "P2", "P3"]);
export const StarsSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);
export const BloomLevelSchema = z.enum([
  "Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create",
]);
export const PyqFrequencySchema = z.enum(["Very High", "High", "Medium", "Low", "Rare"]);
export const RevisionFrequencySchema = z.enum([
  "Daily", "Weekly", "Biweekly", "Monthly", "Quarterly",
]);
export const RevisionPrioritySchema = z.enum(["High", "Medium", "Low"]);
export const SourceKindSchema = z.enum([
  "official_syllabus", "official_notification", "previous_year_papers", "ncert",
  "standard_textbook", "exam_pattern", "expert_curation", "ai_inference",
  "official", "ai-derived", "estimated",
]);

// ---- Leaf blocks -----------------------------------------------------------

export const SourceRefSchema = z
  .object({
    type: SourceKindSchema.optional(),
    name: z.string().optional(),
    url: z.string().optional(),
    notes: z.string().optional(),
    confidence: z.number().min(0).max(1).optional(),
  })
  .passthrough();

export const StudyHoursSchema = z
  .object({
    reading: z.number().optional(),
    concept: z.number().optional(),
    practice: z.number().optional(),
    revision: z.number().optional(),
    total: z.number().optional(),
  })
  .passthrough();

export const AiMetadataSchema = z
  .object({
    concept_depth: StarsSchema.optional(),
    memory_load: StarsSchema.optional(),
    calculation_load: StarsSchema.optional(),
    reasoning_load: StarsSchema.optional(),
    retention_difficulty: StarsSchema.optional(),
    bloom_level: BloomLevelSchema.optional(),
    real_life_applications: z.array(z.string()).optional(),
    common_confusions: z.array(z.string()).optional(),
    explanation_complexity: StarsSchema.optional(),
  })
  .passthrough();

export const CategoriesSchema = z
  .object({
    mock: z.string().optional(),
    flashcard: z.string().optional(),
    quiz: z.string().optional(),
    mindmap: z.string().optional(),
    notes: z.string().optional(),
    pyq: z.string().optional(),
  })
  .passthrough();

// ---- Topic -----------------------------------------------------------------

export const TopicSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string().optional(),
    subtopics: z.array(z.string()).optional(),
    subtopic_ids: z.array(z.string()).optional(),

    importance: z.string().optional(),
    importance_stars: StarsSchema.optional(),
    difficulty: DifficultySchema.optional(),
    difficulty_reason: z.string().optional(),
    priority: PrioritySchema.optional(),
    weightage: z.number().optional(),
    confidence_score: z.number().min(0).max(100).optional(),
    confidence: z.number().min(0).max(1).optional(),

    // Study
    study_hours: StudyHoursSchema.optional(),
    reading_hours: z.number().optional(),
    practice_hours: z.number().optional(),
    revision_hours: z.number().optional(),

    // Metadata
    semantic_tags: z.array(z.string()).optional(),
    keywords: z.array(z.string()).optional(),
    aliases: z.array(z.string()).optional(),

    // AI Metadata
    ai_metadata: AiMetadataSchema.optional(),

    // Learning
    learning_objectives: z.array(z.string()).optional(),
    expected_skills: z.array(z.string()).optional(),

    // Relationships
    prerequisites: z.array(z.string()).optional(),
    prerequisite_ids: z.array(z.string()).optional(),
    next_topics: z.array(z.string()).optional(),
    related_topics: z.array(z.string()).optional(),
    revision_topics: z.array(z.string()).optional(),

    // Parent references
    exam_id: z.string().optional(),
    parent_subject_id: z.string().optional(),
    parent_unit_id: z.string().optional(),
    parent_chapter_id: z.string().optional(),

    // Revision
    revision_priority: RevisionPrioritySchema.optional(),
    revision_interval_days: z.number().positive().optional(),
    revision_level: z.string().optional(),
    revision_frequency: RevisionFrequencySchema.optional(),

    // PYQ
    expected_questions: z.array(z.number()).optional(),
    pyq_frequency: PyqFrequencySchema.optional(),
    previous_year_appearance: z.array(z.string()).optional(),

    // Embedding
    embedding_text: z.string().optional(),

    // Sources / labels
    sources: z.array(SourceRefSchema).optional(),
    source: SourceKindSchema.optional(),
    labels: z.array(z.string()).optional(),

    // Misc
    recommended_order: z.number().optional(),
    common_mistakes: z.array(z.string()).optional(),
    quick_revision_notes: z.array(z.string()).optional(),
    categories: CategoriesSchema.optional(),
  })
  .passthrough();

// ---- Chapter / Unit / Subject ---------------------------------------------

export const ChapterSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    difficulty: DifficultySchema.optional(),
    weightage: z.number().optional(),
    importance_stars: StarsSchema.optional(),
    labels: z.array(z.string()).optional(),
    topics: z.array(TopicSchema).default([]),
  })
  .passthrough();

export const UnitSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    chapters: z.array(ChapterSchema).default([]),
  })
  .passthrough();

export const SubjectSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    weightage: z.number().optional(),
    units: z.array(UnitSchema).default([]),
  })
  .passthrough();

// ---- Graph-level blocks ----------------------------------------------------

export const LearningPathsSchema = z.record(z.string(), z.array(z.string()));

export const PrerequisiteEdgeSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    strength: z.number().optional(),
  })
  .passthrough();

export const GraphStatisticsSchema = z
  .object({
    subjects: z.number().optional(),
    units: z.number().optional(),
    chapters: z.number().optional(),
    topics: z.number().optional(),
    subtopics: z.number().optional(),
    avg_difficulty: z.number().optional(),
    avg_confidence: z.number().optional(),
    total_study_hours: z.number().optional(),
    total_revision_hours: z.number().optional(),
    high_weightage_topics: z.number().optional(),
    must_study_topics: z.number().optional(),
    easy_marks_topics: z.number().optional(),
  })
  .passthrough();

export const SyllabusMetaSchema = z
  .object({
    schema_version: z.string().default(SYLLABUS_SCHEMA_VERSION),
    generated_at: z.string().optional(),
    generated_by: z.string().optional(),
    model: z.string().optional(),
    prompt_version: z.string().optional(),
    syllabus_version: z.string().optional(),
    source_hash: z.string().optional(),
    content_hash: z.string().optional(),
    tokens: z.number().nullable().optional(),
    graph_statistics: GraphStatisticsSchema.optional(),
  })
  .passthrough();

// ---- Root ------------------------------------------------------------------

export const SyllabusSchema = z
  .object({
    exam: z.string(),
    syllabus_version: z.string().optional(),
    subjects: z.array(SubjectSchema).default([]),
    learning_paths: LearningPathsSchema.optional(),
    prerequisite_graph: z.array(PrerequisiteEdgeSchema).optional(),
    meta: SyllabusMetaSchema.optional(),
  })
  .passthrough();
