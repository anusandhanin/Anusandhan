/**
 * Raman Intelligence — specific, evidence-grounded recommendations.
 * Every insight names the concept and cites the signal.
 */
import type { LearningHubData } from "@/lib/learning-engine.functions";

export type IntelKind =
  | "stale_revision"
  | "confidence_gap"
  | "type_shift"
  | "improvement";

export interface RamanIntel {
  id: string;
  kind: IntelKind;
  headline: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  tone: "warning" | "info" | "positive" | "insight";
}

const DAY = 86_400_000;

function daysSince(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / DAY));
}

export function computeRamanIntel(data: LearningHubData): RamanIntel[] {
  const out: RamanIntel[] = [];

  // Latest interaction per topic
  const lastByTopic = new Map<string, { subject: string | null; topic: string; iso: string }>();
  for (const r of data.recent) {
    if (!r.topic) continue;
    const key = `${r.subject ?? ""}|${r.topic}`;
    const cur = lastByTopic.get(key);
    if (!cur || r.occurred_at > cur.iso) {
      lastByTopic.set(key, { subject: r.subject, topic: r.topic, iso: r.occurred_at });
    }
  }

  // 1. Stale revision — longest untouched touched-topic
  const stale = [...lastByTopic.values()]
    .map((t) => ({ ...t, days: daysSince(t.iso) }))
    .filter((t) => t.days >= 5)
    .sort((a, b) => b.days - a.days)[0];
  if (stale) {
    out.push({
      id: "stale-revision",
      kind: "stale_revision",
      tone: "warning",
      headline: `You haven't revised ${stale.topic} for ${stale.days} days.`,
      body: `Retention on this concept is likely dropping. A 6-minute flashcard pass restores it.`,
      ctaLabel: "Review now",
      ctaHref: `/flashcards?topic=${encodeURIComponent(stale.topic)}`,
    });
  }

  // 2. Confidence gap — high confidence, low accuracy
  const c = data.confidence;
  const hcTotal = c.hc_correct + c.hc_wrong;
  const hcAcc = hcTotal ? c.hc_correct / hcTotal : 1;
  if (hcTotal >= 6 && hcAcc < 0.6) {
    const drop = Math.round((1 - hcAcc) * 100);
    out.push({
      id: "confidence-gap",
      kind: "confidence_gap",
      tone: "info",
      headline: "Your confidence is high but accuracy dropped.",
      body: `On ${hcTotal} confident answers you got ${drop}% wrong. A focused quiz will surface the false anchors.`,
      ctaLabel: "Take a diagnostic quiz",
      ctaHref: "/quizzes",
    });
  }

  // 3. Type shift — strong subject vs weak subject
  const strong = data.strong_topics[0];
  const weak = data.weak_topics[0];
  if (strong && weak && strong.topic && weak.topic && strong.topic !== weak.topic) {
    out.push({
      id: "type-shift",
      kind: "type_shift",
      tone: "insight",
      headline: `You master ${strong.topic}.`,
      body: `Now channel it into ${weak.topic} — your weakest area with ${weak.mistakes} recent misses.`,
      ctaLabel: `Practice ${weak.topic}`,
      ctaHref: `/quizzes?topic=${encodeURIComponent(weak.topic)}`,
    });
  }

  // 4. Improvement — accuracy trend
  const attempted = data.overview.questions_attempted;
  const accuracy = attempted ? Math.round((data.overview.correct / attempted) * 100) : 0;
  if (attempted >= 30 && accuracy >= 60) {
    out.push({
      id: "improvement",
      kind: "improvement",
      tone: "positive",
      headline: `Your retention is trending up · ${accuracy}% accuracy across ${attempted} questions.`,
      body: `You're in the zone. Keep the streak going — one focused mock will confirm the gain.`,
      ctaLabel: "Take a short mock",
      ctaHref: "/ai/mock-tests",
    });
  }

  return out;
}
