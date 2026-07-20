/**
 * Mind Maps V4 — Share & Collaboration scaffolding.
 *
 * Real-time collab is out of scope for Phase 4. This module defines the
 * metadata shape and helpers the future collab layer will use, so we can
 * ship a functional share dialog + read-only viewer today without a
 * schema change tomorrow.
 */

export type SharePermission = "view" | "comment" | "edit";

export interface ShareLink {
  id: string;
  mapId: string;
  permission: SharePermission;
  createdAt: number;
  expiresAt?: number;
  revokedAt?: number;
  /** Short opaque token used in the URL. */
  token: string;
  /** Optional label so the owner can distinguish links. */
  label?: string;
}

export interface CollaborationMeta {
  version: 1;
  owner: string;
  createdAt: number;
  /** Hidden until the feature flag flips on. */
  commentsEnabled: boolean;
  /** Reserved for CRDT/Yjs doc id when collab lands. */
  liveDocId?: string;
  /** Reserved for presence colours per user id. */
  presenceColours?: Record<string, string>;
}

/** Feature flag — flip to true when real-time comments ship. */
export const COMMENTS_FLAG = false;

export interface CommentAnchor {
  id: string;
  nodeId: string;
  x: number;
  y: number;
  createdAt: number;
  authorId: string;
  body: string;
  resolvedAt?: number;
}

export function buildShareUrl(
  origin: string,
  mapId: string,
  link: ShareLink,
): string {
  const url = new URL(`/mind-maps/${mapId}`, origin);
  url.searchParams.set("share", link.token);
  if (link.permission === "view") url.searchParams.set("readonly", "1");
  return url.toString();
}

export function newShareLink(
  mapId: string,
  permission: SharePermission,
  label?: string,
): ShareLink {
  return {
    id: crypto.randomUUID(),
    mapId,
    permission,
    createdAt: Date.now(),
    token: crypto.randomUUID().replace(/-/g, "").slice(0, 22),
    label,
  };
}

export function defaultCollaborationMeta(ownerId: string): CollaborationMeta {
  return {
    version: 1,
    owner: ownerId,
    createdAt: Date.now(),
    commentsEnabled: COMMENTS_FLAG,
  };
}

/**
 * Snapshot payload sent to future collaborators for initial hydration.
 * Kept intentionally small so it fits inside a signed URL fragment when
 * live doc storage is not yet available.
 */
export interface ShareSnapshot {
  mapId: string;
  createdAt: number;
  permission: SharePermission;
  payload: unknown; // opaque map JSON
}
