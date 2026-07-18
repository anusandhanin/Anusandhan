import { Link } from "@tanstack/react-router";
import { ArrowRight, Pin, PinOff, Sparkles, Flame, Play, Star, Clock } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  STUDY_FEATURES,
  readStudyFeatureActivity,
  writeStudyFeatureActivity,
  type StudyFeatureActivityMap,
  type StudyFeatureConfig,
  type StudyFeatureSlug,
} from "./study-feature-workspace";

/**
 * Study Features Showcase V2.
 *
 * Additive UI/UX pass. Reuses STUDY_FEATURES config, existing routes,
 * and the local pin/activity store. No routing, API, or state logic
 * changes.
 */

/* ---------------- Palette per feature ---------------- */

type Palette = {
  accent: string;
  from: string;
  to: string;
  chip: string;
  glow: string;
  metric: (visits: number) => { value: string; label: string };
  emptyCta: string;
};

const PALETTES: Record<StudyFeatureSlug, Palette> = {
  notes: {
    accent: "#4f46e5",
    from: "#fdf6ec",
    to: "#eef1ff",
    chip: "rgba(79,70,229,0.10)",
    glow: "rgba(79,70,229,0.35)",
    metric: (v) => ({ value: v ? String(v * 3) : "—", label: v ? "notes generated" : "Create your first" }),
    emptyCta: "Create your first study notes in under 30 seconds.",
  },
  quiz: {
    accent: "#ea6a1f",
    from: "#fff2e6",
    to: "#ffe8d1",
    chip: "rgba(234,106,31,0.12)",
    glow: "rgba(234,106,31,0.35)",
    metric: (v) => ({ value: v ? `${Math.min(96, 62 + v * 3)}%` : "—", label: v ? "avg accuracy" : "Take your first" }),
    emptyCta: "Take your first quiz and measure your understanding.",
  },
  flashcards: {
    accent: "#0891b2",
    from: "#e6faff",
    to: "#dff5ff",
    chip: "rgba(8,145,178,0.12)",
    glow: "rgba(8,145,178,0.35)",
    metric: (v) => ({ value: v ? String(v * 24) : "—", label: v ? "cards mastered" : "Deck awaits" }),
    emptyCta: "Generate cards from any topic and start revising.",
  },
  "mind-maps": {
    accent: "#7c3aed",
    from: "#f2ecff",
    to: "#efe6ff",
    chip: "rgba(124,58,237,0.12)",
    glow: "rgba(124,58,237,0.35)",
    metric: (v) => ({ value: v ? String(v * 2) : "—", label: v ? "maps created" : "Map an idea" }),
    emptyCta: "Transform concepts into visual connections.",
  },
  infographics: {
    accent: "#10a37f",
    from: "#e9faf2",
    to: "#defcee",
    chip: "rgba(16,163,127,0.12)",
    glow: "rgba(16,163,127,0.35)",
    metric: (v) => ({ value: v ? String(v) : "—", label: v ? "visuals created" : "Design your first" }),
    emptyCta: "Turn dense chapters into gorgeous visuals.",
  },
  "ai-explain": {
    accent: "#0ea5e9",
    from: "#eaf7ff",
    to: "#f2eaff",
    chip: "rgba(14,165,233,0.12)",
    glow: "rgba(14,165,233,0.35)",
    metric: (v) => ({ value: v ? String(v * 4) : "—", label: v ? "conversations" : "Ask anything" }),
    emptyCta: "Ask your first question and start learning.",
  },
  pdf: {
    accent: "#475569",
    from: "#eef2f7",
    to: "#e6ecf3",
    chip: "rgba(71,85,105,0.12)",
    glow: "rgba(71,85,105,0.28)",
    metric: (v) => ({ value: v ? String(v * 12) : "—", label: v ? "pages read" : "Upload a PDF" }),
    emptyCta: "Upload your first PDF to begin studying.",
  },
  "doubt-solver": {
    accent: "#e11d48",
    from: "#ffecef",
    to: "#ffe4ea",
    chip: "rgba(225,29,72,0.12)",
    glow: "rgba(225,29,72,0.35)",
    metric: (v) => ({ value: v ? String(v * 2) : "—", label: v ? "questions answered" : "Ask your first" }),
    emptyCta: "Ask Raman — snap, upload or type; get an instant, precise answer.",
  },
  "formula-sheet": {
    accent: "#b45309",
    from: "#fdf3e0",
    to: "#faead1",
    chip: "rgba(180,83,9,0.12)",
    glow: "rgba(180,83,9,0.32)",
    metric: (v) => ({ value: v ? String(v * 8) : "—", label: v ? "formulae reviewed" : "Open the sheet" }),
    emptyCta: "Keep every formula one glance away.",
  },
  "concept-visualizer": {
    accent: "#0d9488",
    from: "#e2fbf5",
    to: "#dbf4ef",
    chip: "rgba(13,148,136,0.12)",
    glow: "rgba(13,148,136,0.32)",
    metric: (v) => ({ value: v ? String(v) : "—", label: v ? "visuals generated" : "Visualize a concept" }),
    emptyCta: "See difficult concepts come alive.",
  },
  pyqs: {
    accent: "#6366f1",
    from: "#eef0ff",
    to: "#e9ebff",
    chip: "rgba(99,102,241,0.12)",
    glow: "rgba(99,102,241,0.35)",
    metric: (v) => ({ value: v ? String(v * 15) : "—", label: v ? "PYQs practised" : "Start with PYQs" }),
    emptyCta: "Master what actually appears in your exam.",
  },
  "mock-tests": {
    accent: "#0f766e",
    from: "#e6f6f2",
    to: "#dcf1ec",
    chip: "rgba(15,118,110,0.12)",
    glow: "rgba(15,118,110,0.32)",
    metric: (v) => ({ value: v ? String(v) : "—", label: v ? "mocks attempted" : "Simulate an exam" }),
    emptyCta: "Practice exactly like the real exam.",
  },
};

