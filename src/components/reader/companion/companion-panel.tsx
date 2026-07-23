/**
 * Reader Companion — subtle, always-available intelligence pill.
 *
 * Docked to the bottom-left corner of the reader shell so it never
 * collides with the ReaderChrome dock (bottom-right) or the floating
 * Raman orb (snap-to-corner). Collapsed by default; opens into a
 * compact panel with three tabs: Concepts, Memory, Suggestions.
 *
 * The panel is presentation-only. It reads chapter context, listens to
 * reader events, and dispatches existing `anusandhan:ask-raman` /
 * `anusandhan:open-object` events. No layouts or backends are changed.
 */

import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  Brain, Sparkles, History, Wand2, ChevronUp, ChevronDown,
  Layers, Target, Network, BookOpen, MessageCircle, Clock,
} from "lucide-react";
import type { ConceptCandidate } from "@/lib/reader-intelligence/concept-detector";
import type { ReaderSignals } from "@/lib/reader-intelligence/signals";
import { summarize } from "@/lib/reader-intelligence/signals";
import type { Suggestion } from "@/lib/reader-intelligence/suggestions";

const KIND_META: Record<ConceptCandidate["kind"], { label: string; tone: string }> = {
  definition: { label: "Def",       tone: "bg-emerald-50 text-emerald-800 border-emerald-200/60" },
  formula:    { label: "Formula",   tone: "bg-indigo-50 text-indigo-800 border-indigo-200/60" },
  year:       { label: "Year",      tone: "bg-amber-50 text-amber-800 border-amber-200/60" },
  scientist:  { label: "Scientist", tone: "bg-purple-50 text-purple-800 border-purple-200/60" },
  law:        { label: "Law",       tone: "bg-sky-50 text-sky-800 border-sky-200/60" },
  theorem:    { label: "Theorem",   tone: "bg-rose-50 text-rose-800 border-rose-200/60" },
  process:    { label: "Process",   tone: "bg-teal-50 text-teal-800 border-teal-200/60" },
  keyword:    { label: "Key",       tone: "bg-neutral-100 text-neutral-800 border-neutral-200/70" },
};

type Tab = "concepts" | "memory" | "suggest";

