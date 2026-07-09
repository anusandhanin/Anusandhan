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
      className="rounded-3xl border border-border/70 bg-gradient-to-br from-indigo-50 via-card to-violet-50/60 dark:from-indigo-950/40 dark:via-card dark:to-violet-950/30 p-6"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] items-start">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-widest font-bold text-primary">Preparing for</div>
          <h2 id="exam-dashboard-hero-heading" className="mt-1 font-heading text-2xl sm:text-3xl font-extrabold text-foreground truncate">
            {exam.fullName}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground max-w-2xl">{exam.tagline}</p>
          <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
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
          className="rounded-2xl bg-card/80 backdrop-blur border border-border/60 px-5 py-4 min-w-[240px]"
        >
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
            <CalendarClock className="size-3.5 text-primary" />
            {target ? (cd.isPast ? "Exam window" : "Next exam window") : "Dates TBA"}
          </div>
          {target ? (
            <>
              <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                <TimeUnit value={cd.days} label="d" />
                <TimeUnit value={cd.hours} label="h" />
                <TimeUnit value={cd.minutes} label="m" />
                <TimeUnit value={cd.seconds} label="s" />
              </div>
              <div className="mt-2 text-[11px] text-muted-foreground text-center tabular-nums">
                {target.toLocaleDateString(undefined, { month: "short", year: "numeric" })}
              </div>
            </>
          ) : (
            <div className="mt-3 text-sm text-muted-foreground">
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
    <div className="rounded-lg bg-muted/60 px-1 py-1.5">
      <div className="tabular-nums text-lg font-bold leading-none">{String(value).padStart(2, "0")}</div>
      <div className="mt-0.5 text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
    </div>
  );
}

function MiniFact({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 px-3 py-2 min-w-0">
      <dt className="flex items-center gap-1 text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
        <Icon className="size-3" /> {label}
      </dt>
      <dd className="mt-0.5 text-xs font-medium text-foreground truncate" title={value}>{value}</dd>
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
