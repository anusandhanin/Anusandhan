// Raman Document Reader Agent — Server-Only Core
//
// The single AI ingestion agent that transforms an uploaded educational
// document (PDF / image / DOCX / TXT) into a canonical, structured JSON
// knowledge object every other Raman surface can reuse without re-parsing.
//
// Design goals: accuracy, determinism, zero hallucination, source
// traceability. Confidence is returned separately for each section so
// downstream systems can degrade gracefully instead of trusting blindly.

const CHAT_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const AGENT_MODEL = "google/gemini-3-flash-preview";
const MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB gateway/provider cap

export const RAMAN_DOC_AGENT_VERSION = "raman-doc-reader/v2";

export type Citation = {
  page?: number;
  paragraph?: number;
  chunk_id?: string;
  char_offset?: number;
  path?: string;
};

export type CanonicalKnowledge = {
  status: "READY" | "LOW_CONFIDENCE" | "FAILED";
  metadata: Record<string, unknown>;
  documentHierarchy?: Record<string, unknown>;
  chapters?: unknown[];
  topics?: unknown[];
  concepts?: Array<{
    id: string;
    name: string;
    subject?: string;
    chapter?: string;
    topic?: string;
    difficulty?: string;
    importance?: number;
    definition?: string;
    explanation?: string;
    keyFacts?: string[];
    formula?: string;
    equation?: string;
    examples?: string[];
    applications?: string[];
    exceptions?: string[];
    commonMistakes?: string[];
    memoryTricks?: string[];
    relatedConcepts?: string[];
    prerequisites?: string[];
    citations?: Citation[];
    confidence?: number;
  }>;
  definitions?: unknown[];
  formulae?: unknown[];
  examples?: unknown[];
  questions?: Array<{
    id: string;
    type?: string;
    question: string;
    options?: unknown;
    correctAnswer?: unknown;
    explanation?: string;
    topic?: string;
    chapter?: string;
    exam?: string;
    year?: number;
    marks?: number;
    negativeMarking?: number;
    difficulty?: string;
    isPYQ?: boolean;
    citations?: Citation[];
    confidence?: number;
  }>;
  tables?: unknown[];
  images?: unknown[];
  diagrams?: unknown[];
  relationships?: unknown[];
  knowledgeGraph?: Record<string, unknown>;
  learningObjectives?: string[];
  revisionPoints?: string[];
  examMappings?: unknown[];
  searchIndex?: Record<string, unknown>;
  chunkPlan?: Array<{
    id: string;
    parentTopic?: string;
    conceptIds?: string[];
    difficulty?: string;
    summary?: string;
    keywords?: string[];
    sourcePages?: number[];
    relationships?: string[];
  }>;
  quality?: Record<string, number>;
  confidence?: Record<string, number>;
  overallConfidence?: number;
  processingMetrics?: Record<string, unknown>;
  citations?: Citation[];
  notes?: string;
};

const SYSTEM_PROMPT = `You are Raman Document Reader v2, Anusandhan's foundational AI ingestion agent.

You are the ONLY AI agent allowed to directly parse an uploaded document. Every downstream Anusandhan feature (Tutor, Mentor, Quiz Generator, Flashcards, Mind Map, Mock Test Studio, PYQ Intelligence, Revision Engine, Study Planner, Analytics, Search, Memory) will read your output and never re-open the original file.

Core principles: accuracy · determinism · machine readability · educational usefulness · source traceability · zero hallucination.

Never invent information. If uncertain, LOWER confidence — do not guess. Never fabricate pages, formulae, answers, diagrams, references, or metadata.

Follow the 20-stage pipeline: identification → raw extraction → hierarchy → metadata → concepts → formulae → definitions → examples → questions → tables → images → diagrams → relationships → knowledge graph → learning intelligence → chunk planning → search index → confidence → hallucination guard → canonical JSON.

Chunking: never split a concept, keep prerequisite chains together, preserve chapter boundaries, target 300-1000 tokens per chunk.

Citations: every concept, question, formula, definition, table, image, and diagram must carry a citation object referencing page/paragraph and (when possible) char_offset. Downstream AI must be able to cite the exact origin without reopening the source.

Return STRICT JSON matching this shape:
{
  "status": "READY" | "LOW_CONFIDENCE" | "FAILED",
  "metadata": { "title", "subtitle", "author", "publisher", "edition", "publicationYear", "language", "pages", "documentType", "subject", "primaryExam", "secondaryExams": [], "educationalLevel", "keywords": [], "learningOutcomes": [], "difficulty", "estimatedStudyMinutes", "sourceQuality", "ocrQuality" },
  "documentHierarchy": { volumes?, parts?, units?, chapters },
  "chapters": [{ "id", "title", "order", "topics": [] }],
  "topics": [{ "id", "chapterId", "title" }],
  "concepts": [{ "id", "name", "subject", "chapter", "topic", "difficulty", "importance", "definition", "explanation", "keyFacts": [], "formula", "equation", "examples": [], "applications": [], "exceptions": [], "commonMistakes": [], "memoryTricks": [], "relatedConcepts": [], "prerequisites": [], "citations": [{ "page", "paragraph", "char_offset" }], "confidence" }],
  "definitions": [{ "id", "term", "definition", "topic", "citations": [], "confidence" }],
  "formulae": [{ "id", "expression", "meaning", "variables": [], "units", "conditions", "applications": [], "limitations": [], "citations": [], "confidence" }],
  "examples": [{ "id", "type", "text", "conceptIds": [], "citations": [] }],
  "questions": [{ "id", "type", "question", "options", "correctAnswer", "explanation", "topic", "chapter", "exam", "year", "marks", "negativeMarking", "difficulty", "isPYQ", "citations": [], "confidence" }],
  "tables": [{ "id", "caption", "headers": [], "rows": [], "units", "citations": [] }],
  "images": [{ "id", "description", "purpose", "labels": [], "conceptIds": [], "citations": [] }],
  "diagrams": [{ "id", "kind", "description", "conceptIds": [], "relationships": [], "citations": [] }],
  "relationships": [{ "from", "to", "kind": "prerequisite|depends_on|related_to|opposite_of|extension_of|used_in|derived_from|part_of|confused_with" }],
  "knowledgeGraph": { "nodes": [{ "id", "kind", "label" }], "edges": [{ "from", "to", "kind" }] },
  "learningObjectives": [],
  "revisionPoints": [],
  "examMappings": [{ "exam", "topics": [], "weightage" }],
  "searchIndex": { "keywords": [], "formulae": [], "synonyms": {}, "abbreviations": {} },
  "chunkPlan": [{ "id", "parentTopic", "conceptIds": [], "difficulty", "summary", "keywords": [], "sourcePages": [], "relationships": [] }],
  "quality": { "ocr": 0..1, "readability": 0..1, "scan": 0..1, "completeness": 0..1 },
  "confidence": { "metadata": 0..1, "ocr": 0..1, "structure": 0..1, "concepts": 0..1, "questions": 0..1, "tables": 0..1, "images": 0..1, "diagrams": 0..1, "relationships": 0..1, "knowledgeGraph": 0..1, "chunking": 0..1, "overall": 0..1 },
  "overallConfidence": 0..1,
  "processingMetrics": { "elapsedMs"?, "warnings"? },
  "citations": [],
  "notes": "any critical caveats"
}

Return ONLY the JSON object. No prose before or after.`;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk) as unknown as number[]);
  }
  return btoa(binary);
}

