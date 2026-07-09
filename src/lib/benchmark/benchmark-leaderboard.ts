import { leaderboard } from "./benchmark-report";
import type { BenchmarkCategory, BenchmarkResult, LeaderboardEntry } from "./types";

const CATEGORIES: BenchmarkCategory[] = [
  "general-qa",
  "educational",
  "notes",
  "mock-generation",
  "flashcards",
  "ocr",
  "coding",
  "knowledge-graph",
  "planner",
  "analytics",
  "reasoning",
  "conversation",
  "multilingual",
  "vision",
  "pdf",
  "exams",
];

export interface LeaderboardBundle {
  overall: LeaderboardEntry[];
  byCategory: Record<string, LeaderboardEntry[]>;
}

export function buildLeaderboards(results: BenchmarkResult[]): LeaderboardBundle {
  const byCategory: Record<string, LeaderboardEntry[]> = {};
  for (const cat of CATEGORIES) {
    const entries = leaderboard(results, cat);
    if (entries.length) byCategory[cat] = entries;
  }
  return { overall: leaderboard(results), byCategory };
}
