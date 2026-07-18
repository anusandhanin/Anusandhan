/**
 * Flashcards — canonical landing view.
 *
 * Student-first revision home: "Today's Review", "Continue Review",
 * "Needs Attention", memory progress, browse-by-subject, and a single
 * Generate CTA. Not a deck manager.
 */

import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Layers,
  Sparkles,
  TrendingUp,
  Wand2,
} from "lucide-react";
import { PageCanvas } from "@/components/canvas/page-canvas";
import { PageHero } from "@/components/canvas/page-hero";
import { useAuth } from "@/hooks/use-auth";
import { useFlashcards } from "./hooks";
import { ReviewSession } from "./review-session";
import { GenerateSheet } from "./generate-sheet";
import type { Flashcard } from "@/lib/flashcards";

type Session = { queue: Flashcard[]; label: string } | null;

export function FlashcardsHome() {
  const { user } = useAuth();
  const { store, all, buckets, dueToday, rate } = useFlashcards(user?.id);
  const [session, setSession] = useState<Session>(null);
  const [genOpen, setGenOpen] = useState(false);

  const stats = useMemo(() => {
    const total = all.length;
    const mastered = buckets?.mastered.length ?? 0;
    const pct = total ? Math.round((mastered / total) * 100) : 0;
    return { total, mastered, pct };
  }, [all.length, buckets]);

  const bySubject = useMemo(() => {
    const map = new Map<string, Flashcard[]>();
    for (const c of all) {
      if (c.archived) continue;
      const key = c.subject_id ?? c.topic ?? "General";
      const list = map.get(key) ?? [];
      list.push(c);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [all]);

  const start = (queue: Flashcard[], label: string) => {
    if (!queue.length) return;
    setSession({ queue, label });
  };

  if (session) {
    return (
      <ReviewSession
        queue={session.queue}
        onRate={(id, conf) => rate(id, conf)}
        onExit={() => setSession(null)}
      />
    );
  }

  return (
    <PageCanvas>
      <PageHero
        eyebrow="Flashcards"
        title="Revise a little, remember a lot."
        subtitle="Spaced repetition scheduled by Raman. Pick up where you left off, or draft a fresh set."
      />

      {/* Today's Review — hero action */}
      <section className="mt-8">
        <HeroReviewCard
          due={dueToday.length}
          onStart={() => start(dueToday, "Today's Review")}
          onGenerate={() => setGenOpen(true)}
        />
      </section>

      {/* Secondary rows */}
      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <SecondaryCard
          icon={<AlertCircle className="size-4" />}
          accent="text-rose-800 bg-rose-100"
          title="Needs attention"
          subtitle={
            (buckets?.difficult.length ?? 0)
              ? `${buckets!.difficult.length} card${buckets!.difficult.length === 1 ? "" : "s"} you've struggled with`
              : "Nothing flagged. Nice."
          }
          cta="Review these"
          disabled={!buckets?.difficult.length}
          onClick={() => buckets && start(buckets.difficult, "Needs attention")}
        />
        <SecondaryCard
          icon={<TrendingUp className="size-4" />}
          accent="text-emerald-800 bg-emerald-100"
          title="Memory progress"
          subtitle={
            stats.total
              ? `${stats.mastered} of ${stats.total} mastered · ${stats.pct}%`
              : "No cards yet. Generate your first set."
          }
          cta="See recently studied"
          disabled={!buckets?.recent.length}
          onClick={() => buckets && start(buckets.recent, "Recently studied")}
        />
      </section>

      {/* Browse by subject */}
      {bySubject.length > 0 ? (
        <section className="mt-10">
          <header className="flex items-baseline justify-between mb-4">
            <h2 className="font-heading text-xl font-semibold tracking-tight">Your subjects</h2>
            <span className="text-xs text-canvas-ink/60">{bySubject.length} groups</span>
          </header>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bySubject.slice(0, 9).map(([subject, cards]) => (
              <button
                key={subject}
                type="button"
                onClick={() => start(cards, subject)}
                className="text-left p-5 rounded-2xl bg-canvas-bg-alt/60 hover:bg-canvas-bg-alt transition group"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Layers className="size-3.5 text-canvas-ink/50" />
                  <span className="text-[10px] uppercase tracking-[0.18em] font-semibold text-canvas-ink/50">Subject</span>
                </div>
                <div className="font-heading text-lg font-semibold tracking-tight line-clamp-1">{subject}</div>
                <div className="mt-1 text-xs text-canvas-ink/60">{cards.length} card{cards.length === 1 ? "" : "s"}</div>
                <div className="mt-3 text-xs font-semibold text-canvas-ink inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                  Study set <ArrowRight className="size-3.5" />
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Empty state */}
      {stats.total === 0 ? (
        <EmptyState onGenerate={() => setGenOpen(true)} />
      ) : null}

      <GenerateSheet
        open={genOpen}
        userId={user?.id ?? ""}
        store={store}
        onClose={() => setGenOpen(false)}
      />
    </PageCanvas>
  );
}

function HeroReviewCard(props: { due: number; onStart: () => void; onGenerate: () => void }) {
  const { due, onStart, onGenerate } = props;
  const has = due > 0;
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[oklch(0.96_0.02_75)] to-[oklch(0.94_0.03_60)] dark:from-canvas-bg-alt dark:to-canvas-bg-alt/70 p-6 sm:p-10">
      <div className="max-w-2xl">
        <span className="text-[10px] uppercase tracking-[0.18em] font-semibold text-canvas-ink/60">
          {has ? "Today's review" : "Nothing due"}
        </span>
        <h2 className="mt-2 font-heading text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
          {has
            ? `${due} card${due === 1 ? "" : "s"} waiting for you.`
            : "You're caught up for today."}
        </h2>
        <p className="mt-3 text-canvas-ink/70 max-w-lg">
          {has
            ? "Five focused minutes is enough. Rate honestly — Raman schedules the next interval."
            : "Nothing new scheduled. Draft a fresh set or browse a subject to strengthen memory."}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStart}
            disabled={!has}
            className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-canvas-ink text-canvas-bg font-semibold text-sm hover:opacity-90 disabled:opacity-50 transition"
          >
            {has ? "Continue review" : "No cards due"} {has ? <ArrowRight className="size-4" /> : null}
          </button>
          <button
            type="button"
            onClick={onGenerate}
            className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-canvas-bg/70 text-canvas-ink font-semibold text-sm hover:bg-canvas-bg transition"
          >
            <Wand2 className="size-4" /> Generate flashcards
          </button>
        </div>
      </div>
      <Sparkles className="hidden sm:block absolute right-8 top-8 size-8 text-canvas-ink/20" />
    </div>
  );
}

function SecondaryCard(props: {
  icon: React.ReactNode;
  accent: string;
  title: string;
  subtitle: string;
  cta: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const { icon, accent, title, subtitle, cta, disabled, onClick } = props;
  return (
    <div className="rounded-2xl bg-canvas-bg-alt/60 p-6">
      <div className="flex items-center gap-2">
        <span className={`size-7 rounded-full grid place-items-center ${accent}`}>{icon}</span>
        <h3 className="font-heading font-semibold tracking-tight">{title}</h3>
      </div>
      <p className="mt-3 text-sm text-canvas-ink/70">{subtitle}</p>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="mt-4 text-sm font-semibold text-canvas-ink inline-flex items-center gap-1 disabled:opacity-40 hover:underline underline-offset-4"
      >
        {cta} <ArrowRight className="size-3.5" />
      </button>
    </div>
  );
}

function EmptyState({ onGenerate }: { onGenerate: () => void }) {
  return (
    <section className="mt-12 text-center py-16 rounded-3xl bg-canvas-bg-alt/40">
      <div className="size-14 rounded-2xl bg-brand-soft text-brand grid place-items-center mx-auto">
        <Wand2 className="size-6" />
      </div>
      <h2 className="mt-5 font-heading text-2xl font-semibold tracking-tight">Start with your first set.</h2>
      <p className="mt-2 text-canvas-ink/60 max-w-md mx-auto text-sm">
        Type any topic — a chapter, a concept, a definition you keep forgetting — and Raman drafts a study set in seconds.
      </p>
      <button
        type="button"
        onClick={onGenerate}
        className="mt-6 inline-flex items-center gap-2 h-11 px-6 rounded-full bg-canvas-ink text-canvas-bg font-semibold text-sm hover:opacity-90 transition"
      >
        <Sparkles className="size-4" /> Generate flashcards
      </button>
      <div className="mt-4 text-xs text-canvas-ink/50">
        Prefer a full study workflow? <Link to="/classroom" className="underline">Open Classroom</Link>.
      </div>
    </section>
  );
}
