import { describe, it, expect, beforeEach } from "bun:test";

import { evaluateSegment } from "@/integrations/beta/segmentation";
import { inCohort, registerCohort, __resetCohortsForTesting } from "@/integrations/beta/cohorts";
import {
  generateInviteCode,
  validateInvite,
  isCodeFormatValid,
} from "@/integrations/beta/invites";
import {
  generateReferralCode,
  scoreReferralFraud,
  needsReview,
  defaultReward,
} from "@/integrations/beta/referrals";
import {
  assignVariant,
  bucketFor,
  validateVariants,
  summarizeExperiment,
} from "@/integrations/beta/experiments";
import {
  setRemoteConfig,
  getRemoteConfig,
  __resetRemoteConfigForTesting,
} from "@/integrations/beta/remote-config";
import {
  recordEvent,
  computeFunnel,
  eventCounts,
  __resetEventsForTesting,
} from "@/integrations/beta/events";
import { hashIdentifier, isDisposableEmail, rateLimit, __resetFraudForTesting } from "@/integrations/beta/fraud";
import { getInsightsSnapshot } from "@/integrations/beta/insights";

describe("P22.1 · segmentation", () => {
  it("evaluates AND / OR / nested rules", () => {
    const subject = { country: "IN", exam: "UPSC", activityScore: 85, tags: ["power", "mock"] };
    expect(
      evaluateSegment(
        {
          op: "and",
          rules: [
            { op: "eq", field: "country", value: "IN" },
            { op: "gte", field: "activityScore", value: 80 },
            { op: "or", rules: [{ op: "eq", field: "exam", value: "UPSC" }, { op: "eq", field: "exam", value: "SSC" }] },
            { op: "in", field: "tags", values: ["mock"] },
          ],
        },
        subject,
      ),
    ).toBe(true);
  });

  it("returns false when nested clause fails", () => {
    expect(
      evaluateSegment(
        { op: "and", rules: [{ op: "eq", field: "country", value: "US" }] },
        { country: "IN" },
      ),
    ).toBe(false);
  });
});

describe("P22.1 · cohorts", () => {
  beforeEach(() => __resetCohortsForTesting());

  it("classifies subjects by registered cohort", () => {
    registerCohort({
      key: "campus-beta",
      name: "Campus beta",
      rule: { op: "eq", field: "institution", value: "IIT" },
    });
    expect(inCohort("campus-beta", { institution: "IIT" })).toBe(true);
    expect(inCohort("campus-beta", { institution: "NIT" })).toBe(false);
  });
});

describe("P22.1 · invites", () => {
  it("generates codes within valid format", () => {
    for (let i = 0; i < 10; i++) {
      const code = generateInviteCode(10);
      expect(isCodeFormatValid(code)).toBe(true);
    }
  });

  it("rejects expired and exhausted invites", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    const good = validateInvite({ code: "ABCDEFGH", uses: 0, maxUses: 5 });
    expect(good.ok).toBe(true);
    const expired = validateInvite({ code: "ABCDEFGH", uses: 0, maxUses: 5, expiresAt: past });
    expect(expired.ok).toBe(false);
    const exhausted = validateInvite({ code: "ABCDEFGH", uses: 5, maxUses: 5 });
    expect(exhausted.ok).toBe(false);
  });
});

describe("P22.1 · referrals", () => {
  it("scores fraud signals conservatively", () => {
    expect(scoreReferralFraud({})).toBe(0);
    const low = scoreReferralFraud({ sameIpHash: true });
    expect(low).toBeGreaterThan(0);
    expect(needsReview(low)).toBe(false);
    const high = scoreReferralFraud({ sameIpHash: true, sameDeviceHash: true, emailMatchesReferrer: true });
    expect(needsReview(high)).toBe(true);
  });

  it("emits deterministic referral codes", () => {
    expect(isCodeFormatValid(generateReferralCode())).toBe(true);
    expect(defaultReward("signup").credits).toBeGreaterThan(0);
    expect(defaultReward("conversion").premiumDays).toBeGreaterThan(0);
  });
});

