// PYQ Review — admin-only server functions for the PYQ Intelligence Engine (Slice 2).
//
// Reads/lists PYQ candidates produced by the ingestion pipeline
// (content_extracted_items where kind='pyq') and safely promotes them into
// public.pyq_questions via the SECURITY DEFINER RPCs shipped in Slice 1/2.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function assertAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin role required");
}


type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

// ---------- listPyqCandidates ---------------------------------------------

const ListInput = z.object({
  documentId: z.string().uuid().optional(),
  exam: z.string().max(120).optional(), // matches content_documents.exam (text)
  subject: z.string().max(120).optional(),
  year: z.number().int().optional(),
  reviewStatus: z
    .enum(["pending_review", "approved", "published", "rejected", "archived"])
    .optional(),
  promotionStatus: z.enum(["pending", "promoted", "skipped"]).optional(),
  search: z.string().max(200).optional(),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).default(0),
});

export type PyqCandidate = {
  id: string;
  document_id: string;
  ordinal: number;
  title: string | null;
  body: string;
  confidence: number | null;
  difficulty: string | null;
  language: string;
  tags: string[];
  page_start: number | null;
  page_end: number | null;
  approved: boolean;
  promotion_status: "pending" | "promoted" | "skipped" | null;
  pyq_question_id: string | null;
  data: JsonValue;
  created_at: string;
  updated_at: string;
  document: {
    id: string;
    title: string;
    exam: string | null;
    subject: string | null;
    year: number | null;
    review_status: string;
    status: string;
    document_type: string;
  } | null;
};

export const listPyqCandidates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ListInput.parse(input))
  .handler(async ({ data, context }): Promise<{ items: PyqCandidate[]; total: number }> => {
    await assertAdmin(context.supabase, context.userId);

    // Two-step: pre-filter documents by exam/subject/year/reviewStatus, then
    // filter items by that document set + item-level filters. Keeps the query
    // simple and index-friendly.
    let docQ = context.supabase
      .from("content_documents")
      .select("id,title,exam,subject,year,review_status,status,document_type")
      .eq("document_type", "pyq_paper");
    if (data.exam) docQ = docQ.eq("exam", data.exam);
    if (data.subject) docQ = docQ.eq("subject", data.subject);
    if (data.year) docQ = docQ.eq("year", data.year);
    if (data.reviewStatus) docQ = docQ.eq("review_status", data.reviewStatus);
    if (data.documentId) docQ = docQ.eq("id", data.documentId);
    const { data: docs, error: docErr } = await docQ.limit(500);
    if (docErr) throw new Error(docErr.message);
    const docIds = (docs ?? []).map((d) => d.id);
    const docById = new Map((docs ?? []).map((d) => [d.id, d]));
    if (docIds.length === 0) return { items: [], total: 0 };

    let itemQ = context.supabase
      .from("content_extracted_items")
      .select(
        "id,document_id,ordinal,title,body,confidence,difficulty,language,tags,page_start,page_end,approved,promotion_status,pyq_question_id,data,created_at,updated_at",
        { count: "exact" },
      )
      .eq("kind", "pyq")
      .in("document_id", docIds)
      .order("document_id", { ascending: true })
      .order("ordinal", { ascending: true })
      .range(data.offset, data.offset + data.limit - 1);
    if (data.promotionStatus) itemQ = itemQ.eq("promotion_status", data.promotionStatus);
    if (data.search) itemQ = itemQ.ilike("body", `%${data.search}%`);

    const { data: rows, error: itemErr, count } = await itemQ;
    if (itemErr) throw new Error(itemErr.message);

    const items: PyqCandidate[] = (rows ?? []).map((r) => ({
      id: r.id,
      document_id: r.document_id,
      ordinal: r.ordinal,
      title: r.title,
      body: r.body ?? "",
      confidence: r.confidence,
      difficulty: r.difficulty,
      language: r.language,
      tags: r.tags ?? [],
      page_start: r.page_start,
      page_end: r.page_end,
      approved: !!r.approved,
      promotion_status: (r.promotion_status ?? "pending") as PyqCandidate["promotion_status"],
      pyq_question_id: r.pyq_question_id,
      data: (r.data ?? {}) as JsonValue,
      created_at: r.created_at,
      updated_at: r.updated_at,
      document: (docById.get(r.document_id) as PyqCandidate["document"]) ?? null,
    }));

    return { items, total: count ?? items.length };
  });

