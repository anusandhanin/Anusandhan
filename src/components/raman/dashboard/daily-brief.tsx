/**
 * Daily Brief — period-aware briefing (morning / afternoon / night).
 *
 * Speaks in Raman's mentor voice. Never says "You have studied X hours."
 * Uses the same intelligence signals as the mission but phrases them as
 * a coach reviewing the day.
 */
import { useRamanContext } from "@/lib/raman-context";
import { periodOfDay } from "@/lib/raman-dashboard/voice";
import { Sunrise, Sun, Moon } from "lucide-react";

export function DailyBrief() {
  const ctx = useRamanContext();
  const period = periodOfDay();
  const si = ctx.si;
  const streak = si?.performance?.streak?.current ?? 0;
  const minutes = si?.performance?.study_time?.today_minutes ?? 0;
  const acc = Math.round(si?.performance?.overall_accuracy ?? 0);
  const weak = si?.mastery?.weak?.[0]?.title;
  const strong = si?.mastery?.strong?.[0]?.title;
  const dueToday = si?.revision?.due_today?.length ?? 0;
  const rec = si?.recommendations?.[0];

  const Icon = period === "morning" ? Sunrise : period === "afternoon" ? Sun : Moon;
  const heading =
    period === "morning" ? "Morning brief" :
    period === "afternoon" ? "Afternoon brief" : "Night brief";

  const lines: string[] = [];
  if (period === "morning") {
    lines.push(streak > 0
      ? `You're carrying a ${streak}-day streak in. Let's keep it going with a calm session.`
      : `A fresh start. One focused block is enough to set the day's tone.`);
    if (dueToday) lines.push(`${dueToday} revision${dueToday > 1 ? "s are" : " is"} due today — clearing them protects last week's mastery.`);
    if (rec?.title) lines.push(`Suggested first move: ${rec.title}.`);
  } else if (period === "afternoon") {
    if (minutes >= 45) lines.push(`Great consistency so far. You're building momentum — a short revision now will help retain today's learning much better.`);
    else if (minutes > 0) lines.push(`Good start. A second short block this afternoon compounds tomorrow's mock.`);
    else lines.push(`The day is still open. Twenty focused minutes now beats an hour after dinner.`);
    if (weak) lines.push(`Your weakest concept right now is ${weak}. One targeted pass will lift accuracy fastest.`);
  } else {
    if (minutes >= 60) lines.push(`Solid session today. Rest well — retention forms overnight.`);
    else if (minutes > 0) lines.push(`You showed up today. That is what compounds. See you tomorrow.`);
    else lines.push(`Tomorrow is a fresh page. One short session in the morning is enough to reset momentum.`);
    if (strong) lines.push(`Today's win: ${strong} is looking steady.`);
    if (rec?.title) lines.push(`Tomorrow's move: ${rec.title}.`);
  }

  if (!lines.length) lines.push(`Once you attempt a few questions, Raman will personalize this briefing from your own data.`);
  if (acc > 0 && period !== "morning") lines.push(`Accuracy trend: ${acc}%.`);

  return (
    <div className="space-y-3">
      <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3.5 text-primary" aria-hidden="true" /> {heading}
      </div>
      <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
        {lines.map((l, i) => <p key={i}>{l}</p>)}
      </div>
    </div>
  );
}
