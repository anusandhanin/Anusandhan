// Canonical syllabus types — inferred from the Zod schema.
// Never redeclare these interfaces elsewhere; import from here.

import type { z } from "zod";
import type {
  TopicSchema,
  ChapterSchema,
  UnitSchema,
  SubjectSchema,
  LearningPathsSchema,
  PrerequisiteEdgeSchema,
  GraphStatisticsSchema,
  SyllabusMetaSchema,
  SyllabusSchema,
  SourceRefSchema,
  StudyHoursSchema,
  AiMetadataSchema,
  CategoriesSchema,
} from "./syllabus-schema";

export type TopicNode = z.infer<typeof TopicSchema>;
export type ChapterNode = z.infer<typeof ChapterSchema>;
export type UnitNode = z.infer<typeof UnitSchema>;
export type SubjectNode = z.infer<typeof SubjectSchema>;
export type SyllabusGraph = z.infer<typeof SyllabusSchema>;
export type SyllabusMeta = z.infer<typeof SyllabusMetaSchema>;
export type LearningPaths = z.infer<typeof LearningPathsSchema>;
export type PrerequisiteEdge = z.infer<typeof PrerequisiteEdgeSchema>;
export type GraphStatistics = z.infer<typeof GraphStatisticsSchema>;
export type SourceRef = z.infer<typeof SourceRefSchema>;
export type StudyHours = z.infer<typeof StudyHoursSchema>;
export type AiMetadata = z.infer<typeof AiMetadataSchema>;
export type Categories = z.infer<typeof CategoriesSchema>;
