/**
 * Emotional Feedback — meaningful message generator (RC1 Experience).
 *
 * Rewards genuine progress, not clicks. Pure helpers that turn a
 * completion payload into a short, honest sentence.
 */

export interface CompletionPayload {
  module: "reader" | "quiz" | "flashcards" | "mock" | "revision" | "raman";
  duration_ms?: number;
  accuracy?: number;               // 0..1
  previous_accuracy?: number;      // 0..1
  faster_than_last?: boolean;
  mastered_concepts?: string[];
  remaining_topics?: number;
}

export interface EmotionalMessage {
  headline: string;
  detail?: string;
  tone: "celebrate" | "acknowledge" | "encourage" | "calm";
}

function pct(n: number) { return `${Math.round(n * 100)}%`; }
function pctDelta(cur?: number, prev?: number) {
  if (typeof cur !== "number" || typeof prev !== "number") return null;
  return Math.round((cur - prev) * 100);
}

export function messageForCompletion(p: CompletionPayload): EmotionalMessage {
  // Mastery beats everything else.
  if (p.mastered_concepts && p.mastered_concepts.length > 0) {
    const n = p.mastered_concepts.length;
    return {
      headline: n === 1 ? `You've mastered ${p.mastered_concepts[0]}.` : `You mastered ${n} concepts.`,
      detail: p.remaining_topics && p.remaining_topics > 0
        ? `Only ${p.remaining_topics} topic${p.remaining_topics === 1 ? "" : "s"} remain in this chapter.`
        : undefined,
      tone: "celebrate",
    };
  }

  const delta = pctDelta(p.accuracy, p.previous_accuracy);
  if (typeof delta === "number" && delta >= 5) {
    return {
      headline: `Your accuracy improved by ${delta}%.`,
      detail: typeof p.accuracy === "number" ? `You're at ${pct(p.accuracy)} now.` : undefined,
      tone: "celebrate",
    };
  }

  if (p.faster_than_last) {
    return {
      headline: "You solved this faster than last time.",
      tone: "acknowledge",
    };
  }

  if (typeof p.accuracy === "number") {
    if (p.accuracy >= 0.9) return { headline: `Confident ${pct(p.accuracy)} — well done.`, tone: "acknowledge" };
    if (p.accuracy >= 0.7) return { headline: `Solid ${pct(p.accuracy)} — you're getting there.`, tone: "encourage" };
    return { headline: `Fair start at ${pct(p.accuracy)}.`, detail: "A short revision session will lift this quickly.", tone: "encourage" };
  }

  switch (p.module) {
    case "reader":     return { headline: "Reading done — noted for you.", tone: "calm" };
    case "revision":   return { headline: "Revision cleared — memory refreshed.", tone: "acknowledge" };
    case "flashcards": return { headline: "Deck complete — a small daily win.", tone: "acknowledge" };
    case "raman":      return { headline: "Conversation saved.", tone: "calm" };
    default:           return { headline: "Session complete.", tone: "calm" };
  }
}
