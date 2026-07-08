// Content Intelligence Pipeline — worker endpoint.
//
// Called by pg_cron every minute. Leases a small batch of jobs via
// public.lease_ingestion_jobs(), executes each stage, and chains the next
// stage on success. All privileged writes go through supabaseAdmin.
//
// Auth: /api/public/* bypasses site auth. We require the Supabase anon
// apikey header to keep casual pings out; the actual privileged work uses
// the service-role client loaded inside the handler.

import { createFileRoute } from "@tanstack/react-router";

const EMBEDDING_MODEL = "openai/text-embedding-3-small"; // 1536 dims → matches column
const EMBEDDING_URL = "https://ai.gateway.lovable.dev/v1/embeddings";
const CHAT_MODEL = "google/gemini-3-flash-preview";
const CHAT_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const LEASE_LIMIT = 3;

type Job = {
  id: string;
  document_id: string;
  stage: "parse" | "extract" | "embed" | "enrich" | "index";
  attempts: number;
  max_attempts: number;
  payload: any;
};

async function callGateway(url: string, body: unknown): Promise<any> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Gateway ${res.status}: ${text.slice(0, 400)}`);
  }
  return res.json();
}

function toVectorLiteral(v: number[]): string {
  return `[${v.join(",")}]`;
}

// ---------- Stage: parse ---------------------------------------------------
// Downloads the source file, extracts plain text where possible, stores it
// on the document row, and enqueues the extract stage. Binary formats (PDF,
// DOCX, images) are marked as needing an external parser rather than
// silently succeeding on garbage.
async function stageParse(
  supabaseAdmin: any,
  job: Job,
): Promise<{
  text_length: number;
  format: string;
  page_count: number | null;
  needs_ocr: boolean;
  ocr_applied: boolean;
  ocr_confidence: number | null;
  warnings: string[];
}> {
  const { parseDocument, detectFormat } = await import("@/lib/content-parsers.server");

  const { data: doc, error } = await supabaseAdmin
    .from("content_documents")
    .select("id,title,storage_path,mime_type,metadata")
    .eq("id", job.document_id)
    .single();
  if (error || !doc) throw new Error(`document not found: ${error?.message ?? ""}`);

  await supabaseAdmin
    .from("content_documents")
    .update({ status: "parsing", processing_stage: "parse" })
    .eq("id", doc.id);

  const { data: file, error: dlErr } = await supabaseAdmin.storage
    .from("content-sources")
    .download(doc.storage_path);
  if (dlErr || !file) throw new Error(`download failed: ${dlErr?.message ?? "no file"}`);

  const bytes = new Uint8Array(await (file as Blob).arrayBuffer());
  const format = detectFormat(doc.mime_type ?? "", doc.storage_path ?? doc.title ?? "");
  const parsed = await parseDocument(bytes, doc.mime_type ?? "", doc.storage_path ?? doc.title ?? "");

  // OCR fallback: scanned PDFs and images arrive here with needs_ocr=true and
  // little/no text. Run Gemini multimodal, merge recovered text, track conf.
  let finalText = parsed.text;
  let ocrApplied = false;
  let ocrConfidence: number | null = null;
  let ocrLowConf = false;
  const warnings = [...parsed.warnings];

  if (parsed.needs_ocr) {
    try {
      const { ocrDocument } = await import("@/lib/content-ocr.server");
      const ocr = await ocrDocument(bytes, doc.mime_type ?? "", doc.storage_path ?? doc.title ?? "");
      ocrApplied = true;
      ocrConfidence = ocr.confidence;
      ocrLowConf = ocr.low_confidence;
      warnings.push(...ocr.warnings);
      if (ocr.text.length > finalText.length) finalText = ocr.text;
    } catch (ocrErr: any) {
      warnings.push(`OCR failed: ${ocrErr?.message ?? String(ocrErr)}`);
    }
  }

  // Completeness now factors OCR outcome — a successful OCR with reasonable
  // confidence should not leave the doc looking empty.
  const baseCompleteness =
    finalText.length > 2_000 ? 0.85 : finalText.length > 200 ? 0.6 : 0.3;
  const completeness = ocrApplied
    ? Math.min(baseCompleteness, Math.max(0.2, ocrConfidence ?? 0.5))
    : parsed.needs_ocr
      ? 0.2
      : baseCompleteness;

  const priorMeta = (doc.metadata ?? {}) as Record<string, unknown>;
  await supabaseAdmin
    .from("content_documents")
    .update({
      extracted_text_length: finalText.length,
      page_count: parsed.page_count ?? null,
      metadata: {
        ...priorMeta,
        format: parsed.format,
        detected_format: format,
        extracted_text_preview: finalText.slice(0, 4_000),
        extracted_text_full: finalText,
        parse_warnings: warnings,
        ocr_applied: ocrApplied,
        ocr_confidence: ocrConfidence,
        ocr_low_confidence: ocrLowConf,
      },
      quality_scores: {
        completeness,
        needs_ocr: parsed.needs_ocr,
        ocr_applied: ocrApplied,
        ocr_confidence: ocrConfidence,
        ocr_low_confidence: ocrLowConf,
      },
    })
    .eq("id", doc.id);

  await supabaseAdmin.rpc("enqueue_ingestion_job", {
    _document_id: doc.id,
    _stage: "extract",
    _priority: 100,
    _payload: {},
  });
  return {
    text_length: finalText.length,
    format: parsed.format,
    page_count: parsed.page_count,
    needs_ocr: parsed.needs_ocr,
    ocr_applied: ocrApplied,
    ocr_confidence: ocrConfidence,
    warnings,
  };
}


// ---------- Stage: extract -------------------------------------------------
// Rich academic extraction. Produces per-kind typed payloads in `data`:
//   question  → { question, options?, correct_option?, correct_answer?, solution?, marks?, question_type }
//   formula   → { expression, symbols, latex? }
//   definition→ { term, definition, aliases? }
//   example   → { statement, solution?, answer? }
//   topic/chapter/learning_objective → { summary? }
// Also emits: language, tags, page_start/end, importance_score.

const EXTRACT_KINDS = [
  "chapter",
  "topic",
  "learning_objective",
  "definition",
  "formula",
  "example",
  "question",
  "answer",
  "summary",
] as const;
type ExtractKind = (typeof EXTRACT_KINDS)[number];
const KIND_SET = new Set<string>(EXTRACT_KINDS as unknown as string[]);

function clampNum(x: unknown, lo: number, hi: number, fallback: number): number {
  return typeof x === "number" && isFinite(x) ? Math.max(lo, Math.min(hi, x)) : fallback;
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

function buildDataPayload(kind: ExtractKind, raw: any): Record<string, unknown> {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  switch (kind) {
    case "question":
    case "answer": {
      const options = toStrArr(src.options, 8, 1_000);
      const qtype =
        options.length >= 2
          ? "mcq"
          : toStr(src.question_type, 40) ?? "short";
      return {
        question: toStr(src.question, 4_000),
        question_type: qtype,
        options,
        correct_option: clampNum(src.correct_option, 0, 7, -1) === -1 ? null : src.correct_option,
        correct_answer: toStr(src.correct_answer, 2_000),
        solution: toStr(src.solution, 8_000),
        marks: typeof src.marks === "number" ? src.marks : null,
        year: typeof src.year === "number" ? src.year : null,
      };
    }
    case "formula":
      return {
        expression: toStr(src.expression, 1_000),
        latex: toStr(src.latex, 1_000),
        symbols: toStrArr(src.symbols, 20, 200),
      };
    case "definition":
      return {
        term: toStr(src.term, 300),
        definition: toStr(src.definition, 4_000),
        aliases: toStrArr(src.aliases, 10, 200),
      };
    case "example":
      return {
        statement: toStr(src.statement, 4_000),
        solution: toStr(src.solution, 8_000),
        answer: toStr(src.answer, 2_000),
      };
    default:
      return { summary: toStr(src.summary, 2_000) };
  }
}

async function stageExtract(supabaseAdmin: any, job: Job): Promise<{ inserted: number }> {
  const { data: doc, error } = await supabaseAdmin
    .from("content_documents")
    .select("id,title,exam,subject,year,document_type,metadata,extracted_text_length,language")
    .eq("id", job.document_id)
    .single();
  if (error || !doc) throw new Error(`document not found: ${error?.message ?? ""}`);

  await supabaseAdmin
    .from("content_documents")
    .update({ status: "extracting", processing_stage: "extract" })
    .eq("id", doc.id);

  // PYQ papers use a dedicated extractor and schema. Everything else
  // continues to use the general academic extractor below.
  if (doc.document_type === "pyq_paper") {
    return await stagePyqExtract(supabaseAdmin, doc);
  }

  const text: string =
    doc.metadata?.extracted_text_full ?? doc.metadata?.extracted_text_preview ?? "";
  const defaultLang = (doc.language as string) || "en";

  if (!text || text.length < 20) {
    await supabaseAdmin.from("content_extracted_items").insert({
      document_id: doc.id,
      kind: "chapter",
      ordinal: 0,
      title: doc.title,
      body: text,
      confidence: 0.2,
      language: defaultLang,
      data: { summary: null },
      tags: [],
    });
  } else {
    const prompt = [
      "You are Anusandhan's academic content extractor for Indian education.",
      "Segment the source into a structured outline. Return STRICT JSON of the form:",
      '{ "items": [ {',
      '  "kind": "chapter"|"topic"|"learning_objective"|"definition"|"formula"|"example"|"question"|"answer"|"summary",',
      '  "ordinal": number,',
      '  "parent_ordinal": number | null,',
      '  "title": string | null,',
      '  "body": string,',
      '  "language": "en"|"hi"|"bn"|"ta"|"te"|"mr"|"gu"|"kn"|"ml"|"pa"|"or"|"as"|"ur"|"other",',
      '  "confidence": number (0..1),',
      '  "importance": number (0..1),',
      '  "difficulty": "easy"|"medium"|"hard"|null,',
      '  "bloom_level": "remember"|"understand"|"apply"|"analyze"|"evaluate"|"create"|null,',
      '  "tags": string[],',
      '  "page_start": number|null,',
      '  "page_end": number|null,',
      '  "data": {',
      '     // question/answer: { question, question_type: "mcq"|"short"|"long"|"assertion_reason"|"numerical", options?: string[], correct_option?: number, correct_answer?: string, solution?: string, marks?: number, year?: number }',
      '     // formula: { expression, latex?, symbols?: string[] }',
      '     // definition: { term, definition, aliases?: string[] }',
      '     // example: { statement, solution?, answer? }',
      '     // chapter/topic/learning_objective/summary: { summary? }',
      "  }",
      "} ] }",
      "Rules: up to 60 items, no commentary, JSON only. Use ordinal to define order (0-based).",
      "parent_ordinal links a topic/subtopic to its chapter's ordinal, or null at top level.",
      "For MCQs put choices in options[] and 0-based index in correct_option.",
      "Preserve original language; tag mixed-language items with the dominant one.",
      "Source title: " + doc.title,
      "Exam/Subject: " + [doc.exam, doc.subject].filter(Boolean).join(" / "),
      "Content:",
      text.slice(0, 24_000),
    ].join("\n");

    const chat = await callGateway(CHAT_URL, {
      model: CHAT_MODEL,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });
    const raw = chat.choices?.[0]?.message?.content ?? "{}";
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { items: [] };
    }
    const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 60) : [];
    if (items.length > 0) {
      // Two-pass insert so we can wire parent_id via parent_ordinal → row id.
      type Row = {
        document_id: string;
        kind: string;
        ordinal: number;
        title: string | null;
        body: string;
        confidence: number;
        difficulty: string | null;
        bloom_level: string | null;
        language: string;
        tags: string[];
        page_start: number | null;
        page_end: number | null;
        importance_score: number;
        data: Record<string, unknown>;
        _parent_ordinal: number | null;
      };
      const rows: Row[] = items.map((it: any, i: number): Row => {
        const kind: ExtractKind =
          typeof it.kind === "string" && KIND_SET.has(it.kind) ? (it.kind as ExtractKind) : "topic";
        return {
          document_id: doc.id,
          kind,
          ordinal: typeof it.ordinal === "number" ? it.ordinal : i,
          title: toStr(it.title, 300),
          body: toStr(it.body, 8_000) ?? "",
          confidence: clampNum(it.confidence, 0, 1, 0.6),
          difficulty: typeof it.difficulty === "string" ? it.difficulty : null,
          bloom_level: typeof it.bloom_level === "string" ? it.bloom_level : null,
          language: (toStr(it.language, 8) ?? defaultLang).toLowerCase(),
          tags: toStrArr(it.tags, 12, 60),
          page_start: typeof it.page_start === "number" ? it.page_start : null,
          page_end: typeof it.page_end === "number" ? it.page_end : null,
          importance_score: clampNum(it.importance, 0, 1, 0.5),
          data: buildDataPayload(kind, it.data),
          _parent_ordinal:
            typeof it.parent_ordinal === "number" ? it.parent_ordinal : null,
        };
      });

      const insertRows = rows.map(({ _parent_ordinal, ...r }) => {
        void _parent_ordinal;
        return r;
      });
      const { data: inserted, error: insErr } = await supabaseAdmin
        .from("content_extracted_items")
        .insert(insertRows)
        .select("id,ordinal");
      if (insErr) throw new Error("insert extracted: " + insErr.message);

      // Wire parent_id by matching parent_ordinal → inserted ordinal.
      const idByOrdinal = new Map<number, string>();
      for (const r of inserted ?? []) idByOrdinal.set(r.ordinal, r.id);
      const updates = rows
        .map((r, idx) => {
          const parent = r._parent_ordinal;
          const rowId = inserted?.[idx]?.id;
          if (parent === null || rowId == null) return null;
          const parentId = idByOrdinal.get(parent);
          if (!parentId || parentId === rowId) return null;
          return { id: rowId, parent_id: parentId };
        })
        .filter((u): u is { id: string; parent_id: string } => u !== null);
      for (const u of updates) {
        await supabaseAdmin
          .from("content_extracted_items")
          .update({ parent_id: u.parent_id })
          .eq("id", u.id);
      }
    }
  }

  await supabaseAdmin.rpc("enqueue_ingestion_job", {
    _document_id: doc.id,
    _stage: "embed",
    _priority: 100,
    _payload: {},
  });
  const { count } = await supabaseAdmin
    .from("content_extracted_items")
    .select("id", { count: "exact", head: true })
    .eq("document_id", doc.id);
  return { inserted: count ?? 0 };
}


// ---------- Stage: extract (PYQ papers) -----------------------------------
// Runs when document_type === 'pyq_paper'. Uses the PYQ extractor to emit
// one content_extracted_items row per question with kind='pyq', so the
// existing review workflow can promote each to public.pyq_questions.
// Idempotent: deletes prior un-promoted pyq items for the doc before insert.
async function stagePyqExtract(supabaseAdmin: any, doc: any): Promise<{ inserted: number }> {
  const { extractPyqPaper } = await import("@/lib/pyq-extract.server");
  const text: string =
    doc.metadata?.extracted_text_full ?? doc.metadata?.extracted_text_preview ?? "";
  const defaultLang = (doc.language as string) || "en";

  const result = await extractPyqPaper({
    text,
    paper_title: doc.title,
    exam_hint: doc.exam ?? null,
    subject_hint: doc.subject ?? null,
    year_hint: typeof doc.year === "number" ? doc.year : null,
    language_hint: defaultLang,
  });

  // Idempotency: drop previous pending pyq items for this doc (never touch
  // ones that were already promoted — they're linked to a real pyq_question).
  await supabaseAdmin
    .from("content_extracted_items")
    .delete()
    .eq("document_id", doc.id)
    .eq("kind", "pyq")
    .is("pyq_question_id", null);

  let inserted = 0;
  if (result.items.length > 0) {
    const rows = result.items.map((it, i) => ({
      document_id: doc.id,
      kind: "pyq" as const,
      ordinal: it.ordinal ?? i,
      title: it.question_number ? `Q${it.question_number}` : `Q${i + 1}`,
      body: it.stem,
      confidence: it.confidence,
      difficulty: it.difficulty,
      language: it.language || defaultLang,
      tags: it.tags,
      page_start: it.source_page,
      page_end: it.source_page,
      importance_score: it.confidence,
      data: {
        // fields consumed by promote_extracted_pyq()
        stem: it.stem,
        question_number: it.question_number,
        question_type: it.question_type,
        options: it.options,
        correct_answer: it.correct_answer,
        alternative_answer: it.alternative_answer,
        explanation: it.explanation,
        marks: it.marks,
        negative_marks: it.negative_marks,
        difficulty: it.difficulty,
        subject: it.subject ?? result.paper_meta.subject ?? doc.subject,
        chapter: it.chapter,
        topic: it.topic,
        subtopic: it.subtopic,
        concept: it.concept,
        learning_objectives: it.learning_objectives,
        year: it.year ?? result.paper_meta.year ?? doc.year ?? null,
        session: it.session ?? result.paper_meta.session,
        shift: it.shift ?? result.paper_meta.shift,
        exam_name: it.exam_name ?? result.paper_meta.exam ?? doc.exam,
        board: it.board ?? result.paper_meta.board,
        university: it.university ?? result.paper_meta.university,
        source_page: it.source_page,
        has_diagram: it.has_diagram,
        has_table: it.has_table,
        has_equation: it.has_equation,
        figure_refs: it.figure_refs,
        tags: it.tags,
        source: result.paper_meta.paper_title ?? doc.title,
      },
    }));
    const { data: ins, error: insErr } = await supabaseAdmin
      .from("content_extracted_items")
      .insert(rows)
      .select("id");
    if (insErr) throw new Error("pyq insert: " + insErr.message);
    inserted = ins?.length ?? 0;
  }

  // Stash paper-level metadata for the review UI.
  const priorMeta = (doc.metadata ?? {}) as Record<string, unknown>;
  await supabaseAdmin
    .from("content_documents")
    .update({
      metadata: {
        ...priorMeta,
        pyq_paper_meta: result.paper_meta,
        pyq_extract_warnings: result.warnings,
        pyq_extract_count: inserted,
      },
    })
    .eq("id", doc.id);

  // Continue into the embed stage so extracted stems get vectors.
  await supabaseAdmin.rpc("enqueue_ingestion_job", {
    _document_id: doc.id,
    _stage: "embed",
    _priority: 100,
    _payload: {},
  });

  return { inserted };
}

// ---------- Stage: embed ---------------------------------------------------
async function stageEmbed(supabaseAdmin: any, job: Job): Promise<{ embedded: number }> {
  await supabaseAdmin
    .from("content_documents")
    .update({ status: "embedding", processing_stage: "embed" })
    .eq("id", job.document_id);

  const { data: items, error } = await supabaseAdmin
    .from("content_extracted_items")
    .select("id,title,body")
    .eq("document_id", job.document_id)
    .is("embedding", null)
    .limit(64);
  if (error) throw new Error(error.message);

  let embedded = 0;
  if (items && items.length > 0) {
    const inputs = items.map((it: any) =>
      [it.title ?? "", it.body ?? ""].join("\n\n").slice(0, 4_000),
    );
    const resp = await callGateway(EMBEDDING_URL, { model: EMBEDDING_MODEL, input: inputs });
    const vectors: number[][] = new Array(inputs.length);
    for (const row of resp.data ?? []) vectors[row.index] = row.embedding;
    for (let i = 0; i < items.length; i++) {
      const vec = vectors[i];
      if (!vec) continue;
      const { error: uErr } = await supabaseAdmin
        .from("content_extracted_items")
        .update({ embedding: toVectorLiteral(vec) })
        .eq("id", items[i].id);
      if (!uErr) embedded++;
    }
  }

  // Processing pipeline done → document is READY for admin review.
  // publish is a separate, human decision (see promoteDocumentReviewStatus).
  await supabaseAdmin
    .from("content_documents")
    .update({
      status: "ready",
      processing_stage: null,
      processed_at: new Date().toISOString(),
    })
    .eq("id", job.document_id);


  return { embedded };
}

// ---------- Handler --------------------------------------------------------

export const Route = createFileRoute("/api/public/hooks/process-ingestion-jobs")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env.CRON_WORKER_SECRET;
        const provided =
          request.headers.get("x-cron-secret") ??
          request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        const ok = (() => {
          if (!expected || !provided || provided.length !== expected.length) return false;
          let diff = 0;
          for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
          return diff === 0;
        })();
        if (!ok) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { runJob } = await import("@/lib/worker-framework.server");
        const { data: leased, error: leaseErr } = await supabaseAdmin.rpc(
          "lease_ingestion_jobs",
          { _limit: LEASE_LIMIT, _lease_seconds: 300 },
        );
        if (leaseErr) {
          return Response.json({ ok: false, error: leaseErr.message }, { status: 500 });
        }
        const jobs = (leased ?? []) as (Job & {
          lease_token?: string;
          scheduled_at?: string;
          created_at?: string;
        })[];
        const results: Array<{ id: string; stage: string; ok: boolean; error?: string; category?: string }> = [];

        for (const job of jobs) {
          await supabaseAdmin
            .from("content_ingestion_jobs")
            .update({ status: "running", started_at: new Date().toISOString(), current_stage_label: job.stage })
            .eq("id", job.id);

          const outcome = await runJob({
            supabaseAdmin,
            workerName: `ingestion:${job.stage}`,
            jobId: job.id,
            leaseToken: job.lease_token ?? null,
            attempts: job.attempts,
            maxAttempts: job.max_attempts,
            scheduledAt: job.scheduled_at ?? job.created_at ?? null,
            heartbeatMs: 30_000,
            handler: async (handle) => {
              await handle.heartbeat({ percentage: 5, stageLabel: job.stage });
              let out: unknown = null;
              if (job.stage === "parse") out = await stageParse(supabaseAdmin, job);
              else if (job.stage === "extract") out = await stageExtract(supabaseAdmin, job);
              else if (job.stage === "embed") out = await stageEmbed(supabaseAdmin, job);
              else throw new Error(`unknown stage: ${job.stage}`);
              await handle.heartbeat({ percentage: 100, stageLabel: job.stage });
              return out;
            },
          });

          if (outcome.outcome === "succeeded") {
            await supabaseAdmin
              .from("content_ingestion_jobs")
              .update({
                status: "succeeded",
                completed_at: new Date().toISOString(),
                result: outcome.result as any,
                last_error: null,
                failure_category: null,
                failure_meta: null,
                progress_percentage: 100,
                execution_ms: outcome.executionMs,
              })
              .eq("id", job.id);
            results.push({ id: job.id, stage: job.stage, ok: true });
          } else if (outcome.outcome === "cancelled") {
            await supabaseAdmin
              .from("content_ingestion_jobs")
              .update({
                status: "cancelled",
                cancelled_at: new Date().toISOString(),
                execution_ms: outcome.executionMs,
              })
              .eq("id", job.id);
            results.push({ id: job.id, stage: job.stage, ok: false, error: "cancelled" });
          } else {
            const message = outcome.error;
            const failedForever = !outcome.retryable;
            await supabaseAdmin
              .from("content_ingestion_jobs")
              .update({
                status: failedForever ? "failed" : "retrying",
                last_error: message.slice(0, 2_000),
                failure_category: outcome.category,
                failure_meta: { message: message.slice(0, 500), attempts: job.attempts },
                scheduled_at: new Date(Date.now() + (outcome.nextRetryDelayMs || 30_000)).toISOString(),
                execution_ms: outcome.executionMs,
              })
              .eq("id", job.id);
            if (failedForever) {
              await supabaseAdmin
                .from("content_documents")
                .update({ status: "failed", last_error: message.slice(0, 2_000) })
                .eq("id", job.document_id);
            }
            results.push({ id: job.id, stage: job.stage, ok: false, error: message, category: outcome.category });
          }
        }

        return Response.json({ ok: true, leased: jobs.length, results });
      },
    },
  },
});
