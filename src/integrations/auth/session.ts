/**
 * Session management (Prompt 21.6).
 *
 * Provider-agnostic in-memory session tracker. The actual credential
 * verification stays with the underlying auth provider (Supabase / Cloud
 * Auth); this layer records device identification, last-activity, and
 * concurrent-session awareness so admin/audit surfaces have real data.
 */

import type { SessionInfo } from "./types";
import { AuthError } from "./types";

const sessions = new Map<string, SessionInfo>();
const byUser = new Map<string, Set<string>>();

const DEFAULT_TTL_MS = 60 * 60 * 1000; // 1h
const REFRESH_WINDOW_MS = 5 * 60 * 1000;

function now(): number { return Date.now(); }
function iso(ms: number): string { return new Date(ms).toISOString(); }

export interface CreateSessionInput {
  userId: string;
  sessionId?: string;
  deviceId?: string;
  userAgent?: string;
  ipHash?: string;
  ttlMs?: number;
}

export function createSession(input: CreateSessionInput): SessionInfo {
  const id = input.sessionId ?? crypto.randomUUID();
  const issued = now();
  const info: SessionInfo = {
    id,
    userId: input.userId,
    deviceId: input.deviceId,
    userAgent: input.userAgent,
    ipHash: input.ipHash,
    issuedAt: iso(issued),
    expiresAt: iso(issued + (input.ttlMs ?? DEFAULT_TTL_MS)),
    lastActivityAt: iso(issued),
    refreshCount: 0,
  };
  sessions.set(id, info);
  const set = byUser.get(input.userId) ?? new Set<string>();
  set.add(id);
  byUser.set(input.userId, set);
  return info;
}

export function getSession(id: string): SessionInfo | null {
  return sessions.get(id) ?? null;
}

export function validateSession(id: string): SessionInfo {
  const s = sessions.get(id);
  if (!s) throw new AuthError("session_invalid");
  if (new Date(s.expiresAt).getTime() < now()) throw new AuthError("session_expired");
  return s;
}

export function touchSession(id: string): SessionInfo | null {
  const s = sessions.get(id);
  if (!s) return null;
  s.lastActivityAt = iso(now());
  return s;
}

export function refreshSession(id: string, ttlMs = DEFAULT_TTL_MS): SessionInfo {
  const s = validateSession(id);
  const t = now();
  if (new Date(s.expiresAt).getTime() - t > ttlMs - REFRESH_WINDOW_MS) return s;
  s.expiresAt = iso(t + ttlMs);
  s.refreshCount += 1;
  s.lastActivityAt = iso(t);
  return s;
}

export function revokeSession(id: string): void {
  const s = sessions.get(id);
  if (!s) return;
  sessions.delete(id);
  byUser.get(s.userId)?.delete(id);
}

export function listUserSessions(userId: string): SessionInfo[] {
  const ids = byUser.get(userId);
  if (!ids) return [];
  return [...ids].map((id) => sessions.get(id)).filter((s): s is SessionInfo => !!s);
}

export function listActiveSessions(): SessionInfo[] {
  const t = now();
  return [...sessions.values()].filter((s) => new Date(s.expiresAt).getTime() >= t);
}

export function __resetSessionsForTesting(): void {
  sessions.clear();
  byUser.clear();
}
