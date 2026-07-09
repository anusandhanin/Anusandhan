/**
 * Reader Follow-up Extractor.
 *
 * Small deterministic parser that produces follow-up prompts a student can
 * click after an answer. Runs client-side, no extra AI call.
 */

import type { ReaderContext, ReaderAIAction } from "./reader-ai-types";

export function suggestFollowups(
  ctx: ReaderContext,
  action: ReaderAIAction,
  text: string,
): string[] {
  const followups = new Set<string>();

  const questionMatches = text.match(/[A-Z][^.?!\n]{6,120}\?/g) ?? [];
  for (const q of questionMatches.slice(0, 3)) followups.add(q.trim());

  if (action !== "flashcards") followups.add("Turn this into flashcards");
  if (action !== "mcqs") followups.add("Quiz me on this");
  if (action !== "simplify" && action !== "explain") followups.add("Simplify further");
  if (ctx.student.language === "en") followups.add("Explain in Hindi");
  if (ctx.mastery.weak_topics[0]) followups.add(`Connect this to ${ctx.mastery.weak_topics[0]}`);

  return [...followups].slice(0, 5);
}
