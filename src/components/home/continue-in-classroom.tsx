// Home ↔ Classroom bridge: surfaces the last opened chapter with a
// one-click resume into the V3 Classroom (/classroom/$chapter). This is
// the canonical entry point students should use to jump back into their
// active learning workspace, ahead of legacy /study-hub deep links.

import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Compass, GraduationCap } from "lucide-react";
import { getLastChapter, type LastChapter } from "@/lib/classroom-context";
import { V3_STAGES, type V3Stage } from "@/components/classroom/workspace-shell";

const isV3Stage = (s: unknown): s is V3Stage =>
  typeof s === "string" && V3_STAGES.some((v) => v.id === s);

export function ContinueInClassroom() {
  const [last, setLast] = useState<LastChapter | null>(null);
  useEffect(() => { setLast(getLastChapter()); }, []);

  if (!last) return null;
  const stage: V3Stage = isV3Stage(last.stage) ? last.stage : "learn";
  const stageMeta = V3_STAGES.find((s) => s.id === stage)!;

  return (
    <Link
      to="/classroom/$chapter"
      params={{ chapter: last.slug }}
      search={{ stage }}
      className="group block rounded-2xl border border-border/60 bg-card p-5 sm:p-6 shadow-[var(--shadow-card,0_1px_2px_rgba(0,0,0,0.04))] hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop,0_24px_48px_-24px_rgba(15,23,42,0.28))] transition-[transform,box-shadow] duration-[220ms] [transition-timing-function:var(--ease-calm)] motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`Continue Classroom: ${last.label}`}
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
        <Compass className="size-3.5" aria-hidden /> Continue in Classroom
      </div>
      <div className="mt-2 flex items-center justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-foreground leading-tight truncate">
            {last.label}
          </h2>
          <div className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <GraduationCap className="size-3.5" aria-hidden />
            <span>Stage · {stageMeta.label}</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary shrink-0">
          Resume <ArrowRight className="size-4 group-hover:translate-x-0.5 transition-transform" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
