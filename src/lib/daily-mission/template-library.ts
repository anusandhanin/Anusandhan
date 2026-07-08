// Mission template library — reusable structural presets.

import type {
  MissionTaskType, MissionDifficulty, MissionTimeBudget, MissionPriority,
} from "@/lib/schema/daily-mission";

export interface MissionTemplate {
  id: string;
  name: string;
  time_budget: MissionTimeBudget;
  difficulty: MissionDifficulty;
  reward_multiplier: number;
  task_mix: {
    type: MissionTaskType;
    weight: number;             // 0..1 share of time budget
    priority: MissionPriority;
    difficulty?: MissionDifficulty;
  }[];
}

export const MISSION_TEMPLATES: Record<string, MissionTemplate> = {
  quick_mission: {
    id: "quick_mission", name: "Quick Mission",
    time_budget: "20m", difficulty: "easy_plus", reward_multiplier: 1.0,
    task_mix: [
      { type: "daily_challenge", weight: 0.5, priority: "high" },
      { type: "flashcards", weight: 0.5, priority: "medium" },
    ],
  },
  morning_mission: {
    id: "morning_mission", name: "Morning Mission",
    time_budget: "45m", difficulty: "medium", reward_multiplier: 1.1,
    task_mix: [
      { type: "daily_challenge", weight: 0.25, priority: "high" },
      { type: "concept_reinforcement", weight: 0.35, priority: "high" },
      { type: "flashcards", weight: 0.2, priority: "medium" },
      { type: "current_affairs", weight: 0.2, priority: "medium" },
    ],
  },
  evening_revision: {
    id: "evening_revision", name: "Evening Revision",
    time_budget: "45m", difficulty: "easy_plus", reward_multiplier: 1.1,
    task_mix: [
      { type: "revision", weight: 0.4, priority: "high" },
      { type: "mistake_review", weight: 0.25, priority: "high" },
      { type: "flashcards", weight: 0.2, priority: "medium" },
      { type: "mind_map_review", weight: 0.15, priority: "low" },
    ],
  },
  weekend_sprint: {
    id: "weekend_sprint", name: "Weekend Sprint",
    time_budget: "180m", difficulty: "hard", reward_multiplier: 1.6,
    task_mix: [
      { type: "mini_mock", weight: 0.35, priority: "critical" },
      { type: "pyq_practice", weight: 0.25, priority: "high" },
      { type: "weak_topic_practice", weight: 0.2, priority: "high" },
      { type: "revision", weight: 0.1, priority: "medium" },
      { type: "mistake_review", weight: 0.1, priority: "medium" },
    ],
  },
  exam_countdown: {
    id: "exam_countdown", name: "Exam Countdown",
    time_budget: "120m", difficulty: "hard", reward_multiplier: 1.7,
    task_mix: [
      { type: "mini_mock", weight: 0.3, priority: "critical" },
      { type: "pyq_practice", weight: 0.25, priority: "critical" },
      { type: "revision", weight: 0.2, priority: "high" },
      { type: "formula_revision", weight: 0.15, priority: "high" },
      { type: "mistake_review", weight: 0.1, priority: "high" },
    ],
  },
  revision_day: {
    id: "revision_day", name: "Revision Day",
    time_budget: "90m", difficulty: "medium", reward_multiplier: 1.3,
    task_mix: [
      { type: "revision", weight: 0.35, priority: "high" },
      { type: "flashcards", weight: 0.2, priority: "medium" },
      { type: "mind_map_review", weight: 0.15, priority: "medium" },
      { type: "speed_revision", weight: 0.15, priority: "medium" },
      { type: "mistake_review", weight: 0.15, priority: "high" },
    ],
  },
  mock_day: {
    id: "mock_day", name: "Mock Day",
    time_budget: "180m", difficulty: "hard", reward_multiplier: 1.8,
    task_mix: [
      { type: "mini_mock", weight: 0.7, priority: "critical" },
      { type: "mistake_review", weight: 0.2, priority: "high" },
      { type: "ai_mentor_discussion", weight: 0.1, priority: "medium" },
    ],
  },
  recovery_day: {
    id: "recovery_day", name: "Recovery Day",
    time_budget: "30m", difficulty: "easy", reward_multiplier: 0.9,
    task_mix: [
      { type: "read_notes", weight: 0.4, priority: "low" },
      { type: "mind_map_review", weight: 0.3, priority: "low" },
      { type: "flashcards", weight: 0.3, priority: "low" },
    ],
  },
  current_affairs_day: {
    id: "current_affairs_day", name: "Current Affairs Day",
    time_budget: "45m", difficulty: "medium", reward_multiplier: 1.2,
    task_mix: [
      { type: "current_affairs", weight: 0.5, priority: "high" },
      { type: "daily_challenge", weight: 0.25, priority: "high" },
      { type: "read_notes", weight: 0.25, priority: "medium" },
    ],
  },
  concept_builder: {
    id: "concept_builder", name: "Concept Builder",
    time_budget: "60m", difficulty: "medium", reward_multiplier: 1.2,
    task_mix: [
      { type: "classroom_lesson", weight: 0.4, priority: "high" },
      { type: "concept_reinforcement", weight: 0.3, priority: "high" },
      { type: "flashcards", weight: 0.15, priority: "medium" },
      { type: "daily_challenge", weight: 0.15, priority: "medium" },
    ],
  },
  boss_mission: {
    id: "boss_mission", name: "Boss Mission",
    time_budget: "60m", difficulty: "boss", reward_multiplier: 2.0,
    task_mix: [
      { type: "daily_challenge", weight: 0.4, priority: "critical", difficulty: "boss" },
      { type: "pyq_practice", weight: 0.3, priority: "high", difficulty: "hard" },
      { type: "weak_topic_practice", weight: 0.3, priority: "high", difficulty: "hard" },
    ],
  },
  holiday_mission: {
    id: "holiday_mission", name: "Holiday Mission",
    time_budget: "20m", difficulty: "easy", reward_multiplier: 0.8,
    task_mix: [
      { type: "flashcards", weight: 0.5, priority: "low" },
      { type: "daily_challenge", weight: 0.5, priority: "low" },
    ],
  },
};

const BUDGET_MIN: Record<MissionTimeBudget, number> = {
  "10m": 10, "20m": 20, "30m": 30, "45m": 45,
  "60m": 60, "90m": 90, "120m": 120, "180m": 180,
  unlimited: 240,
};

export function budgetMinutes(b: MissionTimeBudget) {
  return BUDGET_MIN[b];
}

export function getMissionTemplate(id: string) {
  return MISSION_TEMPLATES[id];
}

export function pickTemplate(args: {
  time_budget: MissionTimeBudget;
  exam_days_left?: number;
  is_weekend?: boolean;
  is_mock_day?: boolean;
  low_energy?: boolean;
}): MissionTemplate {
  if (args.is_mock_day) return MISSION_TEMPLATES.mock_day;
  if (args.exam_days_left !== undefined && args.exam_days_left <= 14)
    return MISSION_TEMPLATES.exam_countdown;
  if (args.low_energy) return MISSION_TEMPLATES.recovery_day;
  if (args.is_weekend) return MISSION_TEMPLATES.weekend_sprint;
  const min = BUDGET_MIN[args.time_budget];
  if (min <= 20) return MISSION_TEMPLATES.quick_mission;
  if (min <= 45) return MISSION_TEMPLATES.morning_mission;
  if (min <= 60) return MISSION_TEMPLATES.concept_builder;
  return MISSION_TEMPLATES.revision_day;
}
