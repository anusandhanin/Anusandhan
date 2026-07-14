/**
 * Content validator — checks that content assets (notes, flashcards,
 * quiz/mock questions, PYQs, reader passages, concept pages) link to
 * canonical concepts in the ULKL.
 *
 * The DPQT never scans a real content database; instead it accepts an
 * injected sampler so tests / CI can pass whatever fixture is convenient.
 */

import { conceptRegistry } from "@/lib/learning-knowledge";
import type { ConceptLink, QuestionConceptMap } from "@/lib/learning-knowledge";
import type { CheckResult, Finding } from "../types";
import { buildResult, finding, now } from "../util";

export interface ContentSample {
  contentType: ConceptLink["contentType"];
  contentId: string;
  linkedConceptIds: string[];
}

export interface ContentValidatorInput {
  samples?: ContentSample[];
  questionMaps?: QuestionConceptMap[];
}

export function validateContent(input: ContentValidatorInput = {}): CheckResult {
  const startedAt = now();
  const findings: Finding[] = [];
  const known = new Set(
    typeof conceptRegistry?.list === "function"
      ? conceptRegistry.list().map((c) => c.id)
      : [],
  );

  const samples = input.samples ?? [];
  const perType = new Map<string, { total: number; linked: number }>();
  for (const s of samples) {
    const stat = perType.get(s.contentType) ?? { total: 0, linked: 0 };
    stat.total += 1;
    if (s.linkedConceptIds.length > 0) stat.linked += 1;
    perType.set(s.contentType, stat);

    if (s.linkedConceptIds.length === 0) {
      findings.push(finding("content.unlinked", "content", "warn",
        `${s.contentType} '${s.contentId}' has no concept links`,
        { subject: s.contentId }));
    }
    for (const cid of s.linkedConceptIds) {
      if (known.size && !known.has(cid)) {
        findings.push(finding("content.link.broken", "content", "error",
          `${s.contentType} '${s.contentId}' links to unknown concept '${cid}'`,
          { subject: s.contentId }));
      }
    }
  }

  for (const q of input.questionMaps ?? []) {
    const linked = [...q.primary, ...q.secondary];
    if (linked.length === 0) {
      findings.push(finding("content.question.unlinked", "content", "warn",
        `${q.questionKind} question '${q.questionId}' has no concepts`, { subject: q.questionId }));
    }
    for (const c of linked) {
      if (known.size && !known.has(c)) {
        findings.push(finding("content.question.broken", "content", "error",
          `${q.questionKind} question '${q.questionId}' references unknown concept '${c}'`,
          { subject: q.questionId }));
      }
    }
  }

  const coverage = Object.fromEntries(
    Array.from(perType.entries()).map(([k, v]) => [k, v.total ? v.linked / v.total : 1]),
  );

  return buildResult({
    id: "dpqt.content.linking",
    name: "Content ↔ Concept linking",
    category: "content",
    findings,
    startedAt,
    metadata: { samples: samples.length, coverage },
  });
}
