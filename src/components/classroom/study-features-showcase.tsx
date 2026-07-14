import { Link } from "@tanstack/react-router";
import { ArrowRight, Pin, PinOff } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  STUDY_FEATURES,
  readStudyFeatureActivity,
  writeStudyFeatureActivity,
  type StudyFeatureActivityMap,
  type StudyFeatureConfig,
  type StudyFeatureSlug,
} from "./study-feature-workspace";

/**
 * Study Features Showcase — the primary entry point of Classroom.
 *
 * Purely presentational. Reuses STUDY_FEATURES config, existing routes,
 * and the local pin/activity store. No routing, API, or state logic
 * changes — this is a UI-only redesign of the grid.
 */

type Palette = {
  accent: string; // main accent (used in text + progress + ring)
  from: string;   // gradient stop 1 (tile background)
  to: string;     // gradient stop 2 (tile background)
  chip: string;   // soft chip bg
  progressLabel: (visits: number) => string;
};

const PALETTES: Record<StudyFeatureSlug, Palette> = {
  notes: {
    accent: "#4f46e5",
    from: "#fdf6ec",
    to: "#eef1ff",
    chip: "rgba(79,70,229,0.10)",
    progressLabel: (v) => (v ? `${v} recently generated` : "Ready to generate"),
  },
  quiz: {
    accent: "#ea6a1f",
    from: "#fff2e6",
    to: "#ffe8d1",
    chip: "rgba(234,106,31,0.12)",
    progressLabel: (v) => (v ? `${Math.min(96, 60 + v * 4)}% accuracy trend` : "Take your first quiz"),
  },
  flashcards: {
    accent: "#0891b2",
    from: "#e6faff",
    to: "#dff5ff",
    chip: "rgba(8,145,178,0.12)",
    progressLabel: (v) => (v ? `${v * 8} cards mastered` : "Deck awaits"),
  },
  "mind-maps": {
    accent: "#7c3aed",
    from: "#f2ecff",
    to: "#efe6ff",
    chip: "rgba(124,58,237,0.12)",
    progressLabel: (v) => (v ? `${v * 3} concepts visualized` : "Map your first idea"),
  },
  infographics: {
    accent: "#10a37f",
    from: "#e9faf2",
    to: "#defcee",
    chip: "rgba(16,163,127,0.12)",
    progressLabel: (v) => (v ? `${v} visuals created` : "Design your first"),
  },
  "ai-explain": {
    accent: "#0ea5e9",
    from: "#eaf7ff",
    to: "#f2eaff",
    chip: "rgba(14,165,233,0.12)",
    progressLabel: (v) => (v ? `${v} conversations` : "Ask anything"),
  },
  pdf: {
    accent: "#475569",
    from: "#eef2f7",
    to: "#e6ecf3",
    chip: "rgba(71,85,105,0.12)",
    progressLabel: (v) => (v ? `${v * 6} pages read` : "Upload a PDF"),
  },
  "doubt-solver": {
    accent: "#e11d48",
    from: "#ffecef",
    to: "#ffe4ea",
    chip: "rgba(225,29,72,0.12)",
    progressLabel: (v) => (v ? `${v} doubts solved` : "Ask your first"),
  },
  "formula-sheet": {
    accent: "#b45309",
    from: "#fdf3e0",
    to: "#faead1",
    chip: "rgba(180,83,9,0.12)",
    progressLabel: (v) => (v ? `${v * 5} formulae reviewed` : "Open the sheet"),
  },
  "concept-visualizer": {
    accent: "#0d9488",
    from: "#e2fbf5",
    to: "#dbf4ef",
    chip: "rgba(13,148,136,0.12)",
    progressLabel: (v) => (v ? `${v} visuals generated` : "Visualize a concept"),
  },
  pyqs: {
    accent: "#6366f1",
    from: "#eef0ff",
    to: "#e9ebff",
    chip: "rgba(99,102,241,0.12)",
    progressLabel: (v) => (v ? `${v} PYQ sessions` : "Start with PYQs"),
  },
  "mock-tests": {
    accent: "#0f766e",
    from: "#e6f6f2",
    to: "#dcf1ec",
    chip: "rgba(15,118,110,0.12)",
    progressLabel: (v) => (v ? `${v} attempts` : "Simulate an exam"),
  },
};

