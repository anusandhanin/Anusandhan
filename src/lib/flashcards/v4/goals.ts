/**
 * Generation goals — shape the drafting prompt for Raman so a
 * "Revision" set feels different from an "Interview" set.
 */

export type GenerationGoal =
  | "revision"
  | "exam"
  | "interview"
  | "memorization"
  | "understanding";

export const GOAL_PRESETS: {
  id: GenerationGoal;
  label: string;
  copy: string;
  promptFragment: string;
}[] = [
  {
    id: "revision",
    label: "Revision",
    copy: "Quick recall of the essentials",
    promptFragment: "Focus on core facts a student should retain for quick recall.",
  },
  {
    id: "exam",
    label: "Exam",
    copy: "PYQ-style, high-yield",
    promptFragment: "Favour high-yield, previous-year-style questions with precise answers.",
  },
  {
    id: "interview",
    label: "Interview",
    copy: "Conceptual, follow-up ready",
    promptFragment: "Frame cards as short conceptual prompts an interviewer might ask.",
  },
  {
    id: "memorization",
    label: "Memorization",
    copy: "Definitions, formulas, mnemonics",
    promptFragment: "Prioritise definitions, formulas, dates, and mnemonics.",
  },
  {
    id: "understanding",
    label: "Understanding",
    copy: "Why & how, connections",
    promptFragment: "Emphasise cause-effect, connections, and reasoning over rote recall.",
  },
];
