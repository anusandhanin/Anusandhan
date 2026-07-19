/**
 * Smart recommendations — replaces random suggestions with signals from
 * exam, weak topics, planner, mocks, reader history, and learning memory.
 * Pure functions so the UI can inject fixtures during tests.
 */

export interface RecommendationSignals {
  exam?: string;
  weakTopics?: string[];
  recentTopics?: string[];
  plannerTopicToday?: string;
  lastMockWeakTopics?: string[];
  readerRecent?: string[];
  learningMemoryDueToday?: string[];
}

export interface Recommendation {
  id: string;
  topic: string;
  visualType: "timeline" | "mind-map" | "comparison" | "flowchart" | "diagram" | "story";
  reason: string;
  score: number;
  source: "planner" | "mock" | "weak-topic" | "reader" | "memory" | "exam-default";
}

const VISUAL_HINT: Record<string, Recommendation["visualType"]> = {
  timeline: "timeline",
  history: "timeline",
  events: "timeline",
  compare: "comparison",
  versus: "comparison",
  vs: "comparison",
  cycle: "flowchart",
  process: "flowchart",
  system: "diagram",
  structure: "mind-map",
  fundamental: "mind-map",
};

function pickVisual(topic: string): Recommendation["visualType"] {
  const lower = topic.toLowerCase();
  for (const key of Object.keys(VISUAL_HINT)) {
    if (lower.includes(key)) return VISUAL_HINT[key];
  }
  return "mind-map";
}

export function recommend(signals: RecommendationSignals, limit = 6): Recommendation[] {
  const out: Recommendation[] = [];
  const seen = new Set<string>();
  const push = (topic: string, source: Recommendation["source"], reason: string, score: number) => {
    const key = topic.toLowerCase();
    if (!topic || seen.has(key)) return;
    seen.add(key);
    out.push({
      id: `${source}:${key}`,
      topic,
      visualType: pickVisual(topic),
      reason,
      source,
      score,
    });
  };

  if (signals.plannerTopicToday) {
    push(signals.plannerTopicToday, "planner", "On your planner today.", 100);
  }
  (signals.lastMockWeakTopics ?? []).forEach((t) =>
    push(t, "mock", "You lost marks here in the last mock.", 92),
  );
  (signals.weakTopics ?? []).forEach((t) =>
    push(t, "weak-topic", "Flagged weak by recent quizzes.", 84),
  );
  (signals.learningMemoryDueToday ?? []).forEach((t) =>
    push(t, "memory", "Due for spaced revision today.", 78),
  );
  (signals.readerRecent ?? []).forEach((t) =>
    push(t, "reader", "You just read this in the Reader.", 70),
  );
  (signals.recentTopics ?? []).forEach((t) =>
    push(t, "reader", "Continues your recent study thread.", 60),
  );

  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}
