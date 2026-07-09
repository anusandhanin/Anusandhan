export * from "./types";
export * from "./benchmark-dataset";
export * from "./benchmark-scorer";
export * from "./benchmark-cache";
export * from "./benchmark-history";
export * from "./benchmark-runner";
export * from "./benchmark-report";
export * from "./benchmark-leaderboard";
export * from "./benchmark-regression";
export * from "./benchmark-router";
export * from "./benchmark-scheduler";
export * from "./benchmark-dashboard";
export * from "./benchmark-export";
export * from "./benchmark-engine";

// Convenience API façade matching the requested surface.
import { getBenchmarkEngine } from "./benchmark-engine";
import type { BenchmarkCategory, ExportFormat, ModelRef } from "./types";
import { exportLeaderboard, exportResults } from "./benchmark-export";

export const runBenchmark: typeof getBenchmarkEngine extends never ? never : ((...args: Parameters<ReturnType<typeof getBenchmarkEngine>["runBenchmark"]>) => ReturnType<ReturnType<typeof getBenchmarkEngine>["runBenchmark"]>) =
  (...args) => getBenchmarkEngine().runBenchmark(...args);

export const runProviderBenchmark = (model: ModelRef, categories?: BenchmarkCategory[]) =>
  getBenchmarkEngine().runProviderBenchmark(model, categories);

export const compareProviders = (models: ModelRef[], category?: BenchmarkCategory) =>
  getBenchmarkEngine().compareProviders(models, category);

export const generateLeaderboard = () => getBenchmarkEngine().generateLeaderboard();
export const recommendProvider = (c: BenchmarkCategory) => getBenchmarkEngine().recommendProvider(c);
export const getBestModel = (c: BenchmarkCategory) => getBenchmarkEngine().getBestModel(c);
export const getBenchmarkHistory = () => getBenchmarkEngine().getBenchmarkHistory();

export const benchmarkOCR = (models: ModelRef[]) =>
  getBenchmarkEngine().runBenchmark({ models, categories: ["ocr"] });
export const benchmarkTutoring = (models: ModelRef[]) =>
  getBenchmarkEngine().runBenchmark({ models, categories: ["educational"] });
export const benchmarkMockGeneration = (models: ModelRef[]) =>
  getBenchmarkEngine().runBenchmark({ models, categories: ["mock-generation"] });
export const benchmarkReasoning = (models: ModelRef[]) =>
  getBenchmarkEngine().runBenchmark({ models, categories: ["reasoning"] });
export const benchmarkCoding = (models: ModelRef[]) =>
  getBenchmarkEngine().runBenchmark({ models, categories: ["coding"] });
export const benchmarkNotes = (models: ModelRef[]) =>
  getBenchmarkEngine().runBenchmark({ models, categories: ["notes"] });

export const exportBenchmark = (format: ExportFormat = "json") =>
  exportResults(getBenchmarkEngine().getBenchmarkHistory(), format);

export const exportLeaderboardReport = (format: ExportFormat = "markdown") =>
  exportLeaderboard(getBenchmarkEngine().generateLeaderboard().overall, format);
