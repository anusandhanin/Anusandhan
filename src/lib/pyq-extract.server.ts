// PYQ extractor — Slice 2.
//
// Runs inside the Cloudflare Worker SSR runtime. Given a document's parsed
// text (or OCR text) plus metadata, prompts Gemini for a structured
// per-question breakdown of a past-year paper. Callers persist each item
// as content_extracted_items(kind='pyq') so the existing review workflow
// can promote them to public.pyq_questions.

const CHAT_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const CHAT_MODEL = "google/gemini-3-flash-preview";
const MAX_TEXT_IN = 40_000;

export type PyqExtractedItem = {
  ordinal: number;
  question_number: string | null;
  stem: string;
  question_type:
    | "mcq_single"
    | "mcq_multi"
    | "numerical"
    | "subjective"
    | "assertion_reason"
    | "match"
    | "true_false"
    | "fill_blank";
  options: Array<{ key: string; text: string }>;
  correct_answer: unknown[];
  alternative_answer: unknown[] | null;
  explanation: string | null;
  marks: number | null;
  negative_marks: number | null;
  difficulty: "easy" | "medium" | "hard";
  language: string;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  subtopic: string | null;
  concept: string | null;
  learning_objectives: string[];
  year: number | null;
  session: string | null;
  shift: string | null;
  exam_name: string | null;
  board: string | null;
  university: string | null;
  source_page: number | null;
  has_diagram: boolean;
  has_table: boolean;
  has_equation: boolean;
  figure_refs: string[];
  confidence: number;
  tags: string[];
};

export type PyqExtractionResult = {
  items: PyqExtractedItem[];
  paper_meta: {
    exam: string | null;
    board: string | null;
    university: string | null;
    year: number | null;
    session: string | null;
    shift: string | null;
    subject: string | null;
    paper_title: string | null;
    language: string | null;
  };
  warnings: string[];
};

async function callGateway(body: unknown): Promise<any> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
  const res = await fetch(CHAT_URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`PYQ extractor ${res.status}: ${t.slice(0, 400)}`);
  }
  return res.json();
}

const SYSTEM_PROMPT = [
  "You are Anusandhan's PYQ (past-year question) extractor for Indian competitive and academic exams.",
  "You are given the raw text of a scanned/typed question paper. Segment it into individual questions",
  "and return a strict JSON object matching the schema below. Preserve original language (English, Hindi, or other Indic script).",
  "Do not translate. Do not summarize. Do not invent options, marks, or answers you cannot see.",
  "When a diagram/table/equation is referenced (e.g. 'refer figure 2', 'in the table above', LaTeX-like",
  "math), set the corresponding boolean and put the reference in figure_refs.",
  "",
  "Return ONLY this JSON shape:",
  "{",
  '  "paper_meta": { "exam": string|null, "board": string|null, "university": string|null,',
  '                  "year": number|null, "session": string|null, "shift": string|null,',
  '                  "subject": string|null, "paper_title": string|null, "language": string|null },',
  '  "items": [ {',
  '    "ordinal": number,',
  '    "question_number": string|null,',
  '    "stem": string,',
  '    "question_type": "mcq_single"|"mcq_multi"|"numerical"|"subjective"|"assertion_reason"|"match"|"true_false"|"fill_blank",',
  '    "options": [ { "key": "A"|"B"|"C"|"D"|..., "text": string } ],',
  '    "correct_answer": [ ... ],           // e.g. ["B"] or [42.5] or ["A","C"]',
  '    "alternative_answer": [ ... ]|null,',
  '    "explanation": string|null,',
  '    "marks": number|null,',
  '    "negative_marks": number|null,',
  '    "difficulty": "easy"|"medium"|"hard",',
  '    "language": "en"|"hi"|"bn"|"ta"|"te"|"mr"|"gu"|"kn"|"ml"|"pa"|"or"|"as"|"ur"|"other",',
  '    "subject": string|null, "chapter": string|null, "topic": string|null,',
  '    "subtopic": string|null, "concept": string|null,',
  '    "learning_objectives": string[],',
  '    "year": number|null, "session": string|null, "shift": string|null,',
  '    "exam_name": string|null, "board": string|null, "university": string|null,',
  '    "source_page": number|null,',
  '    "has_diagram": boolean, "has_table": boolean, "has_equation": boolean,',
  '    "figure_refs": string[],',
  '    "confidence": number,        // 0..1 — how sure the extraction is correct',
  '    "tags": string[]',
  "  } ]",
  "}",
  "Rules: at most 200 items, JSON only, no code fences, no commentary.",
].join("\n");

function clampNum(x: unknown, lo: number, hi: number, fb: number): number {
  return typeof x === "number" && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : fb;
}
function toStr(x: unknown, max: number): string | null {
  if (typeof x !== "string") return null;
  const t = x.trim();
  return t ? t.slice(0, max) : null;
}
function toStrArr(x: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(x)) return [];
  return x
    .map((v) => (typeof v === "string" ? v.trim().slice(0, maxLen) : ""))
    .filter(Boolean)
    .slice(0, maxItems);
}
function toArr(x: unknown, max: number): unknown[] {
  if (!Array.isArray(x)) return [];
  return x.slice(0, max);
}

const VALID_TYPES = new Set([
  "mcq_single",
  "mcq_multi",
  "numerical",
  "subjective",
  "assertion_reason",
  "match",
  "true_false",
  "fill_blank",
]);
const VALID_DIFF = new Set(["easy", "medium", "hard"]);

