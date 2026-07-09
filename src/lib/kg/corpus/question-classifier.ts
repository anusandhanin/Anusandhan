export type QuestionKind =
  | "MCQ" | "MSQ" | "Numerical" | "AssertionReason" | "Match"
  | "Short" | "Long" | "FillBlank" | "TrueFalse" | "CaseStudy"
  | "Diagram" | "Calculation" | "Programming" | "Essay";

const RE: { kind: QuestionKind; re: RegExp }[] = [
  { kind: "MCQ", re: /\(?[A-D]\)?[.)]\s+.+\n\(?[A-D]\)?[.)]/ },
  { kind: "AssertionReason", re: /assertion[\s\S]{0,80}reason/i },
  { kind: "Match", re: /match\s+the\s+(following|columns)/i },
  { kind: "TrueFalse", re: /\btrue\b\s*(or|\/)\s*\bfalse\b/i },
  { kind: "FillBlank", re: /_{3,}/ },
  { kind: "Numerical", re: /\b(calculate|compute|evaluate|find the value|numerical)\b/i },
  { kind: "Programming", re: /\b(write\s+a\s+program|pseudo[- ]?code|function\s+returns)\b/i },
  { kind: "CaseStudy", re: /\b(case\s+study|passage|read the following)\b/i },
  { kind: "Diagram", re: /\b(diagram|figure|refer to the (image|figure))\b/i },
  { kind: "Essay", re: /\bessay\b|\bin\s+(about|around)\s+\d{3,}\s+words/i },
  { kind: "Long", re: /\b(explain in detail|discuss|derive|prove)\b/i },
  { kind: "Short", re: /\b(define|state|list|name)\b/i },
];

export function classifyQuestion(text: string): QuestionKind {
  for (const r of RE) if (r.re.test(text)) return r.kind;
  return "Short";
}
