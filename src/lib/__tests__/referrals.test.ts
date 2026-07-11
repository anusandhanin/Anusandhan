/**
 * Unit tests for the referral engine (P23).
 * Pure functions only — no DB, no network.
 */

import { describe, expect, it } from "bun:test";
import {
  activeCampaign,
  buildInviteUrl,
  buildQrImageUrl,
  evaluateQualification,
  evaluateReferralFraud,
  extractReferralCode,
  generateReferralCode,
  isReferralCodeValid,
  levelFor,
  nextLevel,
  progressToNext,
  rankRows,
  resolveRewards,
  seasonKey,
  summarizeRewards,
  type AmbassadorLevel,
  type Campaign,
} from "@/integrations/referrals";

const LEVELS: AmbassadorLevel[] = [
  { key: "explorer", name: "Explorer", min_referrals: 0, perks: [], unlockables: [], certificate_eligible: false, early_access: false, sort_order: 0 },
  { key: "campus", name: "Campus", min_referrals: 3, perks: [], unlockables: [], certificate_eligible: false, early_access: false, sort_order: 1 },
  { key: "senior", name: "Senior", min_referrals: 10, perks: [], unlockables: [], certificate_eligible: true, early_access: false, sort_order: 2 },
  { key: "gold", name: "Gold", min_referrals: 25, perks: [], unlockables: [], certificate_eligible: true, early_access: true, sort_order: 3 },
];

describe("codes", () => {
  it("generates valid, unique codes", () => {
    const a = generateReferralCode();
    const b = generateReferralCode();
    expect(a).not.toBe(b);
    expect(isReferralCodeValid(a)).toBe(true);
  });

  it("builds shareable URLs and QR", () => {
    const url = buildInviteUrl({ origin: "https://x.io", code: "ABC12345", channel: "wa" });
    expect(url).toContain("ref=ABC12345");
    expect(url).toContain("via=wa");
    expect(buildQrImageUrl(url)).toContain("qrserver");
  });

  it("extracts codes from URLs", () => {
    expect(extractReferralCode("https://x.io/auth?ref=ABC12345")).toBe("ABC12345");
    expect(extractReferralCode("https://x.io/r/ABC12345")).toBe("ABC12345");
    expect(extractReferralCode("https://x.io/foo")).toBeNull();
  });
});

describe("qualification", () => {
  const okActivity = {
    emailVerified: true,
    onboardingComplete: true,
    examSelected: true,
    studyMinutes: 90,
    quizAttempts: 5,
    isPremium: false,
  };
  it("qualifies when all defaults are met", () => {
    expect(evaluateQualification(okActivity).qualified).toBe(true);
  });
  it("fails and lists missing rules", () => {
    const res = evaluateQualification({ ...okActivity, studyMinutes: 10, quizAttempts: 1 });
    expect(res.qualified).toBe(false);
    expect(res.missing).toContain("study_minutes>=60");
    expect(res.missing).toContain("quiz_attempts>=3");
  });
  it("honors campaign overrides", () => {
    const res = evaluateQualification(okActivity, { min_study_minutes: 300, min_quiz_attempts: 20 });
    expect(res.qualified).toBe(false);
  });
});

describe("fraud engine", () => {
  it("hard-blocks self referrals with explainable reasons", () => {
    const d = evaluateReferralFraud({ self_referral: true });
    expect(d.score).toBe(1);
    expect(d.needs_review).toBe(true);
    expect(d.reasons).toContain("self_referral");
  });
  it("flags loops, code reuse, duplicate claims", () => {
    expect(evaluateReferralFraud({ loop_detected: true }).reasons).toContain("loop_detected");
    expect(evaluateReferralFraud({ code_reuse: true }).reasons).toContain("code_reuse");
    expect(evaluateReferralFraud({ duplicate_claim: true }).reasons).toContain("duplicate_reward_claim");
  });
  it("stays clean on benign signals", () => {
    const d = evaluateReferralFraud({ velocity_last_hour: 1 });
    expect(d.needs_review).toBe(false);
    expect(d.score).toBeLessThan(0.6);
  });
});

describe("ambassador levels", () => {
  it("picks the right level and next level", () => {
    expect(levelFor(0, LEVELS).key).toBe("explorer");
    expect(levelFor(4, LEVELS).key).toBe("campus");
    expect(levelFor(25, LEVELS).key).toBe("gold");
    expect(nextLevel(4, LEVELS)?.key).toBe("senior");
    expect(nextLevel(25, LEVELS)).toBeNull();
  });
  it("computes percent progress toward next level", () => {
    const p = progressToNext(6, LEVELS);
    expect(p.current.key).toBe("campus");
    expect(p.next?.key).toBe("senior");
    expect(p.percent).toBeGreaterThan(0);
    expect(p.percent).toBeLessThan(100);
  });
});

describe("reward engine", () => {
  const campaign: Campaign = {
    key: "spring",
    name: "Spring",
    active: true,
    rules: {},
    rewards: { per_qualified: { days: 7, credits: 100, badge: "referrer" } },
  };
  it("returns campaign rewards + level perks", () => {
    const rewards = resolveRewards("qualified", campaign, LEVELS[2]); // senior → cert
    expect(rewards.find((r) => r.type === "premium_days")?.value.days).toBe(7);
    expect(rewards.find((r) => r.type === "certificate")).toBeTruthy();
  });
  it("summarizes total premium days and credits", () => {
    const s = summarizeRewards(resolveRewards("qualified", campaign, LEVELS[0]));
    expect(s.premiumDays).toBe(7);
    expect(s.aiCredits).toBe(100);
  });
});

describe("campaign engine", () => {
  it("prefers scoped campaigns over default", () => {
    const list: Campaign[] = [
      { key: "default", name: "Default", active: true, rules: {}, rewards: {} },
      { key: "spring", name: "Spring", active: true, rules: {}, rewards: {} },
    ];
    expect(activeCampaign(list)?.key).toBe("spring");
  });
  it("skips inactive or out-of-window campaigns", () => {
    const list: Campaign[] = [
      { key: "expired", name: "x", active: true, rules: {}, rewards: {}, ends_at: "2000-01-01T00:00:00Z" },
      { key: "default", name: "Default", active: true, rules: {}, rewards: {} },
    ];
    expect(activeCampaign(list)?.key).toBe("default");
  });
  it("produces stable season keys", () => {
    expect(seasonKey(new Date(Date.UTC(2026, 0, 15)))).toBe("2026-Q1");
    expect(seasonKey(new Date(Date.UTC(2026, 7, 15)))).toBe("2026-Q3");
  });
});

describe("leaderboard", () => {
  it("ranks by qualified count with tie handling", () => {
    const rows = rankRows([
      { user_id: "a", name: "A", avatar_url: null, level: "explorer", qualified_referrals: 5, rank: 0 },
      { user_id: "b", name: "B", avatar_url: null, level: "explorer", qualified_referrals: 5, rank: 0 },
      { user_id: "c", name: "C", avatar_url: null, level: "explorer", qualified_referrals: 2, rank: 0 },
    ]);
    expect(rows[0].rank).toBe(1);
    expect(rows[1].rank).toBe(1);
    expect(rows[2].rank).toBe(3);
  });
});
