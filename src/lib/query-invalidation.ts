/**
 * Typed invalidation helpers.
 *
 * Prefer these over bare `queryClient.invalidateQueries({ queryKey: [...] })`
 * so that mutation code stays declarative and cache impact is discoverable.
 *
 * Rules:
 *   - Never invalidate `raman-next-best-action` from a mutation — it self-heals
 *     via a session guard (see lib/raman-brain.ts).
 *   - Prefer `setQueryData` when the mutation already returns the new row.
 */

import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./query-keys";

export const invalidate = {
  notes: {
    /** Any note create/update/delete/move: bump the whole notes tree. */
    afterMutation: (qc: QueryClient) => {
      qc.invalidateQueries({ queryKey: queryKeys.notes.root() });
    },
    folders: (qc: QueryClient, uid?: string) => {
      qc.invalidateQueries({ queryKey: queryKeys.notes.folders(uid) });
    },
  },
  raman: {
    afterUpload: (qc: QueryClient, uid?: string) => {
      qc.invalidateQueries({ queryKey: queryKeys.raman.uploads(uid) });
    },
    afterMemory: (qc: QueryClient, uid?: string) => {
      qc.invalidateQueries({ queryKey: queryKeys.raman.memory(uid) });
    },
  },
  exam: {
    afterPrefsChange: (qc: QueryClient) => {
      qc.invalidateQueries({ queryKey: queryKeys.exam.prefs() });
    },
    afterProfileChange: (qc: QueryClient, uid?: string) => {
      qc.invalidateQueries({ queryKey: queryKeys.exam.profile(uid) });
    },
  },
  user: {
    afterProfileEdit: (qc: QueryClient, uid?: string) => {
      qc.invalidateQueries({ queryKey: queryKeys.user.profileRow(uid) });
    },
  },
  reader: {
    afterHighlight: (qc: QueryClient, docId?: string) => {
      qc.invalidateQueries({ queryKey: queryKeys.reader.highlights(docId) });
      qc.invalidateQueries({ queryKey: queryKeys.reader.annotations(docId) });
    },
    afterBookmark: (qc: QueryClient, docId?: string) => {
      qc.invalidateQueries({ queryKey: queryKeys.reader.bookmarks(docId) });
    },
  },
};
