/**
 * Analytics integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface AnalyticsProvider {
  id: string;
  track(event: { name: string; userId?: string; properties?: Record<string, unknown> }): void;
  identify(input: { userId: string; traits?: Record<string, unknown> }): void;
}

export const analyticsNotImplemented = () => {
  throw new Error("Analytics integration not implemented yet");
};
