// Daily Mission Provider — swappable abstraction & default implementation.

import {
  DailyMission, MissionReward, MissionTask, MissionFeedback,
  MissionRecommendation, MissionHistory,
  DAILY_MISSION_SCHEMA_VERSION,
} from "@/lib/schema/daily-mission";
import {
  pickTemplate, getMissionTemplate, budgetMinutes, type MissionTemplate,
} from "@/lib/daily-mission/template-library";
import { planTasks, type PlanSignals } from "@/lib/daily-mission/planner";
import { optimizeTasks } from "@/lib/daily-mission/optimizer";
import {
  memoryMissionHistoryStore, type MissionHistoryStore,
} from "@/lib/daily-mission/history-store";
import { emitMission } from "@/lib/daily-mission/events";
import { calculateReward } from "@/lib/daily-challenge/reward-engine";
import { summarizeMissionHistory } from "@/lib/daily-mission/analytics";

export interface GenerateMissionInput {
  now?: string;
  student: {
    id: string; exam: string;
    class_or_level?: string; board?: string;
    weak_topics?: string[]; strong_topics?: string[];
    streak_days?: number; exam_days_left?: number;
    low_energy?: boolean;
  };
  time_budget?: DailyMission["time_budget"];
  templateId?: string;
  signals?: PlanSignals;
  is_weekend?: boolean;
  is_mock_day?: boolean;
}

export interface DailyMissionProvider {
  readonly version: string;
  generateMission(i: GenerateMissionInput): Promise<DailyMission>;
  getTodayMission(studentId: string): Promise<DailyMission | null>;
  updateProgress(missionId: string, taskId: string, patch: Partial<MissionTask>): Promise<DailyMission | null>;
  completeTask(missionId: string, taskId: string, ctx?: { time_spent_min?: number; accuracy_pct?: number }): Promise<DailyMission | null>;
  skipTask(missionId: string, taskId: string, reason?: string): Promise<DailyMission | null>;
  recalculateMission(missionId: string): Promise<DailyMission | null>;
  getMissionHistory(studentId: string, limit?: number): Promise<MissionHistory[]>;
  getMissionAnalytics(studentId: string): ReturnType<typeof summarizeMissionHistory> extends infer T ? Promise<T> : never;
  getRecommendations(studentId: string): Promise<MissionRecommendation[]>;
}

const activeMissions = new Map<string, DailyMission>();          // student_id -> mission
const missionsById = new Map<string, DailyMission>();

function todayISO(now: string) {
  return new Date(now).toISOString().slice(0, 10);
}

function totalCompletion(m: DailyMission): number {
  const done = m.tasks.filter((t) => t.status === "completed").length;
  return (done / Math.max(m.tasks.length, 1)) * 100;
}

function buildFeedback(m: DailyMission, timeSpent: number): MissionFeedback {
  const pct = totalCompletion(m);
  const done = m.tasks.filter((t) => t.status === "completed");
  const skipped = m.tasks.filter((t) => t.status === "skipped");
  return {
    performance_summary:
      `Completed ${done.length}/${m.tasks.length} tasks in ${timeSpent} min.`,
    mission_score: pct,
    study_time_min: timeSpent,
    focus_score: Math.min(1, pct / 100),
    consistency_pct: pct,
    strengths: [...new Set(done.flatMap((t) => t.topics))].slice(0, 5),
    weaknesses: [...new Set(skipped.flatMap((t) => t.topics))].slice(0, 5),
    revision_suggestions: [...new Set(skipped.flatMap((t) => t.topics))],
    tomorrow_preview: pct === 100 ? "Boss Mission unlocked" : "Continue steady",
    motivational_message: pct === 100
      ? "Mission conquered — streak +1!"
      : pct >= 60
        ? "Solid effort. Keep the momentum tomorrow."
        : "Every step counts. Small wins compound.",
  };
}

export class DefaultDailyMissionProvider implements DailyMissionProvider {
  readonly version = DAILY_MISSION_SCHEMA_VERSION;
  constructor(private history: MissionHistoryStore = memoryMissionHistoryStore) {}

  async generateMission(input: GenerateMissionInput): Promise<DailyMission> {
    const now = input.now ?? new Date().toISOString();
    const time_budget = input.time_budget ?? "60m";
    const template: MissionTemplate =
      (input.templateId && getMissionTemplate(input.templateId)) ||
      pickTemplate({
        time_budget,
        exam_days_left: input.student.exam_days_left,
        is_weekend: input.is_weekend,
        is_mock_day: input.is_mock_day,
        low_energy: input.student.low_energy,
      });

    const signals: PlanSignals = {
      weak_topics: input.student.weak_topics,
      strong_topics: input.student.strong_topics,
      streak_days: input.student.streak_days,
      exam_days_left: input.student.exam_days_left,
      ...input.signals,
    };

    const candidates = planTasks(template, signals, now);
    const optimized = optimizeTasks({
      candidates,
      budget_min: budgetMinutes(time_budget),
    });

    const mission = DailyMission.parse({
      schema_version: DAILY_MISSION_SCHEMA_VERSION,
      mission_id: `mission_${new Date(now).getTime()}_${input.student.id}`,
      student_id: input.student.id,
      exam: input.student.exam,
      date: todayISO(now),
      title: template.name,
      template_id: template.id,
      time_budget,
      difficulty: template.difficulty,
      tasks: optimized,
      goals: [],
      progress: {
        completed_tasks: 0,
        total_tasks: optimized.length,
        completion_pct: 0,
        time_spent_min: 0,
        focus_score: 0,
      },
      metadata: {
        source: "generated",
        confidence: 0.8,
        generator_version: DAILY_MISSION_SCHEMA_VERSION,
        reason: `template=${template.id}`,
      },
      generated_at: now,
      expires_at: new Date(new Date(now).getTime() + 24 * 3600_000).toISOString(),
    });

    activeMissions.set(input.student.id, mission);
    missionsById.set(mission.mission_id, mission);
    await emitMission({
      type: "MissionGenerated",
      mission_id: mission.mission_id,
      student_id: input.student.id,
      payload: { template_id: template.id, task_count: mission.tasks.length },
    });
    return mission;
  }

