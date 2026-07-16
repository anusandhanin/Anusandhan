/**
 * Today's Focus — deterministic mission generator.
 *
 * Composes ONE personalized mission from the existing RamanContext.
 * Never generic. Never robotic. Never asks the learner to repeat info.
 *
 * Ranking rules (highest priority first):
 *   1. Overdue revision  → "Revise <topic>"
 *   2. Weak topic        → "Revise <topic>"
 *   3. Due-today items   → "Complete today's revision"
 *   4. Chapter in progress → "Finish <chapter>"
 *   5. Fallback          → "Ask Raman anything"
 *
 * Two extra micro-tasks are added when available so a session feels
 * like a real study block (drill + review) rather than a single click.
 */

import type { RamanContextSnapshot } from "@/lib/raman-context";

export type MissionTask = {
  id: string;
  title: string;
  minutes: number;
  reason?: string;
};

export type FocusMission = {
  headline: string;
  tasks: MissionTask[];
  total_minutes: number;
  primary_href: string;
  primary_params?: Record<string, string>;
  primary_search?: Record<string, string>;
  cta_label: string;
  rationale: string;
};

export function generateTodaysFocus(ctx: RamanContextSnapshot): FocusMission {
  const si = ctx.si;
  const weak = si?.mastery?.weak?.[0];
  const overdue = si?.revision?.overdue?.[0];
  const dueToday = si?.revision?.due_today ?? [];
  const rec = si?.recommendations?.[0];
  const chapter = ctx.chapter;

  const tasks: MissionTask[] = [];
  let headline = "Today's focus";
  let cta = "Start session";
  let href = "/raman/tutor";
  let rationale = "One focused block covers what matters today.";

  if (overdue) {
    headline = `Revise ${overdue.title}`;
    tasks.push({ id: `revise-${overdue.concept_id}`, title: `Revise ${overdue.title}`, minutes: 20, reason: "Overdue revision" });
    rationale = `${overdue.title} is overdue — clearing it protects last week's mastery.`;
  } else if (weak) {
    headline = `Recover ${weak.title}`;
    tasks.push({ id: `revise-${weak.concept_id}`, title: `Revise ${weak.title}`, minutes: 20, reason: "Weakest concept" });
    rationale = `${weak.title} is your weakest concept right now — a short pass will lift accuracy fastest.`;
  } else if (dueToday.length) {
    headline = "Clear today's revision";
    tasks.push({ id: "revise-today", title: `Revise ${dueToday.length} due topic${dueToday.length > 1 ? "s" : ""}`, minutes: 25, reason: "Due today" });
    rationale = "Today's revision keeps your spaced-repetition curve honest.";
  } else if (chapter?.label) {
    headline = `Finish ${chapter.label}`;
    tasks.push({ id: `chapter-${chapter.chapter_id ?? "current"}`, title: `Continue ${chapter.label}`, minutes: 30, reason: "In progress" });
    rationale = `You're mid-way through ${chapter.label}. Finishing it beats starting something new.`;
    href = chapter.href ?? "/raman/tutor";
  } else if (rec?.title) {
    headline = rec.title;
    tasks.push({ id: rec.id ?? "rec", title: rec.title, minutes: rec.estimated_minutes ?? 20, reason: rec.reason ?? undefined });
    if (rec.reason) rationale = rec.reason;
  } else {
    headline = "Start your first Raman session";
    tasks.push({ id: "kickoff", title: "Ask Raman anything", minutes: 15, reason: "Get started" });
    rationale = "Once you attempt a few questions, Raman will build your daily mission from your own data.";
    cta = "Ask Raman";
  }

  // Add complementary tasks so a mission feels like a real study block.
  if (tasks[0]?.reason !== "Due today" && dueToday.length) {
    tasks.push({ id: "pyq", title: `Attempt 10 PYQs`, minutes: 15, reason: "Practice" });
  } else if (!tasks.some((t) => /pyq|quiz|practice/i.test(t.title))) {
    tasks.push({ id: "pyq", title: "Attempt 10 PYQs", minutes: 15, reason: "Practice" });
  }
  if ((si?.performance?.mock_history?.length ?? 0) > 0) {
    tasks.push({ id: "mock-review", title: "Review one mock question you missed", minutes: 13, reason: "Reflect" });
  }

  const total_minutes = tasks.reduce((n, t) => n + t.minutes, 0);
  return { headline, tasks, total_minutes, primary_href: href, cta_label: cta, rationale };
}
