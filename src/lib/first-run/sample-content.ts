/**
 * First-Run — sample content.
 *
 * Read-only demo items shown ONLY when a student has no data yet. They
 * do NOT write to the database; they are labelled as examples and link
 * into the matching workspace so the student can create the real thing.
 */

export type SampleItem = {
  id: string;
  kind: "note" | "flashcards" | "mindmap" | "quiz" | "notebook";
  title: string;
  summary: string;
  emoji: string;
  ctaLabel: string;
  ctaTo: string;
};

export const SAMPLE_CONTENT: readonly SampleItem[] = [
  {
    id: "sample-note",
    kind: "note",
    title: "Example: The Preamble of the Constitution",
    summary: "A crisp, structured note with headings, key terms and mnemonics.",
    emoji: "📝",
    ctaLabel: "Generate my first note",
    ctaTo: "/notes",
  },
  {
    id: "sample-flashcards",
    kind: "flashcards",
    title: "Example: Fundamental Rights — 12 cards",
    summary: "Spaced-recall cards, each with a hint and a source.",
    emoji: "🎴",
    ctaLabel: "Create my flashcards",
    ctaTo: "/flashcards",
  },
  {
    id: "sample-mindmap",
    kind: "mindmap",
    title: "Example: Cell Structure at a glance",
    summary: "See how concepts branch and connect.",
    emoji: "🕸",
    ctaLabel: "Build a mind map",
    ctaTo: "/mind-maps",
  },
  {
    id: "sample-quiz",
    kind: "quiz",
    title: "Example: 5-question Kinematics warm-up",
    summary: "Short, adaptive, with instant explanations.",
    emoji: "🎯",
    ctaLabel: "Take my first quiz",
    ctaTo: "/quiz",
  },
  {
    id: "sample-notebook",
    kind: "notebook",
    title: "Example: Polity notebook",
    summary: "Notes, flashcards and quizzes grouped by subject.",
    emoji: "📚",
    ctaLabel: "Open my notebook",
    ctaTo: "/notes/notebook",
  },
] as const;
