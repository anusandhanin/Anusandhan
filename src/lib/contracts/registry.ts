import {
  ContractAlreadyRegisteredError,
  ContractNotFoundError,
  ContractValidationError,
} from "./errors";
import type {
  ContractDefinition,
  ContractName,
  RegistryEntry,
  SemVer,
} from "./types";
import { validateContract } from "./validator";
import { compareVersions, maxVersion } from "./version";

export class ContractRegistry {
  private readonly entries = new Map<ContractName, RegistryEntry>();

  register(definition: ContractDefinition): void {
    const validation = validateContract(definition);
    if (!validation.valid) {
      throw new ContractValidationError(
        `Cannot register ${definition.name}@${definition.version}: ${validation.issues
          .map((i) => `${i.path}: ${i.message}`)
          .join("; ")}`,
      );
    }

    const entry =
      this.entries.get(definition.name) ??
      ({
        name: definition.name,
        versions: new Map<SemVer, ContractDefinition>(),
        latest: definition.version,
      } satisfies RegistryEntry);

    if (entry.versions.has(definition.version)) {
      throw new ContractAlreadyRegisteredError(definition.name, definition.version);
    }
    entry.versions.set(definition.version, definition);
    entry.latest = maxVersion([...entry.versions.keys()]);
    this.entries.set(definition.name, entry);
  }

  getContract(name: ContractName, version?: SemVer): ContractDefinition {
    const entry = this.entries.get(name);
    if (!entry) throw new ContractNotFoundError(name);
    const target = version ?? entry.latest;
    const definition = entry.versions.get(target);
    if (!definition) throw new ContractNotFoundError(name, target);
    return definition;
  }

  has(name: ContractName, version?: SemVer): boolean {
    const entry = this.entries.get(name);
    if (!entry) return false;
    return version ? entry.versions.has(version) : true;
  }

  listContracts(): ContractName[] {
    return [...this.entries.keys()];
  }

  supportedVersions(name: ContractName): SemVer[] {
    const entry = this.entries.get(name);
    if (!entry) throw new ContractNotFoundError(name);
    return [...entry.versions.keys()]
      .filter((v) => {
        const def = entry.versions.get(v)!;
        return def.status !== "removed";
      })
      .sort(compareVersions);
  }

  deprecatedVersions(name: ContractName): SemVer[] {
    const entry = this.entries.get(name);
    if (!entry) throw new ContractNotFoundError(name);
    return [...entry.versions.entries()]
      .filter(([, def]) => def.status === "deprecated" || def.status === "sunset")
      .map(([v]) => v)
      .sort(compareVersions);
  }

  latestVersion(name: ContractName): SemVer {
    const entry = this.entries.get(name);
    if (!entry) throw new ContractNotFoundError(name);
    return entry.latest;
  }

  all(): ContractDefinition[] {
    const out: ContractDefinition[] = [];
    for (const entry of this.entries.values()) {
      for (const def of entry.versions.values()) out.push(def);
    }
    return out;
  }
}

export const contractRegistry = new ContractRegistry();

export function registerContract(definition: ContractDefinition): void {
  contractRegistry.register(definition);
}

export function getContract(name: ContractName, version?: SemVer) {
  return contractRegistry.getContract(name, version);
}

export function listContracts() {
  return contractRegistry.listContracts();
}

export function latestVersion(name: ContractName) {
  return contractRegistry.latestVersion(name);
}

export function supportedVersions(name: ContractName) {
  return contractRegistry.supportedVersions(name);
}

export function deprecatedVersions(name: ContractName) {
  return contractRegistry.deprecatedVersions(name);
}