function normalizeItem(raw: any, idx: number): PyqExtractedItem | null {
  const stem = toStr(raw?.stem, 6_000);
  if (!stem) return null;
  const qtRaw = typeof raw?.question_type === "string" ? raw.question_type : "";
  const qt = VALID_TYPES.has(qtRaw) ? qtRaw : "mcq_single";
  const diffRaw = typeof raw?.difficulty === "string" ? raw.difficulty : "";
  const diff = VALID_DIFF.has(diffRaw) ? diffRaw : "medium";
  const opts: Array<{ key: string; text: string }> = Array.isArray(raw?.options)
    ? raw.options
        .map((o: any) => ({
          key: toStr(o?.key, 8) ?? "",
          text: toStr(o?.text, 1_000) ?? "",
        }))
        .filter((o: any) => o.key && o.text)
        .slice(0, 12)
    : [];

  return {
    ordinal: typeof raw?.ordinal === "number" ? raw.ordinal : idx,
    question_number: toStr(raw?.question_number, 20),
    stem,
    question_type: qt as PyqExtractedItem["question_type"],
    options: opts,
    correct_answer: toArr(raw?.correct_answer, 12),
    alternative_answer: raw?.alternative_answer == null ? null : toArr(raw?.alternative_answer, 12),
    explanation: toStr(raw?.explanation, 8_000),
    marks: typeof raw?.marks === "number" ? raw.marks : null,
    negative_marks: typeof raw?.negative_marks === "number" ? raw.negative_marks : null,
    difficulty: diff as PyqExtractedItem["difficulty"],
    language: (toStr(raw?.language, 8) ?? "en").toLowerCase(),
    subject: toStr(raw?.subject, 120),
    chapter: toStr(raw?.chapter, 200),
    topic: toStr(raw?.topic, 200),
    subtopic: toStr(raw?.subtopic, 200),
    concept: toStr(raw?.concept, 200),
    learning_objectives: toStrArr(raw?.learning_objectives, 8, 300),
    year: typeof raw?.year === "number" ? raw.year : null,
    session: toStr(raw?.session, 40),
    shift: toStr(raw?.shift, 20),
    exam_name: toStr(raw?.exam_name, 120),
    board: toStr(raw?.board, 120),
    university: toStr(raw?.university, 200),
    source_page: typeof raw?.source_page === "number" ? raw.source_page : null,
    has_diagram: !!raw?.has_diagram,
    has_table: !!raw?.has_table,
    has_equation: !!raw?.has_equation,
    figure_refs: toStrArr(raw?.figure_refs, 8, 100),
    confidence: clampNum(raw?.confidence, 0, 1, 0.6),
    tags: toStrArr(raw?.tags, 12, 60),
  };
}

export async function extractPyqPaper(input: {
  text: string;
  paper_title?: string | null;
  exam_hint?: string | null;
  subject_hint?: string | null;
  year_hint?: number | null;
  language_hint?: string | null;
}): Promise<PyqExtractionResult> {
  const warnings: string[] = [];
  const text = (input.text ?? "").trim();
  if (text.length < 40) {
    return {
      items: [],
      paper_meta: {
        exam: null,
        board: null,
        university: null,
        year: input.year_hint ?? null,
        session: null,
        shift: null,
        subject: input.subject_hint ?? null,
        paper_title: input.paper_title ?? null,
        language: input.language_hint ?? null,
      },
      warnings: ["Not enough text to extract PYQs."],
    };
  }

  const user = [
    "PAPER METADATA HINTS (fill only if visible in the source):",
    `paper_title: ${input.paper_title ?? ""}`,
    `exam_hint: ${input.exam_hint ?? ""}`,
    `subject_hint: ${input.subject_hint ?? ""}`,
    `year_hint: ${input.year_hint ?? ""}`,
    `language_hint: ${input.language_hint ?? ""}`,
    "",
    "PAPER TEXT:",
    text.slice(0, MAX_TEXT_IN),
  ].join("\n");

  const resp = await callGateway({
    model: CHAT_MODEL,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
  });
  const raw = resp?.choices?.[0]?.message?.content ?? "{}";
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    warnings.push("Extractor returned non-JSON output; treated as empty.");
    parsed = {};
  }
  const rawItems: any[] = Array.isArray(parsed?.items) ? parsed.items : [];
  const items = rawItems
    .map((it, i) => normalizeItem(it, i))
    .filter((x): x is PyqExtractedItem => x !== null)
    .slice(0, 200);

  if (text.length > MAX_TEXT_IN) {
    warnings.push(`Paper truncated to ${MAX_TEXT_IN} chars for extraction; re-split large papers.`);
  }

  const pm = parsed?.paper_meta ?? {};
  return {
    items,
    paper_meta: {
      exam: toStr(pm?.exam, 120) ?? input.exam_hint ?? null,
      board: toStr(pm?.board, 120),
      university: toStr(pm?.university, 200),
      year: typeof pm?.year === "number" ? pm.year : input.year_hint ?? null,
      session: toStr(pm?.session, 40),
      shift: toStr(pm?.shift, 20),
      subject: toStr(pm?.subject, 120) ?? input.subject_hint ?? null,
      paper_title: toStr(pm?.paper_title, 300) ?? input.paper_title ?? null,
      language: toStr(pm?.language, 8) ?? input.language_hint ?? null,
    },
    warnings,
  };
}
