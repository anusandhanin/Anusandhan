/**
 * "Why This Matters" — the adaptive intro card at the top of every Workspace.
 *
 * Answers, in one glance:
 *   • Why am I studying this?
 *   • Why now?
 *   • What should I focus on?
 *   • What happens if I skip this?
 *
 * All statements come from the Adaptive Learning Service (never hard-coded).
 * Below the card we render 2–3 related recommendations that deep-link to
 * their Concept Pages / open in the Workspace.
 */

import { memo, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Sparkles, Clock, ArrowRight, PlayCircle, Compass, AlertTriangle,
} from "lucide-react";
import { getChapterIntelligence, type ChapterIntelligence } from "@/lib/adaptive/workspace-intelligence";
import type { FocusItem, MasteryProfile } from "@/lib/adaptive/service";

const RISK_TONE: Record<MasteryProfile["risk"], { label: string; bg: string; fg: string }> = {
  critical: { label: "Critical",     bg: "bg-red-100",     fg: "text-red-700" },
  high:     { label: "High risk",    bg: "bg-orange-100",  fg: "text-orange-700" },
  review:   { label: "Needs review", bg: "bg-amber-100",   fg: "text-amber-800" },
  stable:   { label: "Stable",       bg: "bg-emerald-100", fg: "text-emerald-700" },
  fresh:    { label: "Fresh",        bg: "bg-sky-100",     fg: "text-sky-700" },
  new:      { label: "New",          bg: "bg-slate-100",   fg: "text-slate-700" },
};

export type WhyThisMattersCardProps = {
  chapter: { slug: string; label: string };
  subject: string | null;
};

