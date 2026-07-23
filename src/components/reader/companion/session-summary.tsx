/**
 * Reader Insight — end-of-session summary sheet.
 *
 * Appears only when the student is about to leave a reading session
 * that lasted long enough to matter. Never blocks reading.
 */

import { X, BookOpen, Sparkles, Layers, Target, Highlighter, MessageCircle, ArrowRight } from "lucide-react";
import type { ReaderSignals } from "@/lib/reader-intelligence/signals";
import { summarize } from "@/lib/reader-intelligence/signals";

export function SessionSummary({
  chapter, signals, conceptsLearned, onClose, onNext,
}: {
  chapter: string;
  signals: ReaderSignals;
  conceptsLearned: number;
  onClose: () => void;
  onNext?: () => void;
}) {
  const { minutes, understanding } = summarize(signals);
  const covered = signals.sectionsSeen.slice(0, 6);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 backdrop-blur-sm print:hidden"
         role="dialog" aria-label="Session summary" aria-modal="true">
      <div
        className="w-[min(560px,92vw)] rounded-3xl bg-white shadow-2xl border border-black/5 p-6"
        style={{ animation: "reader-selection-pop 220ms ease both" }}
      >
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-700/80">Session insight</div>
            <h2 className="mt-1 text-[22px] font-semibold leading-tight text-neutral-900">{chapter}</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="size-9 grid place-items-center rounded-full hover:bg-black/5 text-neutral-500">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat label="Minutes" value={String(minutes || Math.max(1, Math.round(signals.activeSeconds / 60)))} />
          <Stat label="Understanding" value={`${understanding}%`} />
          <Stat label="Sections" value={String(signals.sectionsSeen.length)} />
        </div>

        {covered.length > 0 && (
          <div className="mt-4">
            <div className="text-[11px] uppercase tracking-widest font-semibold text-neutral-500">Topics covered</div>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {covered.map((c) => (
                <li key={c} className="text-[12px] px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/60">{c}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2 text-[13px]">
          <Row icon={Sparkles} label="Concepts learned" value={conceptsLearned} />
          <Row icon={Highlighter} label="Highlights" value={signals.actions.highlights} />
          <Row icon={BookOpen}   label="Notes"       value={signals.actions.notes} />
          <Row icon={Layers}     label="Flashcards"  value={signals.actions.flashcards} />
          <Row icon={Target}     label="Quizzes"     value={signals.actions.quizzes} />
          <Row icon={MessageCircle} label="Asks to Raman" value={signals.actions.ramanAsks} />
        </div>

        <div className="mt-6 flex items-center justify-between gap-2">
          <button onClick={onClose} className="text-[13px] font-medium text-neutral-500 hover:text-neutral-800">
            Keep reading
          </button>
          {onNext && (
            <button
              onClick={onNext}
              className="inline-flex items-center gap-2 rounded-full bg-neutral-900 text-white px-4 py-2 text-[13px] font-semibold hover:bg-neutral-800"
            >
              Suggested next step <ArrowRight className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-neutral-50 border border-black/5 p-3">
      <div className="text-[10px] uppercase tracking-widest font-semibold text-neutral-500">{label}</div>
      <div className="mt-1 text-[22px] font-semibold tabular-nums text-neutral-900">{value}</div>
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: typeof BookOpen; label: string; value: number }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-black/5 px-3 py-2">
      <span className="inline-flex items-center gap-2 text-neutral-600"><Icon className="size-3.5" /> {label}</span>
      <span className="tabular-nums font-semibold text-neutral-900">{value}</span>
    </div>
  );
}
