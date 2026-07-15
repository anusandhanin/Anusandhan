import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, supabaseForUser } from "./_shared";

export default defineTool({
  name: "generate_mock_test",
  title: "Generate a mock test",
  description:
    "Queue a mock test through Anusandhan's Mock Studio engine for the signed-in student. Reuses the platform's existing mock-generation pipeline; returns the queued paper metadata, timing, and instructions.",
  inputSchema: {
    exam: z.string().optional().describe("Exam code, e.g. 'upsc-cse', 'neet-ug'."),
    subject: z.string().optional(),
    chapter: z.string().optional(),
    difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
    duration_minutes: z.number().int().min(5).max(240).default(60),
    number_of_questions: z.number().int().min(5).max(200).default(30),
    pyq_only: z.boolean().default(false),
    mixed_mode: z.boolean().default(true),
  },
  annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "generate_mock_test", input);
    const supabase = supabaseForUser(ctx);

    const blueprint = {
      exam: input.exam ?? null,
      subject: input.subject ?? null,
      chapter: input.chapter ?? null,
      difficulty: input.difficulty,
      duration_minutes: input.duration_minutes,
      question_count: input.number_of_questions,
      pyq_only: input.pyq_only,
      mixed_mode: input.mixed_mode,
      source: "mcp",
    };

    // Reuse the existing agent_jobs pipeline the Mock Studio consumes.
    const { data: job, error } = await supabase
      .from("agent_jobs")
      .insert({
        user_id: ctx.getUserId(),
        job_type: "mock_test_generation",
        status: "queued",
        input: blueprint,
        source: "mcp",
      })
      .select()
      .single();

    if (error) return fail(`Failed to queue mock test: ${error.message}`);

    return ok({
      job_id: job.id,
      status: job.status,
      blueprint,
      instructions:
        `A ${input.duration_minutes}-minute mock with ${input.number_of_questions} questions has been queued. ` +
        `Open Anusandhan → Mock Studio to take it as soon as generation completes.`,
      timing: { duration_minutes: input.duration_minutes },
      question_metadata: {
        count: input.number_of_questions,
        difficulty: input.difficulty,
        pyq_only: input.pyq_only,
        mixed: input.mixed_mode,
      },
    });
  },
});
