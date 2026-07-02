import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Flame, Trophy, Award, Settings, HelpCircle, LogOut, Bookmark, Download,
  ChevronRight, Crown, Zap, Target, Sparkles, BarChart3,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — Anusandhan" }] }),
  component: ProfilePage,
});

function xpForLevel(level: number) {
  return Math.max(0, (level - 1) ** 2 * 100);
}

function ProfilePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const { data: xp } = useQuery({
    queryKey: ["user-xp", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_xp").select("total_xp, level").eq("user_id", user!.id).maybeSingle();
      return data ?? { total_xp: 0, level: 1 };
    },
  });

  const { data: streak } = useQuery({
    queryKey: ["user-streak", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_streaks").select("current_streak, longest_streak").eq("user_id", user!.id).maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
  });

  const { data: attempts = [] } = useQuery({
    queryKey: ["my-attempts-count", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("quiz_attempts")
        .select("correct_count, total_count")
        .eq("user_id", user!.id);
      return data ?? [];
    },
  });

  const totalCorrect = attempts.reduce((a, x) => a + (x.correct_count ?? 0), 0);
  const totalQ = attempts.reduce((a, x) => a + (x.total_count ?? 0), 0);
  const accuracy = totalQ ? Math.round((totalCorrect / totalQ) * 100) : 0;

  const level = xp?.level ?? 1;
  const totalXp = xp?.total_xp ?? 0;
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const inLevel = totalXp - cur;
  const span = Math.max(1, next - cur);
  const pct = Math.min(100, Math.round((inLevel / span) * 100));

  const fullName = (user?.user_metadata?.full_name as string) || user?.email?.split("@")[0] || "Learner";
  const initial = fullName[0]?.toUpperCase() || "L";

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl lg:max-w-none space-y-5 lg:space-y-0 lg:columns-2 lg:gap-5 xl:gap-6 [&>*]:lg:break-inside-avoid [&>*]:lg:mb-5 xl:[&>*]:mb-6">
        {/* Identity card */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white p-6 shadow-xl">
          <div className="absolute -right-12 -top-12 size-48 rounded-full bg-white/15 blur-2xl" />
          <div className="absolute -left-10 -bottom-10 size-40 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center gap-4">
            <div className="size-20 rounded-3xl bg-white/20 backdrop-blur-md border border-white/30 grid place-items-center text-3xl font-black">
              {initial}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-heading text-2xl font-extrabold truncate">{fullName}</h2>
              <p className="text-sm text-white/85 truncate">{user?.email}</p>
              <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-bold">
                <Crown className="size-3" /> Free plan
              </div>
            </div>
          </div>
          <div className="relative mt-5">
            <div className="flex justify-between text-xs mb-1.5 opacity-90">
              <span className="font-semibold">Level {level} · {totalXp.toLocaleString()} XP</span>
              <span>{inLevel}/{span}</span>
            </div>
            <div className="h-2.5 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full bg-white rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </section>

        {/* Stat trio */}
        <section className="grid grid-cols-3 gap-3">
          <StatPill icon={Flame} value={`${streak?.current_streak ?? 0}`} label="Streak" tint="from-orange-500 to-rose-500" />
          <StatPill icon={Zap} value={`${totalXp}`} label="XP" tint="from-blue-500 to-violet-500" />
          <StatPill icon={Target} value={`${accuracy}%`} label="Accuracy" tint="from-emerald-500 to-teal-500" />
        </section>

        {/* Premium upgrade */}
        <section className="relative overflow-hidden rounded-3xl border border-amber-300/40 bg-gradient-to-br from-amber-50 via-orange-50 to-rose-50 dark:from-amber-950/40 dark:via-orange-950/40 dark:to-rose-950/40 p-5">
          <div className="absolute -top-8 -right-8 size-32 rounded-full bg-amber-400/30 blur-2xl" />
          <div className="relative flex items-center gap-4">
            <div className="size-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white grid place-items-center shadow-lg shrink-0">
              <Crown className="size-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-heading font-extrabold text-lg">Go Premium</div>
              <p className="text-xs text-muted-foreground">Unlimited AI, advanced analytics, priority models.</p>
            </div>
          </div>
          <button className="mt-4 w-full h-11 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-sm shadow-md active:scale-[0.98] transition">
            Upgrade now
          </button>
        </section>

        {/* Sections */}
        <section className="rounded-3xl border border-border bg-card overflow-hidden">
          <SectionHeader label="Your learning" />
          <Row to="/analytics" icon={BarChart3} label="Statistics" />
          <Row to="/certificates" icon={Trophy} label="Certificates" />
          <Row to="/achievements" icon={Award} label="Achievements" />
          <Row to="/bookmarks" icon={Bookmark} label="Bookmarks" />
          <Row to="/leaderboard" icon={Sparkles} label="Leaderboard" last />
        </section>

        <section className="rounded-3xl border border-border bg-card overflow-hidden">
          <SectionHeader label="App" />
          <Row to="/profile" icon={Download} label="Downloads" />
          <Row to="/profile" icon={Settings} label="Settings" />
          <Row to="/contact" icon={HelpCircle} label="Help & Support" last />
        </section>

        <button
          onClick={async () => { await signOut(); navigate({ to: "/" }); }}
          className="w-full h-12 rounded-2xl border border-destructive/30 bg-destructive/5 text-destructive font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition"
        >
          <LogOut className="size-4" /> Log out
        </button>

        <p className="text-center text-[11px] text-muted-foreground pb-2">Anusandhan · v1.0</p>
      </div>
    </AppShell>
  );
}

function StatPill({ icon: Icon, value, label, tint }: { icon: any; value: string; label: string; tint: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3 flex flex-col items-center text-center">
      <div className={`size-9 rounded-xl bg-gradient-to-br ${tint} text-white grid place-items-center mb-1.5 shadow-sm`}>
        <Icon className="size-[18px]" />
      </div>
      <div className="font-heading text-lg font-extrabold leading-none">{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1 font-semibold">{label}</div>
    </div>
  );
}

function SectionHeader({ label }: { label: string }) {
  return (
    <div className="px-5 pt-4 pb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
      {label}
    </div>
  );
}

function Row({ to, icon: Icon, label, last }: { to: string; icon: any; label: string; last?: boolean }) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 px-5 py-3.5 active:bg-muted/60 transition ${last ? "" : "border-b border-border/60"}`}
    >
      <div className="size-9 rounded-xl bg-muted grid place-items-center">
        <Icon className="size-[18px] text-foreground/80" />
      </div>
      <span className="flex-1 font-medium text-[15px]">{label}</span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </Link>
  );
}
