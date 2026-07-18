/**
 * ResumeSession — universal "continue where you left off".
 *
 * Replaces every ad-hoc Continue Learning source. Reads paused / active
 * sessions from the session runtime and returns a normalized shape any
 * surface can render.
 */

import { sessions } from "./session";
import { runtime } from "./runtime";
import type { LearningSession, UserId } from "./types";

export interface ResumeCard {
  sessionId: string;
  capabilityId: string;
  capabilityName: string;
  title: string;
  updatedAt: string;
  context: LearningSession["context"];
  hasSnapshot: boolean;
}

export function listResumeCards(userId: UserId, limit = 5): ResumeCard[] {
  return sessions
    .listResumable(userId)
    .slice(0, limit)
    .map((s) => {
      const cap = runtime.get(s.capabilityId);
      return {
        sessionId: s.id,
        capabilityId: s.capabilityId,
        capabilityName: cap?.declaration.name ?? s.capabilityId,
        title: cap?.declaration.name ?? s.capabilityId,
        updatedAt: s.updatedAt,
        context: s.context,
        hasSnapshot: Boolean(s.snapshot),
      };
    });
}

export async function resume(sessionId: string) {
  return runtime.resume(sessionId);
}
