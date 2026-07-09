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
  getMentorDashboard,
  _resetMentorStateForTests,
} from "./mentor-state";
