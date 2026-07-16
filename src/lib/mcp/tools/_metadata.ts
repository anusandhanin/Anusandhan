// Tool metadata registry — categories, stability, versioning, latency hints.
// Additive: consumed by tool_catalog, describe_*, and workflow_docs.

export type Stability = "stable" | "beta" | "experimental" | "deprecated";
export type Category =
  | "Discovery" | "Orchestration" | "Learning" | "Revision" | "Analytics"
  | "KnowledgeGraph" | "Raman" | "Planner" | "Classroom" | "ExamHub"
  | "MockStudio" | "Search" | "Memory" | "Jobs" | "Notifications"
  | "Recommendations" | "Adaptive" | "Sessions" | "Goals" | "Composite"
  | "Administration" | "Platform";

export interface ToolMetadata {
  category: Category;
  stability: Stability;
  version: string;
  introducedIn: string;
  deprecatedIn?: string;
  latencyMs?: number; // typical p50
  streaming?: boolean;
  writes?: boolean;
  relatedTools?: string[];
}

export const TOOL_METADATA: Record<string, ToolMetadata> = {
  // Discovery / platform
  whoami: { category: "Discovery", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 5 },
  get_capabilities: { category: "Discovery", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 5 },
  describe_platform: { category: "Discovery", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 5 },
  describe_capabilities: { category: "Discovery", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 5 },
  describe_tool: { category: "Discovery", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 5 },
  describe_schema: { category: "Discovery", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 5 },
  tool_catalog: { category: "Discovery", stability: "stable", version: "1.0.0", introducedIn: "2.1.0", latencyMs: 5 },
  workflow_docs: { category: "Discovery", stability: "stable", version: "1.0.0", introducedIn: "2.1.0", latencyMs: 5 },
  health_check: { category: "Platform", stability: "stable", version: "1.0.0", introducedIn: "2.1.0", latencyMs: 80 },
  system_statistics: { category: "Platform", stability: "stable", version: "1.0.0", introducedIn: "2.1.0", latencyMs: 120 },
  // Orchestration
  execute_learning_request: { category: "Orchestration", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 400, writes: true },
  execute_learning_workflow: { category: "Orchestration", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 600, writes: true },
  delegate_to_specialist: { category: "Orchestration", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 500, writes: true },
  batch: { category: "Composite", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 500 },
  // Student context / daily
  get_student_context: { category: "Learning", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 120 },
  get_daily_mission: { category: "Learning", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 120 },
  continue_study_session: { category: "Sessions", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 100 },
  ask_raman: { category: "Raman", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 900, streaming: true, writes: true },
  generate_quiz: { category: "MockStudio", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 800, writes: true },
  generate_mock_test: { category: "MockStudio", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 1200, writes: true },
  get_flashcards: { category: "Revision", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 100 },
  get_revision_schedule: { category: "Revision", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 120 },
  search_notes: { category: "Search", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 200 },
  get_weak_topics: { category: "Analytics", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 150 },
  get_learning_analytics: { category: "Analytics", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 200 },
  list_recent_learning_events: { category: "Analytics", stability: "stable", version: "1.0.0", introducedIn: "1.0.0", latencyMs: 100 },
  // Recommendations
  recommend_next_action: { category: "Recommendations", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 150 },
  recommend_revision: { category: "Recommendations", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 150 },
  recommend_mock: { category: "Recommendations", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 150 },
  recommend_resources: { category: "Recommendations", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 150 },
  recommend_learning_path: { category: "Recommendations", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 200 },
  // Adaptive
  predict_learning_outcome: { category: "Adaptive", stability: "beta", version: "0.9.0", introducedIn: "2.0.0", latencyMs: 250 },
  estimate_readiness: { category: "Adaptive", stability: "beta", version: "0.9.0", introducedIn: "2.0.0", latencyMs: 200 },
  estimate_completion_time: { category: "Adaptive", stability: "beta", version: "0.9.0", introducedIn: "2.0.0", latencyMs: 150 },
  detect_learning_risk: { category: "Adaptive", stability: "beta", version: "0.9.0", introducedIn: "2.0.0", latencyMs: 200 },
  // Jobs
  create_job: { category: "Jobs", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120, writes: true },
  get_job_status: { category: "Jobs", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 80 },
  list_jobs: { category: "Jobs", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120 },
  cancel_job: { category: "Jobs", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 100, writes: true },
  // Notifications
  list_notifications: { category: "Notifications", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 100 },
  dismiss_notification: { category: "Notifications", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 100, writes: true },
  // Timeline
  get_learning_timeline: { category: "Analytics", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 200 },
  // Knowledge graph
  search_concepts: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 200 },
  get_concept: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120 },
  get_related_concepts: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 150 },
  search_learning_graph: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 200 },
  get_prerequisites: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 200 },
  get_dependents: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 200 },
  get_learning_path: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 250 },
  get_concept_cluster: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 250 },
  get_concept_relationships: { category: "KnowledgeGraph", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 200 },
  // Resources / search
  semantic_search: { category: "Search", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 300 },
  search_resources: { category: "Search", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 200 },
  get_resource: { category: "Search", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 100 },
  list_resources: { category: "Search", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 150 },
  // Goals
  create_learning_goal: { category: "Goals", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120, writes: true },
  update_learning_goal: { category: "Goals", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120, writes: true },
  complete_learning_goal: { category: "Goals", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120, writes: true },
  list_learning_goals: { category: "Goals", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 100 },
  delete_learning_goal: { category: "Goals", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120, writes: true },
  // Sessions
  save_learning_session: { category: "Sessions", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120, writes: true },
  restore_learning_session: { category: "Sessions", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 100 },
  list_saved_sessions: { category: "Sessions", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 100 },
  // Memory
  get_agent_memory: { category: "Memory", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 100 },
  update_agent_memory: { category: "Memory", stability: "stable", version: "1.0.0", introducedIn: "2.0.0", latencyMs: 120, writes: true },
};