export const WhyThisMattersCard = memo(function WhyThisMattersCard({
  chapter, subject,
}: WhyThisMattersCardProps) {
  const q = useQuery({
    queryKey: ["adaptive", "chapter-intel", chapter.slug, subject ?? ""],
    queryFn: () => getChapterIntelligence(chapter, subject),
    staleTime: 30_000,
  });

  // Broadcast adaptive context so Raman becomes chapter-aware without opening a chat.
  useEffect(() => {
    if (!q.data || typeof window === "undefined") return;
    window.dispatchEvent(
      new CustomEvent("anusandhan:adaptive-context", {
        detail: {
          chapter: chapter.label,
          subject,
          primary: q.data.primary,
          recommendations: q.data.recommendations,
          focus: q.data.allFocus,
        },
      }),
    );
  }, [q.data, chapter.label, subject]);

  const intel = q.data;

  return (
    <section
      aria-label="Why this matters"
      className="mx-8 mt-3 rounded-3xl bg-white border border-black/5 p-5 md:p-6"
      style={{ boxShadow: "var(--mk-shadow-1)" }}
    >
      <header className="flex items-center gap-2 mb-3">
        <span
          className="grid place-items-center size-8 rounded-full text-white"
          style={{ background: "color-mix(in oklab, var(--a-yellow) 60%, black)" }}
        >
          <Sparkles className="size-4" strokeWidth={2.4} />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="font-heading text-[15px] font-bold text-[color:var(--warm-ink)]">
            Why this matters
          </h2>
          <p className="text-[11.5px] text-[color:var(--warm-ink)]/60">
            Adaptive · chapter-aware
          </p>
        </div>
      </header>

      {q.isLoading ? (
        <div className="h-20 rounded-2xl bg-[color:var(--warm-ink)]/6 animate-pulse" />
      ) : (
        <>
          <PrimaryStatement intel={intel} chapter={chapter} subject={subject} />
          {intel && intel.recommendations.length > 0 && (
            <div className="mt-4">
              <div className="mk-eyebrow mb-2">
                <Compass className="size-3" />
                Related recommendations
              </div>
              <ul className="space-y-1.5">
                {intel.recommendations.map((r) => (
                  <RecommendationRow key={r.conceptId} item={r} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
});

function PrimaryStatement({
  intel, chapter, subject,
}: {
  intel: ChapterIntelligence | undefined;
  chapter: { slug: string; label: string };
  subject: string | null;
}) {
  const p = intel?.primary;
  if (p) {
    const tone = RISK_TONE[p.profile.risk];
    const days = p.profile.daysSinceReview;
    return (
      <div className="grid gap-3 md:grid-cols-[1fr_auto] items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className={`inline-flex items-center h-5 px-2 rounded-full text-[10.5px] font-semibold ${tone.bg} ${tone.fg}`}>
              {tone.label}
            </span>
            {days != null && (
              <span className="text-[11px] text-[color:var(--warm-ink)]/55">
                {days < 1 ? "Studied today" : `Last studied ${Math.round(days)}d ago`}
              </span>
            )}
            <span className="text-[11px] text-[color:var(--warm-ink)]/55">
              Retention {Math.round(p.profile.retention * 100)}% · Mastery {Math.round(p.profile.mastery * 100)}%
            </span>
          </div>
          <p className="text-[13.5px] text-[color:var(--warm-ink)]/85 leading-relaxed">
            {p.reason}
          </p>
          {(p.profile.risk === "high" || p.profile.risk === "critical") && (
            <p className="mt-1.5 inline-flex items-start gap-1.5 text-[12px] text-[color:var(--warm-ink)]/65">
              <AlertTriangle className="size-3.5 mt-[2px] text-orange-500 shrink-0" />
              Skipping today drops retention further before your next review.
            </p>
          )}
        </div>
        <div className="flex flex-col items-start md:items-end gap-2">
          <span className="inline-flex items-center gap-1 text-[12px] text-[color:var(--warm-ink)]/70">
            <Clock className="size-3.5" /> ~{p.minutesEstimate} min
          </span>
          <Link
            to="/concepts/$conceptId"
            params={{ conceptId: p.conceptId }}
            className="mk-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[color:var(--warm-ink)] text-white text-[12.5px] font-semibold hover:opacity-90 transition"
          >
            <PlayCircle className="size-4" /> Start focus session
          </Link>
        </div>
      </div>
    );
  }
  // No adaptive signal yet for this chapter.
  return (
    <div className="grid gap-3 md:grid-cols-[1fr_auto] items-start">
      <p className="text-[13.5px] text-[color:var(--warm-ink)]/80 leading-relaxed">
        {intel?.fallbackReason ??
          "This chapter is on your active track. Start with a short read, then attempt a few flashcards to seed adaptive tracking."}
        {subject ? ` (${subject} · ${chapter.label})` : ""}
      </p>
      <span className="inline-flex items-center gap-1 text-[12px] text-[color:var(--warm-ink)]/70">
        <Clock className="size-3.5" /> ~{intel?.fallbackMinutes ?? 20} min
      </span>
    </div>
  );
}

function RecommendationRow({ item }: { item: FocusItem }) {
  const tone = RISK_TONE[item.profile.risk];
  return (
    <li>
      <Link
        to="/concepts/$conceptId"
        params={{ conceptId: item.conceptId }}
        className="mk-press group grid grid-cols-[1fr_auto] items-start gap-3 rounded-2xl p-3 bg-[color:var(--warm-ink)]/4 hover:bg-[color:var(--warm-ink)]/8 transition"
      >
        <span className="min-w-0">
          <span className="flex items-center gap-2 flex-wrap">
            <span className="font-heading text-[13.5px] font-bold text-[color:var(--warm-ink)] line-clamp-1">
              {item.title}
            </span>
            <span className={`inline-flex items-center h-5 px-2 rounded-full text-[10.5px] font-semibold ${tone.bg} ${tone.fg}`}>
              {tone.label}
            </span>
          </span>
          <span className="mt-0.5 block text-[12px] text-[color:var(--warm-ink)]/70 leading-snug line-clamp-2">
            {item.reason}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[color:var(--warm-ink)]/60 whitespace-nowrap">
          <Clock className="size-3" /> {item.minutesEstimate}m
          <ArrowRight className="size-3.5 text-[color:var(--warm-ink)]/40 group-hover:text-[color:var(--warm-ink)] transition" />
        </span>
      </Link>
    </li>
  );
}
