/**
 * RC4 — Unified Conversation Memory
 *
 * One continuous timeline of Raman interactions across every surface,
 * persisted to localStorage so the student can continue a Reader
 * discussion inside the Raman workspace without losing thread.
 */

import { useSyncExternalStore } from "react";
import type { UniversalContext } from "./context-bus";

export type ConversationTurn = {
  id: string;
  ts: string;
  surface?: string;
  role: "user" | "assistant" | "system";
  content: string;
  context?: Partial<UniversalContext>;
};

const KEY = "raman.everywhere.conversation.v1";
const MAX = 200;

function readAll(): ConversationTurn[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ConversationTurn[];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

let cache: ConversationTurn[] = readAll();
const listeners = new Set<() => void>();

function persist() {
  try { window.localStorage.setItem(KEY, JSON.stringify(cache.slice(-MAX))); } catch { /* ignore */ }
  listeners.forEach((l) => { try { l(); } catch { /* ignore */ } });
}

export function appendTurn(turn: Omit<ConversationTurn, "id" | "ts"> & Partial<Pick<ConversationTurn, "id" | "ts">>) {
  const full: ConversationTurn = {
    id: turn.id ?? `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    ts: turn.ts ?? new Date().toISOString(),
    ...turn,
  };
  cache = [...cache, full].slice(-MAX);
  persist();
  return full;
}

export function clearConversation() { cache = []; persist(); }

export function getConversation(): ConversationTurn[] { return cache; }

export function subscribeConversation(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function useConversation(): ConversationTurn[] {
  return useSyncExternalStore(subscribeConversation, getConversation, getConversation);
}
