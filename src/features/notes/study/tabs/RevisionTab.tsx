import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarClock, CheckCircle2, Clock, Radar, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";

import { ProgressRing } from "@/features/notes/dashboard/ProgressRing";
import {
  confidencePercent, difficulty, lastReviewedLabel, masteryPercent,
  nextReviewDate, revisionStage, timeRemaining,
} from "../derive";
import type { StudyNoteRow } from "../types";

export default function RevisionTab({ note }: { note: StudyNoteRow }) {
  const reduce = useReducedMotion();
  const [reviewed, setReviewed] = useState(false);
  const mastery = masteryPercent(note);
  const conf = confidencePercent(note);
  const stage = revisionStage(note);
  const next = nextReviewDate(note);
  const time = timeRemaining(note);
  const diff = difficulty(note);

  return (
    <div className="space-y-8">
      <motion.section
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-6 md:p-7"
      >
        <div className="flex flex-col md:flex-row items-start gap-6">
          <div className="flex items-center gap-5">
            <div className="flex flex-col items-center gap-1">
              <ProgressRing value={mastery} size={80} stroke={7} />
              <div className="text-[11px] font-semibold uppercase tracking-wider text-canvas-ink/55">Mastery</div>
            </div>
            <div className="flex flex-col items-center gap-1">
              <ProgressRing value={conf} size={80} stroke={7} fill="text-sky-500" track="text-sky-100" />
              <div className="text-[11px] font-semibold uppercase tracking-wider text-canvas-ink/55">Confidence</div>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Revision plan</div>
            <h2 className="mt-1 font-heading text-2xl font-semibold text-canvas-ink">
              You're in the <span className="text-emerald-700">{stage}</span> stage
            </h2>
            <p className="mt-2 text-[14px] text-canvas-ink/65 max-w-prose">
              Spaced repetition works best when you review just before you would have forgotten.
              Raman keeps this note on schedule and adjusts based on how confident you feel after each review.
            </p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <FactCell icon={CalendarClock} k="Next review" v={next.toLocaleDateString(undefined, { month: "short", day: "numeric" })} />
              <FactCell icon={Clock}         k="Last reviewed" v={lastReviewedLabel(note)} />
              <FactCell icon={Radar}         k="Difficulty" v={diff} />
              <FactCell icon={Sparkles}      k="Time needed" v={`${time} min`} />
            </div>
          </div>
        </div>
      </motion.section>

      <section className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-6">
        <h3 className="font-heading text-lg font-semibold text-canvas-ink">Mark this review</h3>
        <p className="mt-1 text-[13.5px] text-canvas-ink/60">
          How well do you remember this note right now?
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <ReviewChoice
            tone="rose" icon={ThumbsDown} label="Hard" hint="Show me again soon"
            onClick={() => { setReviewed(true); toast.success("Rescheduled sooner"); }}
          />
          <ReviewChoice
            tone="amber" icon={Sparkles} label="Good" hint="Space it out normally"
            onClick={() => { setReviewed(true); toast.success("Marked as reviewed"); }}
          />
          <ReviewChoice
            tone="emerald" icon={ThumbsUp} label="Easy" hint="Push further away"
            onClick={() => { setReviewed(true); toast.success("Great — mastery boosted"); }}
          />
        </div>
        {reviewed ? (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 text-emerald-700 px-3 py-1.5 text-[12.5px] font-semibold">
            <CheckCircle2 className="size-4" aria-hidden /> Saved for this session
          </div>
        ) : null}
      </section>
    </div>
  );
}

function FactCell({
  icon: Icon, k, v,
}: {
  icon: React.ComponentType<{ className?: string }>;
  k: string;
  v: string;
}) {
  return (
    <div className="rounded-xl bg-canvas-bg/50 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-canvas-ink/55">
        <Icon className="size-3.5 text-canvas-ink/45" aria-hidden /> {k}
      </div>
      <div className="mt-1 font-semibold text-canvas-ink text-[14px]">{v}</div>
    </div>
  );
}

function ReviewChoice({
  tone, icon: Icon, label, hint, onClick,
}: {
  tone: "rose" | "amber" | "emerald";
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  const cls =
    tone === "rose" ? "bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-100" :
    tone === "amber" ? "bg-amber-50 text-amber-700 hover:bg-amber-100 border-amber-100" :
    "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-100";
  return (
    <button
      onClick={onClick}
      className={`flex items-start gap-3 rounded-xl border ${cls} p-4 text-left transition-colors`}
    >
      <span className="inline-grid size-9 place-items-center rounded-lg bg-white/80">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <div className="font-semibold">{label}</div>
        <div className="text-[12px] opacity-80">{hint}</div>
      </div>
    </button>
  );
}
