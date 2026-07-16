/**
 * RC5 — Memory timeline.
 *
 * A visible, inspectable log of what Raman has "remembered" about the
 * student. Persisted to localStorage; users can review and remove
 * individual entries. This complements — not replaces — server-side
 * learning intelligence.
 */

import { useSyncExternalStore } from "react";

export type MemoryEntry = {
  id: string;
  ts: string;
  kind: "learned" | "uploaded" | "improved" | "mastered" | "reviewed";
  title: string;
  detail?: string;
  ref?: string;
};

const KEY = "raman.rc5.memory.v1";
const MAX = 500;

function read(): MemoryEntry[] {
  if (typeof window === "undefined") return [];
  try { const raw = window.localStorage.getItem(KEY); return raw ? (JSON.parse(raw) as MemoryEntry[]) : []; }
  catch { return []; }
}

let cache = read();
const listeners = new Set<() => void>();
function emit() { try { window.localStorage.setItem(KEY, JSON.stringify(cache.slice(-MAX))); } catch { /* ignore */ } listeners.forEach((l) => l()); }

export function addMemory(entry: Omit<MemoryEntry, "id" | "ts"> & Partial<Pick<MemoryEntry, "id" | "ts">>): MemoryEntry {
  const full: MemoryEntry = {
    id: entry.id ?? `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: entry.ts ?? new Date().toISOString(),
    ...entry,
  };
  cache = [...cache, full].slice(-MAX);
  emit();
  return full;
}

export function removeMemory(id: string) { cache = cache.filter((e) => e.id !== id); emit(); }
export function clearMemory() { cache = []; emit(); }
export function getMemory(): MemoryEntry[] { return cache; }
export function subscribeMemory(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function useMemoryTimeline(): MemoryEntry[] {
  return useSyncExternalStore(subscribeMemory, getMemory, getMemory);
}
