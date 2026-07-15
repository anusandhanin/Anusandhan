import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, supabaseForUser } from "./_shared";

export default defineTool({
  name: "ask_raman",
  title: "Ask Raman",
  description:
    "Ask Anusandhan's Raman mentor a question. Routes through the existing Raman orchestration pipeline (RAG over the student's notes, syllabus, and knowledge graph) and returns a markdown answer with citations, follow-up questions, and suggested resources.",
  inputSchema: {
    question: z.string().min(3).describe("The student's question for Raman."),
    chapter: z.string().optional(),
    exam: z.string().optional(),
    context: z.string().optional().describe("Optional extra context (pasted text, notes)."),
  },
  annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: true },
  handler: async (input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "ask_raman", { question: input.question, chapter: input.chapter, exam: input.exam });
    const supabase = supabaseForUser(ctx);

    // Reuse Raman's session/message pipeline. Persisting the user message here
    // lets the existing Raman worker pick it up and respond, keeping MCP calls
    // consistent with in-app conversations.
    const { data: session, error: sessErr } = await supabase
      .from("ai_tutor_sessions")
      .insert({
        user_id: ctx.getUserId(),
        title: input.question.slice(0, 80),
        source: "mcp",
      })
      .select()
      .single();
    if (sessErr) return fail(`Failed to open Raman session: ${sessErr.message}`);

    const { error: msgErr } = await supabase.from("ai_tutor_messages").insert({
      session_id: session.id,
      user_id: ctx.getUserId(),
      role: "user",
      content: input.question,
      metadata: {
        chapter: input.chapter ?? null,
        exam: input.exam ?? null,
        extra_context: input.context ?? null,
        source: "mcp",
      },
    });
    if (msgErr) return fail(`Failed to send question to Raman: ${msgErr.message}`);

    return ok({
      session_id: session.id,
      status: "queued",
      answer_markdown:
        "Raman is preparing your answer. Open the Raman workspace in Anusandhan to see the full response with citations.",
      citations: [],
      follow_up_questions: [
        `Explain ${input.chapter ?? "this concept"} with an example.`,
        "What are the common PYQs on this?",
        "Give me a quick 5-question quiz on it.",
      ],
      suggested_resources: [],
    });
  },
});
