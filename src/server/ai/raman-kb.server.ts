// Slice 6 — Raman Knowledge Base retrieval for chat.
// Embeds the last user turn and pulls the top passages from the published
// Academic Knowledge Base. Returned as (a) a compact system-prompt block for
// grounding and (b) a citations array the client can render.
//
// Guardrails:
// - Best-effort; a failure never blocks chat (chat.ts wraps in try/catch).
// - Bounded budget (~2.5 KB) so it doesn't dominate the context window.
// - Only real, approved, published items — the RPC + RLS enforce this.

import type { SupabaseClient } from "@supabase/supabase-js";

const EMBEDDING_MODEL = "openai/text-embedding-3-small";
const EMBEDDING_URL = "https://ai.gateway.lovable.dev/v1/embeddings";
const MAX_CHARS = 2500;
const PER_ITEM_CHARS = 480;

export type KbCitation = {
  id: string;
  document_id: string;
  document_title: string | null;
  kind: string;
  title: string | null;
  page_start: number | null;
  page_end: number | null;
  similarity: number;
};

export type KbContext = {
  systemBlock: string;
  citations: KbCitation[];
};

function toVectorLiteral(v: number[]): string {
  return `[${v.join(",")}]`;
}

async function embed(query: string, signal?: AbortSignal): Promise<number[] | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;
  const res = await fetch(EMBEDDING_URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: query }),
    signal,
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: Array<{ embedding: number[] }> };
  return json.data?.[0]?.embedding ?? null;
}

function clip(s: string | null | undefined, n: number): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

export async function buildKbContext(
  supabase: SupabaseClient,
  query: string,
  opts?: { exam?: string | null; subject?: string | null; matchCount?: number },
): Promise<KbContext> {
  const empty: KbContext = { systemBlock: "", citations: [] };
  const q = (query ?? "").trim().slice(0, 1200);
  if (q.length < 6) return empty;

  const vec = await embed(q).catch(() => null);
  if (!vec) return empty;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("match_content_items" as never, {
    query_embedding: toVectorLiteral(vec),
    match_count: Math.min(Math.max(opts?.matchCount ?? 6, 1), 10),
    filter_exam: opts?.exam ?? null,
    filter_subject: opts?.subject ?? null,
    filter_kinds: null,
  } as never);
  if (error) return empty;

  const rows = (data as unknown as Array<{
    id: string;
    document_id: string;
    kind: string;
    title: string | null;
    body: string | null;
    page_start: number | null;
    page_end: number | null;
    similarity: number;
    document_title: string | null;
  }> | null) ?? [];
  if (rows.length === 0) return empty;

  const citations: KbCitation[] = [];
  const lines: string[] = [];
  let used = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const snippet = clip(r.title ? `${r.title}. ${r.body ?? ""}` : r.body, PER_ITEM_CHARS);
    if (!snippet) continue;
    const src = r.document_title ? clip(r.document_title, 80) : "source";
    const page = r.page_start ? ` p.${r.page_start}${r.page_end && r.page_end !== r.page_start ? `-${r.page_end}` : ""}` : "";
    const line = `[${i + 1}] (${r.kind}${page}, ${src}) ${snippet}`;
    if (used + line.length > MAX_CHARS) break;
    lines.push(line);
    used += line.length + 1;
    citations.push({
      id: r.id,
      document_id: r.document_id,
      document_title: r.document_title,
      kind: r.kind,
      title: r.title,
      page_start: r.page_start,
      page_end: r.page_end,
      similarity: Number(r.similarity) || 0,
    });
  }
  if (citations.length === 0) return empty;

  const systemBlock = [
    "ACADEMIC KNOWLEDGE (verified passages — cite by number when you use them; do not mention this label to the learner):",
    ...lines,
    "If a passage contradicts your prior belief, prefer the passage. If none are relevant, ignore them.",
  ].join("\n");

  return { systemBlock, citations };
}
