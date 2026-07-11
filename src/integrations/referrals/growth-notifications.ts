/**
 * Growth → Notification mapping (P23.1 Priority 6).
 *
 * Pure module. Maps referral / community / ambassador / campaign / reward
 * transitions into `NotifyInput` shapes for the existing notification
 * center. Every input includes a deterministic `groupKey` so the same
 * event never fans out twice through `notify()`.
 */

import type { NotifyInput } from "@/integrations/notifications/center";
import type {
  NotificationCategory,
  NotificationPriority,
} from "@/integrations/notifications/types";

export type GrowthNotificationKind =
  | "friend_joined"
  | "friend_qualified"
  | "reward_unlocked"
  | "ambassador_promoted"
  | "community_milestone"
  | "leaderboard_movement"
  | "season_update"
  | "season_ending"
  | "premium_awarded"
  | "achievement_unlocked";

export interface GrowthNotificationInput {
  kind: GrowthNotificationKind;
  userId: string;
  /** Stable identifier of the underlying entity (invite id, level key,
   *  campaign id, community slug…). Included in the group key so
   *  distinct entities never collide. */
  entityId: string;
  title: string;
  body: string;
  url?: string;
  data?: Record<string, unknown>;
}

const CATEGORY_BY_KIND: Record<GrowthNotificationKind, NotificationCategory> = {
  friend_joined: "referral_friend_joined",
  friend_qualified: "referral_friend_qualified",
  reward_unlocked: "referral_reward_unlocked",
  ambassador_promoted: "ambassador_promoted",
  community_milestone: "community_milestone",
  leaderboard_movement: "leaderboard_movement",
  season_update: "season_update",
  season_ending: "season_ending",
  premium_awarded: "subscription",
  achievement_unlocked: "achievement_unlocked",
};

const PRIORITY_BY_KIND: Record<GrowthNotificationKind, NotificationPriority> = {
  friend_joined: "normal",
  friend_qualified: "normal",
  reward_unlocked: "high",
  ambassador_promoted: "high",
  community_milestone: "normal",
  leaderboard_movement: "low",
  season_update: "normal",
  season_ending: "high",
  premium_awarded: "high",
  achievement_unlocked: "normal",
};

export function toNotifyInput(input: GrowthNotificationInput): NotifyInput {
  const category = CATEGORY_BY_KIND[input.kind];
  const priority = PRIORITY_BY_KIND[input.kind];
  const groupKey = `growth:${input.kind}:${input.entityId}`;
  return {
    userId: input.userId,
    category,
    priority,
    title: input.title,
    body: input.body,
    url: input.url ?? defaultUrlFor(input.kind),
    data: { ...input.data, growthKind: input.kind, entityId: input.entityId },
    groupKey,
    channels: ["in_app", "web_push"],
  };
}

function defaultUrlFor(kind: GrowthNotificationKind): string {
  switch (kind) {
    case "community_milestone":
    case "leaderboard_movement":
      return "/community";
    case "season_update":
    case "season_ending":
      return "/community/leaderboards";
    case "achievement_unlocked":
      return "/achievements";
    case "premium_awarded":
      return "/settings";
    default:
      return "/referrals";
  }
}

/** In-process dedupe helper — callers can pass a shared Set to guarantee
 *  a given (kind, entityId) pair fires at most once per batch. */
export function dedupeGrowthInputs(
  inputs: GrowthNotificationInput[],
  seen: Set<string> = new Set(),
): GrowthNotificationInput[] {
  const out: GrowthNotificationInput[] = [];
  for (const i of inputs) {
    const key = `${i.kind}:${i.entityId}:${i.userId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(i);
  }
  return out;
}