export function CompanionPanel({
  chapter, currentSection, concepts, signals, suggestions, onAction,
}: {
  chapter: string;
  currentSection: string | null;
  concepts: ConceptCandidate[];
  signals: ReaderSignals;
  suggestions: Suggestion[];
  onAction: (s: Suggestion) => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("suggest");
  const { minutes, understanding } = useMemo(() => summarize(signals), [signals]);

  // Auto-open once on first non-trivial suggestion, then respect user.
  const [autoOpened, setAutoOpened] = useState(false);
  useEffect(() => {
    if (autoOpened) return;
    if (suggestions.length >= 2) {
      setOpen(true); setAutoOpened(true);
      const t = window.setTimeout(() => setOpen(false), 4200);
      return () => window.clearTimeout(t);
    }
  }, [suggestions.length, autoOpened]);

  return (
    <div className="fixed z-40 bottom-5 left-5 print:hidden" aria-live="polite">
      {open && (
        <div
          className="mb-2 w-[320px] rounded-2xl bg-white/95 backdrop-blur border border-black/5 shadow-xl overflow-hidden"
          style={{ animation: "reader-selection-pop 180ms ease both", transformOrigin: "bottom left" }}
          role="dialog"
          aria-label="Reader companion"
        >
          <div className="px-3.5 pt-3 pb-2 flex items-center justify-between border-b border-black/5">
            <div className="flex items-center gap-2 text-neutral-800">
              <span className="grid place-items-center size-6 rounded-full bg-emerald-100 text-emerald-800">
                <Brain className="size-3.5" />
              </span>
              <span className="text-[12px] font-semibold">Study companion</span>
            </div>
            <div className="text-[10px] tabular-nums text-neutral-400">
              {minutes}m · {understanding}%
            </div>
          </div>

          <div className="flex text-[11px] font-medium border-b border-black/5">
            <TabBtn active={tab === "suggest"} onClick={() => setTab("suggest")} icon={Sparkles} label="Suggest" />
            <TabBtn active={tab === "concepts"} onClick={() => setTab("concepts")} icon={Wand2} label="Concepts" />
            <TabBtn active={tab === "memory"} onClick={() => setTab("memory")} icon={History} label="Memory" />
          </div>

          <Suspense fallback={<div className="p-4 text-[12px] text-neutral-400">Loading…</div>}>
            <div className="max-h-[340px] overflow-y-auto p-3">
              {tab === "suggest" && (
                <SuggestList suggestions={suggestions} onAction={onAction} section={currentSection} />
              )}
              {tab === "concepts" && (
                <ConceptList concepts={concepts} onAsk={(c) =>
                  dispatchAsk(`In "${chapter}", what is ${c.term}? ${c.hint ? "Definition hint: " + c.hint : ""}`, chapter)
                } />
              )}
              {tab === "memory" && (
                <MemoryView signals={signals} chapter={chapter} />
              )}
            </div>
          </Suspense>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Toggle study companion"
        className="reader-glass reader-dock-shadow inline-flex items-center gap-2 rounded-full pl-2 pr-3 py-1.5 text-[12px] font-semibold text-neutral-800 hover:bg-white"
      >
        <span className="grid place-items-center size-6 rounded-full bg-emerald-100 text-emerald-800">
          <Brain className="size-3.5" />
        </span>
        <span className="hidden sm:inline">
          {currentSection ? currentSection.slice(0, 32) : "Reading"}
        </span>
        <span className="tabular-nums text-neutral-500">{concepts.length}</span>
        {open ? <ChevronDown className="size-3.5 text-neutral-500" /> : <ChevronUp className="size-3.5 text-neutral-500" />}
      </button>
    </div>
  );
}

function TabBtn({
  active, onClick, icon: Icon, label,
}: { active: boolean; onClick: () => void; icon: typeof Sparkles; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 transition-colors ${
        active ? "text-neutral-900 bg-neutral-50" : "text-neutral-500 hover:text-neutral-800"
      }`}
    >
      <Icon className="size-3.5" /> {label}
    </button>
  );
}

function SuggestList({
  suggestions, onAction, section,
}: { suggestions: Suggestion[]; onAction: (s: Suggestion) => void; section: string | null }) {
  if (suggestions.length === 0) {
    return (
      <div className="py-6 text-center text-[12px] text-neutral-500">
        Keep reading — suggestions appear as you make progress.
        {section && <div className="mt-1 text-neutral-400">Currently at “{section}”</div>}
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {suggestions.map((s) => (
        <li key={s.id} className="rounded-xl border border-black/5 p-2.5 bg-neutral-50/60 hover:bg-white transition-colors">
          <div className="text-[12.5px] font-semibold text-neutral-900 leading-snug">{s.headline}</div>
          <div className="mt-0.5 text-[11.5px] text-neutral-500 leading-snug">{s.reason}</div>
          {s.action && (
            <button
              type="button"
              onClick={() => onAction(s)}
              className="mt-1.5 text-[11.5px] font-semibold text-emerald-800 hover:text-emerald-900"
            >
              {s.action.label} →
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function ConceptList({
  concepts, onAsk,
}: { concepts: ConceptCandidate[]; onAsk: (c: ConceptCandidate) => void }) {
  if (concepts.length === 0) {
    return <div className="py-6 text-center text-[12px] text-neutral-400">No concepts detected yet.</div>;
  }
  return (
    <ul className="flex flex-wrap gap-1.5">
      {concepts.map((c) => {
        const meta = KIND_META[c.kind];
        return (
          <li key={c.id}>
            <button
              type="button"
              title={c.hint ?? c.context}
              onClick={() => onAsk(c)}
              className={`text-[11.5px] inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${meta.tone} hover:opacity-90`}
            >
              <span className="opacity-60 text-[9px] uppercase tracking-wider">{meta.label}</span>
              <span className="font-semibold">{c.term}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function MemoryView({ signals, chapter }: { signals: ReaderSignals; chapter: string }) {
  const last = signals.lastSeenAt ? new Date(signals.lastSeenAt) : null;
  const items = [
    { icon: Clock, label: "Last opened", value: last ? last.toLocaleString() : "First visit" },
    { icon: BookOpen, label: "Sections read", value: `${signals.sectionsSeen.length}` },
    { icon: Layers, label: "Flashcards created", value: `${signals.actions.flashcards}` },
    { icon: Target, label: "Quizzes attempted", value: `${signals.actions.quizzes}` },
    { icon: MessageCircle, label: "Raman asks", value: `${signals.actions.ramanAsks}` },
    { icon: Network, label: "Visits", value: `${Math.max(1, signals.visits)}` },
  ];
  return (
    <div>
      <div className="text-[11px] uppercase tracking-widest font-semibold text-neutral-500 mb-2">
        {chapter}
      </div>
      <ul className="grid grid-cols-1 gap-1.5">
        {items.map((it) => (
          <li key={it.label} className="flex items-center justify-between rounded-lg border border-black/5 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-2 text-[12px] text-neutral-600">
              <it.icon className="size-3.5" /> {it.label}
            </span>
            <span className="tabular-nums text-[12px] font-semibold text-neutral-900">{it.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function dispatchAsk(prompt: string, chapter: string) {
  try {
    window.dispatchEvent(new CustomEvent("anusandhan:ask-raman", { detail: { prompt, chapter } }));
  } catch { /* ignore */ }
}

// Lazy-satisfy the Suspense above without a real lazy import (kept simple).
export const _LazyNoop = lazy(async () => ({ default: () => null }));
