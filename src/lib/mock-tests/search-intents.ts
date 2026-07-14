/**
 * Search intent matcher — turns free-text queries into MockLaunchPayloads
 * so the global search command palette can launch the right context
 * without hardcoded routes.
 */

import type { MockLaunchMode, MockLaunchPayload, MockLearningIntent } from "./launch-contract";

interface Rule {
  test: RegExp;
  mode: MockLaunchMode;
  intent?: MockLearningIntent;
  label: string;
  priority: number;
}

const RULES: Rule[] = [
  { test: /\b(resume|continue)\s*(mock|test|attempt)\b|\bpick\s*up\s*where\b/i, mode: "resume", intent: "practice", label: "Resume Mock Test", priority: 1 },
  { test: /\b(i\s*need\s*practice|let'?s\s*practice|give\s*me\s*practice|start\s*practicing)\b/i, mode: "adaptive", intent: "practice", label: "Adaptive Practice", priority: 0.95 },
  { test: /\b(test\s*me|quiz\s*me|challenge\s*me)\b/i, mode: "adaptive", intent: "assessment", label: "Assessment Mock", priority: 0.95 },
  { test: /\bfull[\s-]*length|\bfull\s*mock\b|\bmock\s*exam\b/i, mode: "full", intent: "exam-readiness", label: "Full-Length Mock", priority: 0.9 },
  { test: /\bsection(al)?\b/i, mode: "sectional", intent: "practice", label: "Sectional Mock", priority: 0.85 },
  { test: /\badaptive\b/i, mode: "adaptive", intent: "practice", label: "Adaptive Mock", priority: 0.85 },
  { test: /\bpyq|previous\s*year|past\s*paper/i, mode: "pyq", intent: "exam-readiness", label: "PYQ Pattern Mock", priority: 0.85 },
  { test: /\b(revision|revise|spaced)\s*(mock|test|quiz)?\b/i, mode: "revision", intent: "revision", label: "Revision Mock", priority: 0.85 },
  { test: /\b(weak|struggling)(\s*area|\s*topic|\s*chapter)?\b/i, mode: "weak-area", intent: "weak-topic", label: "Weak-Area Practice", priority: 0.85 },
  { test: /\b(recovery|retry\s*mistakes?|retry\s*incorrect)\b/i, mode: "retry-incorrect", intent: "recovery", label: "Recovery Mock", priority: 0.85 },
  { test: /\b(confidence|feel\s*unsure|not\s*sure)\b/i, mode: "create", intent: "confidence-check", label: "Confidence Check", priority: 0.8 },
  { test: /\b(daily|today'?s)\s*(mission|mock|practice)?\b/i, mode: "create", intent: "daily-mission", label: "Daily Mission Mock", priority: 0.8 },
  { test: /\b(exam\s*ready|readiness|am\s*i\s*ready)\b/i, mode: "full", intent: "exam-readiness", label: "Exam-Readiness Mock", priority: 0.8 },
  { test: /\bchapter\s*(test|mock)\b/i, mode: "create", intent: "practice", label: "Chapter Test", priority: 0.75 },
  { test: /\btimed\b/i, mode: "timed", intent: "assessment", label: "Timed Mock", priority: 0.7 },
  { test: /\buntimed\b/i, mode: "untimed", intent: "practice", label: "Untimed Practice", priority: 0.7 },
  { test: /\bmock\s*test|\bmock\b|\bpractice\s*test|\bpractice\b/i, mode: "create", intent: "practice", label: "Mock Test", priority: 0.5 },
];

export interface MockSearchIntent {
  label: string;
  sub: string;
  priority: number;
  payload: MockLaunchPayload;
}

export function matchMockSearchIntents(query: string): MockSearchIntent[] {
  const q = query.trim();
  if (!q) return [];
  const hits: MockSearchIntent[] = [];
  const seen = new Set<MockLaunchMode>();
  for (const rule of RULES) {
    if (!rule.test.test(q)) continue;
    if (seen.has(rule.mode)) continue;
    seen.add(rule.mode);
    hits.push({
      label: rule.label,
      sub: subLabel(rule.mode, rule.intent),
      priority: rule.priority,
      payload: {
        source: "search",
        mode: rule.mode,
        intent: rule.intent,
        scope: rule.mode === "full" || rule.mode === "sectional" || rule.mode === "pyq" || rule.mode === "adaptive" ? "exam" : "generic",
      },
    });
  }
  return hits.sort((a, b) => b.priority - a.priority);
}

function subLabel(mode: MockLaunchMode, intent?: MockLearningIntent): string {
  if (intent === "recovery") return "Retry your previously incorrect questions";
  if (intent === "confidence-check") return "A short set on concepts you're unsure about";
  if (intent === "daily-mission") return "Today's mission — 10 quick questions";
  if (intent === "exam-readiness") return "Full syllabus, real timing";
  switch (mode) {
    case "resume": return "Continue your in-progress mock";
    case "full": return "Full syllabus, exam-grade";
    case "sectional": return "Practice one section";
    case "adaptive": return "Difficulty adjusts as you go";
    case "pyq": return "Previous-year pattern";
    case "revision": return "Based on recent mistakes";
    case "weak-area": return "Focus on weak topics";
    case "timed": return "Under exam-clock pressure";
    case "untimed": return "No timer, learn as you go";
    case "create": default: return "Launch the Mock Test engine";
  }
}
