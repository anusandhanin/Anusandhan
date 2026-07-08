// Challenge template library — reusable structural presets.

import type { ChallengeDifficulty } from "@/lib/schema/daily-challenge";

export interface ChallengeTemplate {
  id: string;
  name: string;
  challengeType: string;
  question_count: number;
  time_limit_min: number;
  difficulty_profile: ChallengeDifficulty[];
  reward_multiplier: number;
  allowed_question_types: string[];
}

export const CHALLENGE_TEMPLATES: Record<string, ChallengeTemplate> = {
  rapid_fire: {
    id: "rapid_fire", name: "Rapid Fire", challengeType: "Rapid Fire",
    question_count: 10, time_limit_min: 5,
    difficulty_profile: ["easy", "medium"], reward_multiplier: 1.1,
    allowed_question_types: ["mcq", "true_false"],
  },
  concept_sprint: {
    id: "concept_sprint", name: "Concept Sprint", challengeType: "Concept Challenge",
    question_count: 8, time_limit_min: 12,
    difficulty_profile: ["medium", "hard"], reward_multiplier: 1.25,
    allowed_question_types: ["mcq", "assertion_reason"],
  },
  memory_booster: {
    id: "memory_booster", name: "Memory Booster", challengeType: "Memory Booster",
    question_count: 10, time_limit_min: 8,
    difficulty_profile: ["easy_plus", "medium"], reward_multiplier: 1.1,
    allowed_question_types: ["mcq", "fill_blank", "match"],
  },
  pyq_sprint: {
    id: "pyq_sprint", name: "PYQ Sprint",
    challengeType: "Previous Year Inspired Question",
    question_count: 10, time_limit_min: 15,
    difficulty_profile: ["medium", "hard"], reward_multiplier: 1.4,
    allowed_question_types: ["mcq", "case_study"],
  },
  current_affairs: {
    id: "current_affairs", name: "Current Affairs",
    challengeType: "Current Affairs Quiz",
    question_count: 10, time_limit_min: 8,
    difficulty_profile: ["easy_plus", "medium"], reward_multiplier: 1.2,
    allowed_question_types: ["mcq", "statement_analysis"],
  },
  boss_fight: {
    id: "boss_fight", name: "Boss Fight", challengeType: "Difficulty Boss Fight",
    question_count: 5, time_limit_min: 15,
    difficulty_profile: ["hard", "boss"], reward_multiplier: 2.0,
    allowed_question_types: ["mcq", "case_study", "assertion_reason"],
  },
  formula_recall: {
    id: "formula_recall", name: "Formula Recall", challengeType: "Formula Recall",
    question_count: 10, time_limit_min: 6,
    difficulty_profile: ["easy_plus", "medium"], reward_multiplier: 1.1,
    allowed_question_types: ["mcq", "fill_blank"],
  },
  one_minute_recall: {
    id: "one_minute_recall", name: "One-Minute Recall",
    challengeType: "One-Minute Recall",
    question_count: 5, time_limit_min: 1,
    difficulty_profile: ["easy"], reward_multiplier: 1.0,
    allowed_question_types: ["mcq"],
  },
  case_study: {
    id: "case_study", name: "Case Study", challengeType: "Case Study",
    question_count: 5, time_limit_min: 15,
    difficulty_profile: ["medium", "hard"], reward_multiplier: 1.5,
    allowed_question_types: ["case_study", "mcq"],
  },
  mini_mock: {
    id: "mini_mock", name: "Mini Mock", challengeType: "Mini Mock",
    question_count: 20, time_limit_min: 25,
    difficulty_profile: ["easy_plus", "medium", "hard"], reward_multiplier: 1.6,
    allowed_question_types: ["mcq"],
  },
  mixed_revision: {
    id: "mixed_revision", name: "Mixed Revision", challengeType: "Mixed Revision",
    question_count: 10, time_limit_min: 12,
    difficulty_profile: ["easy_plus", "medium"], reward_multiplier: 1.15,
    allowed_question_types: ["mcq", "assertion_reason", "fill_blank"],
  },
  speed_test: {
    id: "speed_test", name: "Speed Test", challengeType: "Speed Challenge",
    question_count: 15, time_limit_min: 5,
    difficulty_profile: ["easy", "easy_plus"], reward_multiplier: 1.2,
    allowed_question_types: ["mcq"],
  },
  revision_blitz: {
    id: "revision_blitz", name: "Revision Blitz", challengeType: "Memory Booster",
    question_count: 15, time_limit_min: 10,
    difficulty_profile: ["medium"], reward_multiplier: 1.25,
    allowed_question_types: ["mcq", "fill_blank"],
  },
};

export function getTemplate(id: string): ChallengeTemplate | undefined {
  return CHALLENGE_TEMPLATES[id];
}

export function pickTemplateForDay(dow: number): ChallengeTemplate {
  // Sun=Mega/Mini Mock, Wed=Mixed Revision, Fri=PYQ
  if (dow === 0) return CHALLENGE_TEMPLATES.mini_mock;
  if (dow === 3) return CHALLENGE_TEMPLATES.mixed_revision;
  if (dow === 5) return CHALLENGE_TEMPLATES.pyq_sprint;
  return CHALLENGE_TEMPLATES.rapid_fire;
}
