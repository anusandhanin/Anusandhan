/**
 * Feature flags integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface FeatureFlagsProvider {
  id: string;
  isEnabled(flag: string, ctx?: { userId?: string; segment?: string }): Promise<boolean>;
  variant(flag: string, ctx?: { userId?: string }): Promise<string>;
  allFlags(ctx?: { userId?: string }): Promise<Record<string, boolean | string>>;
}

export const feature_flagsNotImplemented = () => {
  throw new Error("Feature flags integration not implemented yet");
};
