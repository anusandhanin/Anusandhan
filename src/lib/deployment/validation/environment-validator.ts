import type { Probe } from "../types";
import { runProbes } from "./runner";

export interface EnvironmentSpec {
  productionMode: boolean;
  urls: string[];
  cors: boolean;
  https: boolean;
  tls: boolean;
  migrationsApplied: boolean;
  storageBuckets: string[];
  extras?: Record<string, boolean>;
}

export function environmentProbes(spec: EnvironmentSpec): Probe[] {
  const p: Probe[] = [
    { id: "env.prod", name: "Production mode", run: () => ({ id: "env.prod", name: "Production mode", status: spec.productionMode ? "pass" : "fail", durationMs: 0 }) },
    { id: "env.urls", name: "URLs configured", run: () => ({ id: "env.urls", name: "URLs configured", status: spec.urls.length ? "pass" : "fail", durationMs: 0 }) },
    { id: "env.cors", name: "CORS", run: () => ({ id: "env.cors", name: "CORS", status: spec.cors ? "pass" : "warn", durationMs: 0 }) },
    { id: "env.https", name: "HTTPS", run: () => ({ id: "env.https", name: "HTTPS", status: spec.https ? "pass" : "fail", durationMs: 0 }) },
    { id: "env.tls", name: "TLS", run: () => ({ id: "env.tls", name: "TLS", status: spec.tls ? "pass" : "fail", durationMs: 0 }) },
    { id: "env.migrations", name: "Migrations applied", run: () => ({ id: "env.migrations", name: "Migrations applied", status: spec.migrationsApplied ? "pass" : "fail", durationMs: 0 }) },
    { id: "env.buckets", name: "Storage buckets", run: () => ({ id: "env.buckets", name: "Storage buckets", status: spec.storageBuckets.length ? "pass" : "warn", durationMs: 0 }) },
  ];
  for (const [k, v] of Object.entries(spec.extras ?? {})) {
    p.push({ id: `env.extra.${k}`, name: k, run: () => ({ id: `env.extra.${k}`, name: k, status: v ? "pass" : "fail", durationMs: 0 }) });
  }
  return p;
}

export const validateEnvironment = (spec: EnvironmentSpec) => runProbes("environment", environmentProbes(spec));