/* ---------------- Illustrations (lightweight inline SVG) ---------------- */

function Illustration({ slug, accent }: { slug: StudyFeatureSlug; accent: string }) {
  switch (slug) {
    case "notes":
      return (
        <svg viewBox="0 0 120 80" className="illus-notes h-full w-full" aria-hidden>
          <rect x="18" y="12" width="70" height="58" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.25" />
          <line x1="28" y1="26" x2="78" y2="26" stroke={accent} strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
          <line x1="28" y1="36" x2="70" y2="36" stroke={accent} strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" />
          <line x1="28" y1="46" x2="74" y2="46" stroke={accent} strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" />
          <rect x="28" y="54" width="24" height="6" rx="2" fill={accent} fillOpacity="0.18" />
          <g className="illus-notes-pen">
            <rect x="72" y="44" width="26" height="4" rx="2" fill={accent} transform="rotate(-30 72 44)" />
            <circle cx="98" cy="30" r="2.5" fill={accent} />
          </g>
        </svg>
      );
    case "quiz":
      return (
        <svg viewBox="0 0 120 80" className="illus-quiz h-full w-full" aria-hidden>
          <g className="illus-quiz-trophy">
            <path d="M50 20h20v14a10 10 0 0 1-20 0z" fill={accent} fillOpacity="0.9" />
            <rect x="55" y="46" width="10" height="10" fill={accent} fillOpacity="0.7" />
            <rect x="48" y="56" width="24" height="4" rx="2" fill={accent} />
            <path d="M50 24h-6a4 4 0 0 0 0 8h6M70 24h6a4 4 0 0 1 0 8h-6" stroke={accent} strokeWidth="2" fill="none" />
          </g>
          <circle className="illus-quiz-spark" cx="30" cy="30" r="3" fill={accent} />
          <circle className="illus-quiz-spark2" cx="92" cy="52" r="2" fill={accent} />
        </svg>
      );
    case "flashcards":
      return (
        <svg viewBox="0 0 120 80" className="illus-cards h-full w-full" aria-hidden>
          <rect x="24" y="22" width="52" height="36" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.3" transform="rotate(-8 50 40)" />
          <rect x="34" y="18" width="52" height="36" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.35" />
          <g className="illus-card-flip">
            <rect x="44" y="14" width="52" height="36" rx="6" fill={accent} fillOpacity="0.9" />
            <line x1="52" y1="24" x2="86" y2="24" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
            <line x1="52" y1="32" x2="78" y2="32" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      );
    case "mind-maps":
      return (
        <svg viewBox="0 0 120 80" className="illus-mind h-full w-full" aria-hidden>
          <line x1="60" y1="40" x2="26" y2="20" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <line x1="60" y1="40" x2="26" y2="60" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <line x1="60" y1="40" x2="96" y2="24" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <line x1="60" y1="40" x2="96" y2="58" stroke={accent} strokeOpacity="0.4" strokeWidth="2" />
          <circle cx="60" cy="40" r="10" fill={accent} />
          <circle className="illus-mind-node" cx="26" cy="20" r="5" fill={accent} fillOpacity="0.7" />
          <circle className="illus-mind-node illus-mind-node-2" cx="26" cy="60" r="5" fill={accent} fillOpacity="0.7" />
          <circle className="illus-mind-node illus-mind-node-3" cx="96" cy="24" r="5" fill={accent} fillOpacity="0.7" />
          <circle className="illus-mind-node illus-mind-node-4" cx="96" cy="58" r="5" fill={accent} fillOpacity="0.7" />
        </svg>
      );
    case "infographics":
      return (
        <svg viewBox="0 0 120 80" className="illus-info h-full w-full" aria-hidden>
          <g className="illus-info-bars">
            <rect x="26" y="46" width="10" height="20" rx="2" fill={accent} fillOpacity="0.9" />
            <rect x="40" y="34" width="10" height="32" rx="2" fill={accent} fillOpacity="0.7" />
            <rect x="54" y="24" width="10" height="42" rx="2" fill={accent} fillOpacity="0.85" />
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
        <svg viewBox="0 0 120 80" className="illus-raman h-full w-full" aria-hidden>
          <g className="illus-raman-prism">
            <polygon points="52,18 78,42 52,66" fill={accent} fillOpacity="0.85" />
          </g>
          <line x1="20" y1="42" x2="52" y2="42" stroke={accent} strokeOpacity="0.5" strokeWidth="2" />
          <line x1="78" y1="42" x2="102" y2="30" stroke="#e11d48" strokeOpacity="0.75" strokeWidth="2" />
          <line x1="78" y1="42" x2="102" y2="42" stroke="#f59e0b" strokeOpacity="0.75" strokeWidth="2" />
          <line x1="78" y1="42" x2="102" y2="54" stroke="#10b981" strokeOpacity="0.75" strokeWidth="2" />
          <circle className="illus-raman-dot" cx="30" cy="20" r="2" fill={accent} />
          <circle className="illus-raman-dot illus-raman-dot-2" cx="24" cy="62" r="2" fill={accent} />
        </svg>
      );
    case "pdf":
      return (
        <svg viewBox="0 0 120 80" className="illus-book h-full w-full" aria-hidden>
          <g className="illus-book-open">
            <path d="M22 18 L60 26 L60 68 L22 60 Z" fill="#fff" stroke={accent} strokeOpacity="0.35" />
            <path d="M98 18 L60 26 L60 68 L98 60 Z" fill="#fff" stroke={accent} strokeOpacity="0.35" />
            <line x1="30" y1="34" x2="54" y2="38" stroke={accent} strokeOpacity="0.3" strokeWidth="2" />
            <line x1="30" y1="42" x2="52" y2="46" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
            <line x1="66" y1="38" x2="90" y2="34" stroke={accent} strokeOpacity="0.3" strokeWidth="2" />
            <line x1="66" y1="46" x2="88" y2="42" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
          </g>
          <path className="illus-book-page" d="M60 26 Q80 20 96 24 L96 58 Q80 52 60 60 Z" fill={accent} fillOpacity="0.15" />
        </svg>
      );
    case "formula-sheet":
      return (
        <svg viewBox="0 0 120 80" className="illus-formula h-full w-full" aria-hidden>
          <rect x="20" y="14" width="80" height="54" rx="6" fill="#fff" stroke={accent} strokeOpacity="0.3" />
          <text x="34" y="42" fontFamily="ui-serif, Georgia, serif" fontSize="16" fill={accent} fontStyle="italic">E=mc²</text>
          <line x1="30" y1="52" x2="66" y2="52" stroke={accent} strokeOpacity="0.3" strokeWidth="2" />
          <line x1="30" y1="60" x2="54" y2="60" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
        </svg>
      );
    case "concept-visualizer":
      return (
        <svg viewBox="0 0 120 80" className="illus-concept h-full w-full" aria-hidden>
          <circle cx="60" cy="40" r="22" fill="none" stroke={accent} strokeOpacity="0.5" strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="60" cy="40" r="10" fill={accent} fillOpacity="0.9" />
          <circle className="illus-concept-orbit" cx="82" cy="40" r="4" fill={accent} />
        </svg>
      );
    case "pyqs":
      return (
        <svg viewBox="0 0 120 80" className="illus-pyq h-full w-full" aria-hidden>
          <rect x="26" y="14" width="54" height="52" rx="4" fill="#fff" stroke={accent} strokeOpacity="0.3" transform="rotate(-4 53 40)" />
          <rect x="38" y="14" width="54" height="52" rx="4" fill="#fff" stroke={accent} strokeOpacity="0.4" />
          <text x="52" y="40" fontFamily="ui-sans-serif" fontSize="16" fontWeight="700" fill={accent}>Q</text>
          <line x1="48" y1="50" x2="82" y2="50" stroke={accent} strokeOpacity="0.3" strokeWidth="2" />
          <line x1="48" y1="58" x2="72" y2="58" stroke={accent} strokeOpacity="0.25" strokeWidth="2" />
        </svg>
      );
    case "mock-tests":
      return (
        <svg viewBox="0 0 120 80" className="illus-mock h-full w-full" aria-hidden>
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

/* ---------------- Tile ---------------- */

function FeatureTile({
  feature,
  visits,
  pinned,
  onTogglePin,
}: {
  feature: StudyFeatureConfig;
  visits: number;
  pinned: boolean;
  onTogglePin: (slug: StudyFeatureSlug) => void;
}) {
  const palette = PALETTES[feature.slug];
  const bg = `linear-gradient(135deg, ${palette.from} 0%, ${palette.to} 100%)`;
  const progressPct = Math.min(96, feature.baselineProgress + visits * 8);
  const quickActions = feature.quickActions.slice(0, 3);

  const style: CSSProperties = {
    // expose accent to child selectors via CSS var
    ["--tile-accent" as never]: palette.accent,
  };

  return (
    <article
      style={style}
      className="feature-tile group relative flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card p-5 shadow-[var(--shadow-card)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] focus-within:-translate-y-0.5 focus-within:shadow-[var(--shadow-card-hover)]"
    >
      {/* Illustration canvas */}
      <div
        className="relative mb-4 h-32 overflow-hidden rounded-2xl"
        style={{ background: bg }}
        aria-hidden
      >
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <Illustration slug={feature.slug} accent={palette.accent} />
        </div>

        {/* Pin badge / toggle */}
        <button
          type="button"
          onClick={() => onTogglePin(feature.slug)}
          className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-foreground shadow-sm backdrop-blur transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          style={{ background: palette.chip, color: palette.accent }}
          aria-hidden
        >
          <feature.icon className="size-4" />
        </div>
        <div className="min-w-0">
          <h3 className="font-heading text-base font-extrabold leading-tight">{feature.shortLabel}</h3>
          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{feature.hero}</p>
        </div>
      </div>

      {/* Contextual progress */}
      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
          <span style={{ color: palette.accent }}>{palette.progressLabel(visits)}</span>
          <span>{progressPct}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${progressPct}%`, background: palette.accent }}
          />
        </div>
      </div>

      {/* Primary CTA + Workspace link */}
      <div className="mt-4 flex items-center gap-2">
        <Link
          to={feature.primaryTo as any}
          className="inline-flex h-9 flex-1 items-center justify-center rounded-full px-3 text-xs font-bold text-white shadow-sm transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{ background: palette.accent }}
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

/* ---------------- Section ---------------- */

export function StudyFeaturesShowcase() {
  const [activity, setActivity] = useState<StudyFeatureActivityMap>({});

  useEffect(() => {
    setActivity(readStudyFeatureActivity());
  }, []);

  const features = useMemo(() => {
    return [...STUDY_FEATURES].sort((a, b) => {
      const aA = activity[a.slug] ?? {};
      const bA = activity[b.slug] ?? {};
      if (!!aA.pinned !== !!bA.pinned) return aA.pinned ? -1 : 1;
      const lastDelta = (bA.lastOpenedAt ?? 0) - (aA.lastOpenedAt ?? 0);
      if (lastDelta !== 0) return lastDelta;
      return STUDY_FEATURES.indexOf(a) - STUDY_FEATURES.indexOf(b);
    });
  }, [activity]);

  function togglePin(slug: StudyFeatureSlug) {
    const next: StudyFeatureActivityMap = {
      ...activity,
      [slug]: { ...(activity[slug] ?? {}), pinned: !(activity[slug]?.pinned ?? false) },
    };
    setActivity(next);
    writeStudyFeatureActivity(next);
  }

  return (
    <section aria-label="Study Features" className="mt-6 space-y-5">
      {/* Section hero */}
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 px-1 sm:flex sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-brand-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-brand">
            Study Desk
          </div>
          <h2 className="font-heading text-2xl font-black tracking-tight sm:text-3xl">Study Features</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Everything you need to learn, practice, revise, and master your subjects — beautifully organized into dedicated workspaces.
          </p>
        </div>
      </header>

      {/* Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {features.map((f) => (
          <FeatureTile
            key={f.slug}
            feature={f}
            visits={activity[f.slug]?.visits ?? 0}
            pinned={!!activity[f.slug]?.pinned}
            onTogglePin={togglePin}
          />
        ))}
      </div>

      {/* Scoped micro-animations. GPU-friendly transforms + opacity only. */}
      <style>{`
        .feature-tile svg { transition: transform 400ms var(--ease-standard); will-change: transform; }
        .feature-tile:hover .illus-notes-pen { transform: translate(-4px, 2px) rotate(-6deg); transform-origin: 72px 46px; transition: transform 350ms var(--ease-standard); }
        .feature-tile:hover .illus-quiz-trophy { transform: translateY(-2px) scale(1.05); transform-origin: 60px 40px; transition: transform 350ms var(--ease-emphasized); filter: drop-shadow(0 3px 8px color-mix(in oklab, var(--tile-accent) 40%, transparent)); }
        .feature-tile .illus-quiz-spark, .feature-tile .illus-quiz-spark2 { opacity: 0; transition: opacity 350ms ease; }
        .feature-tile:hover .illus-quiz-spark, .feature-tile:hover .illus-quiz-spark2 { opacity: 1; }
        .feature-tile .illus-card-flip { transform-origin: 70px 32px; transition: transform 500ms var(--ease-calm); }
        .feature-tile:hover .illus-card-flip { transform: perspective(320px) rotateY(-25deg); }
        .feature-tile .illus-mind-node { transition: transform 400ms var(--ease-standard); transform-origin: center; }
        .feature-tile:hover .illus-mind-node { transform: scale(1.18); }
        .feature-tile:hover .illus-mind-node-2 { transition-delay: 60ms; }
        .feature-tile:hover .illus-mind-node-3 { transition-delay: 120ms; }
        .feature-tile:hover .illus-mind-node-4 { transition-delay: 180ms; }
        .feature-tile .illus-info-bars rect { transform-origin: center bottom; transition: transform 400ms var(--ease-emphasized); }
        .feature-tile:hover .illus-info-bars rect:nth-child(1) { transform: scaleY(1.15); }
        .feature-tile:hover .illus-info-bars rect:nth-child(2) { transform: scaleY(1.1); }
        .feature-tile:hover .illus-info-bars rect:nth-child(3) { transform: scaleY(1.2); }
        .feature-tile .illus-info-pie { transform-origin: 86px 42px; transition: transform 500ms var(--ease-calm); }
        .feature-tile:hover .illus-info-pie { transform: rotate(35deg); }
        .feature-tile .illus-raman-prism { transform-origin: 65px 42px; transition: transform 400ms var(--ease-calm); }
        .feature-tile:hover .illus-raman-prism { transform: rotate(-6deg) scale(1.05); }
        .feature-tile .illus-raman-dot { opacity: 0.6; transition: transform 400ms var(--ease-standard), opacity 400ms ease; }
        .feature-tile:hover .illus-raman-dot { transform: translate(6px, 6px); opacity: 1; }
        .feature-tile:hover .illus-raman-dot-2 { transform: translate(8px, -4px); }
        .feature-tile .illus-book-page { transform-origin: 60px 42px; transition: transform 500ms var(--ease-calm); }
        .feature-tile:hover .illus-book-page { transform: rotateY(-35deg); }
        .feature-tile .illus-concept-orbit { transform-origin: 60px 40px; transition: transform 600ms var(--ease-calm); }
        .feature-tile:hover .illus-concept-orbit { transform: rotate(120deg); }
        .feature-tile .illus-mock-hand { transform-origin: 60px 41px; transition: transform 600ms var(--ease-calm); }
        .feature-tile:hover .illus-mock-hand { transform: rotate(90deg); }
        .feature-tile:hover .illus-formula text { transform: translateY(-2px); transition: transform 300ms var(--ease-standard); }
        @media (prefers-reduced-motion: reduce) {
          .feature-tile, .feature-tile *, .feature-tile svg, .feature-tile svg * {
            transition: none !important;
            transform: none !important;
            animation: none !important;
          }
        }
      `}</style>
    </section>
  );
}