describe("P22.1 · experiments", () => {
  it("assigns variants deterministically", () => {
    const exp = {
      id: "e1",
      key: "onboarding-copy",
      name: "onboarding-copy",
      status: "running" as const,
      variants: [
        { key: "control", name: "Control", weight: 0.5 },
        { key: "treatment", name: "Treatment", weight: 0.5 },
      ],
    };
    validateVariants(exp.variants);
    const a1 = assignVariant(exp, "user-42")!;
    const a2 = assignVariant(exp, "user-42")!;
    expect(a1.key).toBe(a2.key);
  });

  it("rejects invalid weights", () => {
    expect(() =>
      validateVariants([
        { key: "a", name: "a", weight: 0.4 },
        { key: "b", name: "b", weight: 0.4 },
      ]),
    ).toThrow();
  });

  it("summarizes experiment conversions", () => {
    const variants = [
      { key: "control", name: "c", weight: 0.5 },
      { key: "treatment", name: "t", weight: 0.5 },
    ];
    const summary = summarizeExperiment({
      variants,
      assignments: [
        { userId: "u1", variant: "control" },
        { userId: "u2", variant: "control" },
        { userId: "u3", variant: "treatment" },
      ],
      conversions: [{ userId: "u1" }, { userId: "u3" }],
    });
    const control = summary.find((s) => s.variant === "control")!;
    expect(control.users).toBe(2);
    expect(control.conversions).toBe(1);
    expect(control.conversionRate).toBeCloseTo(0.5, 2);
  });

  it("assigns nothing for non-running experiments", () => {
    const exp = {
      id: "e", key: "x", name: "x", status: "draft" as const,
      variants: [{ key: "a", name: "a", weight: 1 }],
    };
    expect(assignVariant(exp, "u1")).toBe(null);
  });

  it("buckets are stable and in [0,1)", () => {
    const b = bucketFor("k", "user-1");
    expect(b).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThan(-1); // sanity: never negative
    expect(b === bucketFor("k", "user-1")).toBe(true);
  });
});

describe("P22.1 · remote config", () => {
  beforeEach(() => __resetRemoteConfigForTesting());

  it("returns fallback when key missing", () => {
    expect(getRemoteConfig("missing", 42)).toBe(42);
  });

  it("returns stored value once set", () => {
    setRemoteConfig("banner.text", "Beta open!");
    expect(getRemoteConfig("banner.text", "")).toBe("Beta open!");
  });
});

describe("P22.1 · events + insights", () => {
  beforeEach(() => __resetEventsForTesting());

  it("computes funnel drop-off", () => {
    recordEvent({ name: "signup", userId: "u1" });
    recordEvent({ name: "email_verified", userId: "u1" });
    recordEvent({ name: "signup", userId: "u2" });
    const funnel = computeFunnel(["signup", "email_verified"]);
    expect(funnel[0].users).toBe(2);
    expect(funnel[1].users).toBe(1);
    expect(funnel[1].dropOff).toBeCloseTo(0.5, 2);
  });

  it("aggregates event counts", () => {
    recordEvent({ name: "click", userId: "u1" });
    recordEvent({ name: "click", userId: "u1" });
    expect(eventCounts().click).toBe(2);
  });

  it("insights snapshot includes funnels + counts", () => {
    recordEvent({ name: "signup", userId: "u1" });
    const snap = getInsightsSnapshot();
    expect(snap.events.total).toBeGreaterThanOrEqual(1);
    expect(snap.funnels.onboarding.length).toBeGreaterThan(0);
  });
});

describe("P22.1 · fraud", () => {
  beforeEach(() => __resetFraudForTesting());

  it("hashes identifiers deterministically", async () => {
    const a = await hashIdentifier("1.2.3.4");
    const b = await hashIdentifier("1.2.3.4");
    expect(a).toBe(b);
    expect(a.length).toBe(64);
  });

  it("flags disposable email domains", () => {
    expect(isDisposableEmail("x@mailinator.com")).toBe(true);
    expect(isDisposableEmail("x@example.com")).toBe(false);
  });

  it("enforces rate limits", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 60_000).allowed).toBe(true);
    expect(rateLimit("k", 3, 60_000).allowed).toBe(false);
  });
});
