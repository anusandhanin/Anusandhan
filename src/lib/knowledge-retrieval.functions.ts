// Slice 5: Knowledge Retrieval — semantic search over the Academic
// Knowledge Base. Embeds the caller's query with the same model used at
// ingestion time (openai/text-embedding-3-small, 1536 dims) and calls
// match_content_items, which filters to approved + published items.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const EMBEDDING_MODEL = "openai/text-embedding-3-small";
const EMBEDDING_URL = "https://ai.gateway.lovable.dev/v1/embeddings";

const ALLOWED_KINDS = new Set([
  "chapter", "topic", "subtopic", "concept", "question", "answer",
  "explanation", "definition", "formula", "example", "case_study",
  "diagram", "fact", "learning_objective",
]);

export type KnowledgeMatch = {
  id: string;
  document_id: string;
  kind: string;
  title: string | null;
  body: string | null;
  data: Record<string, string | number | boolean | null | undefined | string[]>;
  page_start: number | null;
  page_end: number | null;
  language: string;
  similarity: number;
  document_title: string | null;
  document_exam: string | null;
  document_subject: string | null;
  document_chapter: string | null;
};

type RetrieveInput = {
  query: string;
  matchCount?: number;
  exam?: string | null;
  subject?: string | null;
  kinds?: string[] | null;
};

async function embedQuery(query: string): Promise<number[]> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
  const res = await fetch(EMBEDDING_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: query }),
  });
  if (res.status === 429) throw new Error("Rate limit exceeded. Please retry.");
  if (res.status === 402) throw new Error("AI credits exhausted.");
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Embedding failed (${res.status}): ${body.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    data?: Array<{ embedding: number[]; index: number }>;
  };
  const vec = json.data?.[0]?.embedding;
  if (!vec || !Array.isArray(vec)) throw new Error("Embedding response missing vector");
  return vec;
}

function toVectorLiteral(v: number[]): string {
  return `[${v.join(",")}]`;
}

export const retrieveKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => {
    const d = (raw ?? {}) as RetrieveInput;
    const query = typeof d.query === "string" ? d.query.trim() : "";
    if (!query) throw new Error("query is required");
    if (query.length > 2000) throw new Error("query too long (max 2000 chars)");
    const matchCount = Math.min(Math.max(Number(d.matchCount ?? 8) | 0, 1), 25);
    const exam = typeof d.exam === "string" && d.exam ? d.exam : null;
    const subject = typeof d.subject === "string" && d.subject ? d.subject : null;
    const kinds = Array.isArray(d.kinds)
      ? d.kinds.filter((k): k is string => typeof k === "string" && ALLOWED_KINDS.has(k))
      : null;
    return {
      query,
      matchCount,
      exam,
      subject,
      kinds: kinds && kinds.length > 0 ? kinds : null,
    };
  })
  .handler(async ({ data, context }) => {
    const vec = await embedQuery(data.query);
    const { data: rows, error } = await context.supabase.rpc(
      "match_content_items" as never,
      {
        query_embedding: toVectorLiteral(vec),
        match_count: data.matchCount,
        filter_exam: data.exam,
        filter_subject: data.subject,
        filter_kinds: data.kinds,
      } as never,
    );
    if (error) throw new Error(error.message);
    return (rows as unknown as KnowledgeMatch[]) ?? [];
  });
