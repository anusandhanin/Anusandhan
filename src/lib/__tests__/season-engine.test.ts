import { describe, expect, test } from "bun:test";
import { applyMultiplier, resolveActiveSeason } from "@/integrations/referrals/season-engine";
import type { Campaign } from "@/integrations/referrals/types";

const now = new Date("2026-07-15T00:00:00Z");

const base: Campaign = {
  key: "default",
  name: "Default",
  active: true,
  rules: {},
  rewards: {},
};

describe("season-engine", () => {
  test("no seasonal campaign → not seasonal, multiplier 1", () => {
    const r = resolveActiveSeason([base], now);
    expect(r.isSeasonal).toBe(false);
    expect(r.rewardMultiplier).toBe(1);
    expect(r.seasonKey).toBe("2026-Q3");
  });

  test("active seasonal campaign is preferred over default", () => {
    const summer: Campaign = {
      ...base,
      key: "summer_2026",
      name: "Summer Sprint",
      starts_at: "2026-06-01T00:00:00Z",
      ends_at: "2026-08-01T00:00:00Z",
    };
    // Cast to attach seasonal extras that live on the row
    (summer as unknown as Record<string, unknown>).reward_multiplier = 2;
    (summer as unknown as Record<string, unknown>).season_key = "SUMMER-2026";
    (summer as unknown as Record<string, unknown>).badge_slug = "summer-star";

    const r = resolveActiveSeason([base, summer], now);
    expect(r.isSeasonal).toBe(true);
    expect(r.rewardMultiplier).toBe(2);
    expect(r.seasonKey).toBe("SUMMER-2026");
    expect(r.badgeSlug).toBe("summer-star");
    expect(r.daysRemaining).toBe(17);
  });

  test("applyMultiplier rounds and guards bad input", () => {
    expect(applyMultiplier(10, 1.5)).toBe(15);
    expect(applyMultiplier(10, 0)).toBe(10);
    expect(applyMultiplier(10, NaN)).toBe(10);
  });
});
