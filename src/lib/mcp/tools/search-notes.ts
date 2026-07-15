import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, supabaseForUser } from "./_shared";

export default defineTool({
  name: "search_notes",
  title: "Search notes and study material",
  description:
    "Search the signed-in student's own notes, highlights, uploaded documents, and summaries. Returns ranked results.",
  inputSchema: {
    query: z.string().min(1),
    subject: z.string().optional(),
    chapter: z.string().optional(),
    limit: z.number().int().min(1).max(50).default(15),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ query, subject, chapter, limit }, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "search_notes", { query, subject, chapter });
    const supabase = supabaseForUser(ctx);
    const like = `%${query}%`;

    async function search(table: string, cols: string, textCols: string[]) {
      let q = supabase.from(table).select(cols).limit(limit);
      const or = textCols.map((c) => `${c}.ilike.${like}`).join(",");
      q = q.or(or);
      if (subject) q = q.eq("subject", subject);
      if (chapter) q = q.eq("chapter", chapter);
      const { data, error } = await q;
      return error ? [] : (data ?? []);
    }

    const [notes, highlights, docs] = await Promise.all([
      search("ai_notes", "id, title, content, subject, chapter, updated_at", ["title", "content"]),
      search("reader_highlights", "id, text, note, document_id, created_at", ["text", "note"]),
      search("pdf_documents", "id, title, description, subject, chapter, updated_at", ["title", "description"]),
    ]);

    const results = [
      ...notes.map((n: any) => ({ type: "note", ...n })),
      ...highlights.map((h: any) => ({ type: "highlight", ...h })),
      ...docs.map((d: any) => ({ type: "document", ...d })),
    ];

    return ok({ query, count: results.length, results });
  },
});
