// In-memory additive mission history store.

import type { MissionHistory } from "@/lib/schema/daily-mission";

export interface MissionHistoryStore {
  append(entry: MissionHistory): Promise<void>;
  listByStudent(studentId: string, limit?: number): Promise<MissionHistory[]>;
  getByDate(studentId: string, date: string): Promise<MissionHistory | null>;
}

const mem = new Map<string, MissionHistory[]>();

export const memoryMissionHistoryStore: MissionHistoryStore = {
  async append(entry) {
    const list = mem.get(entry.student_id) ?? [];
    list.push(entry);
    mem.set(entry.student_id, list);
  },
  async listByStudent(studentId, limit = 50) {
    return (mem.get(studentId) ?? []).slice(-limit);
  },
  async getByDate(studentId, date) {
    return (mem.get(studentId) ?? []).find((h) => h.date === date) ?? null;
  },
};
