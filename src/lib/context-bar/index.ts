/**
 * Universal Context Bar — contribution registry (RC1).
 *
 * Modules publish contextual facets (exam / subject / chapter / activity /
 * progress / focus / time) into a single store. A shared bar component
 * renders them so no module needs its own page header. Fully additive:
 * existing headers keep working; new modules opt in.
 */

export type ContextFacetKey =
  | "exam" | "subject" | "chapter" | "activity"
  | "progress" | "focus" | "time" | "custom";

export interface ContextFacet {
  key: ContextFacetKey | string;
  label: string;                    // shown as facet chip label
  value: string;                    // human-readable value
  icon?: string;                    // lucide icon id
  href?: string;                    // optional click target
  priority?: number;                // lower renders first (default 10)
  ttl_ms?: number;                  // auto-expire (default: until unset)
}

type Listener = (facets: ContextFacet[]) => void;

const facets = new Map<string, ContextFacet & { expires_at?: number }>();
const listeners = new Set<Listener>();
let sweeper: ReturnType<typeof setInterval> | null = null;

function snapshot(): ContextFacet[] {
  const now = Date.now();
  const out: ContextFacet[] = [];
  for (const [k, f] of facets) {
    if (f.expires_at && f.expires_at < now) { facets.delete(k); continue; }
    out.push(f);
  }
  out.sort((a, b) => (a.priority ?? 10) - (b.priority ?? 10));
  return out;
}

function emit() { const s = snapshot(); for (const fn of listeners) { try { fn(s); } catch { /* ignore */ } } }

function ensureSweeper() {
  if (sweeper || typeof window === "undefined") return;
  sweeper = setInterval(() => {
    const before = facets.size;
    snapshot();
    if (facets.size !== before) emit();
  }, 5_000);
}

export function setContextFacet(facet: ContextFacet): void {
  facets.set(facet.key, {
    ...facet,
    expires_at: facet.ttl_ms ? Date.now() + facet.ttl_ms : undefined,
  });
  ensureSweeper(); emit();
}

export function clearContextFacet(key: string): void {
  if (facets.delete(key)) emit();
}

export function clearAllContextFacets(): void {
  if (facets.size) { facets.clear(); emit(); }
}

export function getContextFacets(): ContextFacet[] { return snapshot(); }

export function subscribeContextFacets(fn: Listener): () => void {
  listeners.add(fn); fn(snapshot());
  return () => { listeners.delete(fn); };
}

/** React hook — importable from any module. */
import { useSyncExternalStore } from "react";
export function useContextFacets(): ContextFacet[] {
  return useSyncExternalStore(
    (cb) => subscribeContextFacets(cb),
    () => snapshot(),
    () => snapshot(),
  );
}
