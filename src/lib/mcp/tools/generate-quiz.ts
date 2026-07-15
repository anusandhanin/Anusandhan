import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, supabaseForUser } from "./_shared";

export default defineTool({
  name: "generate_quiz",
  title: "Generate a quiz",
  description:
    "Queue a quiz generation through Anusandhan's existing quiz engine. Returns the generation job and, when available immediately, the questions, options, explanations, and learning objectives.",
  inputSchema: {
    subject: z.string().optional(),
    chapter: z.string().optional(),
    difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("medium"),
    question_count: z.number().int().min(1).max(50).default(10),
    question_types: z
      .array(z.enum(["mcq", "msq", "assertion_reason", "true_false"]))
      .default(["mcq"]),
  },
  annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "generate_quiz", input);
    const supabase = supabaseForUser(ctx);

    const { data: job, error } = await supabase
      .from("ai_quiz_generations")
      .insert({
        user_id: ctx.getUserId(),
        subject: input.subject ?? null,
        chapter: input.chapter ?? null,
        difficulty: input.difficulty,
        question_count: input.question_count,
        question_types: input.question_types,
        status: "queued",
        source: "mcp",
      })
      .select()
      .single();

    if (error) return fail(`Failed to queue quiz: ${error.message}`);

    return ok({
      job_id: job.id,
      status: job.status,
      params: input,
      questions: [],
      instructions:
        "Your quiz is being generated. Open Anusandhan → Quizzes to take it once ready.",
    });
  },
});
