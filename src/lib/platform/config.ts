/**
 * Typed, environment-aware configuration.
 * Reads process.env inside accessors only — safe for edge runtimes.
 */
import type { Environment } from "./types";

export type PlatformConfig = {
  environment: Environment;
  service_name: string;
  version: string;
  region?: string;
  features: {
    enforce_evaluation: boolean;
    enforce_orchestration: boolean;
    audit_logging: boolean;
    rate_limiting: boolean;
    circuit_breakers: boolean;
    feature_flags: boolean;
  };
  budgets: {
    daily_cost_usd: number;
    monthly_cost_usd: number;
    per_user_daily_cost_usd: number;
  };
  rpo_seconds: number;
  rto_seconds: number;
};

export const DEFAULT_CONFIG: PlatformConfig = {
  environment: "development",
  service_name: "anusandhan",
  version: "1.0.0",
  features: {
    enforce_evaluation: true,
    enforce_orchestration: true,
    audit_logging: true,
    rate_limiting: true,
    circuit_breakers: true,
    feature_flags: true,
  },
  budgets: {
    daily_cost_usd: 50,
    monthly_cost_usd: 1000,
    per_user_daily_cost_usd: 2,
  },
  rpo_seconds: 300,
  rto_seconds: 900,
};

function readEnvironment(): Environment {
  const raw =
    (typeof process !== "undefined" && process.env?.LOVABLE_ENVIRONMENT) ||
    (typeof process !== "undefined" && process.env?.NODE_ENV) ||
    "development";
  if (raw === "production" || raw === "staging" || raw === "testing") return raw;
  return "development";
}

let overrides: Partial<PlatformConfig> = {};

export function configure(patch: Partial<PlatformConfig>) {
  overrides = { ...overrides, ...patch };
}

export function getConfig(): PlatformConfig {
  return {
    ...DEFAULT_CONFIG,
    environment: readEnvironment(),
    ...overrides,
    features: { ...DEFAULT_CONFIG.features, ...(overrides.features ?? {}) },
    budgets: { ...DEFAULT_CONFIG.budgets, ...(overrides.budgets ?? {}) },
  };
}

export function validateConfig(cfg: PlatformConfig = getConfig()): string[] {
  const errors: string[] = [];
  if (!cfg.service_name) errors.push("service_name required");
  if (!cfg.version) errors.push("version required");
  if (cfg.budgets.daily_cost_usd < 0) errors.push("daily_cost_usd must be >= 0");
  if (cfg.rpo_seconds < 0) errors.push("rpo_seconds must be >= 0");
  if (cfg.rto_seconds < 0) errors.push("rto_seconds must be >= 0");
  return errors;
}
