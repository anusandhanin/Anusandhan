/**
 * Infographic notifications — architecture only.
 * The delivery channel (in-app toast, push, email) is injected.
 */

export type NotificationKind =
  | "time-to-review"
  | "mastery-increased"
  | "quiz-available"
  | "related-infographic"
  | "reader-chapter-updated"
  | "goal-achieved";

export interface InfographicNotification {
  id: string;
  artifactId: string;
  kind: NotificationKind;
  title: string;
  body?: string;
  at: string;
  actionUrl?: string;
  read?: boolean;
}

export interface Notifier {
  send(n: InfographicNotification): Promise<void>;
}

let notifier: Notifier | null = null;
export function registerNotifier(n: Notifier): void { notifier = n; }
export function getNotifier(): Notifier | null { return notifier; }

export function buildNotification(
  input: Omit<InfographicNotification, "id" | "at"> & { at?: string },
): InfographicNotification {
  return {
    id: crypto.randomUUID?.() ?? String(Math.random()),
    at: input.at ?? new Date().toISOString(),
    ...input,
  };
}
