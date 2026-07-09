/**
 * Study Workspace — undo / redo history.
 *
 * Tracks a bounded stack of layout snapshots so students can undo an
 * accidental panel close or resize without losing their desk.
 */

import type { WorkspaceLayout } from "./workspace-layout";

const MAX = 50;

export class WorkspaceHistory {
  private past: WorkspaceLayout[] = [];
  private future: WorkspaceLayout[] = [];

  push(prev: WorkspaceLayout): void {
    this.past.push(prev);
    if (this.past.length > MAX) this.past.shift();
    this.future.length = 0;
  }

  undo(current: WorkspaceLayout): WorkspaceLayout | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push(current);
    return prev;
  }

  redo(current: WorkspaceLayout): WorkspaceLayout | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(current);
    return next;
  }

  canUndo(): boolean { return this.past.length > 0; }
  canRedo(): boolean { return this.future.length > 0; }
  reset(): void { this.past.length = 0; this.future.length = 0; }
}
