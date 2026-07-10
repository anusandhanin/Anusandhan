import { listCleanupHistory } from "./cleanup";
import { listMigrations, pendingMigrations } from "./migrations";
import { getMaintenanceHealth } from "./health";
import { validateSecrets } from "@/integrations/secrets/validation";

export interface MaintenanceDiagnostics {
  generatedAt: string;
  ready: boolean;
  health: Awaited<ReturnType<typeof getMaintenanceHealth>>["aggregate"];
  secretsOk: boolean;
  pendingMigrations: number;
  migrations: ReturnType<typeof listMigrations>;
  cleanupHistory: ReturnType<typeof listCleanupHistory>;
}

export async function getMaintenanceDiagnostics(): Promise<MaintenanceDiagnostics> {
  const [{ ready, aggregate }, secrets] = await Promise.all([
    getMaintenanceHealth(),
    Promise.resolve(validateSecrets()),
  ]);
  return {
    generatedAt: new Date().toISOString(),
    ready: ready && secrets.ok && pendingMigrations().length === 0,
    health: aggregate,
    secretsOk: secrets.ok,
    pendingMigrations: pendingMigrations().length,
    migrations: listMigrations(),
    cleanupHistory: listCleanupHistory(),
  };
}
