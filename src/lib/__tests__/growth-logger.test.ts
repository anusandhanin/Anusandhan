import { describe, it, expect } from "bun:test";
import {
  createGrowthLogger,
  logGrowthEvent,
  newCorrelationId,
} from "@/integrations/observability/growth-logger";

function captureConsole(fn: () => void): string[] {
  const lines: string[] = [];
  const orig = {
    log: console.log,
    warn: console.warn,
    error: console.error,
    debug: console.debug,
  };
  const push = (arg: unknown) => lines.push(String(arg));
  console.log = push;
  console.warn = push;
  console.error = push;
  console.debug = push;
  try {
    fn();
  } finally {
    Object.assign(console, orig);
  }
  return lines;
}

describe("growth-logger", () => {
  it("emits structured JSON with flow, event, correlationId", () => {
    const [line] = captureConsole(() =>
      logGrowthEvent({
        flow: "referral",
        event: "invite.created",
        correlationId: "cid-1",
        data: { code: "ABC" },
      }),
    );
    const parsed = JSON.parse(line);
    expect(parsed.flow).toBe("referral");
    expect(parsed.event).toBe("invite.created");
    expect(parsed.correlationId).toBe("cid-1");
    expect(parsed.data.code).toBe("ABC");
  });

  it("redacts sensitive keys", () => {
    const [line] = captureConsole(() =>
      logGrowthEvent({
        flow: "notification",
        event: "dispatch",
        data: { token: "secret-value", nested: { password: "p" } },
      }),
    );
    const parsed = JSON.parse(line);
    expect(parsed.data.token).toBe("[redacted]");
    expect(parsed.data.nested.password).toBe("[redacted]");
  });

  it("serializes errors safely", () => {
    const [line] = captureConsole(() =>
      logGrowthEvent({
        flow: "cron",
        event: "tick.failed",
        level: "error",
        error: new Error("boom"),
      }),
    );
    const parsed = JSON.parse(line);
    expect(parsed.level).toBe("error");
    expect(parsed.error.message).toBe("boom");
  });

  it("createGrowthLogger reuses a correlation id", () => {
    const logger = createGrowthLogger("campaign", "fixed-cid");
    const lines = captureConsole(() => {
      logger.log("started");
      logger.log("finished");
    });
    const ids = lines.map((l) => JSON.parse(l).correlationId);
    expect(ids).toEqual(["fixed-cid", "fixed-cid"]);
  });

  it("newCorrelationId returns a non-empty string", () => {
    expect(newCorrelationId().length).toBeGreaterThan(0);
  });
});
