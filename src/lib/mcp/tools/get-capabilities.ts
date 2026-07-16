import { defineTool } from "@lovable.dev/mcp-js";
import { ok, startTimer } from "./_shared";

const CAPABILITIES = [
  { key: "mock_studio", version: "1.0.0", tools: ["generate_mock_test"], params: ["subject","chapter","difficulty","question_count"] },
  { key: "raman", version: "1.0.0", tools: ["ask_raman"], params: ["question","chapter","exam","context"] },
  { key: "classroom", version: "1.0.0", tools: ["continue_study_session"], params: [] },
  { key: "notes", version: "1.0.0", tools: ["search_notes"], params: ["query","subject","chapter","limit"] },
  { key: "flashcards", version: "1.0.0", tools: ["get_flashcards"], params: ["subject","chapter","due_only"] },
  { key: "quiz", version: "1.0.0", tools: ["generate_quiz"], params: ["subject","chapter","difficulty","question_count","question_types"] },
  { key: "analytics", version: "1.0.0", tools: ["get_learning_analytics"], params: [] },
  { key: "revision", version: "1.0.0", tools: ["get_revision_schedule"], params: [] },
  { key: "daily_mission", version: "1.0.0", tools: ["get_daily_mission"], params: [] },
  { key: "study_planner", version: "1.0.0", tools: ["get_student_context"], params: [] },
  { key: "pyq", version: "1.0.0", tools: [], params: ["exam","subject","year"] },
  { key: "knowledge_graph", version: "1.0.0", tools: ["search_concepts","get_concept","get_related_concepts"], params: ["query","concept_id","limit"] },
  { key: "ocr", version: "1.0.0", tools: [], params: [] },
  { key: "uploads", version: "1.0.0", tools: [], params: [] },
  { key: "jobs", version: "1.0.0", tools: ["create_job","get_job_status","list_jobs","cancel_job"], params: ["job_type","input"] },
  { key: "notifications", version: "1.0.0", tools: ["list_notifications","dismiss_notification"], params: [] },
  { key: "agent_memory", version: "1.0.0", tools: ["get_agent_memory","update_agent_memory"], params: [] },
  { key: "batch", version: "1.0.0", tools: ["batch"], params: ["operations"] },
];

export default defineTool({
  name: "get_capabilities",
  title: "Discover MCP capabilities",
  description: "List every capability the Anusandhan MCP server exposes, the tools that back it, and supported parameters. Useful for AI clients to plan multi-step workflows.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async () => {
    const stop = startTimer();
    return ok({ capabilities: CAPABILITIES, platform: "anusandhan" }, undefined, { tool: "get_capabilities", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
