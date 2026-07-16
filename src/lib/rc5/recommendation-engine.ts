/**
 * RC5 — Unified Recommendation Engine.
 *
 * A single deterministic function that turns a snapshot of the
 * student's state into one prioritized, reasoned, dedup-aware list.
 * Every widget (Home, Classroom, Exam Hub, Raman Dashboard) should
 * call this instead of computing its own suggestions so we never
 * present conflicting advice.
 */

import type {
  Recommendation, RecommendationInputs, Confidence, Evidence,
} from "./types";

const RECENT_COMPLETION_WINDOW_HOURS = 36;

function confidenceFor(score: number): Confidence {
  if (score >= 0.75) return "high";
  if (score >= 0.45) return "moderate";
  return "needs-verification";
}

function evidenceForConcept(title: string, ref?: string): Evidence[] {
  return [{ kind: "personalized-inference", label: `Your history on ${title}`, ref }];
}

function recentlyDone(dedupeKey: string, inputs: RecommendationInputs): boolean {
  const rc = inputs.recentCompletions ?? [];
  const cutoff = Date.now() - RECENT_COMPLETION_WINDOW_HOURS * 3600_000;
  return rc.some((c) => c.dedupeKey === dedupeKey && new Date(c.completedAt).getTime() >= cutoff);
}

export function generateRecommendations(inputs: RecommendationInputs): Recommendation[] {
  const out: Recommendation[] = [];

  // Weak concepts → revise
  for (const w of inputs.weakConcepts ?? []) {
    const stale = w.lastReviewedDaysAgo ?? 0;
    const urgency = Math.min(1, (1 - w.mastery) * 0.7 + Math.min(stale / 20, 1) * 0.3);
    out.push({
      id: `rev_${w.id}`,
      kind: "revise",
      title: `Revise ${w.title}`,
      cta: { label: "Start revision", to: `/revision?concept=${encodeURIComponent(w.id)}` },
      priority: urgency,
      confidence: confidenceFor(urgency),
      reasons: [
        `Mastery is ${Math.round(w.mastery * 100)}%.`,
        stale ? `Not reviewed for ${stale} days.` : "Recently identified as weak.",
      ].filter(Boolean),
      evidence: evidenceForConcept(w.title, w.id),
      dedupeKey: `revise:${w.id}`,
    });
  }

  // Overdue revisions
  for (const r of inputs.overdueRevisions ?? []) {
    const urgency = Math.min(1, 0.5 + r.dueDaysAgo / 14);
    out.push({
      id: `due_${r.id}`,
      kind: "revise",
      title: `Clear overdue revision: ${r.title}`,
      cta: { label: "Review now", to: `/revision/${r.id}` },
      priority: urgency,
      confidence: confidenceFor(urgency),
      reasons: [`Due ${r.dueDaysAgo} day${r.dueDaysAgo === 1 ? "" : "s"} ago.`],
      dedupeKey: `revise:${r.id}`,
    });
  }

  // Mock performance drops → targeted practice
  for (const m of inputs.mockPerformance ?? []) {
    if (m.accuracyDelta < -0.05) {
      const urgency = Math.min(1, Math.abs(m.accuracyDelta) * 2);
      out.push({
        id: `mock_${m.id}`,
        kind: "practice",
        title: `Recovery practice after ${m.title}`,
        cta: { label: "Open review", to: `/mock-tests/${m.id}/review` },
        priority: urgency,
        confidence: confidenceFor(urgency),
        reasons: [
          `Accuracy dropped by ${Math.round(Math.abs(m.accuracyDelta) * 100)} pts.`,
          `Taken ${m.takenDaysAgo} day${m.takenDaysAgo === 1 ? "" : "s"} ago.`,
        ],
        evidence: [{ kind: "personalized-inference", label: m.title, ref: m.id }],
        dedupeKey: `mock:${m.id}`,
      });
    }
  }

  // PYQ trends → focused practice on high-frequency concepts
  for (const p of (inputs.pyqTrends ?? []).slice(0, 3)) {
    if (p.frequency >= 3) {
      const urgency = Math.min(1, 0.4 + p.frequency / 20);
      out.push({
        id: `pyq_${p.concept}`,
        kind: "practice",
        title: `Practice ${p.concept} — frequent in your exam`,
        cta: { label: "Practice PYQs", to: `/pyqs?concept=${encodeURIComponent(p.concept)}` },
        priority: urgency,
        confidence: confidenceFor(urgency),
        reasons: [`Appeared in ${p.frequency} recent papers.`],
        evidence: [{ kind: "knowledge-base", label: `PYQ trends for ${p.concept}` }],
        dedupeKey: `pyq:${p.concept}`,
      });
    }
  }

  // Fatigue / low availability → rest, low priority
  if ((inputs.availableMinutes ?? 60) < 15) {
    out.push({
      id: "rest_now",
      kind: "rest",
      title: "Take a short break",
      priority: 0.15,
      confidence: "moderate",
      reasons: ["Less than 15 minutes free — a quick reset beats a rushed session."],
      dedupeKey: "rest:short",
    });
  }

  // Dedupe + suppression + sort
  const seen = new Set<string>();
  return out
    .filter((r) => !r.dedupeKey || (!seen.has(r.dedupeKey) && !recentlyDone(r.dedupeKey, inputs) && (seen.add(r.dedupeKey), true)))
    .sort((a, b) => b.priority - a.priority);
}

/** Deterministic snapshot fingerprint — makes engine output verifiable. */
export function fingerprintInputs(inputs: RecommendationInputs): string {
  return JSON.stringify(inputs, Object.keys(inputs).sort());
}
