/**
 * undoableAction — wrap any destructive action with a Sonner toast
 * that offers Undo for a bounded window.
 *
 * The caller performs the destructive action optimistically, then
 * receives an `undo()` handle; if the user clicks Undo the caller
 * restores state. If the toast auto-dismisses, `commit()` is invoked
 * so the caller can flush the deletion permanently (e.g. hard delete).
 */

import { toast } from "sonner";

export interface UndoableActionOptions {
  message: string;
  description?: string;
  /** Ms before commit fires. Default 6000. */
  windowMs?: number;
  /** Called if the user clicks Undo. */
  undo: () => void | Promise<void>;
  /** Called when the window elapses without an Undo. */
  commit?: () => void | Promise<void>;
}

export function undoableAction({
  message,
  description,
  windowMs = 6000,
  undo,
  commit,
}: UndoableActionOptions) {
  let undone = false;
  const id = toast(message, {
    description,
    duration: windowMs,
    action: {
      label: "Undo",
      onClick: () => {
        undone = true;
        void undo();
      },
    },
    onAutoClose: () => {
      if (!undone) void commit?.();
    },
    onDismiss: () => {
      if (!undone) void commit?.();
    },
  });
  return id;
}
