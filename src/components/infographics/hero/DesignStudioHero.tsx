/**
 * Design Studio Hero — Infographics.
 *
 * Replaces the static "Visual learning studio" banner with a living design
 * surface: cards rearrange, palettes cycle, charts morph, a print preview
 * scales in. Zero business logic — every action is a callback.
 */
import { motion, useReducedMotion } from "framer-motion";
import {
  Sparkles, Grid3x3, Printer, Layers, Palette, TrendingUp, ArrowRight,
} from "lucide-react";
import { Floating, Pulse, ProgressFill } from "@/components/feature-board/animations/primitives";
import { StudioStatChip } from "@/components/studio-hero/StudioStatChip";

interface Stats {
  total: number;
  recent: number;
  views: number;
  downloads: number;
  topics: number;
}

export function DesignStudioHero({
  stats,
  onGenerate,
  onBrowseTemplates,
}: {
  stats: Stats;
  onGenerate: () => void;
  onBrowseTemplates: () => void;
}) {
  const reduce = useReducedMotion();

  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-brand-soft/40 via-background to-background shadow-[0_20px_80px_-40px_rgba(15,23,42,0.25)]"
      aria-label="Infographics design studio"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(1200px 400px at 15% -10%, color-mix(in oklab, var(--primary) 12%, transparent), transparent 60%), radial-gradient(900px 400px at 100% 110%, color-mix(in oklab, var(--primary) 10%, transparent), transparent 60%)",
        }}
      />

      <div className="relative grid gap-6 p-5 sm:p-6 lg:p-8 xl:grid-cols-[1.15fr_1fr]">
        {/* Left — copy + CTAs + live counters */}
        <div className="flex flex-col gap-5">
          <header className="flex flex-col gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand">
              <Sparkles className="mr-1 inline size-3" /> Visual design studio
            </p>
            <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight md:text-4xl xl:text-[46px]">
              Turn any topic into printable visual notes
            </h1>
            <p className="max-w-xl text-sm text-muted-foreground md:text-[15px]">
              Beautiful infographics, cheat sheets and one-pagers — designed like a studio, printed like a textbook.
            </p>
          </header>

          <div className="flex flex-wrap items-center gap-2">
            <StudioStatChip label="Recent visual notes" value={stats.recent} />
            <StudioStatChip label="Library" value={stats.total} />
            <StudioStatChip label="Topics" value={stats.topics} />
            {stats.downloads > 0 && <StudioStatChip label="Downloads" value={stats.downloads} tone="success" />}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={onGenerate} className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand/20 transition hover:opacity-90">
              <Sparkles className="size-4" /> Generate infographic
              <ArrowRight className="size-4" />
            </button>
            <button onClick={onBrowseTemplates} className="inline-flex h-11 items-center gap-2 rounded-full border border-border/70 bg-background px-5 text-sm font-medium transition hover:bg-muted">
              <Grid3x3 className="size-4" /> Browse templates
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Palette className="size-3.5" /> 16 palettes</span>
            <span className="inline-flex items-center gap-1.5"><Layers className="size-3.5" /> 16 templates</span>
            <span className="inline-flex items-center gap-1.5"><Printer className="size-3.5" /> Print-ready PDF</span>
          </div>
        </div>

        {/* Right — living design canvas */}
        <div className="relative min-h-[340px] overflow-hidden rounded-2xl border border-border/60 bg-card/70 backdrop-blur-sm">
          <DesignCanvasStage reduce={reduce} />
        </div>
      </div>
    </section>
  );
}

/* ---------- Animated design canvas ---------- */

const PALETTES = [
  { primary: "#0ea5e9", accent: "#7c3aed", bg: "#f0f9ff" },
  { primary: "#f97316", accent: "#dc2626", bg: "#fff7ed" },
  { primary: "#10b981", accent: "#0891b2", bg: "#ecfdf5" },
  { primary: "#a855f7", accent: "#ec4899", bg: "#faf5ff" },
];

function DesignCanvasStage({ reduce }: { reduce: boolean | null }) {
  return (
    <div className="relative h-full min-h-[340px] w-full p-4">
      {/* Floating print preview */}
      <Floating amplitude={4} duration={7}>
        <PrintPreview />
      </Floating>

      {/* Palette swatch cycler */}
      <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 p-1.5 backdrop-blur">
        {PALETTES.map((p, i) => (
          <motion.span
            key={i}
            className="block size-3 rounded-full"
            style={{ background: p.primary }}
            animate={reduce ? {} : { scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 5, repeat: Infinity, delay: i * 1.2, ease: "easeInOut" }}
          />
        ))}
      </div>

      {/* Corner card: chart morph */}
      <div className="absolute bottom-3 left-3 w-40 rounded-xl border border-border/60 bg-background/85 p-3 shadow-md backdrop-blur">
        <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          <TrendingUp className="size-3" /> Chart morph
        </div>
        <MorphingChart reduce={reduce} />
      </div>

      {/* Corner card: layout snap */}
      <div className="absolute bottom-3 right-3 w-40 rounded-xl border border-border/60 bg-background/85 p-3 shadow-md backdrop-blur">
        <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          <Layers className="size-3" /> Auto-layout
        </div>
        <SnappingLayout reduce={reduce} />
      </div>
    </div>
  );
}

function PrintPreview() {
  return (
    <div className="mx-auto mt-3 w-56 rounded-lg border border-border/70 bg-white p-3 shadow-xl">
      {/* header bar */}
      <motion.div
        className="mb-2 h-2 w-2/3 rounded-full"
        style={{ background: "linear-gradient(90deg, #0ea5e9, #7c3aed)" }}
        animate={{ width: ["50%", "70%", "60%", "50%"] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="mb-3 h-1.5 w-1/3 rounded-full bg-slate-200" />

      {/* grid cards that rearrange */}
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <motion.div
            key={i}
            className="aspect-square rounded"
            initial={false}
            animate={{
              backgroundColor: [
                "rgba(14,165,233,0.25)",
                "rgba(124,58,237,0.25)",
                "rgba(16,185,129,0.25)",
                "rgba(14,165,233,0.25)",
              ],
              scale: [1, 1.05, 1],
            }}
            transition={{ duration: 6, repeat: Infinity, delay: i * 0.3, ease: "easeInOut" }}
          />
        ))}
      </div>

      {/* progress fill */}
      <div className="mt-3">
        <ProgressFill color="#0ea5e9" height={3} duration={7} />
      </div>
      <div className="mt-1 flex justify-end">
        <Pulse duration={3}>
          <span className="text-[9px] font-semibold text-brand">PRINT READY</span>
        </Pulse>
      </div>
    </div>
  );
}

function MorphingChart({ reduce }: { reduce: boolean | null }) {
  const bars = [0.4, 0.75, 0.55, 0.9, 0.6];
  return (
    <div className="flex h-12 items-end gap-1">
      {bars.map((v, i) => (
        <motion.div
          key={i}
          className="flex-1 rounded-t-sm bg-gradient-to-t from-brand to-brand/40"
          initial={reduce ? false : { height: "10%" }}
          animate={{ height: [`${v * 100}%`, `${(1 - v) * 100 + 20}%`, `${v * 100}%`] }}
          transition={{ duration: 6, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

function SnappingLayout({ reduce }: { reduce: boolean | null }) {
  return (
    <div className="grid h-12 grid-cols-3 gap-1">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <motion.div
          key={i}
          className="rounded-sm bg-primary/25"
          initial={reduce ? false : { opacity: 0, scale: 0.6 }}
          animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1, 0.9] }}
          transition={{ duration: 4, repeat: Infinity, delay: i * 0.25, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}
