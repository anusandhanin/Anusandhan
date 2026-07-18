/**
 * Discovery Runtime — the single source of Home / Continue / Recommended
 * / Recent / Revision Due / Quest / Weak Topics / Exam Tasks.
 *
 * Consumers never query routes; they call `discover(ctx)` and render
 * the returned lanes. The runtime asks every registered capability to
 * contribute, then groups by lane and orders by priority.
 */

import { runtime } from "./runtime";
import type { DiscoveryContext, DiscoveryEntry, DiscoveryLane } from "./types";

export type DiscoveryFeed = Record<DiscoveryLane, DiscoveryEntry[]>;

const EMPTY_FEED: DiscoveryFeed = {
  continue: [],
  recommended: [],
  recent: [],
  "revision-due": [],
  quest: [],
  "weak-topics": [],
  "exam-tasks": [],
};

export async function discover(ctx: DiscoveryContext): Promise<DiscoveryFeed> {
  const entries = await runtime.discover(ctx);
  const feed: DiscoveryFeed = { ...EMPTY_FEED, continue: [], recommended: [], recent: [], "revision-due": [], quest: [], "weak-topics": [], "exam-tasks": [] };
  for (const e of entries) {
    (feed[e.lane] ||= []).push(e);
  }
  for (const lane of Object.keys(feed) as DiscoveryLane[]) {
    feed[lane].sort((a, b) => b.priority - a.priority);
  }
  return feed;
}
