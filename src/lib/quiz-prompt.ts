import type { QuizSettings, QuizQuestion, QuestionKind } from "./quiz-types";

const KIND_SPEC: Record<QuestionKind, string> = {
  mcq: `{ "kind":"mcq", "prompt":"...", "options":["A","B","C","D"], "answer":"A", "explanation":"..." }`,
  tf: `{ "kind":"tf", "prompt":"...", "options":["True","False"], "answer":"True", "explanation":"..." }`,
  fib: `{ "kind":"fib", "prompt":"Water boils at ___ °C at sea level.", "answer":["100"], "explanation":"..." }`,
  short: `{ "kind":"short", "prompt":"Explain photosynthesis in one line.", "answer":"Model answer string", "explanation":"Rubric or key ideas" }`,
  ar: `{ "kind":"ar", "prompt":"Read Assertion and Reason.", "ar":{ "assertion":"...", "reason":"...", "correct":"A" }, "answer":"A", "explanation":"..." }`,
  match: `{ "kind":"match", "prompt":"Match column A with column B.", "pairs":[{"left":"H2O","right":"Water"},{"left":"NaCl","right":"Salt"}], "explanation":"..." }`,
  numerical: `{ "kind":"numerical", "prompt":"Compute...", "answer": 9.8, "tolerance": 0.1, "explanation":"..." }`,
  case: `{ "kind":"case", "prompt":"Passage-based questions", "passage":"...", "sub_questions":[ { "kind":"mcq", "prompt":"...", "options":["A","B","C","D"], "answer":"A", "explanation":"..." } ], "explanation":"Overall" }`,
};

export function buildQuizPrompt(settings: QuizSettings): {
  system: string;
  user: string;
  schemaHint: string;
} {
  const { source } = settings;
  const parts: string[] = [];
  parts.push(`Generate a ${settings.count}-question quiz.`);
  parts.push(`Difficulty: ${settings.difficulty}.`);
  parts.push(languageInstruction(settings.language));
  if (settings.examStyle !== "custom") parts.push(`Exam style: ${settings.examStyle.toUpperCase()}.`);
  parts.push(`Question formats to include (mix appropriately): ${settings.formats.join(", ")}.`);
  parts.push(`Syllabus coverage target: ${Math.round(settings.syllabusCoverage * 100)}%.`);
  parts.push(`CRITICAL: Every question must be UNIQUE. Do not repeat, rephrase, or duplicate any prompt, answer, or concept. If you cannot produce ${settings.count} distinct questions, return fewer rather than repeating.`);


  if (source.kind === "topic") parts.push(`Topic: ${source.topic || source.label}. Subject: ${source.subject || "general"}.`);
  else if (source.kind === "text") parts.push(`Base the quiz strictly on the following excerpt:\n"""\n${(source.text || "").slice(0, 8000)}\n"""`);
  else if (source.kind === "notes") parts.push(`Base the quiz on the student's Notebook Note "${source.noteTitle}" (id ${source.noteId}).`);
  else if (source.kind === "chapter") parts.push(`Base the quiz on the chapter "${source.chapterTitle}" of "${source.pdfTitle}" (pages ${source.pageStart}–${source.pageEnd}).`);
  else if (source.kind === "pdf") parts.push(`Base the quiz on the PDF "${source.pdfTitle}".`);
  else if (source.kind === "exam") parts.push(`Target exam preset: ${source.exam}. Subject: ${source.subject || "mixed"}.`);

  parts.push(`Every question MUST include: id (uuid-like string), kind, prompt, answer, explanation, difficulty, tags (2–5 short concept labels), and hint (one sentence).`);
  parts.push(`For MCQ: exactly 4 options and the answer must be one of them (verbatim). For T/F: options ["True","False"]. For Fill-in-the-blank: use ___ in the prompt and answer as an array of acceptable strings. For Numerical: answer is a number and tolerance is a positive number. For Match: 4–6 pairs. For Assertion–Reason: include ar object; answer is "A"|"B"|"C"|"D"|"E". For Case-based: include passage (80–200 words) and 3–5 sub_questions.`);
  parts.push(`Explanations must justify the correct answer and briefly say why each incorrect option is wrong (where applicable).`);

  const kindsSpec = settings.formats.map((k) => `- ${k}: ${KIND_SPEC[k]}`).join("\n");
  const schemaHint = `Respond as strict JSON matching:\n{ "title": string, "questions": [ QUESTION, ... ] }\nWhere QUESTION follows the spec below by kind:\n${kindsSpec}\nDo not wrap the JSON in markdown or prose.`;

  return {
    system:
      "You are Raman, an expert exam-quality quiz author. Return ONLY valid JSON. Never include markdown fences. Be pedagogically precise, unambiguous, and calibrated to the requested difficulty.",
    user: `${parts.join("\n")}\n\n${schemaHint}`,
    schemaHint,
  };
}

function languageInstruction(lang: string): string {
  const l = String(lang || "").toLowerCase();
  if (l === "hindi" || l === "hi") {
    return "Language: HINDI. Write every prompt, option, answer, and explanation in Devanagari Hindi. Do not mix English except for universally accepted scientific symbols (H2O, pH, etc.).";
  }
  if (l === "bilingual") {
    return "Language: BILINGUAL (Hindi + English). For every prompt, option, and explanation, provide the English text first, then the Hindi translation in Devanagari on the next line prefixed with 'हिंदी: '.";
  }
  return "Language: ENGLISH. Use clear, exam-grade English only.";
}

// Best-effort normalize + validate a raw AI response into a question list.

