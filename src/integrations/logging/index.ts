/**
 * Logging integration barrel (Prompt 21.2).
 *
 * Public surface for structured logging + error normalization.
 */

export * from "./logger";
export * from "./ai";
export * from "./errors";
export * from "./request";
export { serializeForLog, safeStringify, maskString } from "./serializer";

/** Legacy scaffold export retained so P21.1 callers do not break. */
export const loggingNotImplemented = () => {
  throw new Error("Logging integration not implemented yet");
};