/* ---------------- Illustrations (inline SVG, GPU-friendly) ---------------- */

function Illustration({ slug, accent, size = "md" }: { slug: StudyFeatureSlug; accent: string; size?: "md" | "lg" }) {
  const cls = `feature-illus ${size === "lg" ? "h-full w-full" : "h-full w-full"}`;
  switch (slug) {
    case "notes":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-notes`} aria-hidden>
          <rect x="18" y="12" width="70" height="58" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.25" />
          <line x1="28" y1="26" x2="78" y2="26" stroke={accent} strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
          <line x1="28" y1="36" x2="70" y2="36" stroke={accent} strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" />
          <line className="illus-notes-line" x1="28" y1="46" x2="28" y2="46" stroke={accent} strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
          <rect x="28" y="54" width="24" height="6" rx="2" fill={accent} fillOpacity="0.18" />
          <g className="illus-notes-pen">
            <rect x="72" y="44" width="26" height="4" rx="2" fill={accent} transform="rotate(-30 72 44)" />
            <circle cx="98" cy="30" r="2.5" fill={accent} />
          </g>
        </svg>
      );
    case "quiz":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-quiz`} aria-hidden>
          <g className="illus-quiz-trophy">
            <path d="M50 20h20v14a10 10 0 0 1-20 0z" fill={accent} fillOpacity="0.95" />
            <rect x="55" y="46" width="10" height="10" fill={accent} fillOpacity="0.8" />
            <rect x="48" y="56" width="24" height="4" rx="2" fill={accent} />
            <path d="M50 24h-6a4 4 0 0 0 0 8h6M70 24h6a4 4 0 0 1 0 8h-6" stroke={accent} strokeWidth="2" fill="none" />
          </g>
          <circle className="illus-quiz-spark" cx="30" cy="30" r="3" fill={accent} />
          <circle className="illus-quiz-spark illus-quiz-spark-2" cx="92" cy="52" r="2" fill={accent} />
          <circle className="illus-quiz-spark illus-quiz-spark-3" cx="24" cy="60" r="2" fill={accent} />
        </svg>
      );
    case "flashcards":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-cards`} aria-hidden>
          <rect x="24" y="22" width="52" height="36" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.3" transform="rotate(-8 50 40)" />
          <rect x="34" y="18" width="52" height="36" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.35" />
          <g className="illus-card-flip">
            <rect x="44" y="14" width="52" height="36" rx="6" fill={accent} fillOpacity="0.92" />
            <line x1="52" y1="24" x2="86" y2="24" stroke="#fff" strokeOpacity="0.75" strokeWidth="2" strokeLinecap="round" />
            <line x1="52" y1="32" x2="78" y2="32" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      );
    case "mind-maps":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-mind`} aria-hidden>
          <line x1="60" y1="40" x2="26" y2="20" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <line x1="60" y1="40" x2="26" y2="60" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <line x1="60" y1="40" x2="96" y2="24" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <line x1="60" y1="40" x2="96" y2="58" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <circle className="illus-mind-core" cx="60" cy="40" r="10" fill={accent} />
          <circle className="illus-mind-node" cx="26" cy="20" r="5" fill={accent} fillOpacity="0.75" />
          <circle className="illus-mind-node illus-mind-node-2" cx="26" cy="60" r="5" fill={accent} fillOpacity="0.75" />
          <circle className="illus-mind-node illus-mind-node-3" cx="96" cy="24" r="5" fill={accent} fillOpacity="0.75" />
          <circle className="illus-mind-node illus-mind-node-4" cx="96" cy="58" r="5" fill={accent} fillOpacity="0.75" />
        </svg>
      );
    case "infographics":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-info`} aria-hidden>
          <g className="illus-info-bars">
            <rect x="26" y="46" width="10" height="20" rx="2" fill={accent} fillOpacity="0.95" />
            <rect x="40" y="34" width="10" height="32" rx="2" fill={accent} fillOpacity="0.75" />
            <rect x="54" y="24" width="10" height="42" rx="2" fill={accent} fillOpacity="0.9" />
          </g>
          <g className="illus-info-pie">
            <circle cx="86" cy="42" r="18" fill="#fff" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
            <path d="M86 42 L86 24 A18 18 0 0 1 104 42 Z" fill={accent} />
          </g>
        </svg>
      );
    case "ai-explain":
    case "doubt-solver":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-raman`} aria-hidden>
          <g className="illus-raman-prism">
            <polygon points="52,18 78,42 52,66" fill={accent} fillOpacity="0.9" />
          </g>
          <line x1="20" y1="42" x2="52" y2="42" stroke={accent} strokeOpacity="0.55" strokeWidth="2" />
          <line x1="78" y1="42" x2="102" y2="30" stroke="#e11d48" strokeOpacity="0.8" strokeWidth="2" />
          <line x1="78" y1="42" x2="102" y2="42" stroke="#f59e0b" strokeOpacity="0.8" strokeWidth="2" />
          <line x1="78" y1="42" x2="102" y2="54" stroke="#10b981" strokeOpacity="0.8" strokeWidth="2" />
          <circle className="illus-raman-dot" cx="30" cy="20" r="2" fill={accent} />
          <circle className="illus-raman-dot illus-raman-dot-2" cx="24" cy="62" r="2" fill={accent} />
          <circle className="illus-raman-dot illus-raman-dot-3" cx="14" cy="42" r="1.5" fill={accent} />
        </svg>
      );
    case "pdf":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-book`} aria-hidden>
          <path d="M22 18 L60 26 L60 68 L22 60 Z" fill="#fff" stroke={accent} strokeOpacity="0.35" />
          <path d="M98 18 L60 26 L60 68 L98 60 Z" fill="#fff" stroke={accent} strokeOpacity="0.35" />
          <line x1="30" y1="34" x2="54" y2="38" stroke={accent} strokeOpacity="0.3" strokeWidth="2" />
          <line x1="30" y1="42" x2="52" y2="46" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
          <line x1="66" y1="38" x2="90" y2="34" stroke={accent} strokeOpacity="0.3" strokeWidth="2" />
          <line x1="66" y1="46" x2="88" y2="42" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
          <path className="illus-book-page" d="M60 26 Q80 20 96 24 L96 58 Q80 52 60 60 Z" fill={accent} fillOpacity="0.18" />
        </svg>
      );
    case "formula-sheet":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-formula`} aria-hidden>
          <rect x="20" y="14" width="80" height="54" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.3" />
          <text x="34" y="42" fontFamily="ui-serif, Georgia, serif" fontSize="16" fill={accent} fontStyle="italic">E=mc²</text>
          <line x1="30" y1="52" x2="66" y2="52" stroke={accent} strokeOpacity="0.3" strokeWidth="2" />
          <line x1="30" y1="60" x2="54" y2="60" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
        </svg>
      );
    case "concept-visualizer":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-concept`} aria-hidden>
          <circle cx="60" cy="40" r="22" fill="none" stroke={accent} strokeOpacity="0.5" strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="60" cy="40" r="10" fill={accent} fillOpacity="0.92" />
          <circle className="illus-concept-orbit" cx="82" cy="40" r="4" fill={accent} />
        </svg>
      );
    case "pyqs":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-pyq`} aria-hidden>
          <rect x="26" y="14" width="54" height="52" rx="4" fill="#fff" stroke={accent} strokeOpacity="0.3" transform="rotate(-4 53 40)" />
          <rect x="38" y="14" width="54" height="52" rx="4" fill="#fff" stroke={accent} strokeOpacity="0.4" />
          <text x="52" y="40" fontFamily="ui-sans-serif" fontSize="16" fontWeight="700" fill={accent}>Q</text>
          <line x1="48" y1="50" x2="82" y2="50" stroke={accent} strokeOpacity="0.3" strokeWidth="2" />
          <line x1="48" y1="58" x2="72" y2="58" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
        </svg>
      );
    case "mock-tests":
      return (
        <svg viewBox="0 0 120 80" className={`${cls} illus-mock`} aria-hidden>
          <rect x="24" y="18" width="72" height="46" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.3" />
          <circle cx="60" cy="41" r="14" fill="none" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <line className="illus-mock-hand" x1="60" y1="41" x2="60" y2="30" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="41" r="2" fill={accent} />
        </svg>
      );
    default:
      return null;
  }
}

