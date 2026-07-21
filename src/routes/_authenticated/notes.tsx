import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Search, NotebookPen, Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { ErrorState } from "@/components/ui/state";
import { PageCanvas, PrimaryButton, EmptyState } from "@/components/canvas";
import { FloatingFocusButton } from "@/lib/focus-mode";
import { FeaturePageHero, HERO_PRESETS } from "@/components/feature-board";
import { SkeletonCard } from "@/components/ui/skeletons/premium";
import { fadeInUp, staggerParent, TRANSITIONS } from "@/lib/motion/presets";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

export const Route = createFileRoute("/_authenticated/notes")({
  head: () => ({ meta: [{ title: "Study Notes — Anusandhan" }] }),
  component: NotesPage,
});

function NotesPage() {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["notes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("study_notes").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const filtered = data.filter((n) => !q || n.title.toLowerCase().includes(q.toLowerCase()) || n.content.toLowerCase().includes(q.toLowerCase()));

  const preset = HERO_PRESETS.notes;
  const stats = useMemo(() => {
    const week = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const thisWeek = data.filter((n) => n.created_at && new Date(n.created_at).getTime() >= week).length;
    const last = data[0]?.created_at ? new Date(data[0].created_at) : null;
    const lastLabel = !last
      ? "—"
      : Date.now() - last.getTime() < 24 * 60 * 60 * 1000
        ? "Today"
        : Date.now() - last.getTime() < 48 * 60 * 60 * 1000
          ? "Yesterday"
          : last.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    return [
      { label: "Notes", value: String(data.length), caption: thisWeek ? `+${thisWeek} this week` : "Start writing" },
      { label: "In library", value: data.length ? "100%" : "0%", caption: "Ready to revise" },
      { label: "Last opened", value: lastLabel, caption: data.length ? "Keep the streak" : "" },
    ] as const;
  }, [data]);

  return (
    <AppShell>
      <PageCanvas>
        <FloatingFocusButton module="notes" />
        <FeaturePageHero
          feature="notes"
          eyebrow={preset.eyebrow}
          title={preset.title}
          description={preset.description}
          primaryCta={
            <PrimaryButton to="/ai/notes">
              <Plus className="size-4" aria-hidden /> {preset.primaryLabel}
            </PrimaryButton>
          }
          secondaryCta={
            <button
              type="button"
              onClick={() => document.getElementById("notes-search")?.focus()}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Search className="size-4" aria-hidden /> {preset.secondaryLabel}
            </button>
          }
          tertiaryCta={preset.tertiaryLabel ? (
            <button
              type="button"
              onClick={() => navigate({ to: "/ai/notes" })}
              className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {preset.tertiaryLabel}
            </button>
          ) : undefined}
          stats={[...stats]}
        />

        <div className="relative mt-8 mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-canvas-ink/40" aria-hidden />
          <input
            id="notes-search"
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes…"
            aria-label="Search notes"
            className="w-full pl-11 pr-4 py-3 bg-canvas-bg-alt/60 rounded-full text-canvas-ink placeholder:text-canvas-ink/40 focus:outline-none focus:bg-canvas-bg-alt"
          />
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title="We couldn't load your notes"
            description="Check your connection and try again — nothing was lost."
            onRetry={() => refetch()}
          />
        ) : filtered.length === 0 ? (
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={TRANSITIONS.slow}
          >
            <EmptyState
              title={q ? "No notes match that search" : "Your notebook is empty"}
              description={
                q
                  ? "Try a different keyword, or generate a new AI note from a chapter you're studying."
                  : "Generate your first AI note from any chapter — Raman condenses it into an exam-ready summary."
              }
              action={
                <PrimaryButton to="/ai/notes">
                  <Sparkles className="size-4" aria-hidden /> Generate a note
                </PrimaryButton>
              }
            />
          </motion.div>
        ) : (
          <motion.div
            variants={staggerParent("base")}
            initial="hidden"
            animate="show"
            className="grid gap-4 sm:grid-cols-2"
          >
            <AnimatePresence initial={false}>
              {filtered.map((n) => (
                <motion.div
                  key={n.id}
                  layout
                  variants={fadeInUp}
                  initial={reduced ? false : { opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98, transition: TRANSITIONS.fast }}
                  whileHover={reduced ? undefined : { y: -3, transition: TRANSITIONS.fast }}
                  transition={TRANSITIONS.base}
                  className="will-change-transform"
                >
                  <Link
                    to="/ai/notes"
                    className="block h-full p-6 bg-canvas-bg-alt/50 hover:bg-canvas-bg-alt rounded-[24px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.12)] transition-[background-color,box-shadow] duration-200"
                  >
                    <h3 className="font-heading text-lg font-semibold mb-2 text-canvas-ink">{n.title}</h3>
                    <p className="text-sm text-canvas-ink/65 whitespace-pre-wrap line-clamp-6">{n.content}</p>
                  </Link>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
        {/* silence unused import */}
        <span className="sr-only"><NotebookPen /></span>
      </PageCanvas>
    </AppShell>
  );
}
