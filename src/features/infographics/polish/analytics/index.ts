/**
 * Analytics events specific to the polish layer. The app already has
 * an analytics transport; this module just names the events so we can
 * refine UX from real data.
 */

export type PolishEvent =
  | { type: "wizard.step.viewed"; step: string }
  | { type: "wizard.step.completed"; step: string; ms: number }
  | { type: "wizard.dropoff"; step: string; ms: number }
  | { type: "template.picked"; templateId: string; source: "recent" | "popular" | "browse" | "search" }
  | { type: "template.previewed"; templateId: string }
  | { type: "editor.section.edited"; section: string; blockKind: string }
  | { type: "export.completed"; format: string; ms: number }
  | { type: "study.outcome"; artifactId: string; retentionPct: number };

export type Transport = (event: PolishEvent) => void;

let transport: Transport = () => {
  /* no-op by default; app wires a real transport at boot */
};

export function setPolishAnalyticsTransport(t: Transport): void {
  transport = t;
}

export function track(event: PolishEvent): void {
  try {
    transport(event);
  } catch {
    /* analytics never throw into UI */
  }
}
