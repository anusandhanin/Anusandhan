// Raman Document Reader Agent — Server Function Surface
//
// Single entry point for the whole ingestion pipeline. Every upload
// funnels through processDocument(); every downstream Raman feature
// reads getDocumentKnowledge() and never re-parses the source.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CanonicalKnowledge } from "@/lib/raman-doc-agent.server";

// Duplicated to avoid pulling raman-doc-agent.server into the client bundle.
const RAMAN_DOC_AGENT_VERSION = "raman-doc-reader/v2";
const BUCKET = "tutor-uploads";

// -----------------------------------------------------------------
// processDocument({ documentId }) — runs the agent + persists knowledge
// -----------------------------------------------------------------

export const processDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ documentId: z.string().uuid(), force: z.boolean().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // 1) Locate the upload record for the current user.
    const { data: doc, error: docErr } = await supabase
      .from("pdf_documents")
      .select("id, user_id, storage_path, file_name, subject")
      .eq("id", data.documentId)
      .maybeSingle();
    if (docErr) throw new Error(`Load document failed: ${docErr.message}`);
    if (!doc) throw new Error("Document not found");
    if (doc.user_id !== userId) throw new Error("Not authorized for this document");

    // 2) If already processed and not forced, return existing knowledge.
    if (!data.force) {
      const { data: existing } = await supabase
        .from("document_knowledge")
        .select("id, status, overall_confidence")
        .eq("document_id", doc.id)
        .eq("agent_version", RAMAN_DOC_AGENT_VERSION)
        .maybeSingle();
      if (existing && existing.status === "ready") {
        return { knowledgeId: existing.id, status: existing.status, cached: true };
      }
    }

    // 3) Mark as processing (upsert). Uses authenticated client + RLS.
    const { data: processingRow, error: procErr } = await supabase
      .from("document_knowledge")
      .upsert(
        {
          user_id: userId,
          document_id: doc.id,
          agent_version: RAMAN_DOC_AGENT_VERSION,
          status: "processing",
          processing_stage: "queued",
          stage_progress: 0.05,
          stage_message: "Queued for processing",
          error: null,
        } as never,
        { onConflict: "document_id,agent_version" },
      )
      .select("id")
      .single();
    if (procErr) throw new Error(`Init knowledge row failed: ${procErr.message}`);
    const knowledgeId = processingRow.id as string;

    const stage = async (name: string, progress: number, message: string) => {
      await supabase
        .from("document_knowledge")
        .update({ processing_stage: name, stage_progress: progress, stage_message: message } as never)
        .eq("id", knowledgeId);
    };

    try {
      // 4) Download the source bytes from private storage.
      await stage("reading_document", 0.15, "Reading document from storage");
      const { data: blob, error: dlErr } = await supabase.storage
        .from(BUCKET)
        .download(doc.storage_path);
      if (dlErr || !blob) throw new Error(`Download failed: ${dlErr?.message ?? "no data"}`);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const mime = blob.type || "application/pdf";

      // 5) Run the agent (dynamic import keeps server code out of the client bundle).
      await stage("understanding_content", 0.4, "Understanding content with Raman");
      const { processDocumentBytes } = await import("@/lib/raman-doc-agent.server");
      const { canonical, elapsedMs, modelId } = await processDocumentBytes({
        bytes,
        mime,
        name: doc.file_name ?? "document",
        hint: { subject: doc.subject ?? undefined },
      });
      await stage("building_knowledge", 0.75, "Building knowledge graph");

      const status =
        canonical.status === "READY"
          ? "ready"
          : canonical.status === "LOW_CONFIDENCE"
            ? "low_confidence"
            : "failed";

      const updatePayload = {
        status,
        model_id: modelId,
        metadata: canonical.metadata ?? {},
        structure: canonical.documentHierarchy ?? {},
        knowledge_graph: canonical.knowledgeGraph ?? {},
        chunk_plan: canonical.chunkPlan ?? [],
        search_index: canonical.searchIndex ?? {},
        citations: canonical.citations ?? [],
        canonical: canonical as unknown,
        confidence: canonical.confidence ?? {},
        quality: canonical.quality ?? {},
        overall_confidence: canonical.overallConfidence ?? null,
        processing_metrics: { ...canonical.processingMetrics, elapsedMs },
        processing_stage: status === "ready" ? "ready" : status === "low_confidence" ? "needs_review" : "failed",
        stage_progress: 1,
        stage_message: status === "ready" ? "Ready" : status === "low_confidence" ? "Needs review" : "Failed",
        processed_at: new Date().toISOString(),
        error: null,
      } as never;
      const { error: updErr } = await supabase
        .from("document_knowledge")
        .update(updatePayload)
        .eq("id", knowledgeId);
      if (updErr) throw new Error(`Persist knowledge failed: ${updErr.message}`);

      // 7) Fan out normalized child rows for fast downstream queries.
      await Promise.all([
        persistConcepts(supabase, userId, doc.id, knowledgeId, canonical),
        persistQuestions(supabase, userId, doc.id, knowledgeId, canonical),
      ]);

      return { knowledgeId, status, cached: false };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await supabase
        .from("document_knowledge")
        .update({ status: "failed", processing_stage: "failed", stage_progress: 1, stage_message: message.slice(0, 200), error: message.slice(0, 500) } as never)
        .eq("id", knowledgeId);
      throw err;
    }
  });

