/**
 * Adaptive Learning — pure mastery/retention math.
 *
 * All inputs come from concept_memory rows (or defaults for cold-start
 * concepts). Every value returned is explainable — the caller renders the
 * `reason` string, never the raw formula.
 */

export type MasterySignals = {
  masteryScore: number | null;         // 0..1
  quizAccuracy: number | null;         // 0..1
  flashcardConfidence: number | null;  // 0..1
  revisionCount: number;
  lastStudiedAt: string | null;        // ISO
  ramanInteractions: number;
};

export type RiskBucket = "fresh" | "stable" | "review" | "high" | "critical" | "new";

export type MasteryProfile = {
  mastery: number;             // 0..1 blended
  confidence: number;          // 0..1
  retention: number;           // 0..1 predicted right now
  daysSinceReview: number | null;
  nextReviewInDays: number;    // recommendation
  risk: RiskBucket;
  riskLabel: string;
  reason: string;              // human, one sentence
  trend: "up" | "flat" | "down" | "unknown";
};

const DAY_MS = 86_400_000;

function clamp01(n: number) { return Math.max(0, Math.min(1, n)); }

function daysBetween(iso: string | null): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, (Date.now() - t) / DAY_MS);
}

/** Blend of quiz + flashcard + explicit mastery score. */
function blendedMastery(s: MasterySignals): number {
  const parts: number[] = [];
  if (s.masteryScore != null)         parts.push(s.masteryScore);
  if (s.quizAccuracy != null)         parts.push(s.quizAccuracy);
  if (s.flashcardConfidence != null)  parts.push(s.flashcardConfidence);
  if (!parts.length) return 0;
  const avg = parts.reduce((a, b) => a + b, 0) / parts.length;
  // Small nudge from repeated study — plateaus quickly.
  const rep = Math.min(0.1, s.revisionCount * 0.02);
  return clamp01(avg + rep);
}

/**
 * Retention decays exponentially since last review. Half-life scales with
 * mastery: strong concepts fade slower, fragile ones fade fast.
 */
function predictedRetention(mastery: number, daysSince: number | null): number {
  if (daysSince == null) return 0;
  const halfLife = 3 + 12 * mastery; // 3d cold, ~15d strong
  return clamp01(Math.pow(0.5, daysSince / halfLife));
}

function bucketOf(retention: number, hasData: boolean): { risk: RiskBucket; label: string } {
  if (!hasData)              return { risk: "new",      label: "New" };
  if (retention >= 0.85)     return { risk: "fresh",    label: "Fresh" };
  if (retention >= 0.7)      return { risk: "stable",   label: "Stable" };
  if (retention >= 0.5)      return { risk: "review",   label: "Needs review" };
  if (retention >= 0.3)      return { risk: "high",     label: "High risk" };
  return                       { risk: "critical", label: "Critical" };
}

function reasonFrom(s: MasterySignals, p: {
  mastery: number; retention: number; daysSince: number | null; risk: RiskBucket;
}): string {
  const acc = s.quizAccuracy != null ? Math.round(s.quizAccuracy * 100) : null;
  const fc  = s.flashcardConfidence != null ? Math.round(s.flashcardConfidence * 100) : null;
  const days = p.daysSince != null ? Math.round(p.daysSince) : null;

  if (p.risk === "new") return "You haven't studied this yet — a quick intro will unlock it.";
  if (acc != null && acc < 60) return `Quiz accuracy dropped to ${acc}%.`;
  if (fc  != null && fc  < 50) return `Flashcards feel shaky — confidence at ${fc}%.`;
  if (p.risk === "critical" && days != null) return `Not reviewed for ${days} days — likely forgotten.`;
  if (p.risk === "high"     && days != null) return `Not reviewed for ${days} days — retention is dropping.`;
  if (p.risk === "review"   && days != null) return `Due for a quick review after ${days} days.`;
  if (p.risk === "stable")   return "Holding well — a short revisit will keep it stable.";
  return "Fresh in memory — safe to move on.";
}

function nextReviewInDays(retention: number, mastery: number, risk: RiskBucket): number {
  if (risk === "critical" || risk === "high") return 1;
  if (risk === "review") return 2;
  if (risk === "new") return 0;
  // Fresh / Stable — space by half-life.
  const halfLife = 3 + 12 * mastery;
  return Math.max(1, Math.round(halfLife * 0.7));
}

export function computeMastery(s: MasterySignals, prevRetention?: number): MasteryProfile {
  const mastery = blendedMastery(s);
  const daysSince = daysBetween(s.lastStudiedAt);
  const retention = predictedRetention(mastery, daysSince);
  const hasData =
    s.masteryScore != null || s.quizAccuracy != null ||
    s.flashcardConfidence != null || s.revisionCount > 0;
  const { risk, label } = bucketOf(retention, hasData);
  const reason = reasonFrom(s, { mastery, retention, daysSince, risk });
  // Confidence = mastery moderated by how much data we have.
  const dataDepth = clamp01(s.revisionCount / 6);
  const confidence = clamp01(mastery * (0.55 + 0.45 * dataDepth));
  let trend: MasteryProfile["trend"] = "unknown";
  if (typeof prevRetention === "number" && daysSince != null) {
    const delta = retention - prevRetention;
    trend = delta > 0.03 ? "up" : delta < -0.03 ? "down" : "flat";
  }
  return {
    mastery, confidence, retention, daysSinceReview: daysSince,
    nextReviewInDays: nextReviewInDays(retention, mastery, risk),
    risk, riskLabel: label, reason, trend,
  };
}

/**
 * Priority for Today's Focus ranking.
 * Higher = should study sooner. Combines forgetting risk, low mastery, and
 * concept importance (0..1) if known.
 */
export function priorityScore(p: MasteryProfile, importance = 0.5): number {
  const risk = 1 - p.retention;                    // 0..1 — forgetting pressure
  const gap  = 1 - p.mastery;                      // 0..1 — mastery gap
  const cold = p.risk === "new" ? 0.4 : 0;         // cold-start nudge
  return risk * 0.55 + gap * 0.25 + importance * 0.2 + cold;
}

/** Estimated minutes for a focus item, floored at 5. */
export function estimatedMinutes(p: MasteryProfile, baseline = 15): number {
  const factor =
    p.risk === "critical" ? 1.3 :
    p.risk === "high"     ? 1.15 :
    p.risk === "review"   ? 1.0 :
    p.risk === "new"      ? 0.8 :
    0.6;
  return Math.max(5, Math.round(baseline * factor));
}
