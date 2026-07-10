import { memo } from "react";
import { Clock, CheckCircle2 } from "lucide-react";
import type { Heading } from "./use-active-heading";

type Props = {
  title?: string;
  subject?: string | null;
  headings: Heading[];
  activeId: string | null;
  pct: number;
  readingMinutes?: number | null;
  onJump: (id: string) => void;
};

export const PremiumSummary = memo(function PremiumSummary({
  title, subject, headings, activeId, pct, readingMinutes, onJump,
}: Props) {
  const remaining = readingMinutes
    ? Math.max(0, Math.round(readingMinutes * (1 - pct / 100)))
    : null;
  const done = pct >= 95;

  return (
    <div className="reader-glass rounded-2xl p-4 space-y-4 text-sm">
      <div>
        {subject && (
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {subject}
          </div>
        )}
        <div className="mt-1 font-semibold text-foreground text-[13px] leading-tight line-clamp-2">
          {title ?? "Reading"}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="font-medium">{pct}% read</span>
          <span className="inline-flex items-center gap-1">
            {done ? (
              <><CheckCircle2 className="size-3 text-emerald-500" /> Complete</>
            ) : remaining !== null ? (
              <><Clock className="size-3" /> ~{remaining} min left</>
            ) : null}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-muted/60 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-brand to-primary transition-transform duration-150 ease-out origin-left"
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>
      </div>

      {headings.length > 0 && (
        <nav aria-label="Outline" className="relative">
          <ul className="relative space-y-0.5 border-l border-border/60 pl-3">
            {headings.map((h) => {
              const active = h.id === activeId;
              return (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => onJump(h.id)}
                    className={
                      "group relative -ml-3 pl-3 py-1 w-full text-left text-[12.5px] leading-snug transition-colors duration-200 " +
                      (active
                        ? "text-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground")
                    }
                    style={{ paddingLeft: `${(h.level - 1) * 8 + 12}px` }}
                  >
                    <span
                      aria-hidden
                      className={
                        "absolute left-[-1px] top-1/2 -translate-y-1/2 w-[2px] rounded-full transition-all duration-200 " +
                        (active ? "h-5 bg-brand opacity-100" : "h-3 bg-transparent opacity-0")
                      }
                    />
                    <span className="line-clamp-2">{h.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
});
