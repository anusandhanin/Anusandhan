import type { BenchmarkPrompt, ModelRef, ProviderResponse } from "./types";

/** In-memory cache for provider responses keyed by (model, prompt). */
export class BenchmarkCache {
  private store = new Map<string, ProviderResponse>();

  private key(model: ModelRef, prompt: BenchmarkPrompt): string {
    return `${model.provider}::${model.model}::${prompt.id}`;
  }

  get(model: ModelRef, prompt: BenchmarkPrompt): ProviderResponse | undefined {
    return this.store.get(this.key(model, prompt));
  }

  set(model: ModelRef, prompt: BenchmarkPrompt, response: ProviderResponse) {
    this.store.set(this.key(model, prompt), response);
  }

  clear() {
    this.store.clear();
  }
}
