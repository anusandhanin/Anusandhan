/**
 * Trust Indicators — subtle "the platform is working for you" signals
 * (RC1 Experience). Modules push short status lines and the shared
 * `<TrustStrip />` renders the freshest ones. Purely additive.
 */

export type TrustKind = "sync" | "save" | "focus" | "revision" | "analytics" | "custom";

export interface TrustIndicator {
  key: string;
  kind: TrustKind;
  label: string;                    // "Progress saved"
  detail?: string;                  // "2s ago"
  timestamp: number;
  ttl_ms?: number;                  // default: 60_000
}

const store = new Map<string, TrustIndicator>();
type Listener = (list: TrustIndicator[]) => void;
const listeners = new Set<Listener>();

function snapshot(): TrustIndicator[] {
  const now = Date.now();
  const out: TrustIndicator[] = [];
  for (const [k, v] of store) {
    const ttl = v.ttl_ms ?? 60_000;
    if (v.timestamp + ttl < now) { store.delete(k); continue; }
    out.push(v);
  }
  out.sort((a, b) => b.timestamp - a.timestamp);
  return out;
}
function emit() { const s = snapshot(); for (const fn of listeners) { try { fn(s); } catch { /* ignore */ } } }

export function pushTrustIndicator(t: Omit<TrustIndicator, "timestamp"> & { timestamp?: number }): void {
  store.set(t.key, { ...t, timestamp: t.timestamp ?? Date.now() });
  emit();
}

export function subscribeTrustIndicators(fn: Listener): () => void {
  listeners.add(fn); fn(snapshot()); return () => { listeners.delete(fn); };
}

export function getTrustIndicators(): TrustIndicator[] { return snapshot(); }

/** Convenience emitters. */
export const trust = {
  saved:       (detail?: string) => pushTrustIndicator({ key: "save",      kind: "save",      label: "Progress saved",      detail }),
  synced:      (detail?: string) => pushTrustIndicator({ key: "sync",      kind: "sync",      label: "Last synced",         detail }),
  focus:       (detail?: string) => pushTrustIndicator({ key: "focus",     kind: "focus",     label: "Focus session recorded", detail }),
  revision:    (detail?: string) => pushTrustIndicator({ key: "revision",  kind: "revision",  label: "Revision updated",    detail }),
  analytics:   (detail?: string) => pushTrustIndicator({ key: "analytics", kind: "analytics", label: "Analytics refreshed", detail }),
};
