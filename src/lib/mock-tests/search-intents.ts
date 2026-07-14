/**
 * Search intent matcher — turns free-text queries into MockLaunchPayloads
 * so the global search command palette can launch the right context
 * without hardcoded routes.
 */

import type { MockLaunchMode, MockLaunchPayload } from "./launch-contract";

const RULES: Array<{ test: RegExp; mode: MockLaunchMode; label: string; priority: number }> = [
  { test: /\bresume\s*mock|\bcontinue\s*mock|\bresume\s*test\b/i, mode: "resume", label: "Resume Mock Test", priority: 1 },
  { test: /\bfull[\s-]*length|\bfull\s*mock\b/i, mode: "full", label: "Full-Length Mock", priority: 0.9 },
  { test: /\bsection(al)?\b/i, mode: "sectional", label: "Sectional Mock", priority: 0.85 },
  { test: /\badaptive\b/i, mode: "adaptive", label: "Adaptive Mock", priority: 0.85 },
  { test: /\bpyq|previous\s*year|past\s*paper/i, mode: "pyq", label: "PYQ Pattern Mock", priority: 0.85 },
  { test: /\brevision\s*(test|mock|quiz)\b/i, mode: "revision", label: "Revision Test", priority: 0.8 },
  { test: /\bweak(\s*area|\s*topic)?\b/i, mode: "weak-area", label: "Weak-Area Practice", priority: 0.8 },
  { test: /\bchapter\s*(test|mock)\b/i, mode: "create", label: "Chapter Test", priority: 0.75 },
  { test: /\btimed\b/i, mode: "timed", label: "Timed Mock", priority: 0.7 },
  { test: /\buntimed\b/i, mode: "untimed", label: "Untimed Practice", priority: 0.7 },
  { test: /\bmock\s*test|\bmock\b|\bpractice\s*test|\bpractice\b/i, mode: "create", label: "Mock Test", priority: 0.5 },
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
      sub: subLabel(rule.mode),
      priority: rule.priority,
      payload: {
        source: "search",
        mode: rule.mode,
        scope: rule.mode === "full" || rule.mode === "sectional" || rule.mode === "pyq" || rule.mode === "adaptive" ? "exam" : "generic",
      },
    });
  }
  return hits.sort((a, b) => b.priority - a.priority);
}

function subLabel(mode: MockLaunchMode): string {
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
