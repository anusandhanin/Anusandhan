/**
 * Study Workspace — persistence.
 *
 * DB-first via the shared user_kv_store adapter, with automatic
 * localStorage fallback for offline/anonymous flows.
 */
import type { WorkspaceLayout } from "./workspace-layout";
import { kvGet, kvSet, kvSetDebounced, kvDelete } from "@/lib/persistence/cloud-kv";

export type WorkspaceSnapshot = {
  layout: WorkspaceLayout;
  last_chapter_id?: string | null;
  reader_position?: { note_id?: string; paragraph_index?: number } | null;
  custom_presets: Record<string, WorkspaceLayout>;
  updated_at: string;
};

const NS = "workspace";
const KEY = "snapshot";

const LEGACY_KEY = (userId: string) => `anusandhan.workspace.${userId}`;

function readLegacy(userId: string): WorkspaceSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY(userId));
    return raw ? (JSON.parse(raw) as WorkspaceSnapshot) : null;
  } catch {
    return null;
  }
}

/** Synchronous read used by initial render — checks legacy local first. */
export function loadWorkspaceSnapshot(userId: string): WorkspaceSnapshot | null {
  return readLegacy(userId);
}

/** Async read that consults the DB adapter, then legacy local. */
export async function loadWorkspaceSnapshotAsync(userId: string): Promise<WorkspaceSnapshot | null> {
  const remote = await kvGet<WorkspaceSnapshot>({ userId, namespace: NS, key: KEY });
  return remote ?? readLegacy(userId);
}

export function saveWorkspaceSnapshot(userId: string, snap: WorkspaceSnapshot): void {
  const payload = { ...snap, updated_at: new Date().toISOString() };
  kvSet({ userId, namespace: NS, key: KEY }, payload);
}

export function clearWorkspaceSnapshot(userId: string): void {
  kvDelete({ userId, namespace: NS, key: KEY });
  if (typeof window !== "undefined") {
    try { window.localStorage.removeItem(LEGACY_KEY(userId)); } catch { /* ignore */ }
  }
}

// Debounced incremental save to avoid thrashing on every drag/resize.
export function persistWorkspaceIncremental(
  userId: string,
  snap: WorkspaceSnapshot,
  delayMs = 400,
): void {
  const payload = { ...snap, updated_at: new Date().toISOString() };
  kvSetDebounced({ userId, namespace: NS, key: KEY }, payload, delayMs);
}
