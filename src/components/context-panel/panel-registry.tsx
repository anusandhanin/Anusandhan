import type { ReactNode } from "react";
import {
  RamanAssistantWidget, QuickSearchWidget, NotificationsWidget,
  UpcomingDeadlinesWidget, StudyStreakWidget, QuickActionsWidget, RecentActivityWidget,
  TodayAiCoachWidget, DailyMissionWidget, QuickNotesWidget, ContinueLastSessionWidget,
  RecentAchievementsWidget, SmartSuggestionsWidget,
  CurrentSubjectWidget, WeakTopicsWidget, RevisionDueWidget, FlashcardsDueWidget, AiTutorTipsWidget,
  ApplicationsClosingWidget, CountdownTimerWidget, SyllabusProgressWidget, AiExamInsightsWidget,
  SuggestedQuestionsWidget, ConversationMemoryWidget, LearningContextWidget,
  NoteOutlineWidget, NoteAiSummaryWidget,
  ReadinessWidget, SuggestedNextActionWidget,
  LiveStatisticsWidget, PerformancePredictionWidget,
} from "./widgets";

export type PanelScope =
  | "dashboard" | "classroom" | "exam-hub" | "raman"
  | "notes" | "mock-tests" | "analytics" | "generic";

export function resolveScope(pathname: string): PanelScope {
  if (pathname.startsWith("/dashboard")) return "dashboard";
  if (pathname.startsWith("/classroom")) return "classroom";
  if (pathname.startsWith("/exam") || pathname.startsWith("/pyqs")) return "exam-hub";
  if (pathname.startsWith("/raman")) return "raman";
  if (pathname.startsWith("/notes") || pathname.startsWith("/notes/workspace")) return "notes";
  if (pathname.startsWith("/ai/mock-tests") || pathname.startsWith("/quizzes") || pathname.startsWith("/quiz")) return "mock-tests";
  if (pathname.startsWith("/analytics") || pathname.startsWith("/performance") || pathname.startsWith("/progress")) return "analytics";
  return "generic";
}

const GLOBAL: (() => ReactNode)[] = [
  RamanAssistantWidget, QuickSearchWidget, NotificationsWidget,
  UpcomingDeadlinesWidget, StudyStreakWidget, QuickActionsWidget, RecentActivityWidget,
];

const SCOPED: Record<PanelScope, (() => ReactNode)[]> = {
  dashboard:  [TodayAiCoachWidget, DailyMissionWidget, ContinueLastSessionWidget, QuickNotesWidget, RecentAchievementsWidget, SmartSuggestionsWidget],
  classroom:  [CurrentSubjectWidget, WeakTopicsWidget, RevisionDueWidget, FlashcardsDueWidget, AiTutorTipsWidget],
  "exam-hub": [ApplicationsClosingWidget, CountdownTimerWidget, SyllabusProgressWidget, AiExamInsightsWidget],
  raman:      [ConversationMemoryWidget, SuggestedQuestionsWidget, LearningContextWidget],
  notes:      [NoteOutlineWidget, NoteAiSummaryWidget],
  "mock-tests": [LiveStatisticsWidget, PerformancePredictionWidget],
  analytics:  [ReadinessWidget, SuggestedNextActionWidget],
  generic:    [SmartSuggestionsWidget],
};

export function widgetsForRoute(pathname: string): ReactNode[] {
  const scope = resolveScope(pathname);
  const scoped = SCOPED[scope];
  const list = [...scoped, ...GLOBAL];
  return list.map((W, i) => <W key={`${scope}-${i}`} />);
}

export function panelTitleForRoute(pathname: string): string {
  const map: Record<PanelScope, string> = {
    dashboard: "Today", classroom: "Classroom", "exam-hub": "Exam Hub",
    raman: "Raman", notes: "Notes", "mock-tests": "Mock Tests",
    analytics: "Analytics", generic: "Context",
  };
  return map[resolveScope(pathname)];
}
