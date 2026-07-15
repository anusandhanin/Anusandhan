import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, supabaseForUser } from "./_shared";

export default defineTool({
  name: "get_flashcards",
  title: "Get flashcards",
  description:
    "Return the student's flashcards, optionally filtered by subject, chapter, or deck. Set due_only=true to return only cards due for review.",
  inputSchema: {
    subject: z.string().optional(),
    chapter: z.string().optional(),
    deck_id: z.string().optional(),
    due_only: z.boolean().default(false),
    limit: z.number().int().min(1).max(100).default(30),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ subject, chapter, deck_id, due_only, limit }, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "get_flashcards", { subject, chapter, deck_id, due_only });
    const supabase = supabaseForUser(ctx);

    let q = supabase
      .from("ai_flashcards")
      .select("id, deck_id, front, back, mastery, due_at, subject, chapter")
      .limit(limit);
    if (subject) q = q.eq("subject", subject);
    if (chapter) q = q.eq("chapter", chapter);
    if (deck_id) q = q.eq("deck_id", deck_id);
    if (due_only) q = q.lte("due_at", new Date().toISOString());

    const { data, error } = await q;
    if (error) return ok({ flashcards: [], note: error.message });

    const flashcards = (data ?? []).map((c: any) => ({
      id: c.id,
      deck_id: c.deck_id,
      front: c.front,
      back: c.back,
      mastery: c.mastery ?? 0,
      due_at: c.due_at,
      due_now: c.due_at ? new Date(c.due_at) <= new Date() : false,
      subject: c.subject,
      chapter: c.chapter,
    }));

    return ok({ count: flashcards.length, flashcards });
  },
});
