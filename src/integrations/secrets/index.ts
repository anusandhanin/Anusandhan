/**
 * Secrets integration barrel (P21.8).
 *
 * Centralized abstraction for required environment variables. This module
 * only reports whether values are configured and whether they match the
 * expected shape — it never returns or logs the values themselves.
 */
export * from "./types";
export * from "./manager";
export * from "./validation";
export * from "./rotation";

// Back-compat scaffold interface.
export interface SecretsProvider {
  id: string;
  get(name: string): Promise<string | null>;
  set(name: string, value: string): Promise<void>;
  list(): Promise<string[]>;
}

export const secretsNotImplemented = () => {
  throw new Error("Secrets integration not implemented yet");
};
