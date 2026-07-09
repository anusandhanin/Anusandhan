/**
 * Spaced Repetition — offline-first review log.
 *
 * Append-only history of every review outcome per user. The KG / analytics
 * consumers ultimately own long-term storage; this local log lets the
 * engine compute rolling stats and drives observability without waiting
 * on the network.
 */

import type { Grade, MemoryState } from "./memory-model";

export type ReviewEntry = {
  id: string;
  user_id: string;
  card_id: string;
  concept_ids: string[];
  grade: Grade;
  interval_days: number;
  scheduler: string;
  duration_ms?: number;
  retention_before: number;
  next_memory: MemoryState;
  reviewed_at: string;
  session_id?: string;
};

const KEY = (uid: string) => `anusandhan.srs.history.${uid}`;
const MAX_ENTRIES = 5_000;

function readAll(uid: string): ReviewEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY(uid));
    return raw ? (JSON.parse(raw) as ReviewEntry[]) : [];
  } catch { return []; }
}

function writeAll(uid: string, list: ReviewEntry[]): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY(uid), JSON.stringify(list.slice(-MAX_ENTRIES))); }
  catch { /* quota */ }
}

function genId(): string {
  return `rv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class ReviewHistory {
  append(entry: Omit<ReviewEntry, "id" | "reviewed_at"> & { reviewed_at?: string }): ReviewEntry {
    const rec: ReviewEntry = {
      ...entry,
      id: genId(),
      reviewed_at: entry.reviewed_at ?? new Date().toISOString(),
    };
    const all = readAll(entry.user_id);
    all.push(rec);
    writeAll(entry.user_id, all);
    return rec;
  }

  list(uid: string, limit = 100): ReviewEntry[] {
    return readAll(uid).slice(-limit).reverse();
  }

  forCard(uid: string, cardId: string): ReviewEntry[] {
    return readAll(uid).filter(e => e.card_id === cardId);
  }

  session(uid: string, sessionId: string): ReviewEntry[] {
    return readAll(uid).filter(e => e.session_id === sessionId);
  }

  stats(uid: string, sinceHours = 24): { count: number; success: number; avg_duration_ms: number; retention: number } {
    const cutoff = Date.now() - sinceHours * 3_600_000;
    const rows = readAll(uid).filter(e => Date.parse(e.reviewed_at) >= cutoff);
    if (!rows.length) return { count: 0, success: 0, avg_duration_ms: 0, retention: 0 };
    const success = rows.filter(r => r.grade !== "again").length;
    const dur = rows.reduce((a, r) => a + (r.duration_ms ?? 0), 0) / rows.length;
    const ret = rows.reduce((a, r) => a + r.retention_before, 0) / rows.length;
    return { count: rows.length, success, avg_duration_ms: Math.round(dur), retention: Number(ret.toFixed(3)) };
  }

  purge(uid: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(KEY(uid));
  }
}

export const reviewHistory = new ReviewHistory();
