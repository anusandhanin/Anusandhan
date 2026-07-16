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
// vNext
import executeLearningWorkflowTool from "./tools/execute-learning-workflow";
import { createLearningGoalTool, updateLearningGoalTool, completeLearningGoalTool, listLearningGoalsTool, deleteLearningGoalTool } from "./tools/learning-goals";
import delegateToSpecialistTool from "./tools/delegate-to-specialist";
import getLearningTimelineTool from "./tools/get-learning-timeline";
import { getPrerequisitesTool, getDependentsTool, getLearningPathTool, getConceptClusterTool, getConceptRelationshipsTool, searchLearningGraphTool } from "./tools/kg-traversal";
import { recommendNextActionTool, recommendRevisionTool, recommendMockTool, recommendResourcesTool, recommendLearningPathTool } from "./tools/recommendations";
import executeLearningRequestTool from "./tools/execute-learning-request";
import semanticSearchTool from "./tools/semantic-search";
import { searchResourcesTool, getResourceTool, listResourcesTool } from "./tools/resources";
import { describeToolTool, describePlatformTool, describeSchemaTool, describeCapabilitiesTool } from "./tools/describe";
import { saveLearningSessionTool, restoreLearningSessionTool, listSavedSessionsTool } from "./tools/session-persistence";
import { predictLearningOutcomeTool, estimateReadinessTool, estimateCompletionTimeTool, detectLearningRiskTool } from "./tools/adaptive-intelligence";
// v1.0 RC — production hardening
import { healthCheckTool, systemStatisticsTool } from "./tools/platform-health";
import { toolCatalogTool, workflowDocsTool } from "./tools/catalog";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "anusandhan-mcp",
  title: "Anusandhan",
  version: "2.1.0",
  instructions:
    "Anusandhan is an AI-native Learning Operating System. All tools act as the signed-in student under Row Level Security. " +
    "Start with `describe_capabilities` or `get_capabilities` to discover tools and `get_student_context` for canonical context. " +
    "Prefer high-level orchestration: `execute_learning_request` for plain-language input, `execute_learning_workflow` for named flows " +
    "(daily_study, revision_session, mock_preparation, chapter_completion, weak_topic_recovery, exam_sprint, practice_session, flashcard_revision, raman_guided_study, full_learning_cycle), " +
    "and `delegate_to_specialist` to route to internal agents. " +
    "Recommendations: `recommend_next_action`, `recommend_revision`, `recommend_mock`, `recommend_resources`, `recommend_learning_path`. " +
    "Knowledge graph traversal: `search_learning_graph`, `get_prerequisites`, `get_dependents`, `get_learning_path`, `get_concept_cluster`, `get_concept_relationships`. " +
    "Adaptive intelligence: `predict_learning_outcome`, `estimate_readiness`, `estimate_completion_time`, `detect_learning_risk`. " +
    "Goals: `create_learning_goal`, `update_learning_goal`, `complete_learning_goal`, `list_learning_goals`, `delete_learning_goal`. " +
    "Sessions: `save_learning_session`, `restore_learning_session`, `list_saved_sessions`. " +
    "Timeline: `get_learning_timeline`. Semantic search: `semantic_search`. Resources: `search_resources`, `get_resource`, `list_resources`. " +
    "Composite: `batch`. Every response carries a `metadata` block (requestId, versions, executionTime).",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    // Discovery + context
    getCapabilitiesTool,
    describePlatformTool,
    describeCapabilitiesTool,
    describeToolTool,
    describeSchemaTool,
    getStudentContextTool,
    whoamiTool,
    listRecentLearningEventsTool,
    // Orchestration
    executeLearningRequestTool,
    executeLearningWorkflowTool,
    delegateToSpecialistTool,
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
    // Recommendations
    recommendNextActionTool,
    recommendRevisionTool,
    recommendMockTool,
    recommendResourcesTool,
    recommendLearningPathTool,
    // Adaptive intelligence
    predictLearningOutcomeTool,
    estimateReadinessTool,
    estimateCompletionTimeTool,
    detectLearningRiskTool,
    // Jobs
    createJobTool,
    getJobStatusTool,
    listJobsTool,
    cancelJobTool,
    // Notifications
    listNotificationsTool,
    dismissNotificationTool,
    // Timeline
    getLearningTimelineTool,
    // Knowledge graph
    searchConceptsTool,
    getConceptTool,
    getRelatedConceptsTool,
    searchLearningGraphTool,
    getPrerequisitesTool,
    getDependentsTool,
    getLearningPathTool,
    getConceptClusterTool,
    getConceptRelationshipsTool,
    // Resources
    semanticSearchTool,
    searchResourcesTool,
    getResourceTool,
    listResourcesTool,
    // Goals
    createLearningGoalTool,
    updateLearningGoalTool,
    completeLearningGoalTool,
    listLearningGoalsTool,
    deleteLearningGoalTool,
    // Sessions
    saveLearningSessionTool,
    restoreLearningSessionTool,
    listSavedSessionsTool,
    // Agent memory
    getAgentMemoryTool,
    updateAgentMemoryTool,
    // Composite
    batchTool,
    // Platform (v1.0 RC)
    healthCheckTool,
    systemStatisticsTool,
    toolCatalogTool,
    workflowDocsTool,
  ],
});
