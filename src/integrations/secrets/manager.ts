import type { SecretRequirement } from "./types";

/**
 * Registry of environment variables the platform depends on.
 *
 * IMPORTANT: values are never read here. This module only tracks names,
 * categories, and severity so we can surface configuration diagnostics
 * without exposing secret values.
 */

const DEFAULTS: SecretRequirement[] = [
  {
    name: "SUPABASE_URL",
    category: "core",
    severity: "required",
    description: "Lovable Cloud backend URL",
  },
  {
    name: "SUPABASE_PUBLISHABLE_KEY",
    category: "core",
    severity: "required",
    description: "Publishable key used by the server-side public client",
  },
  {
    name: "LOVABLE_API_KEY",
    category: "ai",
    severity: "required",
    description: "Lovable AI Gateway key",
  },
  {
    name: "STRIPE_SECRET_KEY",
    category: "payments",
    severity: "optional",
    description: "Stripe secret key — only required when Stripe is enabled",
    pattern: "^sk_(live|test)_",
  },
  {
    name: "RESEND_API_KEY",
    category: "email",
    severity: "optional",
    description: "Transactional email provider key",
  },
];

const registry = new Map<string, SecretRequirement>();
for (const req of DEFAULTS) registry.set(req.name, req);

export function registerSecret(req: SecretRequirement): void {
  registry.set(req.name, req);
}

export function listRequirements(): SecretRequirement[] {
  return [...registry.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function getRequirement(name: string): SecretRequirement | undefined {
  return registry.get(name);
}

/** Returns `true` when the env var is set to a non-empty string. Never exposes the value. */
export function isSecretConfigured(name: string): boolean {
  const value = process.env[name];
  return typeof value === "string" && value.length > 0;
}

/** Snapshot of the registry for testing. */
export function __resetSecretsForTesting(): void {
  registry.clear();
  for (const req of DEFAULTS) registry.set(req.name, req);
}
