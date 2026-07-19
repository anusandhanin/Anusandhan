/**
 * Extension points for future collaboration / presentation surfaces.
 * These are intentionally no-op stubs today. Downstream code should
 * import from here so the wire-up is trivial when the feature lands.
 */
import type { Block } from "./shared";

export type PresenceUser = { id: string; name: string; color: string; blockId?: string | null };
export type CommentThread = { id: string; blockId: string; author: string; body: string; ts: number };

export type CollabAdapter = {
  subscribe: (cb: (blocks: Block[]) => void) => () => void;
  broadcast: (blocks: Block[]) => void;
  presence: () => PresenceUser[];
};

let collab: CollabAdapter | null = null;
export function configureCollab(adapter: CollabAdapter | null) { collab = adapter; }
export function getCollab(): CollabAdapter | null { return collab; }

let comments: CommentThread[] = [];
export function addComment(c: CommentThread) { comments = [...comments, c]; }
export function listComments(blockId?: string): CommentThread[] {
  return blockId ? comments.filter((c) => c.blockId === blockId) : comments;
}

/** Presentation-mode hook — returns a controller when a presenter mounts. */
export type PresentationController = { start: () => void; stop: () => void; goTo: (i: number) => void };
let presenter: PresentationController | null = null;
export function configurePresenter(p: PresentationController | null) { presenter = p; }
export function getPresenter(): PresentationController | null { return presenter; }
