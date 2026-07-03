import type { QuizQuestion, UserAnswer, GradedQuestion, QuizSettings } from "./quiz-types";

const MARK = 1;

export function gradeQuestion(q: QuizQuestion, ua: UserAnswer | undefined, settings: QuizSettings): GradedQuestion {
  const neg = settings.negativeMarking || 0;
  const empty = ua == null || ua.value == null || (Array.isArray((ua as any).value) && (ua as any).value.length === 0);
  const zero: GradedQuestion = { id: q.id, correct: false, awarded: 0, max: MARK };

  if (empty) return zero;

  switch (q.kind) {
    case "mcq":
    case "tf":
    case "ar": {
      const v = String((ua as any).value ?? "").trim();
      const ans = String(q.answer ?? "").trim();
      const correct = v.length > 0 && v === ans;
      return { id: q.id, correct, awarded: correct ? MARK : -neg, max: MARK };
    }
    case "fib": {
      const acc = (q.answer as string[]) || [];
      const given = ((ua as any).value as string[]) || [];
      // one blank primary path — compare first token case-insensitive
      const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
      const g = norm(given[0] || "");
      const hit = acc.some((a) => norm(a) === g);
      return { id: q.id, correct: hit, awarded: hit ? MARK : -neg, max: MARK };
    }
    case "numerical": {
      const target = Number(q.answer);
      const tol = q.tolerance ?? 0.01;
      const g = Number((ua as any).value);
      if (!Number.isFinite(g)) return zero;
      const hit = Math.abs(g - target) <= tol;
      return { id: q.id, correct: hit, awarded: hit ? MARK : -neg, max: MARK };
    }
    case "match": {
      const pairs = q.pairs || [];
      const given = ((ua as any).value as Record<string, string>) || {};
      let hits = 0;
      for (const p of pairs) if (given[p.left] === p.right) hits++;
      const partial = pairs.length ? hits / pairs.length : 0;
      const awarded = partial === 1 ? MARK : partial > 0 ? MARK * partial * 0.9 : -neg;
      return { id: q.id, correct: partial === 1, partial, awarded, max: MARK };
    }
    case "short": {
      // Heuristic fallback: keyword overlap with model answer. Server-side grading TODO.
      const target = String(q.answer || "").toLowerCase();
      const given = String((ua as any).value || "").toLowerCase();
      if (!target || !given) return zero;
      const words = new Set(target.split(/\W+/).filter((w) => w.length > 3));
      let hit = 0;
      for (const w of words) if (given.includes(w)) hit++;
      const partial = words.size ? hit / words.size : 0;
      const correct = partial >= 0.6;
      return { id: q.id, correct, partial, awarded: correct ? MARK : partial * MARK * 0.5, max: MARK };
    }
    case "case": {
      const subs = q.sub_questions || [];
      const given = ((ua as any).value as Record<string, UserAnswer>) || {};
      let awarded = 0;
      let allCorrect = true;
      for (const s of subs) {
        const g = gradeQuestion(s as any, given[s.id], settings);
        awarded += g.awarded;
        if (!g.correct) allCorrect = false;
      }
      const max = subs.length * MARK;
      return { id: q.id, correct: allCorrect, partial: max ? awarded / max : 0, awarded, max };
    }
  }
}

export function gradeAll(questions: QuizQuestion[], answers: Record<string, UserAnswer>, settings: QuizSettings) {
  const graded = questions.map((q) => gradeQuestion(q, answers[q.id], settings));
  const total = graded.reduce((a, g) => a + g.awarded, 0);
  const max = graded.reduce((a, g) => a + g.max, 0);
  const correct = graded.filter((g) => g.correct).length;
  return {
    graded,
    correct,
    total: questions.length,
    score: total,
    maxScore: max,
    accuracy: questions.length ? correct / questions.length : 0,
  };
}

export function weakConcepts(questions: QuizQuestion[], graded: GradedQuestion[], topN = 5): string[] {
  const tally = new Map<string, { miss: number; total: number }>();
  questions.forEach((q, i) => {
    const g = graded[i];
    for (const t of q.tags || []) {
      const entry = tally.get(t) || { miss: 0, total: 0 };
      entry.total += 1;
      if (!g.correct) entry.miss += 1;
      tally.set(t, entry);
    }
  });
  return [...tally.entries()]
    .filter(([, v]) => v.miss > 0)
    .sort((a, b) => (b[1].miss / b[1].total) - (a[1].miss / a[1].total))
    .slice(0, topN)
    .map(([k]) => k);
}
