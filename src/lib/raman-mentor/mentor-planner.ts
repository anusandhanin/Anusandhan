/**
 * Raman Mentor — daily mission planner.
 * Delegates to the existing Daily Mission Engine, then layers
 * mentor allocations (weak / revision / new / practice / mock %).
 * Never re-implements scheduling.
 */
import { generateMission, type DailyMission, type GenerateMissionArgs } from "@/lib/daily-mission";
import type { MentorProfile } from "./mentor-profile";
import { publishMentorEvent } from "./mentor-events";

export interface MentorAllocations {
  weak: number;      // 0..1
  revision: number;
  new_concepts: number;
  practice: number;
  mock_review: number;
}

export const defaultAllocations: MentorAllocations = {
  weak: 0.30,
  revision: 0.25,
  new_concepts: 0.20,
  practice: 0.15,
  mock_review: 0.10,
};

export function allocationsForProfile(profile: MentorProfile): MentorAllocations {
  const conf = profile.learning.confidence;
  const readiness = profile.learning.exam_readiness;
  // Low readiness → push more weight to weak + revision.
  if (readiness < 0.4) {
    return { weak: 0.40, revision: 0.30, new_concepts: 0.10, practice: 0.15, mock_review: 0.05 };
  }
  if (conf > 0.75 && readiness > 0.7) {
    return { weak: 0.20, revision: 0.20, new_concepts: 0.15, practice: 0.25, mock_review: 0.20 };
  }
  return defaultAllocations;
}

export interface MentorDailyPlan {
  mission: DailyMission;
  allocations: MentorAllocations;
  target_minutes: number;
  generated_at: string;
}

export async function generateDailyPlan(input: {
  profile: MentorProfile;
  args: GenerateMissionArgs;
}): Promise<MentorDailyPlan> {
  const mission = await generateMission(input.args);
  const allocations = allocationsForProfile(input.profile);
  const plan: MentorDailyPlan = {
    mission,
    allocations,
    target_minutes: input.profile.coaching.daily_target_minutes,
    generated_at: new Date().toISOString(),
  };
  publishMentorEvent({
    user_id: input.profile.user_id,
    name: "mentor.plan.generated",
    payload: {
      mission_id: mission.id,
      target_minutes: plan.target_minutes,
      allocations,
    },
  });
  return plan;
}
