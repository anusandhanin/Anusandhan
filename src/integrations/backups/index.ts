/**
 * Backups integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface BackupsProvider {
  id: string;
  snapshot(resource: 'db' | 'objects' | 'vector' | 'kg' | 'prompts' | 'config'): Promise<{ snapshotId: string }>;
  restore(input: { snapshotId: string }): Promise<{ ok: boolean }>;
  list(resource: string): Promise<Array<{ snapshotId: string; createdAt: string }>>;
}

export const backupsNotImplemented = () => {
  throw new Error("Backups integration not implemented yet");
};
