/**
 * Reader AI Memory.
 *
 * Wraps the existing `raman-memory` learning cache so the Reader records
 * which concepts a student explored, struggled with, or asked about.
 * Backed by localStorage per-user; no schema change required.
 */

import {
  readLearningMemory,
  updateLearningMemory,
  type LearningMemory,
  type MasteryLevel,
} from "@/lib/raman-memory";

export type ReaderMemoryDelta = {
  concepts_touched?: string[];
  struggled?: string[];
  revised?: string[];
  misconception?: string;
  mastery_hint?: { topic: string; mastery: MasteryLevel };
};

export function recordReaderMemory(userId: string, delta: ReaderMemoryDelta): LearningMemory {
  return updateLearningMemory(userId, (mem) => {
    const now = Date.now();
    const touch = (label: string, patch: Partial<LearningMemory["topics"][string]>) => {
      const key = label.toLowerCase();
      const prev = mem.topics[key];
      mem.topics[key] = {
        topic: key,
        label,
        mastery: prev?.mastery ?? "learning",
        encounters: (prev?.encounters ?? 0) + 1,
        lastSeen: now,
        struggled: prev?.struggled ?? false,
        revised: prev?.revised ?? false,
        ...patch,
      };
    };
    for (const c of delta.concepts_touched ?? []) touch(c, {});
    for (const c of delta.struggled ?? []) touch(c, { struggled: true, mastery: "learning" });
    for (const c of delta.revised ?? []) touch(c, { revised: true });
    if (delta.mastery_hint) touch(delta.mastery_hint.topic, { mastery: delta.mastery_hint.mastery });
    if (delta.misconception) {
      mem.misconceptions.push(delta.misconception);
      mem.misconceptions = mem.misconceptions.slice(-12);
    }
  });
}

export function readReaderMemory(userId: string): LearningMemory {
  return readLearningMemory(userId);
}
