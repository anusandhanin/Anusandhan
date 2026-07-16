import { auth, defineMcp } from "@lovable.dev/mcp-js";
import whoamiTool from "./tools/whoami";
import listRecentLearningEventsTool from "./tools/list-recent-sessions";
import getDailyMissionTool from "./tools/get-daily-mission";
import continueStudySessionTool from "./tools/continue-study-session";
import generateMockTestTool from "./tools/generate-mock-test";
import askRamanTool from "./tools/ask-raman";
import getWeakTopicsTool from "./tools/get-weak-topics";
import searchNotesTool from "./tools/search-notes";
import getRevisionScheduleTool from "./tools/get-revision-schedule";
import getFlashcardsTool from "./tools/get-flashcards";
import generateQuizTool from "./tools/generate-quiz";
import getLearningAnalyticsTool from "./tools/get-learning-analytics";
import getStudentContextTool from "./tools/get-student-context";
import getCapabilitiesTool from "./tools/get-capabilities";
import { createJobTool, getJobStatusTool, listJobsTool, cancelJobTool } from "./tools/jobs";
import { listNotificationsTool, dismissNotificationTool } from "./tools/notifications";
import { searchConceptsTool, getConceptTool, getRelatedConceptsTool } from "./tools/knowledge-graph";
import { getAgentMemoryTool, updateAgentMemoryTool } from "./tools/agent-memory";
import batchTool from "./tools/batch";

// OAuth issuer must be the direct Supabase host (not the .lovable.cloud proxy).
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "anusandhan-mcp",
  title: "Anusandhan",
  version: "1.0.0",
  instructions:
    "Anusandhan is an AI-native Learning Operating System. All tools act as the signed-in student under Row Level Security. " +
    "Start with `get_capabilities` to discover surface area and `get_student_context` for canonical context. " +
    "Use `get_daily_mission`, `continue_study_session`, `ask_raman`, `generate_quiz`, `generate_mock_test`, " +
    "`get_flashcards`, `get_revision_schedule`, `search_notes`, `get_weak_topics`, and `get_learning_analytics` for daily flows. " +
    "Long-running work: `create_job` + `get_job_status`/`list_jobs`/`cancel_job`. " +
    "Knowledge graph: `search_concepts`, `get_concept`, `get_related_concepts`. " +
    "Memory: `get_agent_memory`, `update_agent_memory`. Notifications: `list_notifications`, `dismiss_notification`. " +
    "Composite: `batch`. Every response carries a `metadata` block (requestId, timestamps, versions).",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    // Discovery + context
    getCapabilitiesTool,
    getStudentContextTool,
    whoamiTool,
    listRecentLearningEventsTool,
    // Daily flows
    getDailyMissionTool,
    continueStudySessionTool,
    askRamanTool,
    generateQuizTool,
    generateMockTestTool,
    getFlashcardsTool,
    getRevisionScheduleTool,
    searchNotesTool,
    getWeakTopicsTool,
    getLearningAnalyticsTool,
    // Jobs
    createJobTool,
    getJobStatusTool,
    listJobsTool,
    cancelJobTool,
    // Notifications
    listNotificationsTool,
    dismissNotificationTool,
    // Knowledge graph
    searchConceptsTool,
    getConceptTool,
    getRelatedConceptsTool,
    // Agent memory
    getAgentMemoryTool,
    updateAgentMemoryTool,
    // Composite
    batchTool,
  ],
});
