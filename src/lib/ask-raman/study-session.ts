// Ask Raman — Study Session Mode. A structured timer that walks the
// student through Learn → Practice → Revise → Test → Summary. Pure
// client-side state persisted in localStorage so the session survives
// reload.

const KEY = "anusandhan.raman.session.v1";

export type SessionPhase = "learn" | "practice" | "revise" | "test" | "summary";
export const PHASE_LABEL: Record<SessionPhase, string> = {
  learn: "Learn", practice: "Practice", revise: "Revise", test: "Test", summary: "Summary",
};

export type SessionDuration = 15 | 30 | 45 | 60;

export type StudySession = {
  id: string;
  durationMin: SessionDuration;
  startedAt: number;
  endsAt: number;
  phase: SessionPhase;
  topic?: string;
  completedPhases: SessionPhase[];
  paused?: { at: number };
};

// Phase weights (must sum to 1)
const WEIGHTS: Record<SessionPhase, number> = { learn: 0.35, practice: 0.25, revise: 0.15, test: 0.15, summary: 0.10 };
const ORDER: SessionPhase[] = ["learn", "practice", "revise", "test", "summary"];

export function loadSession(): StudySession | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(window.localStorage.getItem(KEY) || "null") as StudySession | null; } catch { return null; }
}
function saveSession(s: StudySession | null) {
  if (typeof window === "undefined") return;
  try { s ? window.localStorage.setItem(KEY, JSON.stringify(s)) : window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export function startSession(durationMin: SessionDuration, topic?: string): StudySession {
  const now = Date.now();
  const s: StudySession = {
    id: `sess-${now}`,
    durationMin,
    startedAt: now,
    endsAt: now + durationMin * 60_000,
    phase: "learn",
    topic,
    completedPhases: [],
  };
  saveSession(s);
  return s;
}

export function endSession() { saveSession(null); }

export function advancePhase(s: StudySession): StudySession {
  const idx = ORDER.indexOf(s.phase);
  if (idx < 0 || idx >= ORDER.length - 1) return s;
  const next: StudySession = { ...s, phase: ORDER[idx + 1], completedPhases: [...s.completedPhases, s.phase] };
  saveSession(next);
  return next;
}

export function phaseProgress(s: StudySession, nowMs: number): { phase: SessionPhase; phasePercent: number; totalPercent: number; remainingSec: number } {
  const totalMs = s.durationMin * 60_000;
  const elapsedMs = Math.max(0, Math.min(totalMs, nowMs - s.startedAt));
  const totalPercent = Math.round((elapsedMs / totalMs) * 100);
  // Phase share
  let cursor = 0;
  for (const p of ORDER) {
    const share = totalMs * WEIGHTS[p];
    if (elapsedMs < cursor + share || p === "summary") {
      const phasePercent = Math.round(Math.min(1, (elapsedMs - cursor) / share) * 100);
      const remainingSec = Math.max(0, Math.round((s.endsAt - nowMs) / 1000));
      return { phase: p, phasePercent, totalPercent, remainingSec };
    }
    cursor += share;
  }
  return { phase: "summary", phasePercent: 100, totalPercent: 100, remainingSec: 0 };
}

export const PHASE_PROMPT: Record<SessionPhase, (topic?: string) => string> = {
  learn:    (t) => `Explain ${t ?? "the current topic"} clearly at my level, with one worked example. Keep it under 250 words.`,
  practice: (t) => `Give me 5 practice questions on ${t ?? "the current topic"} with brief solutions.`,
  revise:   (t) => `Summarise ${t ?? "the current topic"} as 6 crisp bullet points I can revise in a minute.`,
  test:     (t) => `Quiz me: 5 mixed-difficulty MCQs on ${t ?? "the current topic"}, then reveal answers with one-line reasoning.`,
  summary:  (t) => `Give me a one-paragraph "today's takeaway" for ${t ?? "this session"} plus what I should review tomorrow.`,
};
