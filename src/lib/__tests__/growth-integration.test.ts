import { describe, expect, test } from "bun:test";
import {
  MEMORY_TAG,
  analyticsEventsFromInsights,
  filterNewInsights,
  memoryContentFor,
  notificationsFromInsights,
  planRamanReferralUpdate,
} from "@/integrations/referrals/raman-integration";
import {
  dedupeGrowthInputs,
  toNotifyInput,
} from "@/integrations/referrals/growth-notifications";
import { buildRamanReferralInsights } from "@/integrations/referrals/raman-adapter";

const uid = "u-test";

const baseInput = {
  qualified: 4,
  currentLevel: "cadet",
  nextLevelKey: "captain",
  nextLevelName: "Captain",
  nextLevelThreshold: 5,
  friendJustOnboarded: { name: "Asha" },
  premiumUnlocked: true,
  communityRankDelta: 2,
  newAchievement: "First Mile",
};

describe("raman-integration", () => {
  test("builds a memory draft tagged for dedupe", () => {
    const insight = buildRamanReferralInsights(baseInput)[0];
    const draft = memoryContentFor(insight);
    expect(draft.category).toBe("growth");
    expect(draft.content.startsWith(MEMORY_TAG)).toBe(true);
    expect(draft.content).toContain(draft.dedupeToken);
  });

  test("filters insights that already have a memory row", () => {
    const insights = buildRamanReferralInsights(baseInput);
    const existing = [memoryContentFor(insights[0]).content];
    const fresh = filterNewInsights(insights, existing);
    expect(fresh.length).toBe(insights.length - 1);
    expect(fresh.find((i) => i.kind === insights[0].kind && sameMeta(i.meta, insights[0].meta))).toBeUndefined();
  });

  test("maps insights to notifications with stable group keys", () => {
    const insights = buildRamanReferralInsights(baseInput);
    const notifs = notificationsFromInsights(uid, insights);
    expect(notifs.length).toBeGreaterThan(0);
    for (const n of notifs) {
      const notify = toNotifyInput(n);
      expect(notify.groupKey).toContain("growth:");
      expect(notify.userId).toBe(uid);
      expect(notify.channels).toContain("in_app");
    }
  });

  test("dedupes notification inputs across a batch", () => {
    const insights = buildRamanReferralInsights(baseInput);
    const notifs = notificationsFromInsights(uid, insights);
    const doubled = [...notifs, ...notifs];
    const deduped = dedupeGrowthInputs(doubled);
    expect(deduped.length).toBe(notifs.length);
  });

  test("emits one analytics event per mappable insight", () => {
    const insights = buildRamanReferralInsights(baseInput);
    const events = analyticsEventsFromInsights(insights);
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e.name.startsWith("growth.")).toBe(true);
      expect(typeof e.properties.insightKind).toBe("string");
    }
  });

  test("planRamanReferralUpdate is idempotent given prior memory", () => {
    const first = planRamanReferralUpdate(uid, baseInput, []);
    const existing = first.memoryDrafts.map((d) => d.content);
    const second = planRamanReferralUpdate(uid, baseInput, existing);
    expect(second.insights.length).toBe(0);
    expect(second.memoryDrafts.length).toBe(0);
    expect(second.notifications.length).toBe(0);
    expect(second.analytics.length).toBe(0);
  });
});

function sameMeta(
  a: Record<string, string | number> | undefined,
  b: Record<string, string | number> | undefined,
): boolean {
  return JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
}
