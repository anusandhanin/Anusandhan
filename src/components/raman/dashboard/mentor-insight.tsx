/**
 * Mentor Insight — curiosity-first upsell.
 *
 * Instead of a hard paywall card, tell the learner what Raman *already
 * knows* about their improvement areas, and blur only the specific
 * insight bullets. Premium users get a direct deep-link to Mentor.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Compass, Lock } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { checkEntitlement } from "@/integrations/entitlements";

export function MentorInsight() {
  const { user } = useAuth();
  const { si } = useRamanContext();
  const weakAreas = (si?.mastery?.weak ?? []).slice(0, 3);
  const q = useQuery({
    queryKey: ["entitlement", "raman.pro_models", user?.id],
    enabled: !!user?.id,
    staleTime: 60_000,
    queryFn: () => checkEntitlement(user!.id, { key: "raman.pro_models" }),
  });
  const isPremium = !!q.data?.allowed;
  const count = Math.max(3, weakAreas.length);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-50/60 via-card to-violet-50/40 dark:from-amber-950/20 dark:via-card dark:to-violet-950/20 p-5">
      <div className="flex items-start gap-3">
        <div className="size-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white grid place-items-center shrink-0">
          <Crown className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
            Mentor insight
          </div>
          <h3 className="mt-1 font-heading text-lg font-bold">
            {isPremium
              ? "Your personal coaching brief is ready."
              : `I've already identified your top ${count} improvement areas.`}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {isPremium
              ? "Open Mentor for this week's recovery plan and long-term memory."
              : "Unlock Mentor to see them and get a personalized recovery plan."}
          </p>

          {/* Blur ONLY the insight bullets — the framing stays legible. */}
          <ul className={`mt-3 space-y-1.5 text-sm ${isPremium ? "" : "select-none blur-[4px] pointer-events-none"}`} aria-hidden={!isPremium}>
            {weakAreas.length ? weakAreas.map((w, i) => (
              <li key={w.concept_id ?? i} className="flex gap-2">
                <span className="text-amber-600 dark:text-amber-400">·</span>
                <span className="truncate">{w.title}<span className="text-muted-foreground"> — {w.subject ?? "priority"}</span></span>
              </li>
            )) : (
              <>
                <li>· Weak-topic recovery for this week</li>
                <li>· Retention curve for your last mock</li>
                <li>· Adjusted revision plan based on today</li>
              </>
            )}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link
              to={isPremium ? "/raman/mentor" : "/pricing"}
              className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3.5 py-1.5 text-xs font-semibold text-background hover:opacity-90 transition"
            >
              {isPremium ? (<><Compass className="size-3.5" aria-hidden="true" /> Open Mentor</>) : (<><Crown className="size-3.5" aria-hidden="true" /> Unlock Mentor</>)}
            </Link>
            {!isPremium && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Lock className="size-3" aria-hidden="true" /> Insights hidden until upgrade
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
