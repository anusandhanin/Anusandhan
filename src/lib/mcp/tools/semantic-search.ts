import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

/** Keyword-based ranked search across the student's learning corpus. Fully RLS-scoped. */
export default defineTool({
  name: "semantic_search",
  title: "Semantic search across learning corpus",
  description: "Ranked keyword search across the student's notes, PDFs, uploads, flashcards, quizzes, Raman chats, summaries, concepts, and study plans. RLS-scoped to the caller. (Uses ilike ranking today; slot for vector search once embeddings land.)",
  inputSchema: {
    query: z.string().min(1),
    surfaces: z.array(z.enum(["notes","pdfs","flashcards","quizzes","raman","concepts","study_plans"])).optional(),
    limit: z.number().int().min(1).max(50).default(20),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ query, surfaces, limit }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "semantic_search", { query });
    const supabase = supabaseForUser(ctx);
    const like = `%${query}%`;
    const wanted = new Set(surfaces ?? ["notes","pdfs","flashcards","quizzes","raman","concepts","study_plans"]);

    const searches: Promise<any>[] = [];
    const kinds: string[] = [];
    function add(kind: string, p: PromiseLike<any>) { kinds.push(kind); searches.push(safe(p, { data: [] as any[] })); }

    if (wanted.has("notes"))       add("notes",       supabase.from("ai_notes").select("id,title,content,subject,chapter").or(`title.ilike.${like},content.ilike.${like}`).limit(limit));
    if (wanted.has("pdfs"))        add("pdfs",        supabase.from("pdf_documents").select("id,title,description,subject,chapter").or(`title.ilike.${like},description.ilike.${like}`).limit(limit));
    if (wanted.has("flashcards"))  add("flashcards",  supabase.from("ai_flashcards").select("id,front,back,deck_id").or(`front.ilike.${like},back.ilike.${like}`).limit(limit));
    if (wanted.has("quizzes"))     add("quizzes",     supabase.from("ai_generated_quizzes").select("id,title,subject,chapter").ilike("title", like).limit(limit));
    if (wanted.has("raman"))       add("raman",       supabase.from("ai_tutor_messages").select("id,content,role,session_id,created_at").ilike("content", like).limit(limit));
    if (wanted.has("concepts"))    add("concepts",    supabase.from("concepts").select("id,slug,title,subject,chapter").ilike("title", like).limit(limit));
    if (wanted.has("study_plans")) add("study_plans", supabase.from("study_plans").select("id,title,exam_id").ilike("title", like).limit(limit));

    const settled = await Promise.all(searches);
    const results: any[] = [];
    settled.forEach((r, idx) => {
      const kind = kinds[idx];
      for (const row of (r.data ?? [])) results.push({ kind, ...row, score: 1 });
    });
    return ok({ query, count: results.length, results }, undefined, { tool: "semantic_search", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
