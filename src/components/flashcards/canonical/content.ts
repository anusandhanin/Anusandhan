/**
 * Flashcards — content renderer.
 *
 * Renders the "question" (front) and "answer" (back) sides of a Flashcard
 * from its discriminated `content` union. Kept small and side-agnostic so
 * the same primitive works in the full-screen review and any card
 * preview surface.
 */

import type { Flashcard } from "@/lib/flashcards";

export function cardTitle(c: Flashcard): string {
  const x = c.content;
  switch (x.type) {
    case "basic":       return x.question;
    case "definition":  return x.term;
    case "formula":     return x.name;
    case "image":       return x.prompt;
    case "diagram":     return x.prompt;
    case "code":        return x.prompt;
    case "mcq":         return x.question;
    case "true-false":  return x.statement;
    case "cloze":       return x.text.replace(/\{\{c\d+::([^}]+)\}\}/g, "____");
    case "fill-blanks": return x.prompt;
    case "timeline":    return x.prompt;
    case "comparison":  return x.prompt;
  }
}

export function cardAnswer(c: Flashcard): string {
  const x = c.content;
  switch (x.type) {
    case "basic":       return x.answer;
    case "definition":  return x.definition + (x.example ? `\n\nExample: ${x.example}` : "");
    case "formula":     return `${x.latex}${x.variables ? `\n\nWhere: ${x.variables}` : ""}${x.use_case ? `\n\nUse: ${x.use_case}` : ""}`;
    case "image":       return x.answer;
    case "diagram":     return x.labels.join(", ");
    case "code":        return x.expected_output ?? x.code;
    case "mcq": {
      const correct = x.options.filter((o) => o.correct).map((o) => o.text).join("; ");
      return `${correct}${x.explanation ? `\n\n${x.explanation}` : ""}`;
    }
    case "true-false":  return `${x.correct ? "True" : "False"}${x.explanation ? ` — ${x.explanation}` : ""}`;
    case "cloze":       return x.blanks.join(", ");
    case "fill-blanks": return x.answers.join(", ");
    case "timeline":    return x.events.map((e) => `${e.when} — ${e.label}`).join("\n");
    case "comparison":  return `${x.left} vs ${x.right}\n\n${x.differences.map((d) => `• ${d}`).join("\n")}`;
  }
}

const TYPE_LABEL: Record<Flashcard["content"]["type"], string> = {
  basic: "Q & A",
  definition: "Definition",
  formula: "Formula",
  image: "Image",
  diagram: "Diagram",
  code: "Code",
  mcq: "MCQ",
  "true-false": "True / False",
  cloze: "Cloze",
  "fill-blanks": "Fill blanks",
  timeline: "Timeline",
  comparison: "Comparison",
};

export function cardTypeLabel(c: Flashcard): string {
  return TYPE_LABEL[c.content.type];
}
