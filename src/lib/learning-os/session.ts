/**
 * Session Runtime — every learning activity is a session.
 *
 * Reading, quiz, mock, flashcards, revision, mentoring, planning — all
 * flow through the same lifecycle: start · pause · resume · complete ·
 * cancel. Snapshots preserve scroll, selection, AI context and form
 * state so any capability can be resumed exactly where it paused.
 */

import type {
  LearningSession,
  LaunchContext,
  ResumeSnapshot,
  SessionId,
  SessionStatus,
  UserId,
  ArtifactId,
  WorkflowId,
} from "./types";
import { emit } from "./telemetry";

const STORE = new Map<SessionId, LearningSession>();

function id(): SessionId {
  return `ses_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function now(): string {
  return new Date().toISOString();
}

function touch(s: LearningSession, status?: SessionStatus): LearningSession {
  const next: LearningSession = { ...s, updatedAt: now(), status: status ?? s.status };
  STORE.set(s.id, next);
  return next;
}

export const sessions = {
  start(input: {
    userId: UserId;
    capabilityId: string;
    context: LaunchContext;
    workflowId?: WorkflowId;
    parentSessionId?: SessionId;
  }): LearningSession {
    const session: LearningSession = {
      id: id(),
      userId: input.userId,
      capabilityId: input.capabilityId,
      status: "active",
      context: input.context,
      artifactIds: [],
      startedAt: now(),
      updatedAt: now(),
      workflowId: input.workflowId,
      parentSessionId: input.parentSessionId,
    };
    STORE.set(session.id, session);
    emit({
      name: "capability.started",
      capabilityId: session.capabilityId,
      sessionId: session.id,
      userId: session.userId,
      workflowId: session.workflowId,
      at: now(),
    });
    return session;
  },

  get(sessionId: SessionId): LearningSession | undefined {
    return STORE.get(sessionId);
  },

  pause(sessionId: SessionId, snapshot?: ResumeSnapshot): LearningSession | undefined {
    const s = STORE.get(sessionId);
    if (!s) return;
    const next = touch({ ...s, snapshot: snapshot ?? s.snapshot }, "paused");
    emit({
      name: "capability.paused",
      capabilityId: s.capabilityId,
      sessionId,
      userId: s.userId,
      at: now(),
    });
    return next;
  },

  updateSnapshot(sessionId: SessionId, snapshot: ResumeSnapshot): LearningSession | undefined {
    const s = STORE.get(sessionId);
    if (!s) return;
    return touch({ ...s, snapshot: { ...(s.snapshot ?? {}), ...snapshot } });
  },

  attachArtifact(sessionId: SessionId, artifactId: ArtifactId): LearningSession | undefined {
    const s = STORE.get(sessionId);
    if (!s) return;
    if (s.artifactIds.includes(artifactId)) return s;
    return touch({ ...s, artifactIds: [...s.artifactIds, artifactId] });
  },

  markResuming(sessionId: SessionId): LearningSession | undefined {
    const s = STORE.get(sessionId);
    if (!s) return;
    return touch({ ...s }, "active");
  },

  complete(sessionId: SessionId): LearningSession | undefined {
    const s = STORE.get(sessionId);
    if (!s) return;
    const next: LearningSession = {
      ...s,
      status: "completed",
      completedAt: now(),
      updatedAt: now(),
    };
    STORE.set(sessionId, next);
    emit({
      name: "capability.completed",
      capabilityId: s.capabilityId,
      sessionId,
      userId: s.userId,
      workflowId: s.workflowId,
      at: now(),
    });
    return next;
  },

  cancel(sessionId: SessionId): LearningSession | undefined {
    const s = STORE.get(sessionId);
    if (!s) return;
    const next = touch({ ...s }, "cancelled");
    emit({
      name: "capability.cancelled",
      capabilityId: s.capabilityId,
      sessionId,
      userId: s.userId,
      at: now(),
    });
    return next;
  },

  listResumable(userId: UserId): LearningSession[] {
    return Array.from(STORE.values())
      .filter((s) => s.userId === userId && (s.status === "paused" || s.status === "active"))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  listByUser(userId: UserId): LearningSession[] {
    return Array.from(STORE.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
};

export function __resetSessions(): void {
  STORE.clear();
}
