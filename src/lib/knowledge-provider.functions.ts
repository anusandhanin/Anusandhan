// KnowledgeProvider — the single canonical read layer for Raman.
//
// Every downstream AI surface (Tutor, Quiz, Flashcards, Mind Maps, Revision,
// Mock Tests, PYQ Intelligence, Search, Memory Engine) MUST read through
// these server functions instead of hitting pdf_documents / raw PDFs.
//
// All reads go through document_knowledge / document_concepts /
// document_questions written by the Raman Document Reader Agent.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AGENT_VERSION = "raman-doc-reader/v2";

// ---------- Shared types -----------------------------------------------------

export type Citation = {
  documentId: string;
  documentTitle?: string | null;
  page?: number | null;
  chapter?: string | null;
  section?: string | null;
  conceptId?: string | null;
};

export type ConceptRecord = {
  id: string;
  conceptKey: string;
  name: string;
  subject: string | null;
  chapter: string | null;
  topic: string | null;
  difficulty: string | null;
  importance: number | null;
  confidence: number | null;
  payload: Record<string, unknown>;
  citations: Citation[];
};

export type QuestionRecord = {
  id: string;
  questionKey: string;
  question: string;
  type: string | null;
  options: unknown;
  correctAnswer: unknown;
  explanation: string | null;
  topic: string | null;
  chapter: string | null;
  exam: string | null;
  year: number | null;
  difficulty: string | null;
  isPYQ: boolean;
  confidence: number | null;
};

// ---------- Doc-scoped read helpers ------------------------------------------

const DocIdInput = z.object({ documentId: z.string().uuid() });

export const getDocumentKnowledge = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await (context.supabase as any)
      .from("document_knowledge")
      .select(
        "id, status, agent_version, model_id, metadata, structure, knowledge_graph, chunk_plan, search_index, citations, canonical, confidence, quality, overall_confidence, processing_stage, stage_progress, stage_message, processed_at, error",
      )
      .eq("document_id", data.documentId)
      .eq("agent_version", AGENT_VERSION)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });

export const getConcepts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }): Promise<ConceptRecord[]> => {
    const { data: rows, error } = await context.supabase
      .from("document_concepts")
      .select("id, concept_key, name, subject, chapter, topic, difficulty, importance, confidence, payload, citations")
      .eq("document_id", data.documentId)
      .order("importance", { ascending: false });
    if (error) throw new Error(error.message);
    return (rows ?? []).map(mapConcept);
  });

export const getConcept = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ conceptId: z.string() }).parse(input),
  )
  .handler(async ({ data, context }): Promise<ConceptRecord | null> => {
    // Accept either concept_key or row id.
    const { data: rows, error } = await context.supabase
      .from("document_concepts")
      .select("id, concept_key, name, subject, chapter, topic, difficulty, importance, confidence, payload, citations")
      .or(`id.eq.${data.conceptId},concept_key.eq.${data.conceptId}`)
      .limit(1);
    if (error) throw new Error(error.message);
    return rows && rows[0] ? mapConcept(rows[0]) : null;
  });

export const getQuestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      documentId: z.string().uuid(),
      pyqOnly: z.boolean().optional(),
      exam: z.string().optional(),
      year: z.number().optional(),
      difficulty: z.string().optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }): Promise<QuestionRecord[]> => {
    let q = context.supabase
      .from("document_questions")
      .select("id, question_key, question, question_type, options, correct_answer, explanation, topic, chapter, exam, year, difficulty, is_pyq, confidence")
      .eq("document_id", data.documentId);
    if (data.pyqOnly) q = q.eq("is_pyq", true);
    if (data.exam) q = q.eq("exam", data.exam);
    if (data.year) q = q.eq("year", data.year);
    if (data.difficulty) q = q.eq("difficulty", data.difficulty);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []).map(mapQuestion);
  });

export const getPYQs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }): Promise<QuestionRecord[]> => {
    const { data: rows, error } = await context.supabase
      .from("document_questions")
      .select("id, question_key, question, question_type, options, correct_answer, explanation, topic, chapter, exam, year, difficulty, is_pyq, confidence")
      .eq("document_id", data.documentId)
      .eq("is_pyq", true);
    if (error) throw new Error(error.message);
    return (rows ?? []).map(mapQuestion);
  });

// Canonical-derived collections. These live inside document_knowledge.canonical
// as the agent's raw output; we surface them as typed slices.

