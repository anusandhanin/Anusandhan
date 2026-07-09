import { ProviderUnavailableError } from "./errors";
import type { KnowledgeGraphProvider } from "./provider";

/**
 * Provider registry. Concrete providers self-register on import so
 * consumers can switch backends without touching business logic.
 */
class ProviderRegistry {
  private providers = new Map<string, KnowledgeGraphProvider>();
  private defaultName: string | null = null;

  registerProvider(provider: KnowledgeGraphProvider, options?: { asDefault?: boolean }): void {
    this.providers.set(provider.name, provider);
    if (options?.asDefault || this.defaultName === null) {
      this.defaultName = provider.name;
    }
  }

  unregisterProvider(name: string): void {
    this.providers.delete(name);
    if (this.defaultName === name) {
      this.defaultName = this.providers.keys().next().value ?? null;
    }
  }

  getProvider(name?: string): KnowledgeGraphProvider {
    const key = name ?? this.defaultName;
    if (!key) throw new ProviderUnavailableError("registry", "No providers registered");
    const p = this.providers.get(key);
    if (!p) throw new ProviderUnavailableError(key, "Provider not registered");
    return p;
  }

  listProviders(): KnowledgeGraphProvider[] {
    return Array.from(this.providers.values());
  }

  defaultProvider(): KnowledgeGraphProvider {
    return this.getProvider();
  }

  switchProvider(name: string): void {
    if (!this.providers.has(name)) throw new ProviderUnavailableError(name, "Cannot switch to unknown provider");
    this.defaultName = name;
  }
}

export const knowledgeGraphRegistry = new ProviderRegistry();
