import { describe, expect, test } from "bun:test";
import { buildRamanReferralInsights } from "@/integrations/referrals/raman-adapter";

describe("raman-adapter", () => {
  test("nudges when close to next level", () => {
    const out = buildRamanReferralInsights({
      qualified: 4,
      currentLevel: "campus_ambassador",
      nextLevelKey: "gold_ambassador",
      nextLevelName: "Gold Ambassador",
      nextLevelThreshold: 5,
    });
    expect(out[0].kind).toBe("next_level");
    expect(out[0].message).toContain("one referral");
  });

  test("silent when far from next level", () => {
    const out = buildRamanReferralInsights({
      qualified: 1,
      currentLevel: "explorer",
      nextLevelThreshold: 10,
      nextLevelName: "Gold",
    });
    expect(out.length).toBe(0);
  });

  test("emits community climb only for positive delta", () => {
    const up = buildRamanReferralInsights({
      qualified: 0,
      currentLevel: null,
      communityRankDelta: 3,
    });
    const down = buildRamanReferralInsights({
      qualified: 0,
      currentLevel: null,
      communityRankDelta: -2,
    });
    expect(up.some((x) => x.kind === "community_climb")).toBe(true);
    expect(down.some((x) => x.kind === "community_climb")).toBe(false);
  });
});