async function loadCanonical(supabase: any, documentId: string): Promise<any | null> {
  const { data, error } = await supabase
    .from("document_knowledge")
    .select("canonical, metadata, knowledge_graph, chunk_plan")
    .eq("document_id", documentId)
    .eq("agent_version", AGENT_VERSION)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export const getDefinitions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const row = await loadCanonical(context.supabase, data.documentId);
    const c: any = row?.canonical ?? {};
    return (c.definitions ?? []) as Array<Record<string, unknown>>;
  });

export const getFormulae = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const row = await loadCanonical(context.supabase, data.documentId);
    const c: any = row?.canonical ?? {};
    return (c.formulae ?? c.formulas ?? []) as Array<Record<string, unknown>>;
  });

export const getExamples = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const row = await loadCanonical(context.supabase, data.documentId);
    const c: any = row?.canonical ?? {};
    return (c.examples ?? []) as Array<Record<string, unknown>>;
  });

export const getTables = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const row = await loadCanonical(context.supabase, data.documentId);
    const c: any = row?.canonical ?? {};
    return (c.tables ?? []) as Array<Record<string, unknown>>;
  });

export const getImages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const row = await loadCanonical(context.supabase, data.documentId);
    const c: any = row?.canonical ?? {};
    return (c.images ?? c.diagrams ?? []) as Array<Record<string, unknown>>;
  });

export const getKnowledgeGraph = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const row = await loadCanonical(context.supabase, data.documentId);
    return (row?.knowledge_graph ?? {}) as Record<string, unknown>;
  });

export const getChunkPlan = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DocIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const row = await loadCanonical(context.supabase, data.documentId);
    return (row?.chunk_plan ?? []) as Array<Record<string, unknown>>;
  });

// ---------- Cross-document search --------------------------------------------

export const searchKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      query: z.string().min(1),
      documentId: z.string().uuid().optional(),
      subject: z.string().optional(),
      chapter: z.string().optional(),
      limit: z.number().int().positive().optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const limit = data.limit ?? 20;
    const q = data.query.toLowerCase();
    const pattern = `%${q}%`;

    let cQ = context.supabase
      .from("document_concepts")
      .select("id, concept_key, name, subject, chapter, topic, difficulty, importance, confidence, payload, citations, document_id");
    if (data.documentId) cQ = cQ.eq("document_id", data.documentId);
    if (data.subject) cQ = cQ.eq("subject", data.subject);
    if (data.chapter) cQ = cQ.eq("chapter", data.chapter);
    cQ = cQ.ilike("name", pattern).limit(limit);
    const { data: concepts, error: cErr } = await cQ;
    if (cErr) throw new Error(cErr.message);

    let qQ = context.supabase
      .from("document_questions")
      .select("id, question_key, question, topic, chapter, exam, year, difficulty, is_pyq, confidence, document_id");
    if (data.documentId) qQ = qQ.eq("document_id", data.documentId);
    if (data.chapter) qQ = qQ.eq("chapter", data.chapter);
    qQ = qQ.ilike("question", pattern).limit(limit);
    const { data: questions, error: qErr } = await qQ;
    if (qErr) throw new Error(qErr.message);

    return {
      concepts: (concepts ?? []).map((r: any) => ({ ...mapConcept(r), documentId: r.document_id })),
      questions: (questions ?? []).map((r: any) => ({ ...mapQuestion(r), documentId: r.document_id })),
    };
  });

// ---------- mappers ----------------------------------------------------------

function mapConcept(r: any): ConceptRecord {
  return {
    id: r.id,
    conceptKey: r.concept_key,
    name: r.name,
    subject: r.subject ?? null,
    chapter: r.chapter ?? null,
    topic: r.topic ?? null,
    difficulty: r.difficulty ?? null,
    importance: r.importance ?? null,
    confidence: r.confidence ?? null,
    payload: (r.payload ?? {}) as Record<string, unknown>,
    citations: Array.isArray(r.citations) ? (r.citations as Citation[]) : [],
  };
}
function mapQuestion(r: any): QuestionRecord {
  return {
    id: r.id,
    questionKey: r.question_key,
    question: r.question,
    type: r.question_type ?? null,
    options: r.options ?? null,
    correctAnswer: r.correct_answer ?? null,
    explanation: r.explanation ?? null,
    topic: r.topic ?? null,
    chapter: r.chapter ?? null,
    exam: r.exam ?? null,
    year: r.year ?? null,
    difficulty: r.difficulty ?? null,
    isPYQ: !!r.is_pyq,
    confidence: r.confidence ?? null,
  };
}
