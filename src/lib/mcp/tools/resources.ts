import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

const KINDS = ["note","pdf","flashcard_deck","quiz","summary"] as const;
type Kind = (typeof KINDS)[number];

const TABLES: Record<Kind, { table: string; cols: string; text?: string[] }> = {
  note:           { table: "ai_notes",             cols: "id,title,subject,chapter,content,updated_at", text: ["title","content"] },
  pdf:            { table: "pdf_documents",        cols: "id,title,subject,chapter,description,updated_at", text: ["title","description"] },
  flashcard_deck: { table: "ai_flashcard_decks",   cols: "id,title,subject,chapter,updated_at", text: ["title"] },
  quiz:           { table: "ai_generated_quizzes", cols: "id,title,subject,chapter,updated_at", text: ["title"] },
  summary:        { table: "ai_notes",             cols: "id,title,subject,chapter,content,updated_at", text: ["title","content"] },
};

export const searchResourcesTool = defineTool({
  name: "search_resources",
  title: "Search resources",
  description: "Search across the student's resource library (notes, PDFs, flashcard decks, quizzes, summaries) with typed metadata.",
  inputSchema: {
    query: z.string().min(1),
    kinds: z.array(z.enum(KINDS)).optional(),
    subject: z.string().optional(),
    chapter: z.string().optional(),
    limit: z.number().int().min(1).max(50).default(20),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "search_resources", { query: i.query });
    const supabase = supabaseForUser(ctx);
    const like = `%${i.query}%`;
    const wanted = (i.kinds ?? KINDS) as Kind[];
    const results: any[] = [];
    for (const k of wanted) {
      const meta = TABLES[k];
      let q = supabase.from(meta.table).select(meta.cols).limit(i.limit);
      if (meta.text) q = q.or(meta.text.map((c) => `${c}.ilike.${like}`).join(","));
      if (i.subject) q = q.eq("subject", i.subject);
      if (i.chapter) q = q.eq("chapter", i.chapter);
      const res = await safe(q, { data: [] as any[] });
      for (const row of (res.data ?? [])) {
        const content: string = String((row as any).content ?? "");
        results.push({
          kind: k, ...row,
          metadata: {
            difficulty: null,
            estimated_reading_minutes: content ? Math.max(1, Math.ceil(content.split(/\s+/).length / 200)) : null,
            concept_coverage: null,
            exam_relevance: null,
          },
        });
      }
    }
    return ok({ query: i.query, count: results.length, results }, undefined, { tool: "search_resources", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const getResourceTool = defineTool({
  name: "get_resource",
  title: "Get a resource",
  description: "Get a single resource by kind + id (note, pdf, flashcard_deck, quiz, summary).",
  inputSchema: { kind: z.enum(KINDS), id: z.string().uuid() },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ kind, id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const meta = TABLES[kind as Kind];
    const { data, error } = await supabase.from(meta.table).select("*").eq("id", id).maybeSingle();
    if (error) return fail("RESOURCE_LOOKUP_FAILED", error.message, { retryable: true });
    if (!data) return fail("RESOURCE_NOT_FOUND", "Resource not found", { retryable: false });
    return ok({ kind, resource: data }, undefined, { tool: "get_resource", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const listResourcesTool = defineTool({
  name: "list_resources",
  title: "List resources",
  description: "List recent resources of a kind for the caller.",
  inputSchema: {
    kind: z.enum(KINDS),
    subject: z.string().optional(),
    chapter: z.string().optional(),
    limit: z.number().int().min(1).max(100).default(25),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const meta = TABLES[i.kind as Kind];
    let q = supabase.from(meta.table).select(meta.cols).order("updated_at", { ascending: false }).limit(i.limit);
    if (i.subject) q = q.eq("subject", i.subject);
    if (i.chapter) q = q.eq("chapter", i.chapter);
    const res = await safe(q, { data: [] as any[] });
    return ok({ kind: i.kind, count: (res.data ?? []).length, resources: res.data ?? [] }, undefined, { tool: "list_resources", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
