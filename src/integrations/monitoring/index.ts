/**
 * Monitoring integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface MonitoringProvider {
  id: string;
  gauge(name: string, value: number, tags?: Record<string, string>): void;
  increment(name: string, value?: number, tags?: Record<string, string>): void;
  timing(name: string, ms: number, tags?: Record<string, string>): void;
}

export const monitoringNotImplemented = () => {
  throw new Error("Monitoring integration not implemented yet");
};
