/**
 * Logging integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export interface Logger {
  log(level: LogLevel, message: string, context?: Record<string, unknown>): void;
  child(context: Record<string, unknown>): Logger;
}

export const loggingNotImplemented = () => {
  throw new Error("Logging integration not implemented yet");
};
