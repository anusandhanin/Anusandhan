import type { DocumentClassification } from "./types";

const RULES: { kind: DocumentClassification; re: RegExp }[] = [
  { kind: "OfficialSyllabus", re: /\bsyllabus\b/i },
  { kind: "Notification", re: /\bnotification|advertisement|recruitment\b/i },
  { kind: "AnswerKey", re: /\banswer\s*key\b/i },
  { kind: "QuestionPaper", re: /\bquestion\s*paper|previous\s*year|pyq\b/i },
  { kind: "FormulaSheet", re: /\bformula(e)?\s*sheet\b/i },
  { kind: "LabManual", re: /\blab(oratory)?\s*manual\b/i },
  { kind: "Presentation", re: /\.pptx?$|\bslides?\b/i },
  { kind: "LectureNotes", re: /\blecture\s*notes\b/i },
  { kind: "TeacherNotes", re: /\bteacher('s)?\s*notes\b/i },
  { kind: "StudentNotes", re: /\bstudent('s)?\s*notes\b/i },
  { kind: "ResearchPaper", re: /\b(arxiv|abstract|doi:)\b/i },
  { kind: "ReferenceBook", re: /\breference\s*book\b/i },
  { kind: "Book", re: /\bbook|textbook|ncert\b/i },
];

export function classifyDocument(hint: string): { kind: DocumentClassification; confidence: number } {
  for (const r of RULES) if (r.re.test(hint)) return { kind: r.kind, confidence: 0.8 };
  return { kind: "Unknown", confidence: 0.3 };
}
