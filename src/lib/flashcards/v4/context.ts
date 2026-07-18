/**
 * Context ribbon — answers "why am I seeing this card today?"
 *
 * Deterministic. Picks the single most meaningful reason from the
 * card's review state and metadata. Callers render the emoji + text.
 */

import type { Flashcard } from "../flashcard-store";

export type RibbonKind =
  | "due-today"
  | "frequently-forgotten"
  | "streak"
  | "retention-dropped"
  | "todays-lesson"
  | "previous-mistake"
  | "exam-priority"
  | "yesterday-session"
  | "new";

export type Ribbon = { kind: RibbonKind; icon: string; text: string };

export function deriveRibbon(
  card: Flashcard,
  ctx: { todaysTopic?: string; examPriorityTags?: string[] } = {},
): Ribbon {
  const r = card.review;
  const now = Date.now();
  const dueMs = Date.parse(r.due_at);
  const lastReviewedMs = r.last_reviewed_at ? Date.parse(r.last_reviewed_at) : 0;
  const isNew = !r.last_reviewed_at;
  const dayMs = 86_400_000;

  // Exam priority — declared tag match wins over other soft signals.
  if (ctx.examPriorityTags?.length) {
    const hit = ctx.examPriorityTags.find((t) =>
      card.tags.some((c) => c.toLowerCase() === t.toLowerCase()),
    );
    if (hit) return { kind: "exam-priority", icon: "🎯", text: `Important for ${hit}` };
  }

  if (r.lapses >= 3) {
    return { kind: "frequently-forgotten", icon: "⚠️", text: "Frequently forgotten" };
  }

  if (r.ease < 1.9 && r.repetition > 0) {
    return { kind: "retention-dropped", icon: "📉", text: "Retention dropped" };
  }

  if (
    ctx.todaysTopic &&
    (card.topic === ctx.todaysTopic ||
      card.tags.some((t) => t.toLowerCase() === ctx.todaysTopic!.toLowerCase()))
  ) {
    return { kind: "todays-lesson", icon: "🧠", text: "Connected to today's lesson" };
  }

  if (card.sources.some((s) => s.pyq_id || s.mock_id)) {
    return { kind: "previous-mistake", icon: "📝", text: "Appeared in previous mistakes" };
  }

  if (lastReviewedMs && now - lastReviewedMs <= dayMs * 1.5) {
    return { kind: "yesterday-session", icon: "📚", text: "From yesterday's study session" };
  }

  if (r.streak >= 3 && dueMs <= now) {
    return { kind: "streak", icon: "🔥", text: "Keep your streak" };
  }

  if (isNew) return { kind: "new", icon: "✨", text: "New card" };

  return { kind: "due-today", icon: "📅", text: "Due today" };
}
