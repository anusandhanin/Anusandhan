import { defineTool } from "@lovable.dev/mcp-js";
import { logInvocation, ok, requireAuth, safe, supabaseForUser } from "./_shared";

export default defineTool({
  name: "continue_study_session",
  title: "Continue last study session",
  description:
    "Return the student's most recent active learning session so an assistant can resume it: last subject/chapter, progress position, open notes, active flashcard deck, unfinished quiz, current workspace, and the recommended next action.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "continue_study_session", {});
    const supabase = supabaseForUser(ctx);

    const sessionRes = await safe(
      supabase.from("learning_sessions").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      { data: null as any },
    );
    const readingRes = await safe(
      supabase.from("pdf_reading_progress").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      { data: null as any },
    );
    const flashRes = await safe(
      supabase
        .from("ai_flashcard_decks")
        .select("id, title, subject, chapter, updated_at")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      { data: null as any },
    );
    const quizRes = await safe(
      supabase
        .from("ai_quiz_attempts")
        .select("*")
        .is("completed_at", null)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      { data: null as any },
    );
    const noteRes = await safe(
      supabase
        .from("ai_notes")
        .select("id, title, subject, chapter, updated_at")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      { data: null as any },
    );

    const session = sessionRes.data;
    const reading = readingRes.data;
    const quiz = quizRes.data;

    let recommended = "Open Anusandhan to start a new session.";
    if (quiz) recommended = "Resume your unfinished quiz.";
    else if (reading) recommended = "Continue reading where you left off.";
    else if (session) recommended = "Resume your last learning session.";

    return ok({
      last_session: session,
      last_subject: session?.subject ?? reading?.subject ?? null,
      last_chapter: session?.chapter ?? reading?.chapter ?? null,
      progress_position: reading
        ? { document_id: reading.document_id, page: reading.last_page, scroll: reading.scroll_position }
        : null,
      open_note: noteRes.data,
      active_flashcard_deck: flashRes.data,
      unfinished_quiz: quiz,
      current_workspace: session?.workspace ?? session?.surface ?? null,
      recommended_next_action: recommended,
    });
  },
});
