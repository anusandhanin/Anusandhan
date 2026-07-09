import type { OptimizationAction, SimulationResult } from "../types";

/** Very rough analytic simulator — replace with historical-model backed one. */
export function simulate(action: OptimizationAction): SimulationResult {
  switch (action.kind) {
    case "switch-model":
      return { action, predictedLatencyMs: -150, predictedCostUSD: -0.02, predictedAccuracy: -0.01, confidence: 0.55 };
    case "route-provider":
      return { action, predictedLatencyMs: -300, predictedCostUSD: 0, confidence: 0.55 };
    case "adjust-cache":
      return { action, predictedLatencyMs: -200, predictedCostUSD: -0.005, confidence: 0.7 };
    case "parallelize":
      return { action, predictedLatencyMs: -600, predictedThroughput: 1.5, confidence: 0.6 };
    case "merge-nodes":
      return { action, predictedLatencyMs: -120, confidence: 0.55 };
    case "adjust-topk":
      return { action, predictedLatencyMs: -180, predictedAccuracy: -0.005, confidence: 0.6 };
    case "compress-prompt":
      return { action, predictedCostUSD: -0.02, predictedLatencyMs: -80, predictedAccuracy: -0.005, confidence: 0.6 };
    case "adjust-workers":
      return { action, predictedThroughput: 1.4, predictedLatencyMs: -100, confidence: 0.7 };
    case "adjust-retry":
      return { action, predictedLatencyMs: -50, confidence: 0.55 };
    case "batch":
      return { action, predictedThroughput: 1.6, predictedCostUSD: -0.01, confidence: 0.6 };
    case "prewarm":
      return { action, predictedLatencyMs: -300, confidence: 0.5 };
    case "custom":
      return { action, confidence: 0.4 };
  }
}
