import type { ContractName, SemVer } from "./types";

export class ContractError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = "ContractError";
  }
}

export class ContractNotFoundError extends ContractError {
  constructor(name: ContractName, version?: SemVer) {
    super(
      version
        ? `Contract "${name}@${version}" is not registered`
        : `Contract "${name}" is not registered`,
      "CONTRACT_NOT_FOUND",
    );
  }
}

export class ContractAlreadyRegisteredError extends ContractError {
  constructor(name: ContractName, version: SemVer) {
    super(
      `Contract "${name}@${version}" is already registered`,
      "CONTRACT_ALREADY_REGISTERED",
    );
  }
}

export class InvalidVersionError extends ContractError {
  constructor(version: string) {
    super(`Invalid semantic version: "${version}"`, "INVALID_VERSION");
  }
}

export class IncompatibleVersionError extends ContractError {
  constructor(name: ContractName, from: SemVer, to: SemVer) {
    super(
      `Contract "${name}" cannot be safely migrated from ${from} to ${to}`,
      "INCOMPATIBLE_VERSION",
    );
  }
}

export class MigrationPathNotFoundError extends ContractError {
  constructor(name: ContractName, from: SemVer, to: SemVer) {
    super(
      `No migration path found for "${name}" from ${from} to ${to}`,
      "MIGRATION_PATH_NOT_FOUND",
    );
  }
}

export class ContractValidationError extends ContractError {
  constructor(message: string) {
    super(message, "CONTRACT_VALIDATION_ERROR");
  }
}
