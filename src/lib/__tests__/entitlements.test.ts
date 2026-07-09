import { describe, it, expect, beforeEach } from "bun:test";
import {
  checkEntitlement,
  consumeEntitlement,
  requireEntitlement,
  getEntitlements,
  __resetEntitlementsForTesting,
  registerPlanResolver,
} from "@/integrations/entitlements";
import { FREE_PLAN, PRO_PLAN, getPlan, listPlans } from "@/integrations/payments";

describe("payments plan catalog", () => {
  it("registers default plans", () => {
    expect(getPlan("free")?.tier).toBe(0);
    expect(getPlan("pro")?.tier).toBe(10);
    expect(listPlans().length).toBeGreaterThanOrEqual(2);
  });
});

describe("entitlement engine — free defaults", () => {
  beforeEach(() => {
    __resetEntitlementsForTesting();
    registerPlanResolver(async () => ({ planId: "free" }));
  });

  it("returns free plan snapshot", async () => {
    const snap = await getEntitlements("u1");
    expect(snap.planId).toBe(FREE_PLAN.id);
    expect(snap.entitlements["ai.requests_per_day"].limit).toBe(50);
  });

  it("allows boolean gate", async () => {
    const d = await checkEntitlement("u1", { key: "retrieval.hybrid" });
    expect(d.allowed).toBe(true);
  });

  it("denies disabled boolean gate", async () => {
    const d = await checkEntitlement("u1", { key: "raman.pro_models" });
    expect(d.allowed).toBe(false);
    expect(d.reason).toBe("disabled");
  });

  it("consumes quota until exceeded", async () => {
    for (let i = 0; i < 50; i++) {
      const d = await consumeEntitlement("u1", { key: "ai.requests_per_day" });
      expect(d.allowed).toBe(true);
    }
    const overflow = await checkEntitlement("u1", { key: "ai.requests_per_day" });
    expect(overflow.allowed).toBe(false);
    expect(overflow.reason).toBe("quota_exceeded");
  });

  it("requireEntitlement throws on denial", async () => {
    let threw = false;
    try {
      await requireEntitlement("u1", { key: "raman.pro_models" });
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });
});

describe("entitlement engine — pro resolver", () => {
  beforeEach(() => {
    __resetEntitlementsForTesting();
    registerPlanResolver(async () => ({ planId: "pro" }));
  });

  it("upgrades gates on pro", async () => {
    const d = await checkEntitlement("u2", { key: "raman.pro_models" });
    expect(d.allowed).toBe(true);
    const snap = await getEntitlements("u2");
    expect(snap.planId).toBe(PRO_PLAN.id);
  });
});
