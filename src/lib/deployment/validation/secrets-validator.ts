import type { Probe, CheckResult } from "../types";
import { runProbes } from "./runner";

export interface SecretSpec {
  name: string;
  present: boolean;
  expiresAt?: string;
  pattern?: RegExp;
  value?: string;
}

export const REQUIRED_SECRET_NAMES = [
  "OPENAI_API_KEY","GEMINI_API_KEY","ANTHROPIC_API_KEY","OPENROUTER_API_KEY",
  "DEEPSEEK_API_KEY","MISTRAL_API_KEY","SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY",
  "DATABASE_URL","REDIS_URL","S3_ACCESS_KEY","CLOUDFLARE_API_TOKEN",
  "STRIPE_SECRET_KEY","SMTP_URL","OAUTH_CLIENT_SECRET","JWT_SIGNING_KEY",
  "ENCRYPTION_KEY","WEBHOOK_SECRET",
] as const;

export function validateSecret(spec: SecretSpec): CheckResult {
  const id = `secret.${spec.name}`;
  if (!spec.present) return { id, name: spec.name, status: "fail", durationMs: 0, message: "missing" };
  if (spec.expiresAt && new Date(spec.expiresAt) < new Date())
    return { id, name: spec.name, status: "fail", durationMs: 0, message: "expired" };
  if (spec.pattern && spec.value && !spec.pattern.test(spec.value))
    return { id, name: spec.name, status: "fail", durationMs: 0, message: "malformed" };
  return { id, name: spec.name, status: "pass", durationMs: 0 };
}

export function secretsProbes(specs: SecretSpec[]): Probe[] {
  const seen = new Set<string>();
  return specs.map((s) => ({
    id: `secret.${s.name}`,
    name: s.name,
    run: () => {
      if (seen.has(s.name))
        return { id: `secret.${s.name}`, name: s.name, status: "fail" as const, durationMs: 0, message: "duplicate" };
      seen.add(s.name);
      return validateSecret(s);
    },
  }));
}

export const validateSecrets = (specs: SecretSpec[]) => runProbes("secrets", secretsProbes(specs));