export const WORKFLOW_DOCS: Record<string, {
  description: string;
  tools: string[];
  expectedDurationMs: number;
  outputs: string[];
}> = {
  daily_study: {
    description: "Boot a student's day: context → today's mission → due revision → next recommended action.",
    tools: ["get_student_context", "get_daily_mission", "get_revision_schedule", "recommend_next_action"],
    expectedDurationMs: 700, outputs: ["context", "mission", "revision", "next_action"],
  },
  revision_session: {
    description: "Focused spaced-repetition revision block.",
    tools: ["get_student_context", "get_revision_schedule", "get_flashcards"],
    expectedDurationMs: 500, outputs: ["context", "revision", "flashcards"],
  },
  mock_preparation: {
    description: "Plan and generate a mock test targeting current weak areas.",
    tools: ["get_student_context", "get_weak_topics", "generate_mock_test"],
    expectedDurationMs: 1600, outputs: ["context", "weak_topics", "mock"],
  },
  chapter_completion: {
    description: "Close out a chapter: quiz + flashcards for retention.",
    tools: ["get_student_context", "generate_quiz", "get_flashcards"],
    expectedDurationMs: 1100, outputs: ["context", "quiz", "flashcards"],
  },
  weak_topic_recovery: {
    description: "Detect weak topics and recover them with recommendation + targeted quiz.",
    tools: ["get_weak_topics", "recommend_next_action", "generate_quiz"],
    expectedDurationMs: 1200, outputs: ["weak_topics", "recommendation", "quiz"],
  },
  exam_sprint: {
    description: "Pre-exam sprint: context, analytics, revision, recommended mock.",
    tools: ["get_student_context", "get_learning_analytics", "get_revision_schedule", "recommend_mock"],
    expectedDurationMs: 800, outputs: ["context", "analytics", "revision", "mock_recommendation"],
  },
  practice_session: {
    description: "Standalone quiz-based practice session.",
    tools: ["generate_quiz"], expectedDurationMs: 800, outputs: ["quiz"],
  },
  flashcard_revision: {
    description: "Due flashcard review.",
    tools: ["get_flashcards"], expectedDurationMs: 150, outputs: ["flashcards"],
  },
  raman_guided_study: {
    description: "Raman-tutored guided study anchored to today's context.",
    tools: ["get_student_context", "ask_raman"],
    expectedDurationMs: 1000, outputs: ["context", "raman"],
  },
  full_learning_cycle: {
    description: "End-to-end cycle: context, mission, analytics, revision, weak topics, recommendation.",
    tools: ["get_student_context", "get_daily_mission", "get_learning_analytics", "get_revision_schedule", "get_weak_topics", "recommend_next_action"],
    expectedDurationMs: 1200, outputs: ["context", "mission", "analytics", "revision", "weak_topics", "recommendation"],
  },
};
