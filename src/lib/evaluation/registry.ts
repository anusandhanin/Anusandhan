import type { EvaluationProvider } from "./provider";
import { ProviderUnavailableError } from "./errors";

class EvaluationRegistry {
  private providers = new Map<string, EvaluationProvider>();
  private defaultName: string | null = null;

  registerProvider(p: EvaluationProvider, options?: { asDefault?: boolean }) {
    this.providers.set(p.name, p);
    if (options?.asDefault || this.defaultName === null) this.defaultName = p.name;
  }
  unregisterProvider(name: string) {
    this.providers.delete(name);
    if (this.defaultName === name) this.defaultName = this.providers.keys().next().value ?? null;
  }
  getProvider(name?: string): EvaluationProvider {
    const key = name ?? this.defaultName;
    if (!key) throw new ProviderUnavailableError("registry", "No providers registered");
    const p = this.providers.get(key);
    if (!p) throw new ProviderUnavailableError(key, "Provider not registered");
    return p;
  }
  listProviders() { return Array.from(this.providers.values()); }
  defaultProvider() { return this.getProvider(); }
  switchProvider(name: string) {
    if (!this.providers.has(name)) throw new ProviderUnavailableError(name, "Cannot switch to unknown provider");
    this.defaultName = name;
  }
}

export const evaluationRegistry = new EvaluationRegistry();
