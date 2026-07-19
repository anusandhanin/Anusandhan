/**
 * Error surfaces. Users never see stack traces. Every error becomes an
 * empathetic screen with retry, offline hint, and autosave recovery.
 */

export type ErrorKind =
  | "network" | "server" | "quota" | "unauthorized"
  | "not-found" | "conflict" | "offline" | "unknown";

export interface FriendlyError {
  kind: ErrorKind;
  title: string;
  body: string;
  primaryAction: { label: string; action: "retry" | "reload" | "sign-in" | "restore" | "dismiss" };
  secondaryAction?: { label: string; action: "restore" | "report" | "reload" | "dismiss" };

}

export function classify(err: unknown): ErrorKind {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  if (err instanceof Error) {
    const m = err.message.toLowerCase();
    if (m.includes("network") || m.includes("fetch")) return "network";
    if (m.includes("401") || m.includes("unauthor")) return "unauthorized";
    if (m.includes("404") || m.includes("not found")) return "not-found";
    if (m.includes("409") || m.includes("conflict")) return "conflict";
    if (m.includes("429") || m.includes("quota") || m.includes("limit")) return "quota";
    if (m.includes("500") || m.includes("server")) return "server";
  }
  return "unknown";
}

export function friendly(err: unknown): FriendlyError {
  const kind = classify(err);
  switch (kind) {
    case "offline":
      return {
        kind,
        title: "You're offline",
        body: "We saved your work locally. It will sync when you're back online.",
        primaryAction: { label: "Try again", action: "retry" },
        secondaryAction: { label: "Restore last save", action: "restore" },
      };
    case "network":
      return {
        kind,
        title: "Connection hiccup",
        body: "We couldn't reach our servers. Nothing was lost.",
        primaryAction: { label: "Retry", action: "retry" },
      };
    case "quota":
      return {
        kind,
        title: "You've hit today's limit",
        body: "Try again shortly or upgrade for higher limits.",
        primaryAction: { label: "Dismiss", action: "dismiss" },
      };
    case "unauthorized":
      return {
        kind,
        title: "Please sign in again",
        body: "Your session expired while you were focused. Your work is safe.",
        primaryAction: { label: "Sign in", action: "sign-in" },
      };
    case "conflict":
      return {
        kind,
        title: "Someone else edited this",
        body: "We kept your changes. Choose which version to keep.",
        primaryAction: { label: "Restore mine", action: "restore" },
        secondaryAction: { label: "Reload theirs", action: "reload" },
      };
    case "not-found":
      return {
        kind,
        title: "We couldn't find this",
        body: "The infographic may have been moved or deleted.",
        primaryAction: { label: "Back to library", action: "dismiss" },
      };
    case "server":
      return {
        kind,
        title: "Something on our side broke",
        body: "The team was notified. Please try again in a moment.",
        primaryAction: { label: "Retry", action: "retry" },
        secondaryAction: { label: "Report", action: "report" },
      };
    default:
      return {
        kind: "unknown",
        title: "Something unexpected happened",
        body: "We saved your work. Try again or restore your last autosave.",
        primaryAction: { label: "Retry", action: "retry" },
        secondaryAction: { label: "Restore last save", action: "restore" },
      };
  }
}
