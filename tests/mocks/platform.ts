export function createMockPlatform() {
  return {
    async health() {
      return { status: "ok" as const, checks: [] };
    },
    async metrics() {
      return { counters: {}, gauges: {} };
    },
    configuration() {
      return { environment: "test" };
    },
    version() {
      return "1.0.0";
    },
    capabilities() {
      return { resilience: true, audit: true };
    },
  };
}
