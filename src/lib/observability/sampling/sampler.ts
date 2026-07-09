export type SamplingStrategy = "always" | "never" | "ratio" | "adaptive";

export interface SamplerConfig {
  strategy: SamplingStrategy;
  ratio?: number; // 0..1 for "ratio"
  errorAlwaysSample?: boolean;
}

export class Sampler {
  constructor(private config: SamplerConfig = { strategy: "always" }) {}

  shouldSample(ctx: { isError?: boolean } = {}): boolean {
    if (ctx.isError && this.config.errorAlwaysSample !== false) return true;
    switch (this.config.strategy) {
      case "always":
        return true;
      case "never":
        return false;
      case "ratio":
        return Math.random() < (this.config.ratio ?? 0.1);
      case "adaptive":
        // simple placeholder: higher sampling under low volume; caller may swap.
        return Math.random() < (this.config.ratio ?? 0.25);
    }
  }

  update(cfg: Partial<SamplerConfig>) {
    this.config = { ...this.config, ...cfg };
  }
}
