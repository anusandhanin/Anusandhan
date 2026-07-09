/**
 * Structured JSON logger (Prompt 21.2).
 *
 * The only sanctioned entry point for application logs. Every entry is a
 * single JSON object emitted through `console.log`/`console.error` — the
 * Cloudflare Workers log pipeline captures them and downstream tooling can
 * parse without regex heroics.
 *
 * Sensitive payloads are masked via `serializeForLog`. The active request
 * context (requestId / correlationId / userId / route) is auto-attached.
 */

import { getCurrentRequestContext } from "./request";
import { serializeForLog } from "./serializer";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  requestId?: string;
  correlationId?: string;
  route?: string;
  method?: string;
  userId?: string;
  sessionId?: string;
  durationMs?: number;
  provider?: string;
  model?: string;
  latencyMs?: number;
  cacheHit?: boolean;
  retryCount?: number;
  errorCode?: string;
  context?: Record<string, unknown>;
}

export interface LoggerOptions {
  level?: LogLevel;
  environment?: "development" | "preview" | "production";
  bindings?: Record<string, unknown>;
}

const LEVEL_WEIGHT: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

function detectEnvironment(): "development" | "preview" | "production" {
  const env = (process.env.NODE_ENV ?? "").toLowerCase();
  if (env === "production") return "production";
  if (env === "preview" || process.env.DEPLOY_ENV === "preview") return "preview";
  return "development";
}

function defaultLevel(environment: "development" | "preview" | "production"): LogLevel {
  return environment === "production" ? "info" : "debug";
}

export interface Logger {
  debug(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
  log(level: LogLevel, message: string, context?: Record<string, unknown>): void;
  child(bindings: Record<string, unknown>): Logger;
}

export function createLogger(options: LoggerOptions = {}): Logger {
  const environment = options.environment ?? detectEnvironment();
  const threshold = LEVEL_WEIGHT[options.level ?? defaultLevel(environment)];
  const bindings = options.bindings ?? {};

  const emit = (level: LogLevel, message: string, context?: Record<string, unknown>): void => {
    if (LEVEL_WEIGHT[level] < threshold) return;

    const ctx = getCurrentRequestContext();
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      requestId: ctx?.requestId,
      correlationId: ctx?.correlationId,
      route: ctx?.route,
      method: ctx?.method,
      userId: ctx?.userId,
      sessionId: ctx?.sessionId,
      ...bindings,
      ...context,
    };

    const serialized = serializeForLog(entry) as Record<string, unknown>;
    const line = JSON.stringify(serialized);
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  };

  return {
    debug: (m, c) => emit("debug", m, c),
    info: (m, c) => emit("info", m, c),
    warn: (m, c) => emit("warn", m, c),
    error: (m, c) => emit("error", m, c),
    log: emit,
    child(extra) {
      return createLogger({ ...options, environment, bindings: { ...bindings, ...extra } });
    },
  };
}

/** Shared singleton — prefer `logger.child({ scope: "..." })` per module. */
export const logger: Logger = createLogger();
