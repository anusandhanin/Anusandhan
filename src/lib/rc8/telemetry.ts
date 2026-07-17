/**
 * RC8 — Observability.
 *
 * A tiny event sink. Never blocks, never throws. In dev we log to the
 * console; in production the same events can be forwarded to the
 * existing analytics pipeline by subscribing.
 */

export type RC8EventName =
  | "provider.installed"
  | "orchestrate"
  | "recommendation.accepted"
  | "recommendation.dismissed"
  | "mission.adapted"
  | "celebration.triggered";

export interface RC8Event {
  name: RC8EventName;
  at: string;
  payload: Record<string, unknown>;
}

type Sink = (e: RC8Event) => void;
const sinks = new Set<Sink>();

export function onRC8Event(fn: Sink): () => void {
  sinks.add(fn);
  return () => sinks.delete(fn);
}

export function logRC8(name: RC8EventName, payload: Record<string, unknown>): void {
  const evt: RC8Event = { name, at: new Date().toISOString(), payload };
  if (typeof console !== "undefined" && (import.meta as any).env?.DEV) {
    console.debug("[RC8]", name, payload);
  }
  sinks.forEach((fn) => { try { fn(evt); } catch { /* isolate */ } });
}

/** Convenience wrappers used by surfaces. */
export const rc8Track = {
  accepted: (reason: string, id: string) => logRC8("recommendation.accepted", { reason, id }),
  dismissed: (reason: string, id: string) => logRC8("recommendation.dismissed", { reason, id }),
  missionAdapted: (adaptations: string[]) => logRC8("mission.adapted", { adaptations }),
  celebration: (kind: string) => logRC8("celebration.triggered", { kind }),
};
