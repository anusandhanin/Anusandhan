/**
 * RC3 Content Lifecycle — pure helpers that classify and gate
 * publishable content. No database writes; consumers persist as
 * they wish.
 */

import type { ContentMeta, ContentStatus } from "./types";

const ALLOWED: Record<ContentStatus, ContentStatus[]> = {
  draft: ["review", "archived"],
  review: ["approved", "draft", "archived"],
  approved: ["published", "review", "archived"],
  published: ["deprecated", "review"],
  deprecated: ["archived", "review"],
  archived: [],
};

export function canTransition(from: ContentStatus, to: ContentStatus): boolean {
  return ALLOWED[from]?.includes(to) ?? false;
}

export function transition(meta: ContentMeta, to: ContentStatus): ContentMeta {
  if (!canTransition(meta.status, to)) {
    throw new Error(`Illegal transition ${meta.status} → ${to}`);
  }
  return { ...meta, status: to, lastUpdatedAt: new Date().toISOString() };
}

export function isSurfaceable(meta: ContentMeta): boolean {
  return meta.status === "published" && meta.confidence >= 0.5;
}

export function surfacingWarnings(meta: ContentMeta): string[] {
  const w: string[] = [...(meta.warnings ?? [])];
  if (meta.status !== "published") w.push(`Content is ${meta.status}, not published`);
  if (meta.confidence < 0.5) w.push(`Low confidence (${(meta.confidence * 100).toFixed(0)}%)`);
  const ageDays =
    (Date.now() - new Date(meta.lastUpdatedAt).getTime()) / 86_400_000;
  if (ageDays > 365) w.push(`Not updated in ${Math.round(ageDays)} days`);
  return w;
}

export interface QualityFinding {
  contentId: string;
  code:
    | "duplicate" | "outdated" | "broken-link" | "missing-explanation"
    | "weak-question" | "incorrect-tag" | "missing-prerequisite"
    | "low-quality-flashcard" | "missing-example" | "incomplete-chapter";
  detail: string;
}

export interface QAContext {
  linkResolver?: (url: string) => Promise<boolean>;
  duplicates?: Set<string>;
}

/** Deterministic content QA passes; extend as new rules land. */
export function runContentQA(meta: ContentMeta, ctx: QAContext = {}): QualityFinding[] {
  const findings: QualityFinding[] = [];
  const ageDays =
    (Date.now() - new Date(meta.lastUpdatedAt).getTime()) / 86_400_000;
  if (ageDays > 540) {
    findings.push({ contentId: meta.id, code: "outdated", detail: `Not updated in ${Math.round(ageDays)} days` });
  }
  if (ctx.duplicates?.has(meta.id)) {
    findings.push({ contentId: meta.id, code: "duplicate", detail: "Duplicate of another content id" });
  }
  if (meta.kind === "concept" && !(meta.linkedConcepts?.length ?? 0)) {
    findings.push({ contentId: meta.id, code: "missing-prerequisite", detail: "Concept has no linked concepts" });
  }
  if (meta.kind === "flashcard" && (meta.estimatedMinutes ?? 0) > 5) {
    findings.push({ contentId: meta.id, code: "low-quality-flashcard", detail: "Flashcard too long to review" });
  }
  return findings;
}
