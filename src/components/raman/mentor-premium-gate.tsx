/**
 * MentorPremiumGate — declarative Premium gate for the Raman Mentor
 * surface. Free users see a lightweight upsell (no Mentor APIs, no
 * memory, no mentor logic executed). Premium users get a CTA to open
 * the full Mentor console at `/mentor`.
 *
 * Gating uses the shared entitlement engine (`raman.pro_models`).
 * We deliberately avoid `if (user.isPremium)` sprinkled everywhere.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Sparkles, Lock, ArrowRight, Compass, Heart, Trophy, CalendarRange, TrendingUp, BarChart3 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { checkEntitlement } from "@/integrations/entitlements";

const BENEFITS = [
  { icon: CalendarRange, title: "Weekly coaching reviews", body: "A personal debrief every week — what worked, what to fix, what's next." },
  { icon: Compass, title: "Long-term memory", body: "Raman remembers your goals, weak topics, and progress across months." },
  { icon: Heart, title: "Motivation when it's hard", body: "Nudges tuned to your streaks, dips, and exam distance." },
  { icon: Trophy, title: "Recovery & intervention plans", body: "Targeted plans when accuracy or consistency slips." },
  { icon: TrendingUp, title: "Forgetting prediction", body: "Anticipates concept decay before your next mock." },
  { icon: BarChart3, title: "Study DNA & optimization", body: "Your unique learning profile guides every recommendation." },
];

export function MentorPremiumGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["entitlement", "raman.pro_models", user?.id],
    enabled: !!user?.id,
    queryFn: () => checkEntitlement(user!.id, { key: "raman.pro_models" }),
    staleTime: 60_000,
  });

  if (!user || isLoading) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-8 animate-pulse">
        <div className="h-4 w-40 bg-muted rounded" />
        <div className="mt-3 h-8 w-64 bg-muted rounded" />
        <div className="mt-4 h-24 bg-muted rounded" />
      </div>
    );
  }

  if (data?.allowed) return <>{children}</>;

  return <MentorPaywall />;
}

function MentorPaywall() {
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-amber-50 via-white to-violet-50 dark:from-amber-950/20 dark:via-card dark:to-violet-950/20 p-8">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white px-3 py-1 text-[11px] font-bold uppercase tracking-widest shadow">
          <Crown className="size-3.5" /> Premium
        </div>
        <h1 className="mt-4 font-heading text-3xl sm:text-4xl font-bold tracking-tight max-w-2xl">
          Raman Mentor is your personal academic coach.
        </h1>
        <p className="mt-3 text-sm text-muted-foreground max-w-xl">
          Weekly reviews, long-term memory, recovery plans and habit coaching — built for serious exam prep. Available on Premium.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/pricing"
            className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-foreground text-background text-sm font-semibold hover:opacity-90 transition"
          >
            <Sparkles className="size-4" /> Upgrade to Premium <ArrowRight className="size-4" />
          </Link>
          <Link
            to="/raman/tutor"
            className="inline-flex items-center gap-2 h-11 px-5 rounded-full border border-border bg-card text-sm font-semibold hover:bg-muted transition"
          >
            Try Raman Tutor (free)
          </Link>
        </div>
        <div className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Lock className="size-3" /> Mentor APIs, memory and coaching only load after upgrade.
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {BENEFITS.map((b) => (
          <div key={b.title} className="rounded-2xl border border-border/60 bg-card p-5">
            <div className="size-10 rounded-xl bg-primary/10 grid place-items-center">
              <b.icon className="size-5 text-primary" />
            </div>
            <div className="mt-3 font-semibold">{b.title}</div>
            <p className="mt-1 text-xs text-muted-foreground">{b.body}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-border/60 bg-card p-6">
        <div className="font-heading text-lg font-semibold">Free vs Premium</div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
          <div>
            <div className="font-semibold text-muted-foreground uppercase text-[11px] tracking-wider">Raman Tutor · Free</div>
            <ul className="mt-2 space-y-1.5 text-foreground/80">
              <li>· Ask questions & solve doubts</li>
              <li>· Notes, flashcards, mind maps, quizzes</li>
              <li>· Document understanding</li>
            </ul>
          </div>
          <div>
            <div className="font-semibold text-primary uppercase text-[11px] tracking-wider">Raman Mentor · Premium</div>
            <ul className="mt-2 space-y-1.5 text-foreground/80">
              <li>· Weekly coaching & personal reviews</li>
              <li>· Long-term memory & Study DNA</li>
              <li>· Recovery plans & forgetting prediction</li>
              <li>· Habit coaching & goal reviews</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
