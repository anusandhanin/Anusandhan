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
// Structures the raw text into chapters/topics/questions/definitions via the
// AI Gateway, then writes rows into content_extracted_items.
async function stageExtract(supabaseAdmin: any, job: Job): Promise<{ inserted: number }> {
  const { data: doc, error } = await supabaseAdmin
    .from("content_documents")
    .select("id,title,exam,subject,metadata,extracted_text_length")
    .eq("id", job.document_id)
    .single();
  if (error || !doc) throw new Error(`document not found: ${error?.message ?? ""}`);

  await supabaseAdmin
    .from("content_documents")
    .update({ status: "extracting", processing_stage: "extract" })
    .eq("id", doc.id);

  const text: string =
    doc.metadata?.extracted_text_full ?? doc.metadata?.extracted_text_preview ?? "";
  if (!text || text.length < 20) {
    // Nothing structured to extract yet; still chain embed on the title so
    // downstream search sees the doc, and mark modest confidence.
    await supabaseAdmin.from("content_extracted_items").insert({
      document_id: doc.id,
      kind: "chapter",
      ordinal: 0,
      title: doc.title,
      body: text,
      confidence: 0.2,
    });
  } else {
    const prompt = [
      "You are Anusandhan's content extractor for Indian educational material.",
      "Return STRICT JSON with this shape:",
      `{ "items": [ { "kind": "chapter"|"topic"|"question"|"answer"|"definition"|"formula"|"example"|"learning_objective", "title": string|null, "body": string, "ordinal": number, "confidence": number, "difficulty": "easy"|"medium"|"hard"|null, "bloom_level": "remember"|"understand"|"apply"|"analyze"|"evaluate"|"create"|null } ] }`,
      "Rules: max 40 items, no commentary, JSON only.",
      "Source title: " + doc.title,
      "Exam/Subject: " + [doc.exam, doc.subject].filter(Boolean).join(" / "),
      "Content:",
      text.slice(0, 12_000),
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
    const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 40) : [];
    if (items.length > 0) {
      const rows = items.map((it: any, i: number) => ({
        document_id: doc.id,
        kind: typeof it.kind === "string" ? it.kind : "topic",
        ordinal: typeof it.ordinal === "number" ? it.ordinal : i,
        title: typeof it.title === "string" ? it.title.slice(0, 300) : null,
        body: typeof it.body === "string" ? it.body.slice(0, 8_000) : "",
        confidence:
          typeof it.confidence === "number" ? Math.max(0, Math.min(1, it.confidence)) : 0.6,
        difficulty: typeof it.difficulty === "string" ? it.difficulty : null,
        bloom_level: typeof it.bloom_level === "string" ? it.bloom_level : null,
      }));
      const { error: insErr } = await supabaseAdmin
        .from("content_extracted_items")
        .insert(rows);
      if (insErr) throw new Error("insert extracted: " + insErr.message);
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

  await supabaseAdmin
    .from("content_documents")
    .update({
      status: "ready",
      processing_stage: null,
      processed_at: new Date().toISOString(),
      published_at: new Date().toISOString(),
    })
    .eq("id", job.document_id);

  return { embedded };
}

// ---------- Handler --------------------------------------------------------

export const Route = createFileRoute("/api/public/hooks/process-ingestion-jobs")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY;
        const providedKey =
          request.headers.get("apikey") ??
          request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        if (!anonKey || providedKey !== anonKey) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: leased, error: leaseErr } = await supabaseAdmin.rpc(
          "lease_ingestion_jobs",
          { _limit: LEASE_LIMIT, _lease_seconds: 300 },
        );
        if (leaseErr) {
          return Response.json({ ok: false, error: leaseErr.message }, { status: 500 });
        }
        const jobs = (leased ?? []) as Job[];
        const results: Array<{ id: string; stage: string; ok: boolean; error?: string }> = [];

        for (const job of jobs) {
          await supabaseAdmin
            .from("content_ingestion_jobs")
            .update({ status: "running", started_at: new Date().toISOString() })
            .eq("id", job.id);
          try {
            let result: unknown = null;
            if (job.stage === "parse") result = await stageParse(supabaseAdmin, job);
            else if (job.stage === "extract") result = await stageExtract(supabaseAdmin, job);
            else if (job.stage === "embed") result = await stageEmbed(supabaseAdmin, job);
            else throw new Error(`unknown stage: ${job.stage}`);

            await supabaseAdmin
              .from("content_ingestion_jobs")
              .update({
                status: "succeeded",
                completed_at: new Date().toISOString(),
                result: result as any,
                last_error: null,
              })
              .eq("id", job.id);
            results.push({ id: job.id, stage: job.stage, ok: true });
          } catch (err: any) {
            const message = err?.message ?? String(err);
            const failedForever = job.attempts >= job.max_attempts;
            await supabaseAdmin
              .from("content_ingestion_jobs")
              .update({
                status: failedForever ? "failed" : "queued",
                last_error: message.slice(0, 2_000),
                scheduled_at: new Date(Date.now() + 30_000).toISOString(),
              })
              .eq("id", job.id);
            if (failedForever) {
              await supabaseAdmin
                .from("content_documents")
                .update({ status: "failed", last_error: message.slice(0, 2_000) })
                .eq("id", job.document_id);
            }
            results.push({ id: job.id, stage: job.stage, ok: false, error: message });
          }
        }

        return Response.json({ ok: true, leased: jobs.length, results });
      },
    },
  },
});
