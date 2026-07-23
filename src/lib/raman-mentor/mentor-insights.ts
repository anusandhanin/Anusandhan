// Raman Mentor — Long-term pattern detection.
//
// Surfaces observations like "you've improved in Physics" or "you keep
// postponing Organic Chemistry". Everything is derived from the
// knowledge profile — no extra storage.

import { loadProfile } from "./knowledge-profile";
import type { SubjectStat } from "./knowledge-profile";

export type MentorInsight = {
  id: string;
  tone: "positive" | "neutral" | "concern";
  headline: string;
  detail: string;
  subject?: string;
  concept?: string;
  priority: number; // 0..1
};

const DAY = 24 * 60 * 60 * 1000;

function accuracyOf(s: SubjectStat): number {
  return s.attempts > 0 ? s.correct / s.attempts : 0;
}

export function detectInsights(): MentorInsight[] {
  const p = loadProfile();
  const now = Date.now();
  const out: MentorInsight[] = [];
  const subjects = Object.values(p.subjects);

  // Consistency wins
  for (const s of subjects) {
    if (s.streak >= 5) {
      out.push({
        id: `streak-${s.subject}`, tone: "positive",
        headline: `You revise ${s.subject} consistently.`,
        detail: `${s.streak}-day streak — keep it going.`,
        subject: s.subject, priority: 0.7,
      });
    }
  }

  // Postponement patterns
  for (const s of subjects) {
    if (s.postponedCount >= 3) {
      out.push({
        id: `postpone-${s.subject}`, tone: "concern",
        headline: `You keep postponing ${s.subject}.`,
        detail: `Postponed ${s.postponedCount} times. Try a 20-minute anchor session.`,
        subject: s.subject, priority: 0.85,
      });
    }
    if (s.lastStudiedAt && now - s.lastStudiedAt > 7 * DAY) {
      out.push({
        id: `stale-${s.subject}`, tone: "concern",
        headline: `${s.subject} is going stale.`,
        detail: `Last touched ${Math.round((now - s.lastStudiedAt) / DAY)} days ago.`,
        subject: s.subject, priority: 0.8,
      });
    }
  }

  // Accuracy improvements — compare to global average
  const avg = subjects.length ? subjects.reduce((a, s) => a + accuracyOf(s), 0) / subjects.length : 0;
  for (const s of subjects) {
    const acc = accuracyOf(s);
    if (s.attempts >= 10 && acc > avg + 0.1) {
      out.push({
        id: `strong-${s.subject}`, tone: "positive",
        headline: `You've improved in ${s.subject}.`,
        detail: `Accuracy ${(acc * 100).toFixed(0)}% — clearly above your baseline.`,
        subject: s.subject, priority: 0.6,
      });
    } else if (s.attempts >= 10 && acc < avg - 0.15) {
      out.push({
        id: `weak-${s.subject}`, tone: "concern",
        headline: `${s.subject} keeps tripping you.`,
        detail: `Accuracy ${(acc * 100).toFixed(0)}% — worth a fundamentals pass.`,
        subject: s.subject, priority: 0.9,
      });
    }
  }

  // Concept-level recurring struggle
  const strugglers = Object.values(p.concepts)
    .filter((c) => c.attempts >= 3 && c.mastery < 0.4)
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, 3);
  for (const c of strugglers) {
    out.push({
      id: `struggle-${c.id}`, tone: "concern",
      headline: `You always struggle with ${c.title}.`,
      detail: `${c.attempts} attempts, ${(c.mastery * 100).toFixed(0)}% mastery. Let's rebuild from basics.`,
      subject: c.subject, concept: c.title, priority: 0.95,
    });
  }

  return out.sort((a, b) => b.priority - a.priority);
}

/** Prose fragment usable inside a system prompt or greeting. */
export function insightsNarrative(limit = 3): string {
  const items = detectInsights().slice(0, limit);
  if (!items.length) return "";
  return items.map((i) => `• ${i.headline} ${i.detail}`).join("\n");
}
