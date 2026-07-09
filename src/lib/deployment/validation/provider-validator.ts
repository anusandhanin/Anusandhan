import type { Probe, CheckResult } from "../types";
import { runProbes } from "./runner";

export interface ProviderProbe {
  provider: string;
  test: () => Promise<{
    auth: boolean;
    latencyMs: number;
    streaming: boolean;
    structured: boolean;
    jsonMode: boolean;
    retry: boolean;
    fallback: boolean;
    tokenAccounting: boolean;
    costEstimate: boolean;
  }>;
}

export function providerProbes(list: ProviderProbe[]): Probe[] {
  return list.map((p) => ({
    id: `provider.${p.provider}`,
    name: p.provider,
    run: async (): Promise<CheckResult> => {
      const r = await p.test();
      const ok = r.auth && r.streaming && r.structured && r.tokenAccounting;
      return {
        id: `provider.${p.provider}`,
        name: p.provider,
        status: ok ? (r.latencyMs > 3000 ? "warn" : "pass") : "fail",
        durationMs: r.latencyMs,
        details: r as unknown as Record<string, unknown>,
      };
    },
  }));
}
export const validateProviders = (list: ProviderProbe[]) => runProbes("providers", providerProbes(list));
