/**
 * RC7 Completion Vocabulary — one shared set of endings so every
 * finished workflow celebrates *learning*, not software.
 *
 * Import the phrase, never invent one. Copy edits happen here.
 */

export type CompletionKind =
  | "mission"
  | "chapter"
  | "mock"
  | "revision"
  | "notes"
  | "flashcards"
  | "quiz"
  | "conversation"
  | "focus-session";

export interface CompletionCopy {
  title: string;
  body: string;
  /** Tone hint for surfaces that render an emoji-free celebration. */
  tone: "calm" | "warm" | "proud";
}

const COPY: Record<CompletionKind, CompletionCopy> = {
  mission:        { title: "Today's mission complete", body: "You showed up. That's how mastery compounds.", tone: "proud" },
  chapter:        { title: "Chapter finished",         body: "Every concept here now belongs to you.",       tone: "proud" },
  mock:           { title: "Mock completed",           body: "The real work begins in the review.",           tone: "calm"  },
  revision:       { title: "Revision done",            body: "Memory refreshed. You'll remember longer for it.", tone: "warm"  },
  notes:          { title: "Notes saved",              body: "Your understanding, captured in your own words.", tone: "calm"  },
  flashcards:     { title: "Cards ready",              body: "Raman will surface these when your memory needs them.", tone: "calm" },
  quiz:           { title: "Quiz complete",            body: "Weak spots noted — we'll revisit them together.", tone: "warm" },
  conversation:   { title: "Raman remembered this",    body: "This thread is in your memory, ready when you return.", tone: "warm" },
  "focus-session":{ title: "Focus session complete",   body: "Deep work compounds. See you tomorrow.",         tone: "calm"  },
};

export function completionCopy(kind: CompletionKind): CompletionCopy {
  return COPY[kind];
}
