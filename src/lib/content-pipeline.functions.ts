// Content Intelligence Pipeline — admin-only server functions.
//
// Owns: source catalog reads, document CRUD (metadata + storage path),
// enqueueing ingestion jobs, and dashboard reads (documents + jobs + stats).
// All handlers require the caller to have the `admin` role.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden: admin role required");
}

// ---------- Reads ----------------------------------------------------------

export const listContentSources = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("content_sources")
      .select("id,slug,name,authority,category")
      .eq("is_active", true)
      .order("name");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listContentDocuments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("content_documents")
      .select(
        "id,title,exam,subject,chapter,language,year,document_type,status,processing_stage,review_status,reviewed_by,reviewed_at,review_notes,quality_scores,page_count,ocr_used,last_error,size_bytes,mime_type,created_at,updated_at,published_at,source_id",
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listIngestionJobs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data, error } = await context.supabase
      .from("content_ingestion_jobs")
      .select(
        "id,document_id,stage,status,priority,attempts,max_attempts,last_error,scheduled_at,started_at,completed_at,updated_at",
      )
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getPipelineStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const supabase = context.supabase;
    const [docs, jobsQueued, jobsRunning, jobsFailed, items, pendingReview, published] =
      await Promise.all([
        supabase.from("content_documents").select("id", { count: "exact", head: true }),
        supabase
          .from("content_ingestion_jobs")
          .select("id", { count: "exact", head: true })
          .in("status", ["queued", "leased"]),
        supabase
          .from("content_ingestion_jobs")
          .select("id", { count: "exact", head: true })
          .eq("status", "running"),
        supabase
          .from("content_ingestion_jobs")
          .select("id", { count: "exact", head: true })
          .eq("status", "failed"),
        supabase.from("content_extracted_items").select("id", { count: "exact", head: true }),
        supabase
          .from("content_documents")
          .select("id", { count: "exact", head: true })
          .eq("review_status", "pending_review")
          .eq("status", "ready"),
        supabase
          .from("content_documents")
          .select("id", { count: "exact", head: true })
          .eq("review_status", "published"),
      ]);
    return {
      documents: docs.count ?? 0,
      jobs_pending: (jobsQueued.count ?? 0) + (jobsRunning.count ?? 0),
      jobs_failed: jobsFailed.count ?? 0,
      extracted_items: items.count ?? 0,
      pending_review: pendingReview.count ?? 0,
      published: published.count ?? 0,
    };
  });


// ---------- Writes ---------------------------------------------------------

type CreateDocInput = {
  title: string;
  storage_path: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  source_id?: string | null;
  exam?: string | null;
  subject?: string | null;
  chapter?: string | null;
  year?: number | null;
  language?: string | null;
  document_type?: string | null;
  description?: string | null;
};

export const createContentDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    const d = (input ?? {}) as Partial<CreateDocInput>;
    if (!d.title || typeof d.title !== "string") throw new Error("title required");
    if (!d.storage_path || typeof d.storage_path !== "string")
      throw new Error("storage_path required");
    return d as CreateDocInput;
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const insert = {
      title: data.title.trim().slice(0, 300),
      storage_path: data.storage_path,
      mime_type: data.mime_type ?? null,
      size_bytes: data.size_bytes ?? null,
      source_id: data.source_id ?? null,
      exam: data.exam ?? null,
      subject: data.subject ?? null,
      chapter: data.chapter ?? null,
      year: data.year ?? null,
      language: data.language ?? "en",
      document_type: data.document_type ?? "syllabus",
      description: data.description ?? null,
      uploaded_by: context.userId,
      status: "queued",
    };
    const { data: doc, error } = await context.supabase
      .from("content_documents")
      .insert(insert)
      .select("id,title,status")
      .single();
    if (error) throw new Error(error.message);
    // Enqueue the first stage (parse). Chained stages are added by the worker.
    const { error: jobErr } = await context.supabase.rpc("enqueue_ingestion_job", {
      _document_id: doc.id,
      _stage: "parse",
      _priority: 100,
      _payload: {},
    });
    if (jobErr) throw new Error(jobErr.message);
    return doc;
  });

