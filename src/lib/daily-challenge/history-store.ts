// In-memory additive history store (contract-only; production may back it
// with Supabase). Does NOT touch existing storage.

import type { ChallengeHistory } from "@/lib/schema/daily-challenge";

export interface HistoryStore {
  append(entry: ChallengeHistory): Promise<void>;
  listByStudent(studentId: string, limit?: number): Promise<ChallengeHistory[]>;
  listQuestionFingerprints(studentId: string, limit?: number): Promise<string[]>;
}

const memory = new Map<string, ChallengeHistory[]>();

export const memoryHistoryStore: HistoryStore = {
  async append(entry) {
    const list = memory.get(entry.student_id) ?? [];
    list.push(entry);
    memory.set(entry.student_id, list);
  },
  async listByStudent(studentId, limit = 50) {
    return (memory.get(studentId) ?? []).slice(-limit);
  },
  async listQuestionFingerprints(studentId, limit = 200) {
    const list = memory.get(studentId) ?? [];
    return list.flatMap((h) => h.question_ids).slice(-limit);
  },
};
