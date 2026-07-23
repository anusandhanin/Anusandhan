/**
 * ReaderIntelligenceCompanion — orchestrator.
 *
 * Additive intelligence layer for the Reader. Non-blocking, presentation
 * only. Wires:
 *  • Reader signals persistence (active seconds, sections seen, actions)
 *  • Client-side concept detection over the reader shell
 *  • Contextual suggestions
 *  • Session summary sheet on session end
 *
 * It hooks into the existing `[data-reader-shell]` container from
 * ReaderChrome and listens to already-emitted events:
 *   - `anusandhan:reader-action`  → increments action counters
 *   - `anusandhan:ask-raman`      → +1 raman ask
 *
 * Nothing here mutates the DOM or other subsystems.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { CompanionPanel } from "./companion-panel";
import { SessionSummary } from "./session-summary";
import {
  detectConcepts, extractReaderText, type ConceptCandidate,
} from "@/lib/reader-intelligence/concept-detector";
import {
  bumpAction, loadSignals, markSection, saveSignals, type ReaderSignals,
} from "@/lib/reader-intelligence/signals";
import { buildSuggestions, type Suggestion } from "@/lib/reader-intelligence/suggestions";

const IDLE_MS = 25_000;
const SCAN_MS = 6_000;
const MIN_SUMMARY_SECONDS = 60;

export function ReaderIntelligenceCompanion({
  chapter,   // slug
  label,     // human title
}: { chapter: string; label: string }) {
  const [signals, setSignals] = useState<ReaderSignals>(() => loadSignals(chapter));
  const [concepts, setConcepts] = useState<ConceptCandidate[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [section, setSection] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const summaryShown = useRef(false);

  // Reset on chapter change and bump visit.
  useEffect(() => {
    const s = loadSignals(chapter);
    s.visits += 1;
    s.openedAt = Date.now();
    s.lastSeenAt = Date.now();
    saveSignals(s);
    setSignals(s);
    setConcepts([]);
    setSuggestions([]);
    setSection(null);
    summaryShown.current = false;
  }, [chapter]);

  // Active-time ticker with idle pause.
  useEffect(() => {
    let last = Date.now();
    let active = Date.now();
    const bump = () => { active = Date.now(); };
    window.addEventListener("scroll", bump, { passive: true });
    window.addEventListener("mousemove", bump, { passive: true });
    window.addEventListener("keydown", bump);
    const tick = window.setInterval(() => {
      const now = Date.now();
      const delta = (now - last) / 1000;
      last = now;
      if (document.hidden) return;
      if (now - active > IDLE_MS) return;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      setSignals((s) => {
        const next: ReaderSignals = {
          ...s,
          activeSeconds: s.activeSeconds + delta,
          maxScrollPct: Math.max(s.maxScrollPct, pct),
          lastSeenAt: now,
        };
        saveSignals(next);
        return next;
      });
    }, 5_000);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener("scroll", bump);
      window.removeEventListener("mousemove", bump);
      window.removeEventListener("keydown", bump);
    };
  }, [chapter]);

  // Concept detection + heading tracking, on a lazy interval.
  useEffect(() => {
    let cancelled = false;
    const scan = () => {
      if (cancelled) return;
      const shell = document.querySelector<HTMLElement>("[data-reader-shell]");
      if (!shell) return;
      const text = extractReaderText(shell);
      if (text.length > 200) {
        const c = detectConcepts(text, 24);
        setConcepts(c);
      }
      // Determine current heading = the last h1/h2/h3 whose top is above midline.
      const heads = Array.from(shell.querySelectorAll<HTMLElement>("h1,h2,h3"));
      const mid = window.innerHeight * 0.35;
      let cur: string | null = null;
      for (const h of heads) {
        const r = h.getBoundingClientRect();
        if (r.top < mid) cur = (h.innerText || "").trim().slice(0, 80);
      }
      if (cur) {
        setSection(cur);
        markSection(chapter, cur, text.length / 5);
      }
    };
    const t = window.setInterval(scan, SCAN_MS);
    const kick = window.setTimeout(scan, 1200);
    return () => { cancelled = true; window.clearInterval(t); window.clearTimeout(kick); };
  }, [chapter]);

  // Recompute suggestions when signals or concepts change (cheap).
  useEffect(() => {
    setSuggestions(buildSuggestions(chapter, signals, concepts));
  }, [chapter, signals, concepts]);

  // Listen to already-emitted reader events → action counters.
  useEffect(() => {
    const onAction = (ev: Event) => {
      const detail = (ev as CustomEvent<{ action?: string }>).detail;
      const map: Record<string, keyof ReaderSignals["actions"]> = {
        highlight: "highlights",
        note: "notes",
        flashcards: "flashcards",
        quiz: "quizzes",
        ask: "ramanAsks",
        explain: "ramanAsks",
        simplify: "ramanAsks",
        example: "ramanAsks",
      };
      const k = detail?.action && map[detail.action];
      if (k) {
        bumpAction(chapter, k);
        setSignals(loadSignals(chapter));
      }
    };
    const onAsk = () => { bumpAction(chapter, "ramanAsks"); setSignals(loadSignals(chapter)); };
    window.addEventListener("anusandhan:reader-action", onAction as EventListener);
    window.addEventListener("anusandhan:ask-raman", onAsk as EventListener);
    return () => {
      window.removeEventListener("anusandhan:reader-action", onAction as EventListener);
      window.removeEventListener("anusandhan:ask-raman", onAsk as EventListener);
    };
  }, [chapter]);

  // End-of-session summary on unmount, if the session was substantial.
  useEffect(() => {
    return () => {
      const s = loadSignals(chapter);
      if (!summaryShown.current && s.activeSeconds >= MIN_SUMMARY_SECONDS) {
        // Can't render on unmount — persist a flag so next mount surfaces it
        // instead. But we prefer inline: emit a custom event and let the
        // route mount it. Simplest: skip and rely on visibilitychange below.
      }
    };
  }, [chapter]);

  // Show summary on tab-hide when session was substantial.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== "hidden") return;
      const s = loadSignals(chapter);
      if (!summaryShown.current && s.activeSeconds >= MIN_SUMMARY_SECONDS) {
        summaryShown.current = true;
        // Deferred so it appears if/when the tab returns.
        window.setTimeout(() => setSummaryOpen(true), 0);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [chapter]);

  const handleAction = useCallback((s: Suggestion) => {
    if (!s.action) return;
    switch (s.action.kind) {
      case "ask":
        window.dispatchEvent(new CustomEvent("anusandhan:ask-raman", {
          detail: { prompt: `${s.headline} — ${s.action.payload ?? ""} (chapter: ${label})`, chapter: label },
        }));
        break;
      case "flashcards":
        window.dispatchEvent(new CustomEvent("anusandhan:reader-action", {
          detail: { action: "flashcards", chapter: label, text: section ?? label },
        }));
        break;
      case "quiz":
        window.dispatchEvent(new CustomEvent("anusandhan:reader-action", {
          detail: { action: "quiz", chapter: label, text: section ?? label },
        }));
        break;
      case "mindmap":
        window.dispatchEvent(new CustomEvent("anusandhan:reader-action", {
          detail: { action: "mindmap", chapter: label, text: section ?? label },
        }));
        break;
      case "revise":
        window.dispatchEvent(new CustomEvent("anusandhan:reader-action", {
          detail: { action: "revise", chapter: label, text: section ?? label },
        }));
        break;
    }
  }, [label, section]);

  return (
    <>
      <CompanionPanel
        chapter={label}
        currentSection={section}
        concepts={concepts}
        signals={signals}
        suggestions={suggestions}
        onAction={handleAction}
      />
      {summaryOpen && (
        <SessionSummary
          chapter={label}
          signals={signals}
          conceptsLearned={concepts.length}
          onClose={() => setSummaryOpen(false)}
        />
      )}
    </>
  );
}
