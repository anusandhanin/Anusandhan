/**
 * RC5 — Personalization controls.
 *
 * User-tunable knobs that Raman applies consistently across every
 * AI interaction (chat, notes, recommendations, weekly reviews).
 */

import { useSyncExternalStore } from "react";

export type ExplanationStyle = "beginner" | "standard" | "advanced";
export type ResponseLength = "brief" | "balanced" | "detailed";
export type Tone = "teacher" | "coach" | "mentor";

export type Personalization = {
  style: ExplanationStyle;
  length: ResponseLength;
  tone: Tone;
};

const KEY = "raman.rc5.personalization.v1";
const DEFAULTS: Personalization = { style: "standard", length: "balanced", tone: "mentor" };

function read(): Personalization {
  if (typeof window === "undefined") return DEFAULTS;
  try { return { ...DEFAULTS, ...(JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Personalization>) }; }
  catch { return DEFAULTS; }
}

let cache = read();
const listeners = new Set<() => void>();

export function getPersonalization(): Personalization { return cache; }

export function setPersonalization<K extends keyof Personalization>(key: K, value: Personalization[K]) {
  cache = { ...cache, [key]: value };
  try { window.localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}

export function subscribePersonalization(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function usePersonalization(): Personalization {
  return useSyncExternalStore(subscribePersonalization, getPersonalization, getPersonalization);
}

/** Builds a short prompt fragment that any AI call can prepend. */
export function personalizationPromptFragment(p: Personalization = cache): string {
  const styleLine = {
    beginner: "Explain like a first-time learner; define terms.",
    standard: "Explain clearly for a well-prepared aspirant.",
    advanced: "Assume expert-level foundations; be concise.",
  }[p.style];
  const lengthLine = {
    brief: "Keep the answer under 6 sentences.",
    balanced: "Use short paragraphs and up to 8 sentences.",
    detailed: "Provide thorough coverage with examples where useful.",
  }[p.length];
  const toneLine = {
    teacher: "Tone: patient teacher.",
    coach: "Tone: motivating coach.",
    mentor: "Tone: calm, experienced mentor.",
  }[p.tone];
  return `${toneLine} ${styleLine} ${lengthLine}`;
}
