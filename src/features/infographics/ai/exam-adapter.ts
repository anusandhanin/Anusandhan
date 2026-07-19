/**
 * Exam Intelligence — adapts terminology, difficulty and examples to the
 * selected exam. Pure lookup table + helpers, no model calls.
 */

export type ExamCode = "UPSC" | "RPSC" | "SSC" | "JEE" | "NEET" | "GATE" | "CAT" | "STATE-PSC";

export interface ExamAdaptation {
  terminology: string;   // e.g. "Prelims-friendly", "conceptual + numeric"
  difficulty: "easy" | "medium" | "hard";
  examplesStyle: string;
  questionStyle: string;
  focus: string[];       // concepts weighted heavily
  highlight: string[];   // labels to surface visually
}

const TABLE: Record<ExamCode, ExamAdaptation> = {
  UPSC: {
    terminology: "GS-style, analytical",
    difficulty: "medium",
    examplesStyle: "current-affairs linked, governance, ethics",
    questionStyle: "statement-based MCQ and mains-style analytical",
    focus: ["polity", "economy", "environment", "history"],
    highlight: ["Prelims", "Mains", "Ethics"],
  },
  RPSC: {
    terminology: "Rajasthan-focused, state affairs",
    difficulty: "medium",
    examplesStyle: "Rajasthan geography, history, culture",
    questionStyle: "objective + descriptive",
    focus: ["rajasthan-history", "state-polity", "art-culture"],
    highlight: ["State PSC", "Rajasthan"],
  },
  SSC: {
    terminology: "concise, high-speed",
    difficulty: "easy",
    examplesStyle: "quant + reasoning heavy",
    questionStyle: "MCQ with negative marking",
    focus: ["quant", "reasoning", "english", "gk"],
    highlight: ["Tier-1", "Speed"],
  },
  JEE: {
    terminology: "conceptual + numeric",
    difficulty: "hard",
    examplesStyle: "problem-solving, derivations",
    questionStyle: "single-correct, integer-type, multi-correct",
    focus: ["mechanics", "electrostatics", "organic", "calculus"],
    highlight: ["JEE Main", "Advanced"],
  },
  NEET: {
    terminology: "biology-heavy, NCERT-aligned",
    difficulty: "medium",
    examplesStyle: "NCERT lines, diagrams, exceptions",
    questionStyle: "single-correct MCQ",
    focus: ["biology", "physics", "chemistry"],
    highlight: ["NCERT", "AIIMS"],
  },
  GATE: {
    terminology: "engineering + application",
    difficulty: "hard",
    examplesStyle: "numerical + design problems",
    questionStyle: "MCQ + NAT",
    focus: ["core-branch", "engineering-math"],
    highlight: ["GATE"],
  },
  CAT: {
    terminology: "verbal + quant + LRDI",
    difficulty: "hard",
    examplesStyle: "business situations, comprehension",
    questionStyle: "MCQ + TITA",
    focus: ["quant", "varc", "lrdi"],
    highlight: ["CAT"],
  },
  "STATE-PSC": {
    terminology: "state-specific",
    difficulty: "medium",
    examplesStyle: "state history, geography, schemes",
    questionStyle: "objective + descriptive",
    focus: ["state-affairs"],
    highlight: ["State PSC"],
  },
};

export function adaptForExam(exam?: string): ExamAdaptation | null {
  if (!exam) return null;
  const key = exam.toUpperCase().replace(/\s+/g, "-") as ExamCode;
  return TABLE[key] ?? null;
}

export function shouldHighlight(label: string, exam?: string): boolean {
  const a = adaptForExam(exam);
  if (!a) return false;
  return a.highlight.some((h) => label.toLowerCase().includes(h.toLowerCase()));
}
