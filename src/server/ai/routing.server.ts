// Thin adapter over models.config.ts. Kept for backwards compatibility with
// existing call sites (`chainFor(kind)`). All routing decisions live in
// src/server/ai/models.config.ts — never modify this file to change models.

import type { ProviderSpec } from "./resilience.server";
import {
  CAPABILITY_CHAINS,
  DEFAULT_CHAIN,
  KIND_TO_CAPABILITY,
  capabilityForKind,
  envForcedProvider,
  envOverrideModel,
  type Capability,
} from "./models.config";

export { capabilityForKind, CAPABILITY_CHAINS, KIND_TO_CAPABILITY };
export type { Capability };

export function chainFor(kind: string): ProviderSpec[] {
  const cap = capabilityForKind(kind);
  const base = CAPABILITY_CHAINS[cap] ?? DEFAULT_CHAIN;

  let chain: ProviderSpec[] = base.map((s) => ({ ...s }));

  const overrideModel = envOverrideModel();
  const forced = envForcedProvider();

  if (overrideModel && forced) {
    // Explicit dev override: put the forced provider+model at the head, keep
    // the config chain as failover behind it.
    chain = [{ key: forced, model: overrideModel }, ...chain];
  } else if (forced) {
    const first = chain.find((s) => s.key === forced) ?? { key: forced };
    chain = [first, ...chain.filter((s) => s !== first)];
  }

  // De-dup consecutive identical specs.
  const dedup: ProviderSpec[] = [];
  for (const s of chain) {
    const last = dedup[dedup.length - 1];
    if (!last || last.key !== s.key || last.model !== s.model) dedup.push(s);
  }
  return dedup;
}
