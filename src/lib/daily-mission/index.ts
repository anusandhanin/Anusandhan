// Public contract for the Daily Mission Engine.
// Consumers import ONLY from this module.

import { getDailyMissionProvider } from "@/lib/daily-mission-provider";
import type {
  DailyMission, MissionTask, MissionHistory, MissionRecommendation,
  MissionAnalytics,
} from "@/lib/schema/daily-mission";

export type {
  DailyMission, MissionTask, MissionHistory, MissionRecommendation,
  MissionAnalytics,
};

export interface GenerateMissionArgs {
  now?: string;
  student: {
    id: string; exam: string;
    weak_topics?: string[]; strong_topics?: string[];
    streak_days?: number; exam_days_left?: number;
    low_energy?: boolean;
  };
  time_budget?: DailyMission["time_budget"];
  templateId?: string;
  is_weekend?: boolean;
  is_mock_day?: boolean;
  signals?: {
    overdue_revisions?: string[];
    recent_mistakes?: string[];
    pending_challenge_id?: string;
    pending_mock_id?: string;
  };
}

export async function generateMission(args: GenerateMissionArgs) {
  return getDailyMissionProvider().generateMission(args);
}

export async function getTodayMission(studentId: string) {
  return getDailyMissionProvider().getTodayMission(studentId);
}

export async function updateMission(
  missionId: string,
  taskId: string,
  patch: Partial<MissionTask>,
) {
  return getDailyMissionProvider().updateProgress(missionId, taskId, patch);
}

export async function completeTask(
  missionId: string,
  taskId: string,
  ctx?: { time_spent_min?: number; accuracy_pct?: number },
) {
  return getDailyMissionProvider().completeTask(missionId, taskId, ctx);
}

export async function skipTask(
  missionId: string,
  taskId: string,
  reason?: string,
) {
  return getDailyMissionProvider().skipTask(missionId, taskId, reason);
}

export async function getHistory(studentId: string, limit?: number) {
  return getDailyMissionProvider().getMissionHistory(studentId, limit);
}

export async function getAnalytics(studentId: string) {
  return getDailyMissionProvider().getMissionAnalytics(studentId);
}

export async function getRecommendations(studentId: string) {
  return getDailyMissionProvider().getRecommendations(studentId);
}
