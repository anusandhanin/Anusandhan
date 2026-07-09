// Canonical AI exam-context formatter.
//
// Every AI consumer in Anusandhan must derive its exam grounding from this
// module — never from `exam_intelligence` / `user_exam_selection` directly.
//
// - `formatPrimaryExamBlock` renders the ExamContextProvider snapshot into
//   the structured system-prompt block described in the spec (Current Primary
//   Exam / Category / Stage / Source / Secondary Exams / Preferred Language).
// - `useAIExamContextBlock` is the client hook consumers can call to obtain
//   the ready-to-prepend string.
//
// The runtime auto-injection happens inside `<ExamContextBridge>` +
// `setAmbientExamContext(...)` in `@/lib/ai.functions`, so consumers do not
// need to pass exam context manually to individual generators.

import { useMemo } from "react";
import { useExamContext, type ExamContextValue } from "@/contexts/exam-context";

export function formatPrimaryExamBlock(ctx: ExamContextValue): string | null {
  const primary = ctx.currentPrimaryExam;
  if (!primary) return null;

  const lines: string[] = [];
  lines.push(`Current Primary Exam: ${primary.name}${primary.shortName ? ` (${primary.shortName})` : ""}`);
  if (ctx.examCategory?.name) lines.push(`Category: ${ctx.examCategory.name}`);
  if (ctx.examSlug) lines.push(`Slug: ${ctx.examSlug}`);
  lines.push(`Source: ${primary.source}`);

  if (ctx.secondaryExams.length) {
    const secs = ctx.secondaryExams
      .map((s) => s.shortName || s.name)
      .filter(Boolean)
      .join(", ");
    if (secs) lines.push(`Also Preparing: ${secs}`);
  }

  const profile = ctx.personalizationProfile;
  const preferredLanguage =
    (profile as { preferredLanguage?: string; preferred_language?: string } | null)?.preferredLanguage ??
    (profile as { preferred_language?: string } | null)?.preferred_language;
  if (preferredLanguage) lines.push(`Preferred Language: ${preferredLanguage}`);

  return lines.join("\n");
}

/**
 * Returns the primary-exam system-prompt block for the currently active
 * ExamContextProvider snapshot. Returns `null` until the learner has picked
 * a primary exam; consumers should treat that as "no exam grounding".
 */
export function useAIExamContextBlock(): string | null {
  const ctx = useExamContext();
  return useMemo(() => formatPrimaryExamBlock(ctx), [ctx]);
}
