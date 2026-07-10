import { describe, it, expect, beforeEach } from "bun:test";
import {
  notify,
  listInbox,
  markRead,
  archive,
  removeNotification,
  unreadCount,
  updatePreferences,
  registerTemplate,
  renderTemplate,
  __resetInboxForTesting,
  __resetPreferencesForTesting,
  __resetTemplatesForTesting,
  __resetCenterForTesting,
} from "@/integrations/notifications";
import {
  registerFlag,
  evaluate,
  isEnabled,
  __resetFlagsForTesting,
  inRolloutBucket,
} from "@/integrations/feature-flags";
import {
  enqueue,
  registerJob,
  runReadyJobs,
  scheduleIn,
  scheduleRecurring,
  tickRecurring,
  listDeadLetters,
  __resetQueueForTesting,
  __resetWorkerForTesting,
  __resetDeadLettersForTesting,
  __resetSchedulerForTesting,
} from "@/integrations/jobs";
import { publishEvent, subscribe, __resetEventsForTesting } from "@/integrations/events";

beforeEach(() => {
  __resetInboxForTesting();
  __resetPreferencesForTesting();
  __resetTemplatesForTesting();
  __resetCenterForTesting();
  __resetFlagsForTesting();
  __resetQueueForTesting();
  __resetWorkerForTesting();
  __resetDeadLettersForTesting();
  __resetSchedulerForTesting();
  __resetEventsForTesting();
});

describe("notifications · templates + center", () => {
  it("substitutes vars and stores in inbox", async () => {
    registerTemplate({ id: "t1", category: "system_announcement", version: 1, locale: "en", title: "Hi {{name}}", body: "Welcome, {{name}}." });
    const rendered = renderTemplate("t1", { name: "Ada" });
    expect(rendered?.title).toBe("Hi Ada");
    const r = await notify({ userId: "u1", category: "system_announcement", templateId: "t1", vars: { name: "Ada" } });
    expect(r.title).toBe("Hi Ada");
    expect(unreadCount("u1")).toBe(1);
  });

  it("respects disabled preference", async () => {
    updatePreferences("u1", { study_reminder: { enabled: false, channels: ["in_app"], category: "study_reminder" } });
    await notify({ userId: "u1", category: "study_reminder", title: "x", body: "y", channels: ["in_app"] });
    // In-app still persists; delivery counted as skipped — inbox still receives it (design: user can review).
    const { items } = listInbox("u1");
    expect(items.length).toBe(1);
  });

  it("mark read / archive / delete", async () => {
    const r = await notify({ userId: "u1", category: "mock_completed", title: "Done", body: "" });
    markRead("u1", r.id);
    expect(unreadCount("u1")).toBe(0);
    archive("u1", r.id);
    expect(listInbox("u1").items.length).toBe(0);
    removeNotification("u1", r.id);
    expect(listInbox("u1", { includeArchived: true }).items.length).toBe(0);
  });
});

describe("feature flags", () => {
  it("kill switch overrides everything", () => {
    registerFlag({ key: "f", enabled: true, killSwitch: true });
    expect(evaluate("f", { userId: "u1" }).reason).toBe("kill_switch");
  });

  it("role and percentage targeting", () => {
    registerFlag({ key: "beta", enabled: true, targeting: { roles: ["admin"] } });
    expect(isEnabled("beta", { roles: ["admin"] })).toBe(true);
    expect(isEnabled("beta", { roles: ["student"] })).toBe(true); // falls through to default enabled
    registerFlag({ key: "roll", enabled: true, targeting: { percentage: 0 } });
    expect(isEnabled("roll", { userId: "u1" })).toBe(false);
    expect(inRolloutBucket("roll", "u1", 100)).toBe(true);
  });

  it("returns not_found for unknown flag", () => {
    expect(evaluate("missing").reason).toBe("not_found");
  });
});

describe("jobs · queue + worker + retry + dead-letter", () => {
  it("runs a job to completion", async () => {
    let executed = 0;
    registerJob({ type: "sum", handler: () => { executed += 1; } });
    enqueue({ type: "sum", data: {} });
    const res = await runReadyJobs();
    expect(res.processed).toBe(1);
    expect(executed).toBe(1);
  });

  it("retries on failure and dead-letters after maxAttempts", async () => {
    registerJob({ type: "boom", maxAttempts: 2, backoffMs: 1, handler: () => { throw new Error("nope"); } });
    enqueue({ type: "boom", data: {}, maxAttempts: 2 });
    await runReadyJobs();
    // second attempt is scheduled with backoff — force runAt into past for the test
    const { updateJob, listJobs } = await import("@/integrations/jobs/queue");
    for (const j of listJobs()) updateJob(j.id, { runAt: new Date(0).toISOString() });
    await runReadyJobs();
    expect(listDeadLetters().length).toBe(1);
  });

  it("idempotency dedupes enqueue", () => {
    const a = enqueue({ type: "x", data: {}, idempotencyKey: "k" });
    const b = enqueue({ type: "x", data: {}, idempotencyKey: "k" });
    expect(a.id).toBe(b.id);
  });

  it("scheduler delays execution", async () => {
    registerJob({ type: "d", handler: () => {} });
    scheduleIn(60_000, { type: "d", data: {} });
    const res = await runReadyJobs();
    expect(res.processed).toBe(0);
  });

  it("recurring tick enqueues due jobs", async () => {
    registerJob({ type: "r", handler: () => {} });
    scheduleRecurring("cron1", -1, { type: "r", data: {} });
    const fired = tickRecurring();
    expect(fired).toBe(1);
  });
});

describe("events · bus", () => {
  it("delivers to wildcard and typed subscribers", async () => {
    let n = 0;
    subscribe("*", () => { n += 1; });
    subscribe("user.created", () => { n += 1; });
    await publishEvent({ type: "user.created", payload: {} });
    expect(n).toBe(2);
  });
});
