/**
 * Mind Maps V4 — Empty state templates.
 *
 * Concrete, actionable empty states with suggested starter templates
 * and recently-used topics.
 */

export interface EmptyStateTemplate {
  id: string;
  title: string;
  description: string;
  emoji: string;
  starterPrompt: string;
  subject?: string;
}

export const STARTER_TEMPLATES: EmptyStateTemplate[] = [
  {
    id: "concept-tree",
    title: "Concept tree",
    description: "Break a big idea into digestible sub-topics",
    emoji: "🌳",
    starterPrompt: "Build a concept tree for {topic}",
  },
  {
    id: "cause-effect",
    title: "Cause & effect",
    description: "Trace how one event leads to another",
    emoji: "⚡",
    starterPrompt: "Map causes and effects around {topic}",
  },
  {
    id: "compare",
    title: "Compare & contrast",
    description: "Set two ideas side by side",
    emoji: "⚖️",
    starterPrompt: "Compare {topic-a} and {topic-b}",
  },
  {
    id: "formula-web",
    title: "Formula web",
    description: "See how equations link together",
    emoji: "∑",
    starterPrompt: "Show the formula web for {topic}",
    subject: "physics",
  },
  {
    id: "timeline",
    title: "Timeline",
    description: "Sequence events chronologically",
    emoji: "🕰️",
    starterPrompt: "Draw a timeline of {topic}",
    subject: "history",
  },
  {
    id: "syllabus",
    title: "Syllabus at a glance",
    description: "Overview an entire subject or chapter",
    emoji: "📚",
    starterPrompt: "Summarise the syllabus for {topic}",
  },
];

const RECENT_KEY = "anusandhan.mindmaps.v4.recent-topics";

export function pushRecentTopic(topic: string) {
  if (typeof localStorage === "undefined" || !topic.trim()) return;
  const existing = readRecentTopics();
  const next = [topic, ...existing.filter((t) => t !== topic)].slice(0, 8);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

export function readRecentTopics(): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}
