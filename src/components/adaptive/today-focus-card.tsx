/**
 * Today's Focus — adaptive, explainable study list.
 *
 * Every item shows a plain-English reason (never the raw formula) plus an
 * estimated minute count. Data source: `src/lib/adaptive/service.ts`.
 */

import { memo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, ArrowRight, Clock, RefreshCw } from "lucide-react";
import { getTodayFocus, type MasteryProfile } from "@/lib/adaptive/service";
import type { FocusItem } from "@/lib/adaptive/service";

const RISK_TONE: Record<MasteryProfile["risk"], { label: string; bg: string; fg: string }> = {
  critical: { label: "Critical",     bg: "bg-red-100",     fg: "text-red-700" },
  high:     { label: "High risk",    bg: "bg-orange-100",  fg: "text-orange-700" },
  review:   { label: "Needs review", bg: "bg-amber-100",   fg: "text-amber-800" },
  stable:   { label: "Stable",       bg: "bg-emerald-100", fg: "text-emerald-700" },
  fresh:    { label: "Fresh",        bg: "bg-sky-100",     fg: "text-sky-700" },
  new:      { label: "New",          bg: "bg-slate-100",   fg: "text-slate-700" },
};

export type TodayFocusCardProps = {
  limit?: number;
  className?: string;
};

export const TodayFocusCard = memo(function TodayFocusCard({ limit = 3, className }: TodayFocusCardProps) {
  const q = useQuery({
    queryKey: ["adaptive", "today-focus", limit],
    queryFn: () => getTodayFocus(limit),
    staleTime: 30_000,
  });
  const items = q.data ?? [];

  return (
    <section
      aria-label="Today's Focus"
      className={`rounded-3xl bg-white border border-black/5 p-5 md:p-6 ${className ?? ""}`}
      style={{ boxShadow: "var(--mk-shadow-1)" }}
    >
      <header className="flex items-center gap-2 mb-4">
        <span className="grid place-items-center size-8 rounded-full bg-[color:var(--warm-ink)] text-white">
          <Sparkles className="size-4" strokeWidth={2.4} />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="font-heading text-[15px] font-bold text-[color:var(--warm-ink)]">
            Today's focus
          </h2>
          <p className="text-[11.5px] text-[color:var(--warm-ink)]/60">
            Adaptive · updated {q.isFetching ? "now…" : "just now"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => q.refetch()}
          className="mk-press h-7 w-7 grid place-items-center rounded-full text-[color:var(--warm-ink)]/60 hover:bg-[color:var(--warm-ink)]/8"
          aria-label="Refresh"
        >
          <RefreshCw className="size-3.5" />
        </button>
      </header>

      {q.isLoading ? (
        <Skeleton />
      ) : items.length === 0 ? (
        <EmptyState />
      ) : (
        <ol className="space-y-2.5">
          {items.map((it, i) => (
            <FocusRow key={it.conceptId} index={i + 1} item={it} />
          ))}
        </ol>
      )}
    </section>
  );
});

function FocusRow({ index, item }: { index: number; item: FocusItem }) {
  const tone = RISK_TONE[item.profile.risk];
  return (
    <li>
      <Link
        to="/concepts/$conceptId"
        params={{ conceptId: item.conceptId }}
        className="mk-press group grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-2xl p-3 bg-[color:var(--warm-ink)]/4 hover:bg-[color:var(--warm-ink)]/8 transition"
      >
        <span className="grid place-items-center size-7 rounded-full bg-white font-heading text-[12px] font-bold text-[color:var(--warm-ink)]">
          {index}
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2 flex-wrap">
            <span className="font-heading text-[14px] font-bold text-[color:var(--warm-ink)] line-clamp-1">
              {item.title}
            </span>
            <span className={`inline-flex items-center h-5 px-2 rounded-full text-[10.5px] font-semibold ${tone.bg} ${tone.fg}`}>
              {tone.label}
            </span>
          </span>
          <span className="mt-0.5 block text-[12.5px] text-[color:var(--warm-ink)]/75 leading-snug">
            {item.reason}
          </span>
          <span className="mt-1 flex items-center gap-3 text-[11px] text-[color:var(--warm-ink)]/55">
            {item.subject && <span className="line-clamp-1">{item.subject}</span>}
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" /> {item.minutesEstimate} min
            </span>
          </span>
        </span>
        <ArrowRight className="size-4 text-[color:var(--warm-ink)]/40 group-hover:text-[color:var(--warm-ink)] transition mt-1" />
      </Link>
    </li>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-16 rounded-2xl bg-[color:var(--warm-ink)]/6 animate-pulse" />
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <p className="text-[12.5px] text-[color:var(--warm-ink)]/65">
      As you study, Anusandhan will recommend the concepts most worth revisiting here — with an explanation for each.
    </p>
  );
}
