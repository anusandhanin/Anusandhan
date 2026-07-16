import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, startTimer } from "./_shared";
import { invokeTool } from "./_invoker";

const WORKFLOWS = [
  "daily_study","revision_session","mock_preparation","chapter_completion",
  "weak_topic_recovery","exam_sprint","practice_session","flashcard_revision",
  "raman_guided_study","full_learning_cycle",
] as const;

type Workflow = (typeof WORKFLOWS)[number];

const RECIPES: Record<Workflow, { step: string; tool: string; inputFrom?: (i: any) => Record<string, unknown> }[]> = {
  daily_study: [
    { step: "context", tool: "get_student_context" },
    { step: "mission", tool: "get_daily_mission" },
    { step: "revision", tool: "get_revision_schedule" },
    { step: "next_action", tool: "recommend_next_action" },
  ],
  revision_session: [
    { step: "context", tool: "get_student_context" },
    { step: "revision", tool: "get_revision_schedule" },
    { step: "flashcards", tool: "get_flashcards", inputFrom: (i) => ({ due_only: true, subject: i.subject }) },
  ],
  mock_preparation: [
    { step: "context", tool: "get_student_context" },
    { step: "weak_topics", tool: "get_weak_topics" },
    { step: "mock", tool: "generate_mock_test", inputFrom: (i) => ({ subject: i.subject, chapter: i.chapter }) },
  ],
  chapter_completion: [
    { step: "context", tool: "get_student_context" },
    { step: "quiz", tool: "generate_quiz", inputFrom: (i) => ({ subject: i.subject, chapter: i.chapter, question_count: 10 }) },
    { step: "flashcards", tool: "get_flashcards", inputFrom: (i) => ({ subject: i.subject, chapter: i.chapter }) },
  ],
  weak_topic_recovery: [
    { step: "weak_topics", tool: "get_weak_topics" },
    { step: "recommendation", tool: "recommend_next_action" },
    { step: "quiz", tool: "generate_quiz", inputFrom: (i) => ({ subject: i.subject, difficulty: "medium", question_count: 10 }) },
  ],
  exam_sprint: [
    { step: "context", tool: "get_student_context" },
    { step: "analytics", tool: "get_learning_analytics" },
    { step: "revision", tool: "get_revision_schedule" },
    { step: "mock", tool: "recommend_mock" },
  ],
  practice_session: [
    { step: "quiz", tool: "generate_quiz", inputFrom: (i) => ({ subject: i.subject, chapter: i.chapter, question_count: i.question_count ?? 10 }) },
  ],
  flashcard_revision: [
    { step: "flashcards", tool: "get_flashcards", inputFrom: (i) => ({ subject: i.subject, due_only: true }) },
  ],
  raman_guided_study: [
    { step: "context", tool: "get_student_context" },
    { step: "raman", tool: "ask_raman", inputFrom: (i) => ({ question: i.question ?? "Guide today's study.", chapter: i.chapter, exam: i.exam }) },
  ],
  full_learning_cycle: [
    { step: "context", tool: "get_student_context" },
    { step: "mission", tool: "get_daily_mission" },
    { step: "analytics", tool: "get_learning_analytics" },
    { step: "revision", tool: "get_revision_schedule" },
    { step: "weak_topics", tool: "get_weak_topics" },
    { step: "recommendation", tool: "recommend_next_action" },
  ],
};

export default defineTool({
  name: "execute_learning_workflow",
  title: "Execute a learning workflow",
  description:
    "Run a complete Anusandhan workflow that chains the right existing tools automatically (Daily Study, Revision Session, Mock Preparation, Chapter Completion, Weak Topic Recovery, Exam Sprint, Practice Session, Flashcard Revision, Raman Guided Study, Full Learning Cycle). Returns one unified response with per-step results and execution trace.",
  inputSchema: {
    workflow: z.enum(WORKFLOWS),
    subject: z.string().optional(),
    chapter: z.string().optional(),
    exam: z.string().optional(),
    question: z.string().optional(),
    question_count: z.number().int().min(1).max(50).optional(),
  },
  annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "execute_learning_workflow", { workflow: input.workflow });
    const recipe = RECIPES[input.workflow as Workflow];
    const steps: any[] = [];
    const results: Record<string, unknown> = {};
    for (const s of recipe) {
      const t0 = Date.now();
      const stepInput = s.inputFrom ? s.inputFrom(input) : {};
      const res = await invokeTool(s.tool, stepInput, ctx);
      steps.push({ step: s.step, tool: s.tool, ms: Date.now() - t0, ok: !res?.isError });
      results[s.step] = res;
    }
    return ok(
      { workflow: input.workflow, steps, results },
      undefined,
      { tool: "execute_learning_workflow", toolVersion: "1.0.0", pipeline: input.workflow, executionTimeMs: stop() },
    );
  },
});