export const retryIngestionJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    const d = (input ?? {}) as { job_id?: string };
    if (!d.job_id) throw new Error("job_id required");
    return { job_id: d.job_id };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("content_ingestion_jobs")
      .update({
        status: "queued",
        attempts: 0,
        last_error: null,
        scheduled_at: new Date().toISOString(),
      })
      .eq("id", data.job_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteContentDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    const d = (input ?? {}) as { id?: string };
    if (!d.id) throw new Error("id required");
    return { id: d.id };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    // Look up storage path so we can also remove the source file.
    const { data: doc } = await context.supabase
      .from("content_documents")
      .select("storage_path")
      .eq("id", data.id)
      .maybeSingle();
    const { error } = await context.supabase
      .from("content_documents")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    if (doc?.storage_path) {
      await context.supabase.storage.from("content-sources").remove([doc.storage_path]);
    }
    return { ok: true };
  });

// ---------- Review workflow ------------------------------------------------
// Legal transitions:
//   pending_review → approved | rejected
//   approved       → published | rejected | archived
//   published      → archived  | rejected
//   rejected       → pending_review (reopen)
//   archived       → pending_review (reopen)

type ReviewAction = "approve" | "publish" | "reject" | "archive" | "reopen";
const REVIEW_ACTIONS: ReadonlyArray<ReviewAction> = [
  "approve",
  "publish",
  "reject",
  "archive",
  "reopen",
];

const REVIEW_TRANSITIONS: Record<ReviewAction, { from: string[]; to: string }> = {
  approve: { from: ["pending_review"], to: "approved" },
  publish: { from: ["approved", "pending_review"], to: "published" },
  reject: { from: ["pending_review", "approved", "published"], to: "rejected" },
  archive: { from: ["approved", "published"], to: "archived" },
  reopen: { from: ["rejected", "archived"], to: "pending_review" },
};

export const setDocumentReviewStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    const d = (input ?? {}) as { document_id?: string; action?: string; notes?: string };
    if (!d.document_id) throw new Error("document_id required");
    if (!d.action || !REVIEW_ACTIONS.includes(d.action as ReviewAction))
      throw new Error(`action must be one of ${REVIEW_ACTIONS.join(",")}`);
    return {
      document_id: d.document_id,
      action: d.action as ReviewAction,
      notes: typeof d.notes === "string" ? d.notes.slice(0, 2_000) : null,
    };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    const { data: doc, error: dErr } = await context.supabase
      .from("content_documents")
      .select("id,review_status,status")
      .eq("id", data.document_id)
      .single();
    if (dErr || !doc) throw new Error(dErr?.message ?? "document not found");

    const rule = REVIEW_TRANSITIONS[data.action];
    if (!rule.from.includes(doc.review_status)) {
      throw new Error(
        `Cannot ${data.action} from ${doc.review_status}. Allowed from: ${rule.from.join(", ")}.`,
      );
    }
    // Publishing requires the pipeline to have finished processing.
    if (data.action === "publish" && doc.status !== "ready") {
      throw new Error(`Document is not ready to publish (status=${doc.status}).`);
    }

    const now = new Date().toISOString();
    const patch: {
      review_status: string;
      reviewed_by: string;
      reviewed_at: string;
      review_notes: string | null;
      published_at?: string | null;
      archived_at?: string | null;
    } = {
      review_status: rule.to,
      reviewed_by: context.userId,
      reviewed_at: now,
      review_notes: data.notes,
    };
    if (data.action === "publish") patch.published_at = now;
    if (data.action === "archive") patch.archived_at = now;
    if (data.action === "reopen") {
      patch.published_at = null;
      patch.archived_at = null;
    }


    const { error: uErr } = await context.supabase
      .from("content_documents")
      .update(patch)
      .eq("id", data.document_id);
    if (uErr) throw new Error(uErr.message);

    const { error: evErr } = await context.supabase.from("content_review_events").insert({
      document_id: data.document_id,
      actor_id: context.userId,
      action: data.action,
      from_status: doc.review_status,
      to_status: rule.to,
      notes: data.notes,
    });
    if (evErr) throw new Error(evErr.message);

    return { ok: true, from: doc.review_status, to: rule.to };
  });

export const listReviewEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    const d = (input ?? {}) as { document_id?: string };
    if (!d.document_id) throw new Error("document_id required");
    return { document_id: d.document_id };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: events, error } = await context.supabase
      .from("content_review_events")
      .select("id,action,from_status,to_status,notes,actor_id,created_at")
      .eq("document_id", data.document_id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return events ?? [];
  });