async function persistConcepts(
  supabase: typeof globalThis extends { supabase: infer T } ? T : any,
  userId: string,
  documentId: string,
  knowledgeId: string,
  canonical: CanonicalKnowledge,
) {
  const concepts = (canonical.concepts ?? []).filter((c) => c && c.id && c.name);
  if (!concepts.length) return;
  // Wipe stale rows for this knowledge_id, then re-insert.
  await supabase.from("document_concepts").delete().eq("knowledge_id", knowledgeId);
  const rows = concepts.map((c) => ({
    user_id: userId,
    document_id: documentId,
    knowledge_id: knowledgeId,
    concept_key: String(c.id),
    name: String(c.name),
    subject: c.subject ?? null,
    chapter: c.chapter ?? null,
    topic: c.topic ?? null,
    difficulty: normalizeDifficulty(c.difficulty),
    importance: typeof c.importance === "number" ? c.importance : null,
    payload: c as unknown as Record<string, unknown>,
    citations: c.citations ?? [],
    confidence: typeof c.confidence === "number" ? c.confidence : null,
  }));
  await supabase.from("document_concepts").insert(rows);
}

async function persistQuestions(
  supabase: typeof globalThis extends { supabase: infer T } ? T : any,
  userId: string,
  documentId: string,
  knowledgeId: string,
  canonical: CanonicalKnowledge,
) {
  const questions = (canonical.questions ?? []).filter((q) => q && q.id && q.question);
  if (!questions.length) return;
  await supabase.from("document_questions").delete().eq("knowledge_id", knowledgeId);
  const rows = questions.map((q) => ({
    user_id: userId,
    document_id: documentId,
    knowledge_id: knowledgeId,
    question_key: String(q.id),
    question_type: q.type ?? null,
    question: String(q.question),
    options: q.options ?? null,
    correct_answer: q.correctAnswer ?? null,
    explanation: q.explanation ?? null,
    topic: q.topic ?? null,
    chapter: q.chapter ?? null,
    exam: q.exam ?? null,
    year: typeof q.year === "number" ? q.year : null,
    marks: typeof q.marks === "number" ? q.marks : null,
    negative_marking: typeof q.negativeMarking === "number" ? q.negativeMarking : null,
    difficulty: normalizeDifficulty(q.difficulty),
    is_pyq: !!q.isPYQ,
    citations: q.citations ?? [],
    confidence: typeof q.confidence === "number" ? q.confidence : null,
  }));
  await supabase.from("document_questions").insert(rows);
}

function normalizeDifficulty(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.toLowerCase();
  if (["beginner", "intermediate", "advanced", "expert"].includes(s)) return s;
  if (s === "easy") return "beginner";
  if (s === "medium" || s === "moderate") return "intermediate";
  if (s === "hard" || s === "difficult") return "advanced";
  return null;
}

// -----------------------------------------------------------------
// getDocumentKnowledge({ documentId }) — canonical read for downstream agents
// -----------------------------------------------------------------

export const getDocumentKnowledge = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ documentId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("document_knowledge")
      .select(
        "id, status, agent_version, model_id, metadata, structure, knowledge_graph, chunk_plan, search_index, citations, canonical, confidence, quality, overall_confidence, processed_at, error",
      )
      .eq("document_id", data.documentId)
      .eq("agent_version", RAMAN_DOC_AGENT_VERSION)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });
