// Mission planner — turns a template + signals into concrete MissionTasks.

import type {
  MissionTask, MissionTaskType, MissionPriority, MissionDifficulty,
} from "@/lib/schema/daily-mission";
import type { MissionTemplate } from "./template-library";
import { budgetMinutes } from "./template-library";

export interface PlanSignals {
  weak_topics?: string[];
  strong_topics?: string[];
  overdue_revisions?: string[];
  recent_mistakes?: string[];
  pending_challenge_id?: string;
  pending_mock_id?: string;
  streak_days?: number;
  exam_days_left?: number;
}

const TASK_TITLES: Record<MissionTaskType, string> = {
  daily_challenge: "Today's Daily Challenge",
  revision: "Revise weak topics",
  flashcards: "Flashcards session",
  read_notes: "Read notes",
  classroom_lesson: "Classroom lesson",
  weak_topic_practice: "Weak-topic practice",
  mini_mock: "Mini mock test",
  pyq_practice: "Previous-year practice",
  current_affairs: "Current affairs digest",
  formula_revision: "Formula recall",
  vocabulary: "Vocabulary builder",
  coding_practice: "Coding practice",
  essay_writing: "Essay writing",
  case_study: "Case study",
  mind_map_review: "Mind-map review",
  mistake_review: "Review yesterday's mistakes",
  speed_revision: "Speed revision",
  concept_reinforcement: "Concept reinforcement",
  ai_mentor_discussion: "Discuss with Raman",
  resource_reading: "Read a resource",
  custom: "Custom task",
};

const TASK_LINK: Partial<Record<MissionTaskType, string>> = {
  daily_challenge: "/daily-challenge",
  revision: "/revision",
  flashcards: "/flashcards",
  read_notes: "/notes",
  classroom_lesson: "/classroom",
  weak_topic_practice: "/practice/weak",
  mini_mock: "/mock",
  pyq_practice: "/pyq",
  current_affairs: "/current-affairs",
  formula_revision: "/formulas",
  mistake_review: "/mistakes",
  mind_map_review: "/mind-maps",
  ai_mentor_discussion: "/raman",
};

function pickPriority(base: MissionPriority, signals: PlanSignals): MissionPriority {
  if (signals.exam_days_left !== undefined && signals.exam_days_left <= 7)
    return "critical";
  return base;
}

export function planTasks(
  template: MissionTemplate,
  signals: PlanSignals,
  now: string,
): MissionTask[] {
  const totalMin = budgetMinutes(template.time_budget);
  const tasks: MissionTask[] = [];
  const stamp = new Date(now).getTime();

  template.task_mix.forEach((slot, idx) => {
    const minutes = Math.max(5, Math.round(totalMin * slot.weight));
    const difficulty: MissionDifficulty =
      slot.difficulty ?? template.difficulty;
    const topics =
      slot.type === "revision" || slot.type === "weak_topic_practice"
        ? signals.weak_topics ?? []
        : slot.type === "mistake_review"
          ? signals.recent_mistakes ?? []
          : [];
    const source_ref =
      slot.type === "daily_challenge"
        ? signals.pending_challenge_id
        : slot.type === "mini_mock"
          ? signals.pending_mock_id
          : undefined;

    tasks.push({
      id: `mt_${stamp}_${idx}`,
      type: slot.type,
      title: TASK_TITLES[slot.type],
      source:
        slot.type === "daily_challenge" ? "daily_challenge"
        : slot.type === "mini_mock" ? "mock_architect"
        : slot.type === "pyq_practice" ? "pyq_intelligence"
        : slot.type === "revision" || slot.type === "mistake_review" ? "revision"
        : slot.type === "flashcards" ? "flashcards"
        : slot.type === "classroom_lesson" ? "classroom"
        : slot.type === "ai_mentor_discussion" ? "raman_mentor"
        : "generated",
      source_ref,
      priority: pickPriority(slot.priority, signals),
      difficulty,
      estimated_minutes: minutes,
      reward_multiplier: template.reward_multiplier,
      topics,
      steps: [],
      deepLink: TASK_LINK[slot.type],
      status: "pending",
      metadata: {
        source: "generated",
        confidence: 0.7,
        generator_version: "daily-mission/1.0.0",
      },
    });
  });

  return tasks;
}
