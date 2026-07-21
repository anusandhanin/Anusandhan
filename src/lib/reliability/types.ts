/**
 * Reliability layer — shared types.
 *
 * Fully additive. No existing surface is required to adopt these; they
 * are opt-in primitives used by autosave, offline queue, recovery, and
 * the diagnostics Command Center.
 */

export type SaveStatus =
  | "idle"
  | "dirty"
  | "saving"
  | "saved"
  | "error"
  | "offline-queued"
  | "conflict";

export interface SaveMeta {
  /** Millis since epoch of the last successful save. */
  lastSavedAt?: number;
  /** Millis since epoch of the last save attempt (success or error). */
  lastAttemptAt?: number;
  /** Attempt count for the current dirty payload. */
  attempts?: number;
  /** Human-friendly error message from the last failed attempt. */
  errorMessage?: string;
}

/** A queued operation waiting for connectivity or a retry window. */
export interface QueuedOp<T = unknown> {
  id: string;
  kind: string;
  payload: T;
  createdAt: number;
  attempts: number;
  lastError?: string;
}

/** Result envelope for recovery flows. */
export interface RecoveryContext {
  /** Short identifier for the operation, e.g. "notes.generate". */
  operation: string;
  /** Optional prompt/input the user can edit and retry with. */
  prompt?: string;
  /** Error message (already user-friendly). */
  message: string;
  /** Optional structured error code for observability. */
  code?: string;
}