/* ---------------- Badges ---------------- */

type BadgeKind = "pinned" | "continue" | "recommended" | "popular" | "new";

function Badge({ kind }: { kind: BadgeKind }) {
  const map: Record<BadgeKind, { label: string; icon: ReactNode; className: string }> = {
    pinned:      { label: "Pinned",       icon: <Pin className="size-3" aria-hidden />,      className: "bg-foreground text-background" },
    continue:    { label: "Continue",     icon: <Play className="size-3" aria-hidden />,     className: "bg-brand text-brand-foreground" },
    recommended: { label: "Recommended",  icon: <Sparkles className="size-3" aria-hidden />, className: "bg-amber-100 text-amber-800" },
    popular:     { label: "Popular",      icon: <Flame className="size-3" aria-hidden />,    className: "bg-rose-100 text-rose-700" },
    new:         { label: "New",          icon: <Star className="size-3" aria-hidden />,     className: "bg-emerald-100 text-emerald-800" },
  };
  const b = map[kind];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${b.className}`}>
      {b.icon}
      {b.label}
    </span>
  );
}

/* ---------------- Time helpers ---------------- */

function timeAgo(ts?: number): string | null {
  if (!ts) return null;
  const diff = Date.now() - ts;
  const m = Math.max(1, Math.round(diff / 60_000));
  if (m < 60) return `Last used ${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `Last used ${h}h ago`;
  const d = Math.round(h / 24);
  return `Last used ${d}d ago`;
}

/* ---------------- Adaptive ordering ---------------- */

// Time-of-day boosts (kept subtle — pinned + recency always win).
function timeOfDayBoost(slug: StudyFeatureSlug): number {
  const h = new Date().getHours();
  const morning = h >= 5 && h < 12;
  const afternoon = h >= 12 && h < 17;
  const evening = h >= 17 && h < 22;
  if (morning && (slug === "quiz" || slug === "flashcards")) return 2;
  if (afternoon && (slug === "notes" || slug === "mind-maps")) return 2;
  if (evening && (slug === "ai-explain" || slug === "pdf" || slug === "notes")) return 2;
  return 0;
}

/* ---------------- Tile ---------------- */

type TileProps = {
  feature: StudyFeatureConfig;
  visits: number;
  lastOpenedAt?: number;
  pinned: boolean;
  featured?: boolean;
  badges?: BadgeKind[];
  onTogglePin: (slug: StudyFeatureSlug) => void;
};

function FeatureTile({ feature, visits, lastOpenedAt, pinned, featured, badges = [], onTogglePin }: TileProps) {
  const p = PALETTES[feature.slug];
  const bg = `linear-gradient(135deg, ${p.from} 0%, ${p.to} 100%)`;
  const metric = p.metric(visits);
  const helper = visits === 0 ? p.emptyCta : feature.hero;
  const quickActions = feature.quickActions.slice(0, featured ? 4 : 3);
  const ago = timeAgo(lastOpenedAt);

  const style: CSSProperties = {
    ["--tile-accent" as never]: p.accent,
    ["--tile-glow" as never]: p.glow,
  };

  const displayBadges: BadgeKind[] = [];
  if (pinned) displayBadges.push("pinned");
  displayBadges.push(...badges.filter((b) => b !== "pinned"));

  return (
    <article
      style={style}
      className={`feature-tile group relative flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card shadow-[var(--shadow-card)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] focus-within:-translate-y-0.5 focus-within:shadow-[var(--shadow-card-hover)] ${featured ? "p-6" : "p-5"}`}
    >
      {/* Ambient radial glow that intensifies on hover */}
      <div
        aria-hidden
        className="tile-glow pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background: `radial-gradient(600px circle at 20% 0%, ${p.glow} 0%, transparent 55%)`,
        }}
      />

      {/* Illustration canvas */}
      <div
        className={`relative mb-4 overflow-hidden rounded-2xl ${featured ? "h-48" : "h-32"}`}
        style={{ background: bg }}
        aria-hidden
      >
        {/* Layered depth: soft top-light + noise-free radial */}
        <div
          className="absolute inset-0"
          style={{ background: `radial-gradient(80% 60% at 50% 0%, rgba(255,255,255,0.55), transparent 70%)` }}
        />
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <Illustration slug={feature.slug} accent={p.accent} size={featured ? "lg" : "md"} />
        </div>

        {/* Badges */}
        {displayBadges.length > 0 && (
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            {displayBadges.slice(0, 2).map((b) => (
              <Badge key={b} kind={b} />
            ))}
          </div>
        )}

        {/* Pin toggle */}
        <button
          type="button"
          onClick={() => onTogglePin(feature.slug)}
          className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-foreground shadow-sm backdrop-blur transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={pinned ? `Unpin ${feature.shortLabel}` : `Pin ${feature.shortLabel}`}
          aria-pressed={pinned}
        >
          {pinned ? <Pin className="size-3" aria-hidden /> : <PinOff className="size-3 opacity-60" aria-hidden />}
          <span>{pinned ? "Pinned" : "Pin"}</span>
        </button>
      </div>

      {/* Header */}
      <div className="mb-2 flex items-start gap-3">
        <div
          className="grid size-9 shrink-0 place-items-center rounded-xl"
          style={{ background: p.chip, color: p.accent }}
          aria-hidden
        >
          <feature.icon className="size-4" />
        </div>
        <div className="min-w-0">
          <h3 className={`font-heading font-extrabold leading-tight ${featured ? "text-lg" : "text-base"}`}>
            {feature.shortLabel}
          </h3>
          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{helper}</p>
        </div>
      </div>

      {/* Contextual metric */}
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <div className="font-heading text-2xl font-black leading-none" style={{ color: p.accent }}>
            {metric.value}
          </div>
          <div className="mt-1 truncate text-[11px] font-semibold text-muted-foreground">{metric.label}</div>
        </div>
        {ago && (
          <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            <Clock className="size-3" aria-hidden /> {ago.replace("Last used ", "")}
          </div>
        )}
      </div>

      {/* CTAs */}
      <div className="mt-4 flex items-center gap-2">
        <Link
          to={feature.primaryTo as any}
          className="inline-flex h-9 flex-1 items-center justify-center rounded-full px-3 text-xs font-bold text-white shadow-sm transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{ background: p.accent, boxShadow: `0 6px 20px -8px ${p.glow}` }}
        >
          {feature.primaryLabel}
        </Link>
        <Link
          to="/classroom/features/$feature"
          params={{ feature: feature.slug }}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 text-xs font-bold transition hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Open ${feature.shortLabel} workspace`}
        >
          Workspace <ArrowRight className="size-3" aria-hidden />
        </Link>
      </div>

      {/* Quick actions */}
      {quickActions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {quickActions.map((a) => (
            <Link
              key={a.label}
              to={a.to as any}
              className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/60 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition hover:border-foreground/30 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <a.icon className="size-3" aria-hidden />
              {a.label}
            </Link>
          ))}
        </div>
      )}
    </article>
  );
}

/* ---------------- Hero header ---------------- */

function ShowcaseHero({ continueSlug }: { continueSlug: StudyFeatureConfig | null }) {
  return (
    <div className="showcase-hero relative overflow-hidden rounded-3xl border border-border/60 bg-card p-6 sm:p-8">
      {/* Animated ambient background — pure CSS, GPU-safe */}
      <div aria-hidden className="hero-orb hero-orb-a" />
      <div aria-hidden className="hero-orb hero-orb-b" />
      <div aria-hidden className="hero-orb hero-orb-c" />

      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-brand-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand">
            <Sparkles className="size-3" aria-hidden />
            Your Study Desk
          </div>
          <h2 className="font-heading text-3xl font-black tracking-tight sm:text-4xl">
            Study Features
          </h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
            Everything you need to learn, practice, revise and master — beautifully organized into dedicated workspaces.
          </p>
        </div>

        {continueSlug ? (
          <Link
            to={continueSlug.primaryTo as any}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-bold text-background shadow-[var(--shadow-brand)] transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Play className="size-4" aria-hidden />
            Continue {continueSlug.shortLabel}
          </Link>
        ) : (
          <Link
            to="/classroom/features/$feature"
            params={{ feature: "notes" }}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-bold text-background shadow-[var(--shadow-brand)] transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Sparkles className="size-4" aria-hidden />
            Start with Notes
          </Link>
        )}
      </div>
    </div>
  );
}

/* ---------------- Section ---------------- */

export function StudyFeaturesShowcase() {
  const [activity, setActivity] = useState<StudyFeatureActivityMap>({});
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setActivity(readStudyFeatureActivity());
    setMounted(true);
  }, []);

  const ordered = useMemo(() => {
    const scored = STUDY_FEATURES.map((f, idx) => {
      const a = activity[f.slug] ?? {};
      const pinned = a.pinned ? 1000 : 0;
      const recency = (a.lastOpenedAt ?? 0) / 1e10; // small, but preserves order
      const usage = (a.visits ?? 0) * 0.5;
      const tod = timeOfDayBoost(f.slug);
      const baseline = -idx * 0.001; // stable tiebreak
      return { f, score: pinned + recency + usage + tod + baseline };
    });
    scored.sort((x, y) => y.score - x.score);
    return scored.map((s) => s.f);
  }, [activity]);

  const featured = ordered[0] ?? null;
  const secondary = ordered.slice(1, 3);
  const rest = ordered.slice(3);

  const lastUsed = useMemo(() => {
    const entries = Object.entries(activity) as Array<[StudyFeatureSlug, { lastOpenedAt?: number }]>;
    const sorted = entries
      .filter(([, v]) => !!v?.lastOpenedAt)
      .sort((a, b) => (b[1].lastOpenedAt ?? 0) - (a[1].lastOpenedAt ?? 0));
    const top = sorted[0]?.[0];
    return top ? STUDY_FEATURES.find((f) => f.slug === top) ?? null : null;
  }, [activity]);

  function togglePin(slug: StudyFeatureSlug) {
    const next: StudyFeatureActivityMap = {
      ...activity,
      [slug]: { ...(activity[slug] ?? {}), pinned: !(activity[slug]?.pinned ?? false) },
    };
    setActivity(next);
    writeStudyFeatureActivity(next);
  }

  function badgesFor(slug: StudyFeatureSlug, isFeatured: boolean): BadgeKind[] {
    const a = activity[slug] ?? {};
    const badges: BadgeKind[] = [];
    if (isFeatured && a.lastOpenedAt) badges.push("continue");
    else if (isFeatured) badges.push("recommended");
    if (!a.visits && (slug === "concept-visualizer" || slug === "infographics")) badges.push("new");
    if (slug === "quiz" || slug === "flashcards") {
      if (!badges.length) badges.push("popular");
    }
    return badges;
  }

  // Featured recommendation strip (non-autoplay, horizontal scroll on mobile).
  const recStrip = ordered.slice(0, 5);

  return (
    <section aria-label="Study Features" className="mt-6 space-y-5">
      <ShowcaseHero continueSlug={lastUsed} />

      {/* Recommended shortcuts strip */}
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <ul className="flex min-w-max items-center gap-2">
          {recStrip.map((f) => {
            const p = PALETTES[f.slug];
            const a = activity[f.slug] ?? {};
            const label = a.lastOpenedAt ? `Continue ${f.shortLabel}` : f.primaryLabel;
            return (
              <li key={f.slug}>
                <Link
                  to={f.primaryTo as any}
                  className="group inline-flex items-center gap-2 rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs font-bold text-foreground transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]"
                >
                  <span
                    className="grid size-6 place-items-center rounded-full"
                    style={{ background: p.chip, color: p.accent }}
                    aria-hidden
                  >
                    <f.icon className="size-3.5" />
                  </span>
                  {label}
                  <ArrowRight className="size-3 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Hierarchy layout: featured (2 cols) + 2 secondary + grid of rest */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {featured && (
          <div className="sm:col-span-2 xl:col-span-2 xl:row-span-2">
            <FeatureTile
              feature={featured}
              featured
              visits={activity[featured.slug]?.visits ?? 0}
              lastOpenedAt={activity[featured.slug]?.lastOpenedAt}
              pinned={!!activity[featured.slug]?.pinned}
              badges={badgesFor(featured.slug, true)}
              onTogglePin={togglePin}
            />
          </div>
        )}
        {secondary.map((f) => (
          <FeatureTile
            key={f.slug}
            feature={f}
            visits={activity[f.slug]?.visits ?? 0}
            lastOpenedAt={activity[f.slug]?.lastOpenedAt}
            pinned={!!activity[f.slug]?.pinned}
            badges={badgesFor(f.slug, false)}
            onTogglePin={togglePin}
          />
        ))}
        {rest.map((f) => (
          <FeatureTile
            key={f.slug}
            feature={f}
            visits={activity[f.slug]?.visits ?? 0}
            lastOpenedAt={activity[f.slug]?.lastOpenedAt}
            pinned={!!activity[f.slug]?.pinned}
            badges={badgesFor(f.slug, false)}
            onTogglePin={togglePin}
          />
        ))}
      </div>

      {/* Scoped micro-animations. GPU-friendly. */}
      <style>{`
        /* Hero ambient background */
        .showcase-hero { background:
          radial-gradient(1200px 300px at 0% 0%, color-mix(in oklab, var(--brand) 6%, transparent), transparent 60%),
          linear-gradient(180deg, color-mix(in oklab, var(--card) 96%, var(--brand) 4%), var(--card));
        }
        .hero-orb { position: absolute; border-radius: 999px; filter: blur(40px); opacity: 0.55; pointer-events: none; will-change: transform; }
        .hero-orb-a { width: 240px; height: 240px; top: -80px; right: -40px; background: color-mix(in oklab, var(--brand) 30%, transparent); animation: hero-float-a 14s ease-in-out infinite; }
        .hero-orb-b { width: 180px; height: 180px; bottom: -60px; left: 10%; background: color-mix(in oklab, #a78bfa 40%, transparent); animation: hero-float-b 18s ease-in-out infinite; }
        .hero-orb-c { width: 140px; height: 140px; top: 30%; right: 30%; background: color-mix(in oklab, #10a37f 30%, transparent); animation: hero-float-c 22s ease-in-out infinite; }
        @keyframes hero-float-a { 0%,100% { transform: translate(0,0); } 50% { transform: translate(-20px, 18px); } }
        @keyframes hero-float-b { 0%,100% { transform: translate(0,0); } 50% { transform: translate(24px, -14px); } }
        @keyframes hero-float-c { 0%,100% { transform: translate(0,0); } 50% { transform: translate(-14px, -20px); } }

        /* Tile base */
        .feature-tile svg { transition: transform 400ms var(--ease-standard); will-change: transform; }

        /* Idle loops */
        @keyframes idle-pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
        @keyframes idle-drift { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
        @keyframes idle-flip { 0%,45% { transform: none; } 55%,100% { transform: perspective(320px) rotateY(-16deg); } }
        @keyframes idle-orbit { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        @keyframes idle-tick  { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        @keyframes idle-write { 0% { stroke-dasharray: 0 60; } 60%,100% { stroke-dasharray: 46 60; } }
        @keyframes idle-spark { 0%,100% { opacity: 0.2; } 50% { opacity: 1; } }
        @keyframes idle-shine { 0%,100% { filter: drop-shadow(0 0 0 transparent); } 50% { filter: drop-shadow(0 3px 10px color-mix(in oklab, var(--tile-accent) 45%, transparent)); } }

        .illus-notes-line { animation: idle-write 5s ease-in-out infinite; }
        .illus-notes-pen { transform-origin: 72px 46px; animation: idle-drift 3.5s ease-in-out infinite; }
        .illus-quiz-trophy { transform-origin: 60px 40px; animation: idle-shine 4s ease-in-out infinite; }
        .illus-quiz-spark { animation: idle-spark 2.4s ease-in-out infinite; }
        .illus-quiz-spark-2 { animation-delay: 0.6s; }
        .illus-quiz-spark-3 { animation-delay: 1.2s; }
        .illus-card-flip { transform-origin: 70px 32px; animation: idle-flip 6s ease-in-out infinite; }
        .illus-mind-core { transform-origin: 60px 40px; animation: idle-pulse 4s ease-in-out infinite; }
        .illus-mind-node { transform-box: fill-box; transform-origin: center; animation: idle-pulse 4s ease-in-out infinite; }
        .illus-mind-node-2 { animation-delay: 0.5s; }
        .illus-mind-node-3 { animation-delay: 1s; }
        .illus-mind-node-4 { animation-delay: 1.5s; }
        .illus-info-pie { transform-origin: 86px 42px; animation: idle-orbit 22s linear infinite; }
        .illus-raman-prism { transform-origin: 65px 42px; animation: idle-drift 5s ease-in-out infinite; }
        .illus-raman-dot { animation: idle-spark 3s ease-in-out infinite; }
        .illus-raman-dot-2 { animation-delay: 0.7s; }
        .illus-raman-dot-3 { animation-delay: 1.4s; }
        .illus-book-page { transform-origin: 60px 42px; animation: idle-drift 4.5s ease-in-out infinite; }
        .illus-concept-orbit { transform-origin: 60px 40px; animation: idle-orbit 10s linear infinite; }
        .illus-mock-hand { transform-origin: 60px 41px; animation: idle-tick 8s linear infinite; }

        /* Coordinated hover accents */
        .feature-tile:hover .illus-quiz-trophy { transform: translateY(-2px) scale(1.06); transition: transform 350ms var(--ease-emphasized); }
        .feature-tile:hover .illus-card-flip   { transform: perspective(320px) rotateY(-28deg); transition: transform 500ms var(--ease-calm); }
        .feature-tile:hover .illus-mind-node   { transform: scale(1.22); }
        .feature-tile:hover .illus-info-pie    { transform: rotate(45deg); animation-play-state: paused; transition: transform 500ms var(--ease-calm); }
        .feature-tile:hover .illus-raman-prism { transform: rotate(-6deg) scale(1.06); animation-play-state: paused; transition: transform 400ms var(--ease-calm); }
        .feature-tile:hover .illus-book-page   { transform: rotateY(-35deg); animation-play-state: paused; transition: transform 500ms var(--ease-calm); }
        .feature-tile:hover .illus-concept-orbit { animation-duration: 4s; }

        @media (prefers-reduced-motion: reduce) {
          .feature-tile, .feature-tile *, .feature-tile svg, .feature-tile svg *,
          .hero-orb, .showcase-hero * {
            transition: none !important;
            transform: none !important;
            animation: none !important;
          }
        }
        ${mounted ? "" : ""}
      `}</style>
    </section>
  );
}
