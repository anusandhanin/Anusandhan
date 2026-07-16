/**
 * Learning Health Score — additive, deterministic composite of existing
 * intelligence signals. No new schema, no new tables.
 *
 * Sub-scores: Consistency, Retention, Revision, Practice, Mock.
 * Each is clamped 0..100. The overall score is a weighted average.
 */

import type { RamanContextSnapshot } from "@/lib/raman-context";

export type HealthSubscore = { key: string; label: string; value: number; hint: string };
export type LearningHealth = {
  overall: number;
  subs: HealthSubscore[];
  band: "excellent" | "strong" | "steady" | "attention" | "at-risk";
};

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));

export function computeLearningHealth(ctx: RamanContextSnapshot): LearningHealth {
  const si = ctx.si;
  const p = si?.performance;

  const streak = p?.streak?.current ?? 0;
  const consistency = clamp(streak >= 14 ? 100 : (streak / 14) * 100);

  const retention = clamp(
    p?.overall_accuracy != null ? p.overall_accuracy : (si?.mastery?.strong?.length ?? 0) * 6,
  );

  const revisionBacklog = si?.revision?.queue_size ?? 0;
  const revision = clamp(100 - revisionBacklog * 8);

  const practiceMinutes = p?.study_time?.today_minutes ?? 0;
  const practice = clamp((practiceMinutes / 60) * 100);

  const mockAcc = (p as any)?.mock_accuracy ?? p?.exam_readiness ?? null;
  const mock = mockAcc != null ? clamp(mockAcc) : 55;

  const overall = clamp(
    consistency * 0.2 +
    retention * 0.25 +
    revision * 0.2 +
    practice * 0.15 +
    mock * 0.2,
  );

  const band: LearningHealth["band"] =
    overall >= 85 ? "excellent" :
    overall >= 70 ? "strong" :
    overall >= 55 ? "steady" :
    overall >= 40 ? "attention" : "at-risk";

  return {
    overall,
    band,
    subs: [
      { key: "consistency", label: "Consistency", value: consistency, hint: `${streak}-day streak` },
      { key: "retention", label: "Retention", value: retention, hint: `${Math.round(p?.overall_accuracy ?? 0)}% accuracy` },
      { key: "revision", label: "Revision", value: revision, hint: `${revisionBacklog} in queue` },
      { key: "practice", label: "Practice", value: practice, hint: `${practiceMinutes}m today` },
      { key: "mock", label: "Mock", value: mock, hint: mockAcc != null ? `${Math.round(mockAcc)}% ready` : "attempt one" },
    ],
  };
}
