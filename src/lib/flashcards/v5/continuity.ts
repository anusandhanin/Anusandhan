/**
 * Flashcards V5 — cross-feature continuity.
 *
 * Flashcards should remember where the student came from and offer a
 * clean way back. The origin is passed as `?from=` search params and
 * persisted in sessionStorage for the duration of the session so a
 * mid-session refresh doesn't lose context.
 */

export type ContinuityKind =
  | "classroom"
  | "concept"
  | "quiz"
  | "raman"
  | "mock"
  | "flashcards";

export interface ContinuityOrigin {
  kind: ContinuityKind;
  /** Path to route back to when the session ends. */
  returnTo: string;
  /** Optional params for typed router navigation. */
  params?: Record<string, string>;
  /** Free-form label for surfaces that want to say "from …". */
  label?: string;
}

const STORAGE_KEY = "flashcards.v5.origin";

/**
 * Parse an origin from a URL search param object. Callers can pass
 * TanStack Router search state or `URLSearchParams`.
 *
 * Accepted shape: `?from=<kind>&returnTo=<path>&label=<optional>`
 */
export function parseOriginFromSearch(
  search: Record<string, string | undefined> | URLSearchParams,
): ContinuityOrigin | null {
  const get = (k: string): string | undefined =>
    search instanceof URLSearchParams ? (search.get(k) ?? undefined) : search[k];

  const kind = get("from") as ContinuityKind | undefined;
  const returnTo = get("returnTo");
  if (!kind || !returnTo) return null;
  const valid: ContinuityKind[] = ["classroom", "concept", "quiz", "raman", "mock", "flashcards"];
  if (!valid.includes(kind)) return null;
  return { kind, returnTo, label: get("label") };
}

/** Store the origin so it survives a session refresh. */
export function rememberOrigin(o: ContinuityOrigin): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(o));
  } catch {
    /* storage disabled — silent */
  }
}

/** Read the last remembered origin, if any. */
export function recallOrigin(): ContinuityOrigin | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ContinuityOrigin) : null;
  } catch {
    return null;
  }
}

/** Clear the remembered origin after the student navigates back. */
export function forgetOrigin(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* silent */
  }
}
