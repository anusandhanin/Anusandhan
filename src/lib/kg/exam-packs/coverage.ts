import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { CoverageReport, PackValidationIssue, ExamPackManifest } from "./types";
import { findDuplicates } from "../corpus/dedup";

const countByType = (graph: KnowledgeGraph, exam: string, type: string) =>
  graph.allEntities().filter((e) => e.type === type && e.metadata.exam === exam).length;

export function computeCoverage(graph: KnowledgeGraph, manifest: ExamPackManifest): CoverageReport {
  const exam = manifest.examId;
  const subjects = countByType(graph, exam, "Subject");
  const chapters = countByType(graph, exam, "Chapter");
  const topics = countByType(graph, exam, "Topic");
  const concepts = countByType(graph, exam, "Concept");
  const formulae = countByType(graph, exam, "Formula");
  const pyqs = countByType(graph, exam, "PreviousYearQuestion");
  const questions = pyqs + countByType(graph, exam, "PracticeQuestion");
  const notes = countByType(graph, exam, "Document");
  const flashcards = countByType(graph, exam, "Flashcard");
  const mindMaps = countByType(graph, exam, "MindMap");
  const expectedTopics = manifest.curriculum
    .flatMap((c) => flattenTopics(c)).length || 1;
  return {
    subjects, chapters, topics, concepts, formulae, questions,
    pyqs, notes, flashcards, mindMaps,
    curriculumCoverage: Math.min(1, topics / expectedTopics),
  };
}

function flattenTopics(node: ExamPackManifest["curriculum"][number]): unknown[] {
  const kids = node.children ?? [];
  const here = node.level === "Topic" || node.level === "Subtopic" ? [node] : [];
  return [...here, ...kids.flatMap(flattenTopics)];
}

export function validatePack(graph: KnowledgeGraph, manifest: ExamPackManifest): PackValidationIssue[] {
  const issues: PackValidationIssue[] = [];
  const coverage = computeCoverage(graph, manifest);
  if (coverage.subjects === 0) issues.push({ kind: "missing_subjects", severity: "error", message: "no subjects imported" });
  if (coverage.chapters === 0) issues.push({ kind: "missing_chapters", severity: "warn", message: "no chapters imported" });
  if (coverage.curriculumCoverage < 0.5) issues.push({
    kind: "incomplete_coverage", severity: "warn",
    message: `topic coverage is ${(coverage.curriculumCoverage * 100).toFixed(0)}%`,
  });
  for (const c of findDuplicates(graph)) {
    if (c.canonical.metadata.exam !== manifest.examId) continue;
    const kind =
      c.canonical.type === "Concept" ? "duplicate_concepts" :
      c.canonical.type === "Topic" || c.canonical.type === "Subtopic" ? "duplicate_topics" :
      c.canonical.type === "PracticeQuestion" || c.canonical.type === "PreviousYearQuestion" ? "duplicate_questions" :
      null;
    if (!kind) continue;
    issues.push({ kind, severity: "info", message: `${c.duplicates.length} duplicate ${c.canonical.type}`, entityId: c.canonical.id });
  }
  for (const e of graph.allEntities()) {
    if (e.metadata.exam !== manifest.examId) continue;
    if (e.citations.length === 0) issues.push({ kind: "missing_citation", severity: "info", message: `no citation for ${e.title}`, entityId: e.id });
    if (e.confidenceScore < 0.4) issues.push({ kind: "low_confidence", severity: "warn", message: `low confidence: ${e.title}`, entityId: e.id });
  }
  return issues;
}
