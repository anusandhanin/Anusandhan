import type { Prediction, PerformanceSnapshot } from "../types";

/** Naive exponential-smoothing predictor per metric. */
export class Predictor {
  private state = new Map<string, { level: number; trend: number }>();
  constructor(private alpha = 0.5, private beta = 0.3) {}

  observe(metric: keyof PerformanceSnapshot, value: number) {
    const key = String(metric);
    const s = this.state.get(key);
    if (!s) {
      this.state.set(key, { level: value, trend: 0 });
      return;
    }
    const nextLevel = this.alpha * value + (1 - this.alpha) * (s.level + s.trend);
    const nextTrend = this.beta * (nextLevel - s.level) + (1 - this.beta) * s.trend;
    this.state.set(key, { level: nextLevel, trend: nextTrend });
  }

  predict(metric: keyof PerformanceSnapshot, horizonSeconds: number): Prediction | null {
    const key = String(metric);
    const s = this.state.get(key);
    if (!s) return null;
    const value = s.level + s.trend * Math.max(1, horizonSeconds / 60);
    return {
      metric,
      horizonSeconds,
      value,
      confidence: 0.5,
      detectedAt: new Date().toISOString(),
    };
  }
}
