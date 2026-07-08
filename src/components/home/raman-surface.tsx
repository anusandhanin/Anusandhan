// Home → Raman surface. Compact entry into the Raman workspace with the
// last chapter context threaded through so Raman opens ready to help.

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Bot, Sparkles } from "lucide-react";
import { getLastChapter, type LastChapter } from "@/lib/classroom-context";

export function RamanSurface() {
  const [last, setLast] = useState<LastChapter | null>(null);
  useEffect(() => { setLast(getLastChapter()); }, []);

  const suggestion = last
    ? `Continue with Raman on ${last.label}`
    : "Ask Raman anything — notes, doubts, mock strategy";

  return (
    <section
      aria-labelledby="raman-surface-heading"
      className="rounded-3xl border border-border/70 bg-gradient-to-br from-violet-50 via-card to-indigo-50/60 dark:from-violet-950/40 dark:via-card dark:to-indigo-950/30 p-5 sm:p-6"
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-violet-600 dark:text-violet-300">
        <Bot className="size-3.5" aria-hidden /> Raman
      </div>
      <div className="mt-2 flex items-center justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h2 id="raman-surface-heading" className="font-heading text-lg sm:text-xl font-semibold text-foreground line-clamp-2">
            {suggestion}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground inline-flex items-center gap-1.5">
            <Sparkles className="size-3" aria-hidden /> Your AI mentor keeps the thread — no re-explaining.
          </p>
        </div>
        <Link
          to="/mentor"
          search={last ? ({ topic: last.label } as any) : undefined}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary shrink-0 hover:underline"
        >
          Open Raman <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
