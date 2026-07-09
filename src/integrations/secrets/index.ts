/**
 * Secrets integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface SecretsProvider {
  id: string;
  get(name: string): Promise<string | null>;
  set(name: string, value: string): Promise<void>;
  list(): Promise<string[]>;
}

export const secretsNotImplemented = () => {
  throw new Error("Secrets integration not implemented yet");
};
