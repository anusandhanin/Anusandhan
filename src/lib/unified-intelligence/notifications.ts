/**
 * Smart notifications — deterministic, evidence-based.
 * No timers, no polling; a pure function over signals.
 */
import type { IntelligenceInputs, SmartNotification } from "./types";

const DAY = 1000 * 60 * 60 * 24;

export function buildSmartNotifications(inputs: IntelligenceInputs): SmartNotification[] {
  const now = inputs.ctx.now ?? Date.now();
  const out: SmartNotification[] = [];

  // Stale topics: touched > 8 days ago and mastery still < 80.
  for (const m of inputs.masteries) {
    const recency = m.contributions.find((c) => c.key === "revisionRecencyDays");
    if (!recency) continue;
    // recency.value is 0..1 (1 = fresh). < 0.2 ≈ ~24d stale.
    if (recency.value < 0.35 && m.score < 80) {
      out.push({
        id: `stale:${m.conceptId}`,
        kind: "stale-topic",
        title: `${m.conceptId} needs a refresh`,
        body: "You haven't revisited this in a while — a quick review keeps it warm.",
        href: "/revision",
        priority: 0.7,
        createdAt: new Date(now).toISOString(),
      });
    }
  }

  // Almost-complete signal: mastery 78..92
  const almost = inputs.masteries.filter((m) => m.score >= 78 && m.score < 92).slice(0, 1)[0];
  if (almost) {
    out.push({
      id: `almost:${almost.conceptId}`,
      kind: "almost-complete",
      title: `One push and ${almost.conceptId} is locked in`,
      body: "You're close to full mastery — one focused session should do it.",
      priority: 0.6,
      createdAt: new Date(now).toISOString(),
    });
  }

  // Strong subject celebration
  const strong = inputs.masteries.filter((m) => m.score >= 85).slice(0, 1)[0];
  if (strong) {
    out.push({
      id: `strong:${strong.conceptId}`,
      kind: "strong-subject",
      title: `${strong.conceptId} is your strongest area this week`,
      body: "Momentum is real — keep it warm with a light revision.",
      priority: 0.4,
      createdAt: new Date(now).toISOString(),
    });
  }

  // Streak risk
  if ((inputs.streakDays ?? 0) >= 3 && (inputs.studyMinutesToday ?? 0) === 0 && new Date(now).getHours() >= 19) {
    out.push({
      id: "streak-risk",
      kind: "streak-risk",
      title: `Protect your ${inputs.streakDays}-day streak`,
      body: "A 10-minute revision session keeps your streak alive.",
      priority: 0.8,
      createdAt: new Date(now).toISOString(),
    });
  }

  // Pending mock review
  if (inputs.pendingMockReviewId) {
    out.push({
      id: "mock-review",
      kind: "mock-pending-review",
      title: "Your last mock is waiting for review",
      body: "Turn mistakes into mastery while they're fresh.",
      href: `/mock/${inputs.pendingMockReviewId}/review`,
      priority: 0.9,
      createdAt: new Date(now).toISOString(),
    });
  }

  return out.sort((a, b) => b.priority - a.priority);
}

export function _dayForTests() { return DAY; }
