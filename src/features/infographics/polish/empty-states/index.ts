/**
 * Empty states must inspire creation, not apologize for absence.
 * Every collection surface asks this module for contextual examples.
 */

export interface EmptyStateExample {
  id: string;
  title: string;
  visualType: "timeline" | "mind-map" | "comparison" | "diagram" | "flowchart" | "story";
  thumbnailHint: string;
  /** Prompt passed straight to the generation wizard. */
  seedPrompt: string;
}

export interface EmptyStateBundle {
  headline: string;
  subheadline: string;
  primaryCta: string;
  examples: EmptyStateExample[];
}

/**
 * Contextual empty state — subject-aware. Fallback bundle when subject
 * is unknown surfaces three cross-domain crowd-favorites.
 */
export function bundleForSubject(subject: string | null): EmptyStateBundle {
  const s = (subject ?? "").trim().toLowerCase();
  if (s === "biology") return BIOLOGY;
  if (s === "history") return HISTORY;
  if (s === "physics") return PHYSICS;
  if (s === "polity" || s === "civics") return POLITY;
  if (s === "economy" || s === "economics") return ECONOMY;
  return DEFAULT_BUNDLE;
}

const BIOLOGY: EmptyStateBundle = {
  headline: "No Biology infographics yet",
  subheadline: "Start with one of these — one click generates a full artifact.",
  primaryCta: "Generate first infographic",
  examples: [
    { id: "bio-1", title: "Photosynthesis — end to end", visualType: "flowchart", thumbnailHint: "leaf", seedPrompt: "Photosynthesis light and dark reactions" },
    { id: "bio-2", title: "Human digestive system", visualType: "diagram", thumbnailHint: "body", seedPrompt: "Human digestive system organs and enzymes" },
    { id: "bio-3", title: "Mitosis vs Meiosis", visualType: "comparison", thumbnailHint: "cells", seedPrompt: "Compare mitosis and meiosis" },
  ],
};

const HISTORY: EmptyStateBundle = {
  headline: "No History infographics yet",
  subheadline: "Chronological topics render beautifully as timelines.",
  primaryCta: "Generate first infographic",
  examples: [
    { id: "his-1", title: "Indian freedom struggle (1857–1947)", visualType: "timeline", thumbnailHint: "flag", seedPrompt: "Indian freedom struggle major events 1857 to 1947" },
    { id: "his-2", title: "World War II — key turning points", visualType: "timeline", thumbnailHint: "map", seedPrompt: "World War II key turning points" },
    { id: "his-3", title: "Mughal vs Maratha empires", visualType: "comparison", thumbnailHint: "crown", seedPrompt: "Compare Mughal and Maratha empires" },
  ],
};

const PHYSICS: EmptyStateBundle = {
  headline: "No Physics infographics yet",
  subheadline: "Formulas and forces click when you see them.",
  primaryCta: "Generate first infographic",
  examples: [
    { id: "phy-1", title: "Newton's laws of motion", visualType: "diagram", thumbnailHint: "atom", seedPrompt: "Newton's three laws of motion" },
    { id: "phy-2", title: "Electromagnetic spectrum", visualType: "timeline", thumbnailHint: "wave", seedPrompt: "Electromagnetic spectrum from radio to gamma" },
    { id: "phy-3", title: "Series vs Parallel circuits", visualType: "comparison", thumbnailHint: "circuit", seedPrompt: "Compare series and parallel circuits" },
  ],
};

const POLITY: EmptyStateBundle = {
  headline: "No Polity infographics yet",
  subheadline: "Constitutional structures are easiest as mind maps.",
  primaryCta: "Generate first infographic",
  examples: [
    { id: "pol-1", title: "Fundamental Rights", visualType: "mind-map", thumbnailHint: "scroll", seedPrompt: "Indian fundamental rights Part III" },
    { id: "pol-2", title: "How a bill becomes law", visualType: "flowchart", thumbnailHint: "gavel", seedPrompt: "How a bill becomes law in India" },
    { id: "pol-3", title: "President vs Prime Minister", visualType: "comparison", thumbnailHint: "podium", seedPrompt: "Powers of President vs Prime Minister" },
  ],
};

const ECONOMY: EmptyStateBundle = {
  headline: "No Economy infographics yet",
  subheadline: "Cycles and flows are natural stories.",
  primaryCta: "Generate first infographic",
  examples: [
    { id: "eco-1", title: "Inflation — causes and cures", visualType: "mind-map", thumbnailHint: "chart", seedPrompt: "Causes and remedies of inflation" },
    { id: "eco-2", title: "GDP calculation methods", visualType: "diagram", thumbnailHint: "coins", seedPrompt: "GDP calculation expenditure income output" },
    { id: "eco-3", title: "Fiscal vs Monetary policy", visualType: "comparison", thumbnailHint: "bank", seedPrompt: "Compare fiscal and monetary policy" },
  ],
};

const DEFAULT_BUNDLE: EmptyStateBundle = {
  headline: "Your studio is ready",
  subheadline: "Pick a starter or type any topic to generate.",
  primaryCta: "Generate first infographic",
  examples: [
    { id: "def-1", title: "Solar system", visualType: "diagram", thumbnailHint: "planet", seedPrompt: "Solar system planets" },
    { id: "def-2", title: "Water cycle", visualType: "flowchart", thumbnailHint: "cloud", seedPrompt: "Water cycle stages" },
    { id: "def-3", title: "Ancient civilizations", visualType: "timeline", thumbnailHint: "pillar", seedPrompt: "Ancient civilizations timeline" },
  ],
};
