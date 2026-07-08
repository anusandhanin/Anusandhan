// Mission event bus. Additive, no direct coupling.

import type { MissionEvent } from "@/lib/schema/daily-mission";

export type MissionEventType =
  | "MissionGenerated" | "MissionStarted" | "MissionPaused"
  | "MissionTaskCompleted" | "MissionSkipped" | "MissionCompleted"
  | "MissionExpired" | "MissionRewardGranted" | "MissionStreakUpdated"
  | "MissionRecommendationGenerated";

type Handler = (e: MissionEvent) => void | Promise<void>;
const subs = new Map<MissionEventType, Set<Handler>>();

export function subscribeMission(type: MissionEventType, h: Handler) {
  if (!subs.has(type)) subs.set(type, new Set());
  subs.get(type)!.add(h);
  return () => subs.get(type)?.delete(h);
}

export async function emitMission(e: {
  type: MissionEventType;
  mission_id?: string;
  student_id?: string;
  at?: string;
  payload?: Record<string, unknown>;
}) {
  const evt: MissionEvent = {
    at: e.at ?? new Date().toISOString(),
    mission_id: e.mission_id,
    student_id: e.student_id,
    type: e.type,
    payload: e.payload ?? {},
  };
  const hs = subs.get(e.type);
  if (!hs) return;
  await Promise.all([...hs].map((h) => Promise.resolve(h(evt))));
}
