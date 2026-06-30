// Centralized friendly microcopy for AI-powered surfaces.
// Keep the tone calm, warm, student-focused. Never leak technical jargon.

import { useEffect, useRef, useState } from "react";
import { classifyAIFailure } from "@/lib/ai-debug";

// ── Loading message pools ────────────────────────────────────────────────
export const THINKING_MESSAGES = [
  "🧠 Raman is thinking…",
  "📚 Searching the best explanation…",
  "✨ Building your answer…",
  "🔬 Exploring the topic…",
  "🎯 Finding the most relevant concepts…",
  "⚡ Solving your question…",
  "🔍 Looking through trusted knowledge…",
  "💡 Preparing a clear explanation…",
  "🧪 Verifying formulas and concepts…",
  "🎓 Making learning simpler…",
];

export const READING_MESSAGES = [
  "📖 Reading your material…",
  "🔍 Scanning your file…",
  "📝 Highlighting key ideas…",
  "🧠 Understanding the content…",
];

export const NOTES_MESSAGES = [
  "📝 Organizing your notes…",
  "📚 Creating headings…",
  "🧪 Rendering formulas…",
  "📊 Formatting content…",
  "🎓 Making learning simpler…",
  "✨ Finalizing notes…",
];

export const QUIZ_MESSAGES = [
  "🎯 Designing thoughtful questions…",
  "🧠 Balancing difficulty…",
  "✨ Polishing answer choices…",
  "📚 Cross-checking facts…",
  "🚀 Almost ready…",
];

export const FLASHCARD_MESSAGES = [
  "🃏 Crafting flashcards…",
  "🧠 Distilling key ideas…",
  "✨ Pairing prompts with answers…",
  "🎯 Spacing for memory…",
  "🚀 Almost ready…",
];

export const PDF_MESSAGES = [
  "📄 Building your branded PDF…",
  "🧪 Rendering equations…",
  "🖋️ Formatting pages…",
  "📐 Adding headers and footers…",
  "🖨️ Optimizing for A4 printing…",
  "✨ Finalizing PDF…",
];

export const UPLOAD_MESSAGES = [
  "📤 Uploading your file…",
  "📄 Processing PDF…",
  "🔍 Extracting text…",
  "🧠 Preparing for Raman…",
  "🚀 Almost ready…",
];

export const LONG_REQUEST_LINES = [
  "Raman is carefully preparing a detailed answer.",
  "Complex topics take a little longer. Thanks for your patience.",
  "Creating high-quality study material…",
  "Almost there…",
];

export const ENCOURAGEMENTS = [
  "🌟 Keep going!",
  "📘 Nice question!",
  "🎯 You're making progress.",
  "🚀 Great job studying today.",
  "💡 Curiosity leads to learning.",
  "🎓 Every question makes you stronger.",
];

export function pickEncouragement(): string | null {
  // Show only ~25% of the time so it stays delightful, not noisy.
  if (Math.random() > 0.25) return null;
  return ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)];
}

// ── Error mapping ────────────────────────────────────────────────────────
export type FriendlyError = { title: string; body: string };

export function friendlyError(
  code: string | undefined | null,
  fallback?: string,
): FriendlyError {
  if (import.meta.env.DEV) {
    const type = classifyAIFailure(undefined, code ?? undefined, fallback);
    return {
      title: `AI debug: ${type}`,
      body: [code ? `Code: ${code}` : null, fallback ? `Message: ${fallback}` : null]
        .filter(Boolean)
        .join(" • ") || "Check the AI Debug panel and browser console for full request/response details.",
    };
  }
  switch (code) {
    case "network":
    case "offline":
      return {
        title: "⚠️ Connection lost",
        body: "We couldn't reach Raman. Please check your internet connection and try again.",
      };
    case "rate_limited":
    case "busy":
      return {
        title: "Raman is experiencing high demand.",
        body: "Your request is safe. Raman will automatically try again in a moment.",
      };
    case "timeout":
      return {
        title: "This is taking longer than usual.",
        body: "Raman didn't respond in time. Please try again in a moment.",
      };
    case "empty":
      return {
        title: "Raman couldn't generate an answer this time.",
        body: "Let's try that again.",
      };
    case "unsupported":
      return {
        title: "I couldn't confidently answer that question.",
        body: "Try rephrasing your question or adding more context — e.g. 'Explain with examples', 'Step-by-step solution', or 'Summarize this chapter'.",
      };
    case "unauthorized":
      return {
        title: "Please sign in to continue.",
        body: "Your session has expired. Sign in again to keep learning.",
      };
    case "upstream":
    case "server":
    case "unknown":
    default:
      return {
        title: "Something went wrong on our side.",
        body: fallback || "Raman couldn't finish this request. Please try again in a moment.",
      };
  }
}

// ── Rotating message hook ────────────────────────────────────────────────
export function useRotatingMessage(
  pool: string[],
  active: boolean,
  intervalMs = 2400,
): string {
  const [idx, setIdx] = useState(0);
  const seedRef = useRef<number>(Math.floor(Math.random() * pool.length));
  useEffect(() => {
    if (!active) return;
    seedRef.current = Math.floor(Math.random() * pool.length);
    setIdx(seedRef.current);
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % pool.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [active, pool, intervalMs]);
  return pool[idx % pool.length] ?? pool[0];
}

// Tracks elapsed seconds while `active` is true. Returns 0 when inactive.
export function useElapsedSeconds(active: boolean): number {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!active) { setS(0); return; }
    setS(0);
    const id = setInterval(() => setS((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, [active]);
  return s;
}

// Friendly greetings for first-time/empty chat states.
export const FIRST_TIME_GREETINGS = [
  "Welcome back! Ready to learn something new today?",
  "Hi! What would you like to study today?",
  "Let's learn together.",
];

export function pickGreeting(name?: string | null): string {
  const base = FIRST_TIME_GREETINGS[Math.floor(Math.random() * FIRST_TIME_GREETINGS.length)];
  if (name && name.trim()) {
    const first = name.trim().split(/\s+/)[0];
    return `Hi ${first}! What would you like to study today?`;
  }
  return base;
}
