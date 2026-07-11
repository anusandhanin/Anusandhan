import { describe, expect, test } from "bun:test";
import {
  GROWTH_EVENTS,
  emitGrowthEvent,
  registerAnalyticsProvider,
} from "@/integrations/analytics/growth-events";

describe("growth-events", () => {
  test("emits to registered providers with name + payload", () => {
    const seen: Array<{ name: string; props?: Record<string, unknown> }> = [];
    const unreg = registerAnalyticsProvider({
      id: "test",
      track: (e) => seen.push({ name: e.name, props: e.properties }),
      identify: () => {},
    });
    try {
      emitGrowthEvent(GROWTH_EVENTS.COMMUNITY_VIEWED, { slug: "iit-b" });
      expect(seen.length).toBe(1);
      expect(seen[0].name).toBe("growth.community.viewed");
      expect(seen[0].props?.slug).toBe("iit-b");
    } finally {
      unreg();
    }
  });

  test("silently no-ops (does not throw) with no providers", () => {
    expect(() =>
      emitGrowthEvent(GROWTH_EVENTS.LANDING_VIEWED, { code: "abc" }),
    ).not.toThrow();
  });

  test("swallows provider errors", () => {
    const unreg = registerAnalyticsProvider({
      id: "boom",
      track: () => {
        throw new Error("nope");
      },
      identify: () => {},
    });
    try {
      expect(() =>
        emitGrowthEvent(GROWTH_EVENTS.REFERRAL_SHARED, { channel: "whatsapp" }),
      ).not.toThrow();
    } finally {
      unreg();
    }
  });
});
