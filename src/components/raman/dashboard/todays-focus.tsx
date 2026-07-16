/**
 * Today's Focus — the single primary CTA on the Raman dashboard.
 *
 * Replaces the generic greeting card. Composes one deterministic mission
 * from RamanContext (never generic), states its rationale explicitly,
 * shows the checklist, and offers exactly one primary action.
 */
import { Link } from "@tanstack/react-router";
import { Play, CheckCircle2, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { generateTodaysFocus } from "@/lib/raman-dashboard/mission";
import { firstName, greetingFor, onTrackLine } from "@/lib/raman-dashboard/voice";

export function TodaysFocus() {
  const { user } = useAuth();
  const ctx = useRamanContext();
  const mission = generateTodaysFocus(ctx);
  const name = firstName(user);
  const target = (ctx.si?.identity?.daily_study_minutes ?? 60) as number;
  const done = ctx.si?.performance?.study_time?.today_minutes ?? 0;
  const pct = Math.max(0, Math.min(100, Math.round((done / Math.max(target, 1)) * 100)));

  return (
    <section
      aria-label="Today's focus"
      className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 via-card to-card p-6 md:p-8 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"
    >
      <div className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary">
        <Sparkles className="size-3" aria-hidden="true" /> Today's focus
      </div>

      <div className="mt-3">
        <p className="text-sm text-muted-foreground">{greetingFor(name)}</p>
        <h1 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight">
          {mission.headline}
        </h1>
        <p className="mt-2 text-sm text-foreground/80 max-w-xl">{onTrackLine(pct)}</p>
      </div>

      <ul className="mt-5 space-y-2" aria-label="Mission tasks">
        {mission.tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-3 text-sm">
            <CheckCircle2 className="mt-0.5 size-4 text-primary shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="font-medium">{t.title}</div>
              {t.reason && <div className="text-[11px] text-muted-foreground">{t.reason} · ~{t.minutes} min</div>}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link
          to={mission.primary_href}
          className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 motion-safe:active:scale-[0.98]"
        >
          <Play className="size-4" aria-hidden="true" /> {mission.cta_label}
        </Link>
        <div className="text-xs text-muted-foreground">
          Estimated <span className="font-semibold text-foreground">{mission.total_minutes} min</span>
        </div>
      </div>

      <p className="mt-4 text-[11px] text-muted-foreground max-w-xl italic">
        {mission.rationale}
      </p>
    </section>
  );
}
