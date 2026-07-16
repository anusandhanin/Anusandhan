import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, startTimer } from "./_shared";
import { invokeTool } from "./_invoker";

// Deterministic intent classifier — keyword-based, no external AI calls.
// Reuses existing tools so all business logic stays in one place.
type Intent =
  | "generate_mock" | "generate_quiz" | "revise" | "explain_concept"
  | "search_notes" | "continue_session" | "daily_mission" | "analytics"
  | "recommend_next" | "ask_raman";

function classify(text: string): Intent {
  const t = text.toLowerCase();
  if (/\bmock\b|\bpaper\b|\bfull test\b/.test(t)) return "generate_mock";
  if (/\bquiz\b|\bmcq\b|\bpractice\b/.test(t)) return "generate_quiz";
  if (/\brevise|revision|flashcards?\b/.test(t)) return "revise";
  if (/\bexplain\b|\bwhat is\b|\bteach me\b/.test(t)) return "explain_concept";
  if (/\bnotes?\b|\bfind\b|\bsearch\b/.test(t)) return "search_notes";
  if (/\bcontinue\b|\byesterday|\bresume\b|\blast session\b/.test(t)) return "continue_session";
  if (/\bmission|\btoday\b|\bplan\b/.test(t)) return "daily_mission";
  if (/\banalytics|\bprogress|\bscore|\breadiness\b/.test(t)) return "analytics";
  if (/\bwhat should i|\bnext\b|\brecommend\b/.test(t)) return "recommend_next";
  return "ask_raman";
}

const ROUTING: Record<Intent, { tool: string; shape: (q: string) => Record<string, unknown> }> = {
  generate_mock: { tool: "generate_mock_test", shape: () => ({}) },
  generate_quiz: { tool: "generate_quiz", shape: () => ({ question_count: 10 }) },
  revise: { tool: "recommend_revision", shape: () => ({}) },
  explain_concept: { tool: "ask_raman", shape: (q) => ({ question: q }) },
  search_notes: { tool: "search_notes", shape: (q) => ({ query: q }) },
  continue_session: { tool: "continue_study_session", shape: () => ({}) },
  daily_mission: { tool: "get_daily_mission", shape: () => ({}) },
  analytics: { tool: "get_learning_analytics", shape: () => ({}) },
  recommend_next: { tool: "recommend_next_action", shape: () => ({}) },
  ask_raman: { tool: "ask_raman", shape: (q) => ({ question: q }) },
};

export default defineTool({
  name: "execute_learning_request",
  title: "Natural-language learning request",
  description: "Accept plain-language student requests (\"Teach me Electrochemistry\", \"Generate a UPSC mock\", \"What should I revise today?\") and automatically pick intent, required tools, and execution order. Reuses existing orchestration — never a parallel implementation.",
  inputSchema: { request: z.string().min(3) },
  annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: true },
  handler: async ({ request }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "execute_learning_request", { request });
    const intent = classify(request);
    const route = ROUTING[intent];
    const result = await invokeTool(route.tool, route.shape(request), ctx);
    return ok(
      { request, intent, routed_to: route.tool, result },
      undefined,
      { tool: "execute_learning_request", toolVersion: "1.0.0", pipeline: intent, executionTimeMs: stop() },
    );
  },
});
