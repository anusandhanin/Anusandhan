/**
 * Backups integration barrel (P21.8).
 *
 * Provider-agnostic backup planning, verification, retention and restore
 * simulation. Real backups on Lovable Cloud are managed at the platform
 * level; these interfaces expose visibility and application-level extras
 * (vector snapshots, config exports, prompt registry).
 */
export * from "./types";
export * from "./planner";
export * from "./retention";
export * from "./verification";
export * from "./restore";

// Back-compat interface from the P21.1 scaffold.
export interface BackupsProvider {
  id: string;
  snapshot(resource: "db" | "objects" | "vector" | "kg" | "prompts" | "config"): Promise<{ snapshotId: string }>;
  restore(input: { snapshotId: string }): Promise<{ ok: boolean }>;
  list(resource: string): Promise<Array<{ snapshotId: string; createdAt: string }>>;
}

export const backupsNotImplemented = () => {
  throw new Error("Backups integration not implemented yet");
};
