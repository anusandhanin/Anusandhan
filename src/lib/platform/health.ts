/**
 * Health aggregator. Individual subsystems register a probe.
 * Returns per-component and overall platform health.
 */
import type { HealthReport, HealthStatus } from "./types";

type Probe = () => Promise<HealthReport> | HealthReport;

const probes = new Map<string, Probe>();

export function registerHealthProbe(name: string, probe: Probe) {
  probes.set(name, probe);
  return () => probes.delete(name);
}

function worst(a: HealthStatus, b: HealthStatus): HealthStatus {
  const rank: Record<HealthStatus, number> = {
    healthy: 0,
    unknown: 1,
    degraded: 2,
    down: 3,
  };
  return rank[a] >= rank[b] ? a : b;
}

export async function health(): Promise<{
  overall: HealthStatus;
  checked_at: string;
  components: Record<string, HealthReport>;
}> {
  const components: Record<string, HealthReport> = {};
  let overall: HealthStatus = "healthy";
  for (const [name, probe] of probes) {
    const t = Date.now();
    try {
      const r = await probe();
      components[name] = { ...r, latency_ms: r.latency_ms ?? Date.now() - t };
      overall = worst(overall, r.status);
    } catch (e) {
      components[name] = {
        status: "down",
        checked_at: new Date().toISOString(),
        latency_ms: Date.now() - t,
        message: e instanceof Error ? e.message : String(e),
      };
      overall = "down";
    }
  }
  return { overall, checked_at: new Date().toISOString(), components };
}

export async function liveness(): Promise<HealthReport> {
  return { status: "healthy", checked_at: new Date().toISOString() };
}

export async function readiness(): Promise<HealthReport> {
  const h = await health();
  return {
    status: h.overall === "down" ? "down" : "healthy",
    checked_at: h.checked_at,
    details: { components: Object.keys(h.components).length },
  };
}

export async function startup(): Promise<HealthReport> {
  return { status: "healthy", checked_at: new Date().toISOString() };
}
