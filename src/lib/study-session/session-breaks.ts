/**
 * Break Engine — suggests breaks based on session duration, question
 * fatigue, reading fatigue and cognitive load. Deterministic; no timers.
 */

export type BreakSignal = {
  session_elapsed_ms: number;
  since_last_break_ms: number;
  recent_accuracy?: number;      // 0..1
  recent_hint_usage?: number;    // 0..N in last window
  reading_wpm_drop?: number;     // 0..1 (fraction below baseline)
  cognitive_load?: number;       // 0..1
};

export type BreakSuggestion = {
  should_break: boolean;
  kind: "micro" | "short" | "long" | "none";
  minutes: number;
  reason: string;
};

const MICRO_AFTER = 25 * 60 * 1000;
const LONG_AFTER  = 90 * 60 * 1000;

export function suggestBreak(s: BreakSignal): BreakSuggestion {
  if (s.since_last_break_ms >= LONG_AFTER) {
    return { should_break: true, kind: "long", minutes: 15, reason: "Long stretch without a break." };
  }
  if ((s.cognitive_load ?? 0) > 0.75) {
    return { should_break: true, kind: "short", minutes: 8, reason: "High cognitive load detected." };
  }
  if ((s.recent_accuracy ?? 1) < 0.4 && (s.recent_hint_usage ?? 0) > 2) {
    return { should_break: true, kind: "short", minutes: 5, reason: "Accuracy dip with heavy hint usage." };
  }
  if ((s.reading_wpm_drop ?? 0) > 0.3) {
    return { should_break: true, kind: "micro", minutes: 3, reason: "Reading speed dropping — fatigue signal." };
  }
  if (s.since_last_break_ms >= MICRO_AFTER) {
    return { should_break: true, kind: "micro", minutes: 3, reason: "Pomodoro window elapsed." };
  }
  return { should_break: false, kind: "none", minutes: 0, reason: "Keep going." };
}
