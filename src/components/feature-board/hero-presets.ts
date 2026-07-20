/**
 * Per-feature hero copy presets.
 *
 * Central place for the hero title / subtitle / stats content so
 * every rollout stays consistent with the RC vision. Pages can
 * override any field when they need live stats or A/B copy.
 */

import type { FeatureKey } from "./tokens";
import type { HeroStat } from "./HeroStats";

export interface HeroPreset {
  eyebrow: string;
  title: string;
  description: string;
  defaultStats: [HeroStat, HeroStat, HeroStat];
  primaryLabel: string;
  secondaryLabel: string;
  tertiaryLabel?: string;
}

export const HERO_PRESETS: Record<FeatureKey, HeroPreset> = {
  notes: {
    eyebrow: "Study Notes",
    title: "Notes that stay with you.",
    description:
      "Crisp AI-crafted summaries you can revisit before every exam — searchable, taggable, and always ready.",
    defaultStats: [
      { label: "Notes Created", value: "128", caption: "+9 this week" },
      { label: "Reviewed", value: "72%", caption: "of your library" },
      { label: "Last Opened", value: "Today", caption: "Keep the streak" },
    ],
    primaryLabel: "New note",
    secondaryLabel: "Browse library",
    tertiaryLabel: "Watch demo",
  },
  flashcards: {
    eyebrow: "Flashcards",
    title: "Remember more with less effort.",
    description:
      "AI-powered spaced repetition that adapts to your memory — study the right cards at the right time, every time.",
    defaultStats: [
      { label: "Cards Reviewed", value: "458", caption: "+62 today" },
      { label: "Retention Rate", value: "91%", caption: "Last 30 days" },
      { label: "Due Today", value: "24", caption: "12 min session" },
    ],
    primaryLabel: "Start reviewing",
    secondaryLabel: "Browse decks",
    tertiaryLabel: "How SRS works",
  },
  mindmaps: {
    eyebrow: "Mind Maps",
    title: "See the whole chapter at once.",
    description:
      "Turn any topic into a beautiful, exam-focused network of connected ideas — draw, expand, and revise visually.",
    defaultStats: [
      { label: "Concepts", value: "1.2k", caption: "Across 18 maps" },
      { label: "Connections", value: "3.4k", caption: "Auto-linked" },
      { label: "Mastery", value: "68%", caption: "+4% this week" },
    ],
    primaryLabel: "Create map",
    secondaryLabel: "Open library",
    tertiaryLabel: "Watch tour",
  },
  infographics: {
    eyebrow: "Infographics",
    title: "One image. The whole idea.",
    description:
      "Turn any topic into printable, memorable visual notes in seconds — flowcharts, timelines, cheat sheets and more.",
    defaultStats: [
      { label: "Infographics", value: "42", caption: "+3 this week" },
      { label: "Templates", value: "16", caption: "Ready to use" },
      { label: "Exported", value: "128", caption: "Print & PDF" },
    ],
    primaryLabel: "Create infographic",
    secondaryLabel: "Browse templates",
    tertiaryLabel: "Gallery",
  },
  quiz: {
    eyebrow: "Quiz Generator",
    title: "Practice what you actually forget.",
    description:
      "Generate targeted quizzes from any topic in seconds — timed, adaptive, and tuned to your weakest concepts.",
    defaultStats: [
      { label: "Quizzes Taken", value: "36", caption: "+4 this week" },
      { label: "Accuracy", value: "84%", caption: "Trending up" },
      { label: "Weak Topics", value: "6", caption: "Ready to drill" },
    ],
    primaryLabel: "Start a quiz",
    secondaryLabel: "Browse library",
    tertiaryLabel: "See analytics",
  },
  mock: {
    eyebrow: "Mock Tests",
    title: "Practice like the real exam.",
    description:
      "Full-length mocks under real conditions — plus detailed pace, accuracy and topic breakdown after every attempt.",
    defaultStats: [
      { label: "Tests Taken", value: "12", caption: "+2 this month" },
      { label: "Accuracy", value: "76%", caption: "Last 5 tests" },
      { label: "Percentile", value: "88", caption: "Cohort rank" },
    ],
    primaryLabel: "Start mock",
    secondaryLabel: "Browse papers",
    tertiaryLabel: "See past results",
  },
  raman: {
    eyebrow: "Ask Raman",
    title: "Your AI study companion.",
    description:
      "Ask anything, upload anything — Raman explains with your syllabus in mind, cites the source, and remembers what you know.",
    defaultStats: [
      { label: "Questions Solved", value: "312", caption: "+18 this week" },
      { label: "Concepts Explained", value: "146", caption: "Grounded answers" },
      { label: "Study Hours Saved", value: "24h", caption: "This month" },
    ],
    primaryLabel: "Start a chat",
    secondaryLabel: "See history",
    tertiaryLabel: "How Raman thinks",
  },
  learning: {
    eyebrow: "Learning Hub",
    title: "One home for everything you're learning.",
    description:
      "Track mastery, revisit weak areas, and let Raman surface what to learn next — grounded in your own progress.",
    defaultStats: [
      { label: "Concepts Learned", value: "184", caption: "+12 this week" },
      { label: "Mastery", value: "72%", caption: "Overall" },
      { label: "Next Review", value: "Today", caption: "9 items due" },
    ],
    primaryLabel: "Continue learning",
    secondaryLabel: "See map",
    tertiaryLabel: "Weekly report",
  },
  planner: {
    eyebrow: "Study Planner",
    title: "Know exactly what to do next.",
    description:
      "A daily plan that adapts to your syllabus, energy, and exam date — one focused mission at a time.",
    defaultStats: [
      { label: "Tasks Today", value: "6", caption: "2 completed" },
      { label: "Study Streak", value: "12", caption: "days in a row" },
      { label: "This Week", value: "82%", caption: "on schedule" },
    ],
    primaryLabel: "Start today's focus",
    secondaryLabel: "See week",
    tertiaryLabel: "Tune plan",
  },
  analytics: {
    eyebrow: "Progress",
    title: "See how far you've come.",
    description:
      "Every quiz, mock, and revision session in one place — with clear signals on what's improving and what to attack next.",
    defaultStats: [
      { label: "Study Hours", value: "48h", caption: "This month" },
      { label: "Accuracy Gain", value: "+9%", caption: "vs last month" },
      { label: "Weak Topics", value: "4", caption: "Focus areas" },
    ],
    primaryLabel: "See full report",
    secondaryLabel: "Weekly breakdown",
    tertiaryLabel: "Export",
  },
};
