// Structured event bus for Daily Challenge lifecycle events.
// Additive — no direct coupling; consumers subscribe at runtime.

export type ChallengeEventType =
  | "ChallengeGenerated"
  | "ChallengeStarted"
  | "QuestionAnswered"
  | "ChallengeCompleted"
  | "ChallengeSkipped"
  | "ChallengeExpired"
  | "PerfectScore"
  | "StreakUpdated"
  | "BossChallengeUnlocked";

export interface ChallengeEvent<T = unknown> {
  type: ChallengeEventType;
  challenge_id?: string;
  student_id?: string;
  at: string;
  payload: T;
}

type Handler = (e: ChallengeEvent) => void | Promise<void>;

const subscribers = new Map<ChallengeEventType, Set<Handler>>();

export function subscribe(type: ChallengeEventType, h: Handler): () => void {
  if (!subscribers.has(type)) subscribers.set(type, new Set());
  subscribers.get(type)!.add(h);
  return () => subscribers.get(type)?.delete(h);
}

export async function emit<T>(e: Omit<ChallengeEvent<T>, "at"> & { at?: string }) {
  const evt: ChallengeEvent<T> = { at: e.at ?? new Date().toISOString(), ...e };
  const hs = subscribers.get(evt.type);
  if (!hs) return;
  await Promise.all([...hs].map((h) => Promise.resolve(h(evt as ChallengeEvent))));
}
