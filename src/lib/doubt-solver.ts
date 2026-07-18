// Client-side doubt-solver store (localStorage).

import type { ChatCitation } from "@/lib/ai-client";

export type DoubtMode =
  | "simple" | "detailed" | "step" | "hint" | "teacher" | "exam"
  | "board" | "competitive" | "mcq" | "viva" | "interview";

export const DOUBT_MODES: { id: DoubtMode; label: string; desc: string; icon: string }[] = [
  { id: "simple",      label: "Explain Simply",       desc: "Plain language, short.",              icon: "💡" },
  { id: "step",        label: "Step-by-Step",         desc: "Numbered solution path.",             icon: "🪜" },
  { id: "detailed",    label: "Detailed",             desc: "Full breakdown with context.",        icon: "📖" },
  { id: "hint",        label: "Hint Only",            desc: "Nudge, no answer.",                   icon: "🔍" },
  { id: "teacher",     label: "Teacher Mode",         desc: "Socratic, asks back.",                icon: "🧑‍🏫" },
  { id: "exam",        label: "Exam Answer",          desc: "Marking-scheme style.",               icon: "🎓" },
  { id: "board",       label: "Board Answer",         desc: "CBSE/State board format.",            icon: "🏛" },
  { id: "competitive", label: "Competitive",          desc: "JEE/NEET/UPSC-style rigor.",          icon: "🏆" },
  { id: "mcq",         label: "MCQ Explanation",      desc: "Why the right option, why not others.",icon: "🔤" },
  { id: "viva",        label: "Viva",                 desc: "Short, oral-exam answers.",           icon: "🎙" },
  { id: "interview",   label: "Interview",            desc: "Structured, conversational answer.",  icon: "💼" },
];

export type DoubtOcrInfo = {
  subject?: string;
  subjectLabel?: string;
  confidence?: number;
  extractedText?: string;
};

export type DoubtMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  mode?: DoubtMode;
  attachments?: { name: string; type: string }[];
  metadata?: {
    citations?: ChatCitation[];
    imageDataUrl?: string;
    ocr?: DoubtOcrInfo;
  } | null;
  createdAt: number;
};

export type DoubtThread = {
  id: string;
  title: string;
  subject?: string;
  messages: DoubtMessage[];
  createdAt: number;
  updatedAt: number;
};

const LS = "anusandhan.doubts.v1";

export function loadDoubts(): DoubtThread[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(LS) || "[]"); } catch { return []; }
}
export function saveDoubts(t: DoubtThread[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS, JSON.stringify(t));
}

export function placeholderAnswer(q: string, mode: DoubtMode): string {
  const intros: Record<DoubtMode, string> = {
    simple:      "Here's the simple version:",
    detailed:    "Detailed walkthrough:",
    step:        "Step-by-step solution:",
    hint:        "Hint:",
    teacher:     "Let's think together — first, what do you already know about this?",
    exam:        "Marking-scheme answer:",
    board:       "Board-answer format:",
    competitive: "Competitive-exam solution:",
    mcq:         "MCQ explanation:",
    viva:        "Viva answer:",
    interview:   "Interview-style answer:",
  };
  const body: Record<DoubtMode, string> = {
    simple:      `In short, **${q.slice(0, 60)}** is best understood by isolating the key idea, then applying it to the given values.`,
    detailed:    `**Concept.** ${q}\n\n1. Identify the unknown.\n2. List the given data.\n3. Recall the governing relation.\n4. Substitute carefully and simplify.`,
    step:        `1. Restate the problem.\n2. Note assumptions.\n3. Choose the right formula.\n4. Plug in numbers.\n5. Verify units and sanity-check.`,
    hint:        `Try writing what you're solving *for* on one side, and everything *known* on the other. The shape of the equation will suggest the method.`,
    teacher:     `Good question. Which part feels unclear — the setup, the formula, or the arithmetic?`,
    exam:        `**[2 marks]** State the principle.\n**[3 marks]** Apply with correct substitution.\n**[1 mark]** Final answer with units.`,
    board:       `**Statement.** State the definition/law.\n**Explanation.** 2–3 lines of reasoning.\n**Diagram (if any).**\n**Conclusion.**`,
    competitive: `**Given / To find.**\n**Approach.** Identify the fastest technique.\n**Working.** Compact steps.\n**Answer.** Boxed final value.`,
    mcq:         `**Correct option.** Why it's right in one line.\n**Distractors.** Why each other option is wrong.\n**Trap.** The common mistake.`,
    viva:        `Answer in 2–3 sentences an examiner can hear clearly. Start with the definition, then the key property.`,
    interview:   `Structure: (1) restate the question, (2) approach, (3) walk through reasoning aloud, (4) edge cases, (5) final answer.`,
  };
  return `${intros[mode]}\n\n${body[mode]}`;
}