  async getTodayMission(studentId: string) {
    return activeMissions.get(studentId) ?? null;
  }

  async updateProgress(missionId: string, taskId: string, patch: Partial<MissionTask>) {
    const m = missionsById.get(missionId);
    if (!m) return null;
    m.tasks = m.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t));
    m.progress = {
      ...m.progress,
      completed_tasks: m.tasks.filter((t) => t.status === "completed").length,
      completion_pct: totalCompletion(m),
    };
    missionsById.set(missionId, m);
    activeMissions.set(m.student_id, m);
    return m;
  }

  async completeTask(missionId: string, taskId: string, ctx = {}) {
    const m = await this.updateProgress(missionId, taskId, { status: "completed" });
    if (!m) return null;
    await emitMission({
      type: "MissionTaskCompleted",
      mission_id: missionId, student_id: m.student_id,
      payload: { task_id: taskId, ...ctx },
    });
    if (m.progress.completion_pct === 100) {
      const reward = this.grantMissionReward(m);
      m.reward = reward;
      await this.history.append({
        mission_id: m.mission_id,
        student_id: m.student_id,
        date: m.date,
        tasks: m.tasks.map((t) => ({
          id: t.id, type: t.type, status: t.status, time_spent_min: 0,
        })),
        completion_rate: 100,
        time_spent_min: m.progress.time_spent_min,
        reward,
        skipped_tasks: [],
        difficulty: m.difficulty,
      });
      await emitMission({
        type: "MissionCompleted",
        mission_id: missionId, student_id: m.student_id, payload: { reward },
      });
      await emitMission({
        type: "MissionRewardGranted",
        mission_id: missionId, student_id: m.student_id, payload: { reward },
      });
    }
    return m;
  }

  async skipTask(missionId: string, taskId: string, reason?: string) {
    const m = await this.updateProgress(missionId, taskId, { status: "skipped" });
    if (!m) return null;
    await emitMission({
      type: "MissionSkipped",
      mission_id: missionId, student_id: m.student_id,
      payload: { task_id: taskId, reason },
    });
    return m;
  }

  async recalculateMission(missionId: string) {
    const m = missionsById.get(missionId);
    if (!m) return null;
    m.progress = {
      ...m.progress,
      completed_tasks: m.tasks.filter((t) => t.status === "completed").length,
      completion_pct: totalCompletion(m),
    };
    missionsById.set(missionId, m);
    return m;
  }

  private grantMissionReward(m: DailyMission): MissionReward {
    const base = calculateReward({
      difficulty: m.difficulty,
      accuracy_pct: m.progress.completion_pct,
      perfect: m.progress.completion_pct === 100,
      avg_response_time_ms: 45_000,
      streak_days: 0,
      is_daily: true,
      base_xp: 75,
    });
    const mission_bonus = 30;
    const perfect_completion_bonus =
      m.progress.completion_pct === 100 ? 50 : 0;
    const early_completion_bonus = 0;
    const consistency_bonus = 0;
    return {
      xp: base.xp,
      coins: base.coins,
      badges: base.badges,
      combo_bonus: base.combo_bonus,
      daily_bonus: base.daily_bonus,
      mission_bonus,
      perfect_completion_bonus,
      early_completion_bonus,
      consistency_bonus,
      total_xp:
        base.total_xp + mission_bonus + perfect_completion_bonus,
    };
  }

  async getMissionHistory(studentId: string, limit?: number) {
    return this.history.listByStudent(studentId, limit);
  }

  async getMissionAnalytics(studentId: string) {
    const h = await this.history.listByStudent(studentId, 60);
    return summarizeMissionHistory(h);
  }

  async getRecommendations(studentId: string): Promise<MissionRecommendation[]> {
    const h = await this.history.listByStudent(studentId, 14);
    const skipCounts = new Map<string, number>();
    for (const m of h)
      for (const t of m.tasks)
        if (t.status === "skipped")
          skipCounts.set(t.type, (skipCounts.get(t.type) ?? 0) + 1);
    const suggestions: MissionRecommendation[] = [];
    for (const [type, count] of skipCounts) {
      if (count >= 3)
        suggestions.push({
          task_type: type as MissionRecommendation["task_type"],
          reason: `Skipped ${count} times — pair with a lighter time budget`,
          priority: "medium",
          estimated_minutes: 15,
          topics: [],
        });
    }
    if (suggestions.length === 0)
      suggestions.push({
        task_type: "daily_challenge",
        reason: "Kick-start with today's challenge",
        priority: "high",
        estimated_minutes: 10,
        topics: [],
      });
    await emitMission({
      type: "MissionRecommendationGenerated",
      student_id: studentId,
      payload: { count: suggestions.length },
    });
    return suggestions;
  }
}

// ---- Registry -------------------------------------------------------------

let active: DailyMissionProvider = new DefaultDailyMissionProvider();

export function setDailyMissionProvider(p: DailyMissionProvider) {
  active = p;
}
export function getDailyMissionProvider(): DailyMissionProvider {
  return active;
}
