import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, startTimer } from "./_shared";
import { invokeTool } from "./_invoker";

const SPECIALISTS = [
  "raman_tutor","raman_mentor","mock_architect","quiz_generator","analytics_engine",
  "revision_coach","knowledge_graph_explorer","study_planner","concept_explainer","performance_analyst",
] as const;

// Each specialist maps to an existing tool + input shaper. Clients never need
// to know which internal tool handled the request.
const ROUTING: Record<(typeof SPECIALISTS)[number], { tool: string; shape: (i: any) => Record<string, unknown> }> = {
  raman_tutor: { tool: "ask_raman", shape: (i) => ({ question: i.query, chapter: i.chapter, exam: i.exam, context: i.context }) },
  raman_mentor: { tool: "ask_raman", shape: (i) => ({ question: `As my mentor, ${i.query}`, exam: i.exam, context: i.context }) },
  mock_architect: { tool: "generate_mock_test", shape: (i) => ({ subject: i.subject, chapter: i.chapter }) },
  quiz_generator: { tool: "generate_quiz", shape: (i) => ({ subject: i.subject, chapter: i.chapter, question_count: i.count ?? 10 }) },
  analytics_engine: { tool: "get_learning_analytics", shape: () => ({}) },
  revision_coach: { tool: "get_revision_schedule", shape: () => ({}) },
  knowledge_graph_explorer: { tool: "search_concepts", shape: (i) => ({ query: i.query ?? i.concept ?? "", subject: i.subject }) },
  study_planner: { tool: "get_student_context", shape: () => ({}) },
  concept_explainer: { tool: "ask_raman", shape: (i) => ({ question: `Explain ${i.concept ?? i.query} step by step.`, chapter: i.chapter }) },
  performance_analyst: { tool: "get_learning_analytics", shape: () => ({}) },
};

export default defineTool({
  name: "delegate_to_specialist",
  title: "Delegate to a specialist agent",
  description: "Route a request to an internal Anusandhan specialist agent (Raman Tutor, Raman Mentor, Mock Architect, Quiz Generator, Analytics Engine, Revision Coach, Knowledge Graph Explorer, Study Planner, Concept Explainer, Performance Analyst). Clients don't need to know which internal tool handles the request.",
  inputSchema: {
    specialist: z.enum(SPECIALISTS),
    query: z.string().optional(),
    concept: z.string().optional(),
    subject: z.string().optional(),
    chapter: z.string().optional(),
    exam: z.string().optional(),
    context: z.string().optional(),
    count: z.number().int().min(1).max(50).optional(),
  },
  annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: true },
  handler: async (input, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "delegate_to_specialist", { specialist: input.specialist });
    const route = ROUTING[input.specialist as keyof typeof ROUTING];
    const result = await invokeTool(route.tool, route.shape(input), ctx);
    return ok(
      { specialist: input.specialist, routed_to: route.tool, result },
      undefined,
      { tool: "delegate_to_specialist", toolVersion: "1.0.0", pipeline: input.specialist, executionTimeMs: stop() },
    );
  },
});
