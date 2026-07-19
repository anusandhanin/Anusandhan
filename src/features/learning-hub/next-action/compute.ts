/**
 * Smart Next Action — one recommendation, highest priority.
 * Priority order:
 *   1. Continue Mock (any in-flight mock in recent 3 days)
 *   2. Revise (overdue revision items exist)
 *   3. Take Quiz (confidence gap detected)
 *   4. Generate Flashcards (weak topic without existing flashcards)
 *   5. Open Notes (light day — pick top strong subject to build)
 */
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { buildRevisionQueue } from "../revision/queue";

export type NextActionKind = "mock" | "revise" | "quiz" | "flashcards" | "notes";

export interface NextAction {
  kind: NextActionKind;
  headline: string;
  reason: string;
  ctaLabel: string;
  ctaHref: string;
  meta?: string;
}

const DAY = 86_400_000;

export function computeNextAction(data: LearningHubData): NextAction {
  // 1. In-flight mock
  const recentMock = data.recent.find(
    (r) =>
      r.source === "mock" &&
      r.mock_name &&
      Date.now() - new Date(r.occurred_at).getTime() < 3 * DAY,
  );
  if (recentMock) {
    return {
      kind: "mock",
      headline: "Finish where you left off",
      reason: `You have unfinished questions in ${recentMock.mock_name}. Momentum matters.`,
      ctaLabel: "Continue mock",
      ctaHref: "/ai/mock-tests",
      meta: recentMock.mock_name ?? undefined,
    };
  }

  // 2. Overdue revision
  const queue = buildRevisionQueue(data);
  const overdue = queue.filter((q) => q.bucket === "overdue");
  if (overdue.length >= 1) {
    const top = overdue[0]!;
    return {
      kind: "revise",
      headline: `Revise ${top.concept} first`,
      reason: `${overdue.length} concept${overdue.length === 1 ? " is" : "s are"} past due · retention on this one is ${top.retentionScore}%.`,
      ctaLabel: "Start revision",
      ctaHref: top.href,
      meta: top.subject ?? undefined,
    };
  }

  // 3. Confidence gap → quiz
  const c = data.confidence;
  const hcTotal = c.hc_correct + c.hc_wrong;
  if (hcTotal >= 6 && c.hc_correct / hcTotal < 0.6) {
    return {
      kind: "quiz",
      headline: "Test your confident answers",
      reason: "You got a chunk of high-confidence answers wrong. A 10-question quiz surfaces the gaps.",
      ctaLabel: "Take a quiz",
      ctaHref: "/quizzes",
    };
  }

  // 4. Weak topic → flashcards
  const weak = data.weak_topics[0];
  if (weak && weak.topic) {
    return {
      kind: "flashcards",
      headline: `Build flashcards for ${weak.topic}`,
      reason: `${weak.mistakes} recent misses. Spaced repetition will drop that count fast.`,
      ctaLabel: "Generate flashcards",
      ctaHref: `/flashcards?topic=${encodeURIComponent(weak.topic)}`,
      meta: weak.subject ?? undefined,
    };
  }

  // 5. Fallback → notes on strongest topic
  const strong = data.strong_topics[0];
  return {
    kind: "notes",
    headline: strong?.topic
      ? `Extend your notes on ${strong.topic}`
      : "Open your notes",
    reason: strong?.topic
      ? "You're strong here — deepen the explanation and it becomes a teaching-grade note."
      : "Nothing urgent right now. Notes keep the momentum going.",
    ctaLabel: "Open notes",
    ctaHref: "/notes",
    meta: strong?.subject ?? undefined,
  };
}
