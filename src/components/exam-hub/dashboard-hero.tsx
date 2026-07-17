// Exam dashboard hero — exam identity + live countdown + quick facts.

import { useEffect, useState } from "react";
import { CalendarClock, Users, IndianRupee, Calendar, Target } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";
import { computeCountdown, guessNextExamDate } from "@/lib/exam-hub/countdown";

export function ExamDashboardHero({ exam }: { exam: ExamInfo }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const target = guessNextExamDate(exam.importantDates, now);
  const cd = computeCountdown(target, now);

  return (
    <section
      aria-labelledby="exam-dashboard-hero-heading"
      className="rounded-[28px] bg-white/80 backdrop-blur-sm ring-1 ring-canvas-hairline shadow-[0_1px_2px_oklch(0_0_0/0.04)] p-6 sm:p-8"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] items-start">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.2em] font-semibold text-canvas-ink/60">
            Preparing for
          </div>
          <h2
            id="exam-dashboard-hero-heading"
            className="mt-2 font-heading text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-canvas-ink truncate"
          >
            {exam.fullName}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-canvas-ink/70 max-w-2xl">
            {exam.tagline}
          </p>
          <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <MiniFact icon={Users} label="Authority" value={exam.authority} />
            <MiniFact icon={Target} label="Selection" value={truncate(exam.selection, 42)} />
            <MiniFact icon={Calendar} label="Frequency" value={exam.frequency} />
            <MiniFact icon={IndianRupee} label="Fee" value={exam.applicationFee} />
          </dl>
        </div>

        <div
          role="timer"
          aria-live="polite"
          aria-label={target ? `Countdown to ${target.toDateString()}` : "Exam date pending"}
          className="rounded-2xl bg-canvas-bg-alt/70 px-5 py-4 min-w-[240px]"
        >
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] font-semibold text-canvas-ink/60">
            <CalendarClock className="size-3.5" />
            {target ? (cd.isPast ? "Exam window" : "Next exam window") : "Dates TBA"}
          </div>
          {target ? (
            <>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                <TimeUnit value={cd.days} label="d" />
                <TimeUnit value={cd.hours} label="h" />
                <TimeUnit value={cd.minutes} label="m" />
                <TimeUnit value={cd.seconds} label="s" />
              </div>
              <div className="mt-2 text-[11px] text-canvas-ink/60 text-center tabular-nums">
                {target.toLocaleDateString(undefined, { month: "short", year: "numeric" })}
              </div>
            </>
          ) : (
            <div className="mt-3 text-sm text-canvas-ink/70">
              Official schedule will appear here once notified.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg bg-canvas-bg px-1 py-1.5">
      <div className="tabular-nums text-lg font-semibold leading-none text-canvas-ink">
        {String(value).padStart(2, "0")}
      </div>
      <div className="mt-0.5 text-[10px] uppercase tracking-[0.18em] text-canvas-ink/60">
        {label}
      </div>
    </div>
  );
}

function MiniFact({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-canvas-bg-alt/60 px-3 py-2 min-w-0">
      <dt className="flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] font-semibold text-canvas-ink/60">
        <Icon className="size-3" /> {label}
      </dt>
      <dd className="mt-0.5 text-xs font-medium text-canvas-ink truncate" title={value}>
        {value}
      </dd>
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
