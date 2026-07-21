// Ask Raman — Study Session Mode. Structured Learn → Practice → Revise
// → Test → Summary session with a live progress bar. Persists across
// reloads via localStorage.

import { useEffect, useState } from "react";
import { Timer, Play, X, ArrowRight } from "lucide-react";
import {
  loadSession, startSession, endSession, advancePhase, phaseProgress,
  PHASE_LABEL, PHASE_PROMPT, type SessionDuration, type StudySession, type SessionPhase,
} from "@/lib/ask-raman/study-session";

type Props = {
  topic?: string;
  onPrompt: (prompt: string) => void;
  onWrap: (session: StudySession) => void;
};

const DURATIONS: SessionDuration[] = [15, 30, 45, 60];
const ORDER: SessionPhase[] = ["learn", "practice", "revise", "test", "summary"];

export function StudySessionMode({ topic, onPrompt, onWrap }: Props) {
  const [session, setSession] = useState<StudySession | null>(() => loadSession());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!session) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    if (now >= session.endsAt && session.phase !== "summary") {
      // Auto-advance to summary at time-up
      const next = { ...session, phase: "summary" as SessionPhase, completedPhases: ORDER.filter((p) => p !== "summary") };
      setSession(next);
    }
  }, [now, session]);

  if (!session) {
    return (
      <div className="mt-3 rounded-2xl border border-border/60 bg-card/60 px-3 py-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1.5">
          <Timer className="size-3.5" /> Study session
        </div>
        <p className="text-[12.5px] mt-0.5">Choose a length. Raman will structure Learn → Practice → Revise → Test → Summary.</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DURATIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                const s = startSession(m, topic);
                setSession(s);
                onPrompt(PHASE_PROMPT.learn(topic));
              }}
              className="text-[12px] px-3 py-1.5 rounded-full bg-muted hover:bg-brand-soft hover:text-brand transition inline-flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <Play className="size-3" /> {m} min
            </button>
          ))}
        </div>
      </div>
    );
  }

  const prog = phaseProgress(session, now);
  const mins = Math.floor(prog.remainingSec / 60);
  const secs = String(prog.remainingSec % 60).padStart(2, "0");

  return (
    <div className="mt-3 rounded-2xl border border-brand/40 bg-brand-soft/40 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-brand inline-flex items-center gap-1.5">
          <Timer className="size-3.5" /> {session.durationMin}-min session
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-medium tabular-nums" aria-live="polite">{mins}:{secs}</span>
          <button
            type="button"
            onClick={() => { endSession(); onWrap(session); setSession(null); }}
            className="size-6 grid place-items-center rounded-full hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            aria-label="End session"
          ><X className="size-3.5" /></button>
        </div>
      </div>
      <div className="flex items-center gap-1 mb-2" aria-label="Session phases">
        {ORDER.map((p) => {
          const isCurrent = p === prog.phase;
          const isDone = session.completedPhases.includes(p) || (ORDER.indexOf(p) < ORDER.indexOf(prog.phase));
          return (
            <div key={p} className={`flex-1 h-1.5 rounded-full ${isDone ? "bg-brand" : isCurrent ? "bg-brand/50" : "bg-muted"}`} title={PHASE_LABEL[p]} />
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12.5px]">
          <span className="font-medium">{PHASE_LABEL[prog.phase]}</span>{" "}
          <span className="text-muted-foreground">· {prog.phasePercent}% of phase</span>
        </div>
        {prog.phase !== "summary" && (
          <button
            type="button"
            onClick={() => {
              const next = advancePhase(session);
              setSession(next);
              onPrompt(PHASE_PROMPT[next.phase](session.topic));
            }}
            className="h-8 px-3 rounded-xl bg-foreground text-background text-[12px] font-semibold inline-flex items-center gap-1 hover:brightness-110 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            Next phase <ArrowRight className="size-3.5" />
          </button>
        )}
        {prog.phase === "summary" && (
          <button
            type="button"
            onClick={() => { endSession(); onWrap(session); setSession(null); }}
            className="h-8 px-3 rounded-xl bg-foreground text-background text-[12px] font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >Wrap up</button>
        )}
      </div>
    </div>
  );
}
