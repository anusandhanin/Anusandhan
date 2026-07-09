/**
 * Experience History — append-only in-memory log of Raman turns.
 * Storage-agnostic; DB adapter later.
 */

import type { ExperienceContext } from "./experience-context";
import type { StudentIntent } from "./experience-router";
import type { ExperiencePlan } from "./experience-planner";

export type ExperienceTurn = {
  turn_id: string;
  user_id: string;
  correlation_id: string;
  surface: ExperienceContext["surface"];
  query: string;
  intent: StudentIntent;
  confidence: number;
  plan_id: string;
  capabilities_used: ExperiencePlan["steps"][number]["capability"][];
  latency_ms: number;
  success: boolean;
  response_summary: string;
  created_at: string;
};

const log: ExperienceTurn[] = [];

export function recordTurn(entry: Omit<ExperienceTurn, "created_at">): ExperienceTurn {
  const full: ExperienceTurn = { ...entry, created_at: new Date().toISOString() };
  log.push(full);
  return full;
}

export function listTurns(user_id?: string): ExperienceTurn[] {
  return user_id ? log.filter((t) => t.user_id === user_id) : log.slice();
}

export function recentConversation(
  user_id: string, limit = 8,
): Array<{ role: "user" | "assistant"; content: string; ts: string }> {
  const turns = listTurns(user_id).slice(-limit);
  const out: Array<{ role: "user" | "assistant"; content: string; ts: string }> = [];
  for (const t of turns) {
    out.push({ role: "user", content: t.query, ts: t.created_at });
    out.push({ role: "assistant", content: t.response_summary, ts: t.created_at });
  }
  return out;
}

export function _resetExperienceHistoryForTests(): void { log.length = 0; }
