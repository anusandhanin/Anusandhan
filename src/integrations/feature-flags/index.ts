/**
 * Feature flags integration barrel (Prompt 21.7).
 */

export * from "./types";
export * from "./engine";
export * from "./rollout";
export * from "./targeting";

// Legacy scaffold export kept for back-compat with the P21.1 barrel.
export interface FeatureFlagsProvider {
  id: string;
  isEnabled(flag: string, ctx?: { userId?: string; segment?: string }): Promise<boolean>;
  variant(flag: string, ctx?: { userId?: string }): Promise<string>;
  allFlags(ctx?: { userId?: string }): Promise<Record<string, boolean | string>>;
}

export const feature_flagsNotImplemented = () => {
  throw new Error("Feature flags integration not implemented yet");
};
