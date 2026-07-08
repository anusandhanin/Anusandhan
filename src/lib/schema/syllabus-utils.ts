// Schema-level utilities for the canonical syllabus graph.
//
// This module contains ONLY structural helpers — no business logic,
// no scoring, no AI decisions. Use it at every boundary where a
// syllabus graph enters or leaves the system.

import { z } from "zod";
import { SYLLABUS_SCHEMA_VERSION, SyllabusSchema } from "./syllabus-schema";
import type {
  ChapterNode,
  GraphStatistics,
  SubjectNode,
  SyllabusGraph,
  TopicNode,
} from "./syllabus-types";

// ---- Validation ------------------------------------------------------------

export function validateSyllabus(data: unknown): z.SafeParseReturnType<unknown, SyllabusGraph> {
  return SyllabusSchema.safeParse(data);
}

export function safeParseSyllabus(data: unknown): SyllabusGraph | null {
  const r = SyllabusSchema.safeParse(data);
  return r.success ? r.data : null;
}

export function assertValidSyllabus(data: unknown): SyllabusGraph {
  const r = SyllabusSchema.safeParse(data);
  if (!r.success) {
    throw new Error(`Invalid syllabus graph: ${r.error.issues.map((i) => i.message).join("; ")}`);
  }
  return r.data;
}

/**
 * Ensure the tree has a `meta.schema_version`, defaulting to the current
 * canonical version. Never rewrites existing metadata. Idempotent.
 */
export function normalizeSyllabus(data: unknown): SyllabusGraph {
  const parsed = assertValidSyllabus(data);
  const meta = (parsed.meta ?? {}) as SyllabusGraph["meta"] & Record<string, unknown>;
  return {
    ...parsed,
    meta: {
      ...meta,
      schema_version: meta?.schema_version ?? SYLLABUS_SCHEMA_VERSION,
    },
  };
}

// ---- Traversal -------------------------------------------------------------

export function flattenSubjects(tree: SyllabusGraph): SubjectNode[] {
  return tree.subjects ?? [];
}

export function flattenChapters(tree: SyllabusGraph): ChapterNode[] {
  const out: ChapterNode[] = [];
  for (const s of tree.subjects ?? []) {
    for (const u of s.units ?? []) {
      for (const c of u.chapters ?? []) out.push(c);
    }
  }
  return out;
}

export function flattenTopics(tree: SyllabusGraph): TopicNode[] {
  const out: TopicNode[] = [];
  for (const c of flattenChapters(tree)) {
    for (const t of c.topics ?? []) out.push(t);
  }
  return out;
}

export function getSubjectById(tree: SyllabusGraph, id: string): SubjectNode | undefined {
  return (tree.subjects ?? []).find((s) => s.id === id);
}

export function getChapterById(tree: SyllabusGraph, id: string): ChapterNode | undefined {
  return flattenChapters(tree).find((c) => c.id === id);
}

export function getTopicById(tree: SyllabusGraph, id: string): TopicNode | undefined {
  return flattenTopics(tree).find((t) => t.id === id);
}

// ---- Counts ----------------------------------------------------------------

export function countSubjects(tree: SyllabusGraph): number {
  return flattenSubjects(tree).length;
}
export function countChapters(tree: SyllabusGraph): number {
  return flattenChapters(tree).length;
}
export function countTopics(tree: SyllabusGraph): number {
  return flattenTopics(tree).length;
}

// ---- Semantic / keyword collectors ----------------------------------------

export function collectSemanticTags(tree: SyllabusGraph): string[] {
  const set = new Set<string>();
  for (const t of flattenTopics(tree)) for (const tag of t.semantic_tags ?? []) set.add(tag);
  return [...set];
}

export function collectKeywords(tree: SyllabusGraph): string[] {
  const set = new Set<string>();
  for (const t of flattenTopics(tree)) for (const k of t.keywords ?? []) set.add(k);
  return [...set];
}

// ---- Graph stats -----------------------------------------------------------

const DIFF_SCORE: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3, "Very Hard": 4 };

