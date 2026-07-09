/**
 * Raman Production Hardening & Platform Reliability — public entrypoint.
 * Fully additive; every subsystem is opt-in.
 */
export * from "./types";
export * as config from "./config";
export * as health from "./health";
export * as metrics from "./metrics";
export * as monitoring from "./monitoring";
export * as alerts from "./alerts";
export * as cache from "./cache";
export * as circuitBreaker from "./circuit-breaker";
export * as rateLimit from "./rate-limit";
export * as resilience from "./resilience";
export * as featureFlags from "./feature-flags";
export * as audit from "./audit";
export * as security from "./security";
export * as backups from "./backups";
export * as recovery from "./recovery";
export * as deployment from "./deployment";
export * as testing from "./testing";
export * as contracts from "./contracts";
export * as cost from "./cost";

import type { PlatformModule, ModuleVersion, MetricPoint, Capability, HealthReport } from "./types";
import { getConfig } from "./config";
import { health as healthAggregate } from "./health";
import { snapshot as metricsSnapshot } from "./metrics";

/** The platform module itself. */
export const platform: PlatformModule = {
  name: "raman.platform",
  async health(): Promise<HealthReport> {
    const h = await healthAggregate();
    return { status: h.overall, checked_at: h.checked_at, details: { components: Object.keys(h.components).length } };
  },
  metrics(): MetricPoint[] {
    return metricsSnapshot();
  },
  configuration() {
    return getConfig() as unknown as Record<string, unknown>;
  },
  version(): ModuleVersion {
    return { name: "raman.platform", version: "1.0.0", schema_version: "1.0", api_version: "1.0" };
  },
  capabilities(): Capability[] {
    const cfg = getConfig();
    return Object.entries(cfg.features).map(([name, enabled]) => ({ name, enabled }));
  },
};
