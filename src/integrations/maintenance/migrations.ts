/**
 * Migration status (P21.8).
 *
 * Lovable Cloud manages Postgres migrations at the platform level. This
 * module lets operators register application-level migration entries so
 * the admin console can surface their status.
 */

export interface MigrationRecord {
  id: string;
  description: string;
  appliedAt?: string;
  status: "pending" | "applied" | "failed";
  detail?: string;
}

const migrations = new Map<string, MigrationRecord>();

export function registerMigration(record: MigrationRecord): void {
  migrations.set(record.id, record);
}

export function listMigrations(): MigrationRecord[] {
  return [...migrations.values()].sort((a, b) => a.id.localeCompare(b.id));
}

export function pendingMigrations(): MigrationRecord[] {
  return listMigrations().filter((m) => m.status === "pending");
}

export function __resetMigrationsForTesting(): void {
  migrations.clear();
}