export function calculateGraphStatistics(tree: SyllabusGraph): GraphStatistics {
  let subjects = 0, units = 0, chapters = 0, topics = 0, subtopics = 0;
  let diffSum = 0, diffCount = 0, confSum = 0, confCount = 0;
  let studyHours = 0, revisionHours = 0;
  let hiWeight = 0, mustStudy = 0, easyMarks = 0;
  for (const s of tree.subjects ?? []) {
    subjects++;
    for (const u of s.units ?? []) {
      units++;
      for (const c of u.chapters ?? []) {
        chapters++;
        for (const t of c.topics ?? []) {
          topics++;
          subtopics += t.subtopics?.length ?? 0;
          if (t.difficulty && DIFF_SCORE[t.difficulty]) {
            diffSum += DIFF_SCORE[t.difficulty]; diffCount++;
          }
          if (typeof t.confidence_score === "number") { confSum += t.confidence_score; confCount++; }
          if (t.study_hours?.total) studyHours += t.study_hours.total;
          if (t.study_hours?.revision) revisionHours += t.study_hours.revision;
          const labels = t.labels ?? [];
          if (typeof t.weightage === "number" && t.weightage >= 8) hiWeight++;
          if (labels.includes("Must Study")) mustStudy++;
          if (labels.includes("Easy Marks")) easyMarks++;
        }
      }
    }
  }
  return {
    subjects, units, chapters, topics, subtopics,
    avg_difficulty: diffCount ? +(diffSum / diffCount).toFixed(2) : 0,
    avg_confidence: confCount ? +(confSum / confCount).toFixed(2) : 0,
    total_study_hours: +studyHours.toFixed(1),
    total_revision_hours: +revisionHours.toFixed(1),
    high_weightage_topics: hiWeight,
    must_study_topics: mustStudy,
    easy_marks_topics: easyMarks,
  };
}

// ---- Graph integrity -------------------------------------------------------

export function isValidPrerequisiteGraph(tree: SyllabusGraph): boolean {
  const ids = new Set(flattenTopics(tree).map((t) => t.id));
  const adj = new Map<string, string[]>();
  for (const e of tree.prerequisite_graph ?? []) {
    if (!ids.has(e.from) || !ids.has(e.to)) return false;
    (adj.get(e.from) ?? adj.set(e.from, []).get(e.from)!).push(e.to);
  }
  const WHITE = 0, GRAY = 1, BLACK = 2;
  const color = new Map<string, number>();
  const dfs = (n: string): boolean => {
    color.set(n, GRAY);
    for (const m of adj.get(n) ?? []) {
      const c = color.get(m) ?? WHITE;
      if (c === GRAY) return false;
      if (c === WHITE && !dfs(m)) return false;
    }
    color.set(n, BLACK);
    return true;
  };
  for (const n of ids) {
    if ((color.get(n) ?? WHITE) === WHITE && !dfs(n)) return false;
  }
  return true;
}

export function findOrphanNodes(tree: SyllabusGraph): string[] {
  const ids = new Set(flattenTopics(tree).map((t) => t.id));
  const orphans: string[] = [];
  for (const t of flattenTopics(tree)) {
    for (const key of ["prerequisites", "next_topics", "related_topics", "revision_topics"] as const) {
      for (const ref of (t[key] ?? []) as string[]) {
        if (!ids.has(ref)) orphans.push(`${t.id}:${key}:${ref}`);
      }
    }
  }
  return orphans;
}

export function findDuplicateNames(tree: SyllabusGraph): string[] {
  const dupes: string[] = [];
  for (const s of tree.subjects ?? []) {
    const chSeen = new Set<string>();
    for (const u of s.units ?? []) {
      for (const c of u.chapters ?? []) {
        if (chSeen.has(c.name)) dupes.push(`chapter:${s.name}/${c.name}`);
        chSeen.add(c.name);
        const tSeen = new Set<string>();
        for (const t of c.topics ?? []) {
          if (tSeen.has(t.name)) dupes.push(`topic:${c.name}/${t.name}`);
          tSeen.add(t.name);
        }
      }
    }
  }
  return dupes;
}

// ---- Migration scaffolding -------------------------------------------------
//
// Future schema versions register migrations here. The current baseline is
// v2.0 — no migrations are implemented yet. Add `migrateV2ToV3` etc. when
// introducing the next version and wire them into `migrateSyllabus`.

export type SyllabusMigration = (data: any) => any;

export const MIGRATIONS: Record<string, SyllabusMigration> = {
  // "1.0->2.0": migrateV1ToV2,
};

export function migrateSyllabus(data: any, targetVersion: string = SYLLABUS_SCHEMA_VERSION): any {
  // Baseline: return as-is. Real migrations should be chained through
  // MIGRATIONS in order and finally re-validated with assertValidSyllabus.
  const current = data?.meta?.schema_version ?? "2.0";
  if (current === targetVersion) return data;
  return data;
}
