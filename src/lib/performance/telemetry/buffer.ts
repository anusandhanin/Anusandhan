import type { PerformanceSnapshot } from "../types";

/** In-memory rolling telemetry buffer with a hard cap. */
export class TelemetryBuffer {
  private buf: PerformanceSnapshot[] = [];
  constructor(private capacity = 5_000) {}

  push(s: PerformanceSnapshot) {
    this.buf.push(s);
    if (this.buf.length > this.capacity) this.buf.shift();
  }

  latest(n = 100) {
    return this.buf.slice(-n);
  }

  average(metric: keyof PerformanceSnapshot, sample = 100): number | undefined {
    const values = this.buf.slice(-sample).map((s) => s[metric] as number | undefined).filter((v): v is number => typeof v === "number");
    if (!values.length) return undefined;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  percentile(metric: keyof PerformanceSnapshot, p: number, sample = 500): number | undefined {
    const values = this.buf.slice(-sample).map((s) => s[metric] as number | undefined).filter((v): v is number => typeof v === "number").sort((a, b) => a - b);
    if (!values.length) return undefined;
    return values[Math.min(values.length - 1, Math.floor((p / 100) * values.length))];
  }
}
