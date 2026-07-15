/**
 * Raman Quest — replay intelligence.
 *
 * Same quest, six different purposes. Each mode maps to a hint the
 * generator receives when regenerating a variant blueprint.
 */
export type ReplayMode = "speed" | "accuracy" | "hard" | "weak" | "refresh" | "exam-sim";

export const REPLAY_MODES: Array<{
  mode: ReplayMode; label: string; hint: string; blurb: string;
}> = [
  { mode: "speed",    label: "Replay for Speed",       hint: "shorter items, faster tempo",  blurb: "Chase a faster clear." },
  { mode: "accuracy", label: "Replay for Accuracy",    hint: "subtler distractors",          blurb: "Aim for a perfect run." },
  { mode: "hard",     label: "Replay Hard Mode",       hint: "raise difficulty one notch",   blurb: "Push into intense territory." },
  { mode: "weak",     label: "Practice Weak Concepts", hint: "focus on weak conceptKeys",    blurb: "Target what tripped you up." },
  { mode: "refresh",  label: "Memory Refresh",         hint: "lighter recall pass",          blurb: "A short revisit to hold retention." },
  { mode: "exam-sim", label: "Exam Simulation",        hint: "exam-flavored prompts, strict", blurb: "Rehearse under exam conditions." },
];
