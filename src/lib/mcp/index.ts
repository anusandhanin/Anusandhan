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

// OAuth issuer must be the direct Supabase host (not the .lovable.cloud proxy).
// VITE_SUPABASE_PROJECT_ID is inlined by Vite at build time and survives publish.
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "anusandhan-mcp",
  title: "Anusandhan",
  version: "0.2.0",
  instructions:
    "Anusandhan is an AI-native learning platform. All tools act as the signed-in student under Row Level Security. " +
    "Use `get_daily_mission` and `continue_study_session` to orient. Use `ask_raman` for tutoring, " +
    "`generate_quiz` and `generate_mock_test` to create practice, `get_flashcards` and `get_revision_schedule` for spaced repetition, " +
    "`search_notes` to search the student's own material, and `get_weak_topics` / `get_learning_analytics` for progress insight.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    whoamiTool,
    listRecentLearningEventsTool,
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
  ],
});
