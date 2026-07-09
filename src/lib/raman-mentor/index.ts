/**
 * Raman Mentor — Slice M1 public surface.
 * Additive composition layer over Learning Intelligence,
 * Daily Mission, Study Session, and Raman Experience.
 */
export {
  MENTOR_EVENTS,
  publishMentorEvent,
  type MentorEventName,
} from "./mentor-events";

export {
  buildMentorProfile,
  defaultCoachingPreferences,
  type MentorProfile,
  type CoachingPreferences,
  type LearningStyle,
  type MotivationTone,
} from "./mentor-profile";

export {
  generateDailyPlan,
  allocationsForProfile,
  defaultAllocations,
  type MentorDailyPlan,
  type MentorAllocations,
} from "./mentor-planner";

export {
  buildDashboard,
  type MentorDashboard,
  type MentorMotivation,
  type BurnoutSignal,
  type BuildDashboardInput,
} from "./mentor-dashboard";

export {
  ingestMentorSignals,
  setMentorPlan,
  getMentorProfile,
  getMentorSignals,
  getMentorDashboard,
  _resetMentorStateForTests,
} from "./mentor-state";

export {
  rankWeakTopics,
  type WeakTopicScore,
  type WeakTopicInput,
} from "./weak-topic-engine";

export {
  buildIntervention,
  buildInterventions,
  type InterventionPlaybook,
  type InterventionAction,
  type InterventionKind,
} from "./intervention-engine";

export {
  buildWeeklyReview,
  type WeeklyReview,
  type ReviewWindowInput,
} from "./weekly-review";

export {
  buildMonthlyReview,
  type MonthlyReview,
} from "./monthly-review";

export {
  buildMotivation,
  detectMilestones,
  type MotivationMessage,
  type MotivationInput,
  type Milestone,
  type MilestoneKind,
} from "./motivation-engine";

export {
  detectBurnout,
  type BurnoutReport,
  type BurnoutLevel,
  type BurnoutSignals,
  type BurnoutInput,
} from "./burnout-detector";

export {
  evaluateAccountability,
  type AccountabilityReport,
  type GoalRecord,
} from "./accountability";

export {
  predictReadiness,
  type ReadinessProjection,
  type ReadinessFactor,
  type ReadinessBand,
  type ReadinessInput,
} from "./readiness-predictor";

export {
  buildUnifiedCalendar,
  type UnifiedCalendar,
  type CalendarBlock,
  type CalendarKind,
  type CalendarSource,
  type CalendarInput,
} from "./unified-calendar";

export {
  runMentorCycle,
  type MentorCycleInput,
  type MentorCycleResult,
} from "./mentor-coordinator";