// ---------- pyqCandidateFacets --------------------------------------------

export const pyqCandidateFacets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: docs } = await context.supabase
      .from("content_documents")
      .select("exam,subject,year,review_status")
      .eq("document_type", "pyq_paper")
      .limit(2000);
    const exams = new Set<string>();
    const subjects = new Set<string>();
    const years = new Set<number>();
    const reviewStatuses = new Set<string>();
    for (const d of docs ?? []) {
      if (d.exam) exams.add(d.exam);
      if (d.subject) subjects.add(d.subject);
      if (typeof d.year === "number") years.add(d.year);
      if (d.review_status) reviewStatuses.add(d.review_status);
    }
    const [pendingCount, promotedCount, skippedCount] = await Promise.all([
      context.supabase
        .from("content_extracted_items")
        .select("id", { count: "exact", head: true })
        .eq("kind", "pyq")
        .eq("promotion_status", "pending"),
      context.supabase
        .from("content_extracted_items")
        .select("id", { count: "exact", head: true })
        .eq("kind", "pyq")
        .eq("promotion_status", "promoted"),
      context.supabase
        .from("content_extracted_items")
        .select("id", { count: "exact", head: true })
        .eq("kind", "pyq")
        .eq("promotion_status", "skipped"),
    ]);
    return {
      exams: [...exams].sort(),
      subjects: [...subjects].sort(),
      years: [...years].sort((a, b) => b - a),
      reviewStatuses: [...reviewStatuses].sort(),
      counts: {
        pending: pendingCount.count ?? 0,
        promoted: promotedCount.count ?? 0,
        skipped: skippedCount.count ?? 0,
      },
    };
  });

// ---------- promotePyqCandidate -------------------------------------------

const PromoteInput = z.object({
  itemId: z.string().uuid(),
  examId: z.string().uuid().optional(),
  paperId: z.string().uuid().optional(),
});

export const promotePyqCandidate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PromoteInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: qid, error } = await supabaseAdmin.rpc("promote_extracted_pyq", {
      _item_id: data.itemId,
      _exam_id_override: data.examId ?? undefined,
      _paper_id_override: data.paperId ?? undefined,
    });
    if (error) throw new Error(error.message);
    return { ok: true, pyq_question_id: qid as string };
  });

// ---------- bulkPromotePyqCandidates --------------------------------------

const BulkInput = z.object({
  itemIds: z.array(z.string().uuid()).min(1).max(200),
});

export const bulkPromotePyqCandidates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => BulkInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await supabaseAdmin.rpc(
      "bulk_promote_extracted_pyqs",
      { _item_ids: data.itemIds },
    );
    if (error) throw new Error(error.message);
    const arr = (result as Array<{ ok: boolean; pyq_id?: string; error?: string }>) ?? [];
    return {
      total: arr.length,
      succeeded: arr.filter((r) => r.ok).length,
      failed: arr.filter((r) => !r.ok).length,
      results: arr,
    };
  });

// ---------- skipPyqCandidate ----------------------------------------------

const SkipInput = z.object({
  itemId: z.string().uuid(),
  skip: z.boolean().default(true),
});

export const skipPyqCandidate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SkipInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("content_extracted_items")
      .update({ promotion_status: data.skip ? "skipped" : "pending" })
      .eq("id", data.itemId)
      .eq("kind", "pyq")
      .is("pyq_question_id", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- listExamsForPromotion -----------------------------------------
// Small helper used by the review UI to let admins pick an exam_id when the
// source document didn't set metadata.exam_id.

export const listExamsForPromotion = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("exams")
      .select("id,name,slug")
      .order("name")
      .limit(500);
    if (error) throw new Error(error.message);
    return data ?? [];
  });
