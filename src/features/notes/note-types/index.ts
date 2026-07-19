/**
 * Note-type catalog. Each type carries a description, target audience,
 * and a starter-block skeleton the editor can materialize instantly.
 */

import type { Block, NoteType } from "../types";

export interface NoteTypeDefinition {
  id: NoteType;
  label: string;
  description: string;
  bestFor: string[];
  starterBlocks: () => Block[];
}

const h = (text: string, level = 1): Block => ({
  id: crypto.randomUUID(), kind: "heading", text, attrs: { level },
});
const p = (text = ""): Block => ({ id: crypto.randomUUID(), kind: "paragraph", text });
const list = (items: string[]): Block => ({
  id: crypto.randomUUID(), kind: "list",
  children: items.map((t) => ({ id: crypto.randomUUID(), kind: "paragraph", text: t })),
});

export const NOTE_TYPES: Record<NoteType, NoteTypeDefinition> = {
  lecture: {
    id: "lecture", label: "Lecture Notes",
    description: "Capture what you hear in class, ready for revision.",
    bestFor: ["Live class", "Recorded lecture"],
    starterBlocks: () => [h("Lecture Notes"), h("Topics", 2), list(["", ""]), h("Key ideas", 2), p()],
  },
  revision: {
    id: "revision", label: "Revision Notes",
    description: "Condensed high-yield notes for the day before an exam.",
    bestFor: ["Last-mile revision"],
    starterBlocks: () => [h("Revision Notes"), h("Must-know", 2), list(["", ""]), h("Common traps", 2), p()],
  },
  cornell: {
    id: "cornell", label: "Cornell Notes",
    description: "Cues, notes, and summary in the Cornell layout.",
    bestFor: ["Active recall"],
    starterBlocks: () => [
      h("Cornell Notes"),
      { id: crypto.randomUUID(), kind: "columns", children: [
        { id: crypto.randomUUID(), kind: "paragraph", text: "Cues" },
        { id: crypto.randomUUID(), kind: "paragraph", text: "Notes" },
      ] },
      h("Summary", 2), p(),
    ],
  },
  "cheat-sheet": {
    id: "cheat-sheet", label: "Cheat Sheet",
    description: "Ultra-dense reference for a single topic.",
    bestFor: ["Formulas", "Shortcuts"],
    starterBlocks: () => [h("Cheat Sheet"), list(["", ""])],
  },
  "formula-sheet": {
    id: "formula-sheet", label: "Formula Sheet",
    description: "KaTeX-first formulas with worked examples.",
    bestFor: ["Physics", "Math"],
    starterBlocks: () => [h("Formula Sheet"), { id: crypto.randomUUID(), kind: "math", text: "" }],
  },
  research: {
    id: "research", label: "Research Notes",
    description: "Sources, quotes, and synthesis.",
    bestFor: ["Projects"],
    starterBlocks: () => [h("Research Notes"), h("Sources", 2), list([""]), h("Synthesis", 2), p()],
  },
  "question-bank": {
    id: "question-bank", label: "Question Bank",
    description: "PYQs and practice questions with answers.",
    bestFor: ["Exam prep"],
    starterBlocks: () => [h("Question Bank"), list([""])],
  },
  "daily-journal": {
    id: "daily-journal", label: "Daily Journal",
    description: "One page a day — what you learned and what to revisit.",
    bestFor: ["Reflection"],
    starterBlocks: () => [h(new Date().toDateString()), h("Learned", 2), p(), h("Revisit", 2), p()],
  },
  class: {
    id: "class", label: "Class Notes",
    description: "General-purpose in-class notes.",
    bestFor: ["School", "College"],
    starterBlocks: () => [h("Class Notes"), p()],
  },
  lab: {
    id: "lab", label: "Lab Notes",
    description: "Aim, apparatus, procedure, observations, results.",
    bestFor: ["Practicals"],
    starterBlocks: () => [
      h("Lab Notes"),
      h("Aim", 2), p(), h("Apparatus", 2), list([""]),
      h("Procedure", 2), list([""]), h("Observations", 2), p(),
      h("Result", 2), p(),
    ],
  },
  "case-study": {
    id: "case-study", label: "Case Study",
    description: "Context → problem → analysis → outcome.",
    bestFor: ["MBA", "Law", "Policy"],
    starterBlocks: () => [h("Case Study"), h("Context", 2), p(), h("Problem", 2), p(), h("Analysis", 2), p(), h("Outcome", 2), p()],
  },
  "one-page": {
    id: "one-page", label: "One Page Notes",
    description: "A single dense page — perfect for revision the night before.",
    bestFor: ["Revision"],
    starterBlocks: () => [h("One Page")],
  },
  meeting: {
    id: "meeting", label: "Meeting Notes",
    description: "Agenda, decisions, action items.",
    bestFor: ["Study groups"],
    starterBlocks: () => [h("Meeting"), h("Agenda", 2), list([""]), h("Decisions", 2), list([""]), h("Actions", 2), list([""])],
  },
  project: {
    id: "project", label: "Project Notes",
    description: "Scope, plan, tasks, status.",
    bestFor: ["Group projects"],
    starterBlocks: () => [h("Project"), h("Scope", 2), p(), h("Plan", 2), list([""])],
  },
};

export function listNoteTypes(): NoteTypeDefinition[] {
  return Object.values(NOTE_TYPES);
}
