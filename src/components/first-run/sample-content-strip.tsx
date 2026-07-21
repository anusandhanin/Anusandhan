/**
 * First-Run — Sample Content strip.
 *
 * Beautiful, clearly-labelled example items shown ONLY when the student
 * has no data yet. Each card links into the matching workspace so the
 * next action is always "create the real thing".
 */

import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { Reveal } from "@/components/ui/reveal";
import { SAMPLE_CONTENT } from "@/lib/first-run";

export function SampleContentStrip() {
  return (
    <section aria-labelledby="samples-title" className="rounded-2xl border border-border bg-card p-5">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 id="samples-title" className="text-sm font-heading font-bold">
            See what Anusandhan can do
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Example content — nothing is added to your library.
          </p>
        </div>
        <span className="text-[10px] uppercase tracking-widest font-semibold text-muted-foreground bg-muted rounded-full px-2 py-0.5">
          Examples
        </span>
      </header>

      <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {SAMPLE_CONTENT.map((item, i) => (
          <Reveal key={item.id} delay={i * 30}>
            <li className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-3 h-full flex flex-col">
              <div className="flex items-center justify-between">
                <span className="text-xl" aria-hidden>{item.emoji}</span>
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  {item.kind}
                </span>
              </div>
              <div className="mt-1.5 text-sm font-heading font-semibold leading-tight">
                {item.title}
              </div>
              <div className="mt-1 text-xs text-muted-foreground leading-snug flex-1">
                {item.summary}
              </div>
              <Link
                to={item.ctaTo}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                {item.ctaLabel} <ArrowRight className="size-3" aria-hidden />
              </Link>
            </li>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
