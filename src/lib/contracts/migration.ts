import { MigrationPathNotFoundError } from "./errors";
import type {
  ContractName,
  MigrationPlan,
  MigrationStep,
  SemVer,
} from "./types";
import { compareVersions } from "./version";

type StepMap = Map<ContractName, MigrationStep[]>;

export class MigrationRegistry {
  private readonly steps: StepMap = new Map();

  register<From, To>(contract: ContractName, step: MigrationStep<From, To>): void {
    const list = this.steps.get(contract) ?? [];
    list.push(step as MigrationStep);
    this.steps.set(contract, list);
  }

  private path(contract: ContractName, from: SemVer, to: SemVer): MigrationStep[] {
    const all = this.steps.get(contract) ?? [];
    const direction = compareVersions(from, to);
    if (direction === 0) return [];

    const forward = direction < 0;
    const visited = new Set<SemVer>();
    const stack: Array<{ current: SemVer; trail: MigrationStep[] }> = [
      { current: from, trail: [] },
    ];

    while (stack.length > 0) {
      const { current, trail } = stack.pop()!;
      if (current === to) return trail;
      if (visited.has(current)) continue;
      visited.add(current);

      for (const step of all) {
        const start = forward ? step.from : step.to;
        const end = forward ? step.to : step.from;
        if (start !== current) continue;
        if (!forward && !step.downgrade) continue;
        stack.push({ current: end, trail: [...trail, step] });
      }
    }
    throw new MigrationPathNotFoundError(contract, from, to);
  }

  preview(contract: ContractName, from: SemVer, to: SemVer): MigrationPlan {
    const steps = this.path(contract, from, to);
    const reversible = steps.every((s) => Boolean(s.downgrade));
    return {
      contract,
      from,
      to,
      reversible,
      steps: steps.map((s) => ({
        from: s.from,
        to: s.to,
        description: s.description,
      })),
    };
  }

  async migrate<T = unknown>(
    contract: ContractName,
    from: SemVer,
    to: SemVer,
    input: T,
  ): Promise<T> {
    const forward = compareVersions(from, to) < 0;
    const steps = this.path(contract, from, to);
    let value: unknown = input;
    for (const step of steps) {
      value = forward
        ? await step.upgrade(value)
        : await step.downgrade!(value);
    }
    return value as T;
  }

  upgrade<T = unknown>(contract: ContractName, from: SemVer, to: SemVer, input: T) {
    if (compareVersions(from, to) >= 0) {
      throw new MigrationPathNotFoundError(contract, from, to);
    }
    return this.migrate(contract, from, to, input);
  }

  downgrade<T = unknown>(contract: ContractName, from: SemVer, to: SemVer, input: T) {
    if (compareVersions(from, to) <= 0) {
      throw new MigrationPathNotFoundError(contract, from, to);
    }
    return this.migrate(contract, from, to, input);
  }

  async rollback<T = unknown>(
    contract: ContractName,
    from: SemVer,
    to: SemVer,
    input: T,
  ): Promise<T> {
    return this.downgrade(contract, from, to, input);
  }
}

export const migrationRegistry = new MigrationRegistry();
