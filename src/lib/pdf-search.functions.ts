// Server functions for Phase 4.4 semantic search.
//
// Standardized on openai/text-embedding-3-small (1536 dims) via Lovable AI
// Gateway. Every retrieval pipeline in the project uses the same model and
// dimensionality so vectors are directly comparable across tables.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const EMBEDDING_MODEL = "openai/text-embedding-3-small"; // 1536 dims
const EMBEDDING_DIMENSIONS = 1536;
const EMBEDDING_URL = "https://ai.gateway.lovable.dev/v1/embeddings";
const BATCH_LIMIT = 96; // stay well below OpenAI's per-request token budget.

// ---------- Embedding helpers ------------------------------------------------

async function embedBatch(inputs: string[]): Promise<number[][]> {
  if (inputs.length === 0) return [];
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY not configured on the server.");
  const res = await fetch(EMBEDDING_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      input: inputs,
      dimensions: EMBEDDING_DIMENSIONS,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Embedding failed (${res.status}): ${body.slice(0, 300)}`);
  }
  const json = (await res.json()) as {
    data?: Array<{ embedding: number[]; index: number }>;
  };
  const out: number[][] = new Array(inputs.length);
  for (const row of json.data ?? []) out[row.index] = row.embedding;
  return out;
}

// pgvector accepts the literal form `[0.1, 0.2, ...]` as text.
function toVectorLiteral(v: number[]): string {
  return `[${v.join(",")}]`;
}

// ---------- indexPdfChunks --------------------------------------------------

type IndexInput = {
  documentId: string;
  replace: boolean;
  chunks: Array<{
    chunk_index: number;
    page: number;
    page_end?: number | null;
    section_id?: string | null;
    chapter_title: string | null;
    heading: string | null;
    kind: string;
    text: string;
  }>;
};

export const indexPdfChunks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: IndexInput) => {
    if (!data || typeof data.documentId !== "string") throw new Error("documentId required");
    if (!Array.isArray(data.chunks)) throw new Error("chunks required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Ownership check — never index against someone else's document row.
    const { data: doc, error: docErr } = await supabase
      .from("pdf_documents")
      .select("id,user_id")
      .eq("id", data.documentId)
      .maybeSingle();
    if (docErr) throw docErr;
    if (!doc || doc.user_id !== userId) throw new Error("Document not found");

    if (data.replace) {
      await supabase.from("pdf_chunks").delete().eq("document_id", data.documentId);
    }

    if (data.chunks.length === 0) {
      await supabase
        .from("pdf_documents")
        .update({ indexed_at: new Date().toISOString(), chunk_count: 0 })
        .eq("id", data.documentId);
      return { inserted: 0 };
    }

    // Batch embed + insert. Bail early on failure so partial state is possible
    // but always reflects what did succeed; the client can resume by counting.
    let inserted = 0;
    for (let i = 0; i < data.chunks.length; i += BATCH_LIMIT) {
      const slice = data.chunks.slice(i, i + BATCH_LIMIT);
      const vectors = await embedBatch(slice.map((c) => c.text.slice(0, 6000)));
      const rows = slice.map((c, k) => ({
        document_id: data.documentId,
        user_id: userId,
        section_id: c.section_id ?? null,
        chunk_index: c.chunk_index,
        page: c.page,
        page_end: c.page_end ?? null,
        chapter_title: c.chapter_title,
        heading: c.heading,
        kind: c.kind,
        text: c.text,
        tokens: Math.ceil(c.text.length / 4),
        embedding: vectors[k] ? toVectorLiteral(vectors[k]) : null,
        embedding_model: EMBEDDING_MODEL,
      }));
      const { error } = await supabase.from("pdf_chunks").upsert(rows, {
        onConflict: "document_id,chunk_index",
      });
      if (error) throw error;
      inserted += rows.length;
    }

    // Recount to keep denormalized total honest.
    const { count } = await supabase
      .from("pdf_chunks")
      .select("id", { count: "exact", head: true })
      .eq("document_id", data.documentId);
    await supabase
      .from("pdf_documents")
      .update({ indexed_at: new Date().toISOString(), chunk_count: count ?? inserted })
      .eq("id", data.documentId);

    return { inserted, total: count ?? inserted };
  });

// ---------- searchPdf -------------------------------------------------------

type SearchInput = {
  documentId: string;
  query: string;
  limit?: number;
  kinds?: string[] | null;
  pageRange?: [number, number] | null;
  saveHistory?: boolean;
};

export type SearchHit = {
  id: string;
  chunk_index: number;
  page: number;
  page_end: number | null;
  chapter_title: string | null;
  heading: string | null;
  kind: string;
  text: string;
  similarity: number;
};

export const searchPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: SearchInput) => {
    if (!data?.documentId) throw new Error("documentId required");
    if (!data?.query || data.query.trim().length < 2) throw new Error("query too short");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Verify the caller owns the document under RLS before we use the
    // service-role client to run the similarity search. This preserves the
    // per-user access boundary now that match_pdf_chunks is service-only.
    const { data: doc, error: docErr } = await supabase
      .from("pdf_documents")
      .select("id")
      .eq("id", data.documentId)
      .maybeSingle();
    if (docErr) throw new Error(docErr.message);
    if (!doc) throw new Error("Document not found");
    const [vec] = await embedBatch([data.query.trim().slice(0, 4000)]);
    if (!vec) return { hits: [] as SearchHit[] };

    const rpcArgs: Record<string, unknown> = {
      _query_embedding: toVectorLiteral(vec),
      _document_id: data.documentId,
      _user_id: userId,
      _match_count: Math.min(Math.max(data.limit ?? 8, 1), 40),
      _kinds: data.kinds && data.kinds.length > 0 ? data.kinds : null,
      _min_page: data.pageRange?.[0] ?? null,
      _max_page: data.pageRange?.[1] ?? null,
    };
    // Types are regenerated after the migration runs; cast here so this file
    // compiles in the current turn.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await (supabaseAdmin.rpc as unknown as (
      fn: string, args: Record<string, unknown>,
    ) => Promise<{ data: SearchHit[] | null; error: unknown }>)("match_pdf_chunks", rpcArgs);
    if (error) throw error;

    const hits = (rows ?? []) as SearchHit[];

    if (data.saveHistory !== false) {
      await supabase.from("pdf_search_history").insert({
        user_id: userId,
        document_id: data.documentId,
        query: data.query.trim().slice(0, 500),
        result_count: hits.length,
        filters: {
          kinds: data.kinds ?? null,
          pageRange: data.pageRange ?? null,
        },
      });
    }

    return { hits };
  });

// ---------- recent history --------------------------------------------------

export const recentPdfSearches = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { documentId?: string | null; limit?: number }) => data ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let q = supabase
      .from("pdf_search_history")
      .select("id, query, document_id, result_count, filters, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(Math.min(Math.max(data.limit ?? 12, 1), 40));
    if (data.documentId) q = q.eq("document_id", data.documentId);
    const { data: rows, error } = await q;
    if (error) throw error;
    // Deduplicate consecutive same-query entries so the recent list feels tidy.
    const seen = new Set<string>();
    const out: typeof rows = [];
    for (const r of rows ?? []) {
      const key = r.query.toLowerCase().trim();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(r);
    }
    return { history: out };
  });

export const clearPdfSearchHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { documentId?: string | null }) => data ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let q = supabase.from("pdf_search_history").delete().eq("user_id", userId);
    if (data.documentId) q = q.eq("document_id", data.documentId);
    const { error } = await q;
    if (error) throw error;
    return { ok: true };
  });
