import type { Probe } from "../types";
import { runProbes } from "./runner";

export interface DatabaseStatus {
  migrationsApplied: boolean;
  rollbackScriptsPresent: boolean;
  indexesHealthy: boolean;
  constraintsValid: boolean;
  replicationLagMs: number;
  backupAgeHours: number;
  connectionPoolFree: number;
  avgQueryMs: number;
  activeLocks: number;
  deadlocks: number;
}

export function databaseProbes(s: DatabaseStatus): Probe[] {
  return [
    { id: "db.migrations", name: "Migrations", run: () => ({ id: "db.migrations", name: "Migrations", status: s.migrationsApplied ? "pass" : "fail", durationMs: 0 }) },
    { id: "db.rollback", name: "Rollback scripts", run: () => ({ id: "db.rollback", name: "Rollback scripts", status: s.rollbackScriptsPresent ? "pass" : "warn", durationMs: 0 }) },
    { id: "db.indexes", name: "Indexes", run: () => ({ id: "db.indexes", name: "Indexes", status: s.indexesHealthy ? "pass" : "warn", durationMs: 0 }) },
    { id: "db.constraints", name: "Constraints", run: () => ({ id: "db.constraints", name: "Constraints", status: s.constraintsValid ? "pass" : "fail", durationMs: 0 }) },
    { id: "db.replication", name: "Replication lag", run: () => ({ id: "db.replication", name: "Replication lag", status: s.replicationLagMs < 1000 ? "pass" : "warn", durationMs: 0 }) },
    { id: "db.backup", name: "Backup freshness", run: () => ({ id: "db.backup", name: "Backup freshness", status: s.backupAgeHours < 24 ? "pass" : "warn", durationMs: 0 }) },
    { id: "db.pool", name: "Connection pool", run: () => ({ id: "db.pool", name: "Connection pool", status: s.connectionPoolFree > 0 ? "pass" : "fail", durationMs: 0 }) },
    { id: "db.perf", name: "Query performance", run: () => ({ id: "db.perf", name: "Query performance", status: s.avgQueryMs < 200 ? "pass" : "warn", durationMs: 0 }) },
    { id: "db.locks", name: "Locks", run: () => ({ id: "db.locks", name: "Locks", status: s.activeLocks < 10 ? "pass" : "warn", durationMs: 0 }) },
    { id: "db.deadlocks", name: "Deadlocks", run: () => ({ id: "db.deadlocks", name: "Deadlocks", status: s.deadlocks === 0 ? "pass" : "fail", durationMs: 0 }) },
  ];
}
export const validateDatabase = (s: DatabaseStatus) => runProbes("database", databaseProbes(s));
