// Alternative-exam suggestions. Pure ranking based on shared category,
// stream keywords, and authority — good default until a taxonomy / vector
// similarity is wired.

import { EXAMS, type ExamInfo } from "@/lib/exam-catalog";

export type AlternativeSuggestion = {
  exam: ExamInfo;
  score: number;
  reason: string;
};

function keywords(exam: ExamInfo): Set<string> {
  const src = `${exam.eligibility} ${exam.pattern} ${exam.syllabusOutline.join(" ")}`.toLowerCase();
  const tokens = ["pcm", "pcb", "engineering", "medical", "graduate", "management", "civil services", "banking", "railway", "ssc", "law", "teaching"];
  return new Set(tokens.filter((t) => src.includes(t)));
}

export function findAlternatives(exam: ExamInfo, limit = 4): AlternativeSuggestion[] {
  const base = keywords(exam);
  const scored = EXAMS
    .filter((e) => e.id !== exam.id)
    .map((e): AlternativeSuggestion => {
      const kw = keywords(e);
      const overlap = [...base].filter((k) => kw.has(k)).length;
      const sameCategory = e.category === exam.category ? 1 : 0;
      const sameAuthority = e.authority === exam.authority ? 1 : 0;
      const score = overlap * 3 + sameCategory * 2 + sameAuthority * 2;
      const reasons: string[] = [];
      if (sameAuthority) reasons.push(`same authority (${e.authority})`);
      if (sameCategory) reasons.push(`${e.category} exam`);
      if (overlap) reasons.push(`shares ${overlap} keyword${overlap === 1 ? "" : "s"}`);
      return { exam: e, score, reason: reasons.join(" · ") || "adjacent exam" };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return scored;
}