export function normalizeQuestions(raw: unknown, requested: QuestionKind[]): QuizQuestion[] {
  const root: any = typeof raw === "string" ? safeParse(raw) : raw;
  const list: any[] = Array.isArray(root?.questions) ? root.questions : Array.isArray(root) ? root : [];
  const normalized = list
    .map((q, i) => normalizeOne(q, i, requested))
    .filter(Boolean) as QuizQuestion[];
  // Dedupe by normalized prompt to guard against models repeating themselves.
  const seen = new Set<string>();
  const out: QuizQuestion[] = [];
  for (const q of normalized) {
    const key = q.prompt.toLowerCase().replace(/\s+/g, " ").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}


export function extractTitle(raw: unknown, fallback: string): string {
  const root: any = typeof raw === "string" ? safeParse(raw) : raw;
  const t = typeof root?.title === "string" ? root.title.trim() : "";
  return t || fallback;
}

function safeParse(s: string): any {
  try {
    // Strip common fences.
    const cleaned = s.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    return JSON.parse(cleaned);
  } catch {
    // try to grab first {...} object
    const m = s.match(/\{[\s\S]*\}$/m);
    if (m) { try { return JSON.parse(m[0]); } catch { /* noop */ } }
    return {};
  }
}

function uuid(): string {
  try { return crypto.randomUUID(); } catch { return `q_${Math.random().toString(36).slice(2)}`; }
}

function normalizeOne(q: any, i: number, requested: QuestionKind[]): QuizQuestion | null {
  if (!q || typeof q !== "object") return null;
  const kind = (q.kind || guessKind(q)) as QuestionKind;
  if (!requested.includes(kind) && requested.length > 0) {
    // Allow anyway; requested is a preference, not a hard filter.
  }
  const base: QuizQuestion = {
    id: typeof q.id === "string" ? q.id : uuid(),
    kind,
    prompt: String(q.prompt ?? q.question ?? `Question ${i + 1}`).trim(),
    explanation: String(q.explanation ?? "").trim(),
    difficulty: (q.difficulty as any) || "medium",
    tags: Array.isArray(q.tags) ? q.tags.map(String).slice(0, 6) : [],
    hint: typeof q.hint === "string" ? q.hint : undefined,
    source_ref: q.source_ref || undefined,
  };
  switch (kind) {
    case "mcq":
      base.options = Array.isArray(q.options) ? q.options.map(String).slice(0, 6) : [];
      base.answer = String(q.answer ?? q.options?.[0] ?? "");
      break;
    case "tf":
      base.options = ["True", "False"];
      base.answer = normalizeBool(q.answer);
      break;
    case "fib":
      base.answer = Array.isArray(q.answer) ? q.answer.map(String) : [String(q.answer ?? "")];
      break;
    case "short":
      base.answer = String(q.answer ?? "");
      break;
    case "ar":
      base.ar = q.ar && typeof q.ar === "object" ? {
        assertion: String(q.ar.assertion ?? ""),
        reason: String(q.ar.reason ?? ""),
        correct: (["A","B","C","D","E"].includes(q.ar.correct) ? q.ar.correct : "A") as any,
      } : { assertion: base.prompt, reason: "", correct: "A" };
      base.options = [
        "Both A and R are true; R correctly explains A",
        "Both A and R are true; R does NOT explain A",
        "A is true, R is false",
        "A is false, R is true",
        "Both A and R are false",
      ];
      base.answer = base.ar.correct;
      break;
    case "match":
      base.pairs = Array.isArray(q.pairs) ? q.pairs.filter((p: any) => p?.left && p?.right).slice(0, 8) : [];
      break;
    case "numerical":
      base.answer = Number(q.answer);
      base.tolerance = typeof q.tolerance === "number" && q.tolerance >= 0 ? q.tolerance : 0.01;
      break;
    case "case":
      base.passage = String(q.passage ?? "").trim();
      base.sub_questions = Array.isArray(q.sub_questions)
        ? q.sub_questions.map((s: any, j: number) => normalizeOne(s, j, requested)).filter(Boolean) as any
        : [];
      break;
  }
  if (!isValid(base)) return null;
  return base;
}

function normalizeBool(v: any): "True" | "False" {
  if (typeof v === "boolean") return v ? "True" : "False";
  const s = String(v ?? "").toLowerCase().trim();
  if (s === "true" || s === "t" || s === "yes") return "True";
  return "False";
}

function guessKind(q: any): QuestionKind {
  if (q.pairs) return "match";
  if (q.passage || q.sub_questions) return "case";
  if (q.ar) return "ar";
  if (typeof q.answer === "number") return "numerical";
  if (Array.isArray(q.options) && q.options.length === 2) return "tf";
  if (Array.isArray(q.options)) return "mcq";
  if (Array.isArray(q.answer)) return "fib";
  return "short";
}

function isValid(q: QuizQuestion): boolean {
  if (!q.prompt) return false;
  switch (q.kind) {
    case "mcq": return (q.options?.length ?? 0) >= 2 && typeof q.answer === "string";
    case "tf": return q.answer === "True" || q.answer === "False";
    case "fib": return Array.isArray(q.answer) && q.answer.length > 0;
    case "short": return typeof q.answer === "string" && q.answer.length > 0;
    case "ar": return !!q.ar;
    case "match": return (q.pairs?.length ?? 0) >= 2;
    case "numerical": return typeof q.answer === "number" && !Number.isNaN(q.answer);
    case "case": return (q.sub_questions?.length ?? 0) >= 1 && !!q.passage;
  }
}
