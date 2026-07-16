/**
 * RC3 Feedback Loop — in-memory recorder for structured learner
 * feedback. Persistence is opt-in via a pluggable adapter so
 * consumers can wire this to `user_kv_store` or a dedicated table
 * without changing call sites.
 */

import type { FeedbackRecord, FeedbackVerdict } from "./types";

export interface FeedbackAdapter {
  save?: (record: FeedbackRecord) => void | Promise<void>;
  list?: (userId: string) => FeedbackRecord[] | Promise<FeedbackRecord[]>;
}

const store = new Map<string, FeedbackRecord[]>();
let adapter: FeedbackAdapter = {};

export function configureFeedbackAdapter(a: FeedbackAdapter): void {
  adapter = a;
}

export interface RecordFeedbackInput {
  userId: string;
  targetKind: FeedbackRecord["targetKind"];
  targetId: string;
  verdict: FeedbackVerdict;
  comment?: string;
}

export function recordFeedback(input: RecordFeedbackInput): FeedbackRecord {
  const record: FeedbackRecord = {
    id: `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    ...input,
  };
  const list = store.get(input.userId) ?? [];
  list.push(record);
  store.set(input.userId, list);
  void adapter.save?.(record);
  return record;
}

export async function listFeedback(userId: string): Promise<FeedbackRecord[]> {
  if (adapter.list) return adapter.list(userId);
  return store.get(userId) ?? [];
}

export interface FeedbackSummary {
  total: number;
  helpfulRate: number;
  incorrectRate: number;
  byVerdict: Record<FeedbackVerdict, number>;
}

export function summarize(records: FeedbackRecord[]): FeedbackSummary {
  const byVerdict = {
    helpful: 0, "not-helpful": 0, incorrect: 0,
    confusing: 0, "too-difficult": 0, "too-easy": 0, "needs-explanation": 0,
  } as Record<FeedbackVerdict, number>;
  for (const r of records) byVerdict[r.verdict] += 1;
  const total = records.length;
  return {
    total,
    helpfulRate: total ? byVerdict.helpful / total : 0,
    incorrectRate: total ? byVerdict.incorrect / total : 0,
    byVerdict,
  };
}
