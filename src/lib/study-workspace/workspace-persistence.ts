/**
 * Study Workspace — persistence.
 *
 * Layouts are persisted per user in localStorage so students return to
 * their exact desk. A DB-backed adapter can slot in behind this API in
 * Slice 4 without changing callers.
 */

import type { WorkspaceLayout } from "./workspace-layout";

export type WorkspaceSnapshot = {
  layout: WorkspaceLayout;
  last_chapter_id?: string | null;
  reader_position?: { note_id?: string; paragraph_index?: number } | null;
  custom_presets: Record<string, WorkspaceLayout>;
  updated_at: string;
};

const KEY = (userId: string) => `anusandhan.workspace.${userId}`;

export function loadWorkspaceSnapshot(userId: string): WorkspaceSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY(userId));
    if (!raw) return null;
    return JSON.parse(raw) as WorkspaceSnapshot;
  } catch { return null; }
}

export function saveWorkspaceSnapshot(userId: string, snap: WorkspaceSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY(userId), JSON.stringify({ ...snap, updated_at: new Date().toISOString() }));
  } catch { /* quota — ignore */ }
}

export function clearWorkspaceSnapshot(userId: string): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(KEY(userId)); } catch { /* ignore */ }
}

// Debounced incremental save to avoid thrashing on every drag/resize.
let saveTimer: ReturnType<typeof setTimeout> | null = null;
export function persistWorkspaceIncremental(
  userId: string,
  snap: WorkspaceSnapshot,
  delayMs = 400,
): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveWorkspaceSnapshot(userId, snap), delayMs);
}