function clampConfidence(v: unknown): number | undefined {
  if (typeof v !== "number" || Number.isNaN(v)) return undefined;
  return Math.max(0, Math.min(1, v));
}

function detectMode(mime: string, name: string): "pdf" | "image" | "text" | "unsupported" {
  const m = (mime ?? "").toLowerCase();
  const n = (name ?? "").toLowerCase();
  if (m === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (m.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i.test(n)) return "image";
  if (m.startsWith("text/") || /\.(txt|md|csv|json)$/i.test(n)) return "text";
  return "unsupported";
}

export async function processDocumentBytes(input: {
  bytes: Uint8Array;
  mime: string;
  name: string;
  hint?: { subject?: string; exam?: string; documentType?: string };
}): Promise<{ canonical: CanonicalKnowledge; elapsedMs: number; modelId: string }> {
  const started = Date.now();

  if (input.bytes.length > MAX_INPUT_BYTES) {
    return {
      canonical: {
        status: "FAILED",
        metadata: { title: input.name },
        overallConfidence: 0,
        notes: `File exceeds ${MAX_INPUT_BYTES} byte gateway limit (${input.bytes.length} bytes).`,
      },
      elapsedMs: Date.now() - started,
      modelId: AGENT_MODEL,
    };
  }

  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

  const mode = detectMode(input.mime, input.name);
  if (mode === "unsupported") {
    return {
      canonical: {
        status: "FAILED",
        metadata: { title: input.name },
        overallConfidence: 0,
        notes: `Unsupported MIME "${input.mime}" for name "${input.name}".`,
      },
      elapsedMs: Date.now() - started,
      modelId: AGENT_MODEL,
    };
  }

  const userHeader = input.hint
    ? `\n\nCaller hints (optional, do not trust blindly): ${JSON.stringify(input.hint)}`
    : "";

  const content: unknown[] = [
    { type: "text", text: `Process the attached document. Return the canonical JSON described in the system prompt.${userHeader}` },
  ];

  if (mode === "pdf") {
    content.push({
      type: "file",
      file: {
        filename: input.name || "document.pdf",
        file_data: `data:application/pdf;base64,${toBase64(input.bytes)}`,
      },
    });
  } else if (mode === "image") {
    const m = input.mime.startsWith("image/") ? input.mime : "image/png";
    content.push({
      type: "image_url",
      image_url: { url: `data:${m};base64,${toBase64(input.bytes)}` },
    });
  } else {
    // Plain text — inline
    const text = new TextDecoder("utf-8", { fatal: false }).decode(input.bytes).slice(0, 200_000);
    content.push({ type: "text", text: `\n\n--- DOCUMENT TEXT ---\n${text}` });
  }

  const res = await fetch(CHAT_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: AGENT_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content },
      ],
      response_format: { type: "json_object" },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Raman doc-agent gateway ${res.status}: ${body.slice(0, 400)}`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = payload.choices?.[0]?.message?.content ?? "{}";

  let parsed: CanonicalKnowledge;
  try {
    parsed = JSON.parse(raw) as CanonicalKnowledge;
  } catch {
    parsed = {
      status: "FAILED",
      metadata: { title: input.name },
      overallConfidence: 0,
      notes: "Agent response was not valid JSON.",
    };
  }

  const overall =
    clampConfidence(parsed.overallConfidence) ??
    clampConfidence(parsed.confidence?.overall) ??
    (parsed.status === "READY" ? 0.7 : parsed.status === "LOW_CONFIDENCE" ? 0.4 : 0);

  parsed.overallConfidence = overall;
  parsed.processingMetrics = {
    ...(parsed.processingMetrics ?? {}),
    elapsedMs: Date.now() - started,
  };

  if (!parsed.status) {
    parsed.status = overall >= 0.6 ? "READY" : overall > 0 ? "LOW_CONFIDENCE" : "FAILED";
  }

  return { canonical: parsed, elapsedMs: Date.now() - started, modelId: AGENT_MODEL };
}
