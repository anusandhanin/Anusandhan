/**
 * useSessionController — client hook wiring the session state machine.
 * Pure client state; persistence is opt-in and layered on top.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import type {
  Confidence, Difficulty, SessionAnswer, SessionEvent,
  SessionGoal, SessionPhase, SessionState,
} from "./types";
import { chooseNextAction } from "./next-action";
import { nextStep } from "./adaptive";
import { clusterMistakes, strongestConcept, weakestConcept } from "./mistake-intelligence";
import { publish as publishBus } from "./learning-bus";

export interface StartOptions {
  goal: SessionGoal;
  scope: SessionState["scope"];
}

export function useSessionController() {
  const [state, setState] = useState<SessionState | null>(null);
  const events = useRef<SessionEvent[]>([]);

  const emit = useCallback((type: SessionEvent["type"], data?: Record<string, unknown>) => {
    events.current.push({ type, at: Date.now(), data });
  }, []);

  const start = useCallback((opts: StartOptions) => {
    const s: SessionState = {
      id: crypto.randomUUID(),
      goal: opts.goal,
      scope: opts.scope,
      phase: "prepare",
      startedAt: Date.now(),
      answers: [],
      xp: 0,
      completed: false,
    };
    setState(s);
    events.current = [];
    emit("session_start", { goal: opts.goal, scope: opts.scope });
  }, [emit]);

  const setPhase = useCallback((phase: SessionPhase) => {
    setState((s) => {
      if (!s) return s;
      emit("phase_change", { phase });
      return { ...s, phase };
    });
  }, [emit]);

  const recordAnswer = useCallback((a: SessionAnswer) => {
    setState((s) => {
      if (!s) return s;
      emit("answer", { correct: a.correct, difficulty: a.difficulty, timeMs: a.timeMs });
      return {
        ...s,
        answers: [...s.answers, a],
        xp: s.xp + (a.correct ? xpFor(a.difficulty) : 0),
      };
    });
  }, [emit]);

  const setConfidence = useCallback((c: Confidence) => {
    setState((s) => {
      if (!s || s.answers.length === 0) return s;
      emit("confidence", { confidence: c });
      const answers = s.answers.slice();
      answers[answers.length - 1] = { ...answers[answers.length - 1], confidence: c };
      return { ...s, answers };
    });
  }, [emit]);

  const complete = useCallback(() => {
    setState((s) => {
      if (!s) return s;
      emit("session_complete", { xp: s.xp, count: s.answers.length });
      publishBus("session_completed", {
        surface: s.scope.kind,
        scopeLabel: s.scope.label,
        answers: s.answers,
        xp: s.xp,
      });
      return { ...s, completed: true, phase: "next" };
    });
  }, [emit]);

  const reset = useCallback(() => {
    setState(null);
    events.current = [];
  }, []);

  const derived = useMemo(() => {
    if (!state) return null;
    const nextRec = state.answers.length > 0 ? nextStep(state.answers, state.goal) : null;
    return {
      nextStep: nextRec,
      clusters: clusterMistakes(state.answers),
      weakest: weakestConcept(state.answers),
      strongest: strongestConcept(state.answers),
      nextAction: state.answers.length ? chooseNextAction(state.answers, state.goal) : null,
    };
  }, [state]);

  return {
    state, derived, events: events.current,
    start, setPhase, recordAnswer, setConfidence, complete, reset,
  };
}

function xpFor(d: Difficulty): number {
  switch (d) {
    case "easy": return 4;
    case "medium": return 8;
    case "hard": return 14;
    case "pyq": return 20;
  }
}
