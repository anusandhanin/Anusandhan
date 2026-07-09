import { runHealth, type HealthRegistry } from "./health-checks";
export const readiness = (r: Partial<HealthRegistry>) => runHealth(r);
