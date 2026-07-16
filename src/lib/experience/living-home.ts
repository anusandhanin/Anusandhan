/**
 * Living Home — time-of-day / season resolver (RC1 Experience).
 *
 * A tiny, pure module that describes what Home should emphasize *right
 * now*. Consumers (Home hero, greeting, ambient tint) read from it;
 * nothing is imposed globally.
 */

export type DayPhase = "morning" | "afternoon" | "evening" | "night";
export type SeasonalMode = "normal" | "exam-countdown" | "revision-mode" | "streak-active";

export interface LivingHomeContext {
  phase: DayPhase;
  greeting: string;
  emphasis: "plan" | "continue" | "practice" | "reflect";
  seasonal: SeasonalMode;
  /** Days remaining to next exam, if known. */
  days_to_exam?: number;
  /** Current daily/weekly streak, if any. */
  streak_days?: number;
  /** Short one-line hint the Home hero can render below the greeting. */
  hint: string;
}

export interface LivingHomeInput {
  now?: Date;
  exam_date?: string | Date | null;
  streak_days?: number;
  in_revision_mode?: boolean;
}

export function resolveDayPhase(now = new Date()): DayPhase {
  const h = now.getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}

function greetingFor(phase: DayPhase): string {
  switch (phase) {
    case "morning":   return "Good morning";
    case "afternoon": return "Good afternoon";
    case "evening":   return "Good evening";
    case "night":     return "Winding down";
  }
}

function emphasisFor(phase: DayPhase): LivingHomeContext["emphasis"] {
  switch (phase) {
    case "morning":   return "plan";
    case "afternoon": return "continue";
    case "evening":   return "practice";
    case "night":     return "reflect";
  }
}

function seasonalFor(input: LivingHomeInput, days_to_exam?: number): SeasonalMode {
  if (typeof days_to_exam === "number" && days_to_exam <= 30) return "exam-countdown";
  if (input.in_revision_mode) return "revision-mode";
  if ((input.streak_days ?? 0) >= 3) return "streak-active";
  return "normal";
}

function hintFor(phase: DayPhase, seasonal: SeasonalMode, days?: number): string {
  if (seasonal === "exam-countdown" && typeof days === "number") {
    return days <= 7 ? `Final week — stay calm and revise smart.` : `${days} days to your exam — pace yourself.`;
  }
  if (seasonal === "revision-mode") return "Revision mode is on — small, frequent sessions win.";
  if (seasonal === "streak-active") return "Your streak is going strong. One short session keeps it alive.";
  switch (phase) {
    case "morning":   return "Plan a short, meaningful session before things get busy.";
    case "afternoon": return "Pick up exactly where you left off.";
    case "evening":   return "A little practice locks in what you learned today.";
    case "night":     return "A brief reflection is worth more than a long session.";
  }
}

export function resolveLivingHome(input: LivingHomeInput = {}): LivingHomeContext {
  const now = input.now ?? new Date();
  const phase = resolveDayPhase(now);
  let days_to_exam: number | undefined;
  if (input.exam_date) {
    const d = input.exam_date instanceof Date ? input.exam_date : new Date(input.exam_date);
    if (!Number.isNaN(d.getTime())) {
      days_to_exam = Math.max(0, Math.ceil((d.getTime() - now.getTime()) / 86_400_000));
    }
  }
  const seasonal = seasonalFor(input, days_to_exam);
  return {
    phase,
    greeting: greetingFor(phase),
    emphasis: emphasisFor(phase),
    seasonal,
    days_to_exam,
    streak_days: input.streak_days,
    hint: hintFor(phase, seasonal, days_to_exam),
  };
}
