import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Sparkles, Flame, Target, ArrowRight, BookOpenCheck, Lightbulb, TrendingDown } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

const TIPS = [
  "Tiny daily wins build extraordinary outcomes.",
  "Active recall beats re-reading every time.",
  "Teach it to learn it — explain a concept out loud.",
  "Sleep is part of studying. Protect it.",
  "Mistakes are data. Review them, don't fear them.",
];

export function NovaCompanion() {
  const { user } = useAuth();
  const firstName = useMemo(() => {
    const n = (user?.user_metadata as any)?.full_name || (user?.user_metadata as any)?.name || user?.email?.split("@")[0];
    return n ? String(n).split(" ")[0] : "friend";
  }, [user]);

  const { data: streak } = useQuery({
    queryKey: ["nova-streak", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_streaks").select("current_streak, longest_streak").eq("user_id", user!.id).maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
  });

  const { data: goal } = useQuery({
    queryKey: ["nova-goal", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data } = await (supabase as any)
        .from("nova_goals")
        .select("title,target,progress")
        .eq("user_id", user!.id)
        .eq("goal_date", today)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data ?? { title: "Complete 1 quiz today", target: 1, progress: 0 };
    },
  });

  const { data: nextQuiz } = useQuery({
    queryKey: ["nova-next-quiz"],
    queryFn: async () => {
      const { data } = await supabase.from("quizzes").select("id, title").order("created_at", { ascending: false }).limit(1).maybeSingle();
      return data;
    },
  });

  const { data: weak } = useQuery({
    queryKey: ["nova-weak", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("quiz_attempts").select("score, quiz_id").eq("user_id", user!.id).order("score", { ascending: true }).limit(1).maybeSingle();
      return data;
    },
  });

  const tip = TIPS[new Date().getDay() % TIPS.length];
  const goalPct = goal ? Math.min(100, Math.round(((goal.progress ?? 0) / Math.max(1, goal.target ?? 1)) * 100)) : 0;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-indigo-100 dark:border-indigo-900/40 bg-gradient-to-br from-indigo-50 via-card to-violet-50 dark:from-indigo-950/40 dark:via-card dark:to-violet-950/30 p-6">
      <div aria-hidden className="absolute -top-16 -right-16 size-56 rounded-full bg-gradient-to-br from-indigo-400/30 to-violet-400/30 blur-3xl" />
      <div aria-hidden className="absolute -bottom-20 -left-10 size-48 rounded-full bg-gradient-to-br from-blue-300/20 to-indigo-300/20 blur-3xl" />

      <div className="relative flex items-start gap-4">
        <div className="size-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 grid place-items-center text-white shadow-lg shadow-indigo-500/30 shrink-0">
          <Sparkles className="size-6" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-heading text-xl font-bold text-foreground">Hi {firstName} 👋</h2>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white">Raman</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{tip}</p>
        </div>
      </div>

      <div className="relative mt-5 grid sm:grid-cols-3 gap-3">
        <Tile icon={Flame} tone="amber" label="Streak" value={`${streak?.current_streak ?? 0} days`} sub={`Best ${streak?.longest_streak ?? 0}`} />
        <Tile icon={Target} tone="indigo" label="Today's goal" value={goal?.title ?? "Stay consistent"} sub={`${goalPct}% done`} progress={goalPct} />
        <Tile icon={TrendingDown} tone="rose" label="Focus topic" value={weak ? `Score ${Number(weak.score ?? 0).toFixed(0)}` : "All caught up"} sub={weak ? "Try a quick review" : "Great work!"} />
      </div>

      <div className="relative mt-4 grid sm:grid-cols-2 gap-3">
        <Suggestion
          icon={BookOpenCheck}
          title={nextQuiz?.title ? `Continue: ${nextQuiz.title}` : "Start your first quiz"}
          subtitle="Recommended for you"
          to={nextQuiz?.id ? "/quiz/$id" : "/quizzes"}
          params={nextQuiz?.id ? { id: nextQuiz.id } : undefined}
        />
        <Suggestion icon={Lightbulb} title="Open Smart Flashcards" subtitle="5 minutes, big retention boost" to="/ai/smart-flashcards" />
      </div>
    </div>
  );
}

function Tile({ icon: Icon, tone, label, value, sub, progress }: { icon: any; tone: "amber" | "indigo" | "rose"; label: string; value: string; sub: string; progress?: number }) {
  const tones = {
    amber: "from-amber-100 to-orange-100 text-amber-700",
    indigo: "from-indigo-100 to-violet-100 text-indigo-700",
    rose: "from-rose-100 to-pink-100 text-rose-700",
  } as const;
  return (
    <div className="rounded-2xl bg-card/80 backdrop-blur border border-border p-4">
      <div className="flex items-center gap-2">
        <div className={`size-8 rounded-lg grid place-items-center bg-gradient-to-br ${tones[tone]}`}>
          <Icon className="size-4" />
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <div className="mt-2 text-sm font-bold text-foreground line-clamp-1">{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>
      {typeof progress === "number" && (
        <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
          <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}

function Suggestion({ icon: Icon, title, subtitle, to, params }: { icon: any; title: string; subtitle: string; to: string; params?: any }) {
  const link = (
    <span className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-md hover:shadow-indigo-500/10 transition group">
      <span className="size-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 grid place-items-center text-white shrink-0">
        <Icon className="size-5" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-foreground line-clamp-1">{title}</span>
        <span className="block text-xs text-muted-foreground">{subtitle}</span>
      </span>
      <ArrowRight className="size-4 text-muted-foreground group-hover:text-indigo-600 group-hover:translate-x-0.5 transition" />
    </span>
  );
  return params ? (
    <Link to={to as any} params={params}>{link}</Link>
  ) : (
    <Link to={to as any}>{link}</Link>
  );
}
