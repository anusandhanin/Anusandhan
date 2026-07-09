import type {
  ContractDefinition,
  ContractName,
  DeprecationInfo,
  SemVer,
} from "./types";

export interface DeprecationWarning {
  contract: ContractName;
  version: SemVer;
  path: string;
  info: DeprecationInfo;
  message: string;
}

function format(
  contract: ContractName,
  path: string,
  info: DeprecationInfo,
): string {
  const parts = [
    `${contract}.${path} has been deprecated since ${info.since}`,
  ];
  if (info.removeIn) parts.push(`and will be removed in ${info.removeIn}`);
  if (info.replacement) parts.push(`— use "${info.replacement}" instead`);
  if (info.reason) parts.push(`(${info.reason})`);
  return parts.join(" ");
}

export function collectDeprecations(
  definition: ContractDefinition,
): DeprecationWarning[] {
  const warnings: DeprecationWarning[] = [];
  if (definition.deprecation) {
    warnings.push({
      contract: definition.name,
      version: definition.version,
      path: "<contract>",
      info: definition.deprecation,
      message: format(definition.name, "<contract>", definition.deprecation),
    });
  }
  for (const method of definition.schema.methods) {
    if (method.deprecated) {
      warnings.push({
        contract: definition.name,
        version: definition.version,
        path: method.name,
        info: method.deprecated,
        message: format(definition.name, method.name, method.deprecated),
      });
    }
    for (const param of method.parameters) {
      if (param.deprecated) {
        warnings.push({
          contract: definition.name,
          version: definition.version,
          path: `${method.name}.${param.name}`,
          info: param.deprecated,
          message: format(
            definition.name,
            `${method.name}.${param.name}`,
            param.deprecated,
          ),
        });
      }
    }
  }
  return warnings;
}

const listeners = new Set<(warning: DeprecationWarning) => void>();

export function onDeprecation(
  listener: (warning: DeprecationWarning) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitDeprecation(warning: DeprecationWarning): void {
  for (const listener of listeners) listener(warning);
}
