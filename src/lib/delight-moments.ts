/**
 * V7 — Delight Moments.
 *
 * Rare, earned micro-celebrations. Additive: any surface can call
 * `celebrate({...})` to fire a toast + optional confetti hook. Toasts
 * reuse the existing sonner instance, so nothing new is mounted.
 */
import { toast } from "sonner";
import { COPY } from "./microcopy";

export type DelightKind =
  | "level-up"
  | "streak-milestone"
  | "first-mock"
  | "course-complete"
  | "badge-unlocked"
  | "mission-complete";

export type DelightPayload = {
  kind: DelightKind;
  level?: number;
  days?: number;
  title?: string;
  description?: string;
};

function messageFor(p: DelightPayload): { title: string; description?: string } {
  switch (p.kind) {
    case "level-up":
      return { title: COPY.achievements.levelUp(p.level ?? 1), description: p.description };
    case "streak-milestone":
      return { title: COPY.achievements.streakMilestone(p.days ?? 0), description: p.description };
    case "first-mock":
      return { title: COPY.achievements.firstMock, description: p.description };
    case "course-complete":
      return { title: COPY.achievements.courseComplete, description: p.description };
    default:
      return { title: p.title ?? "Nice work", description: p.description };
  }
}

/** Debounce identical delights so a burst of events doesn't spam toasts. */
const recent = new Map<string, number>();
const WINDOW_MS = 30_000;

export function celebrate(p: DelightPayload): void {
  const key = `${p.kind}:${p.level ?? ""}:${p.days ?? ""}:${p.title ?? ""}`;
  const now = Date.now();
  const last = recent.get(key);
  if (last && now - last < WINDOW_MS) return;
  recent.set(key, now);

  const { title, description } = messageFor(p);
  toast(title, { description, duration: 4500 });
}
