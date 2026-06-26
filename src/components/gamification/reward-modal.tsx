import { useEffect, useState } from "react";
import { Sparkles, Flame, TrendingUp, X, Trophy } from "lucide-react";

export type RewardSummary = {
  xpBefore: number;
  xpAfter: number;
  levelBefore: number;
  levelAfter: number;
  streak: number;
  correct: number;
  total: number;
  newBadges: { name: string; icon: string | null; tier?: string | null }[];
  challengesCompleted: { title: string; xp_reward: number }[];
};

function xpForLevel(level: number) {
  // inverse of level_for_xp: level = 1 + floor(sqrt(xp/100)) => xp at level L = (L-1)^2 * 100
  return Math.max(0, (level - 1) ** 2 * 100);
}

export function RewardModal({ open, onClose, reward }: { open: boolean; onClose: () => void; reward: RewardSummary | null }) {
  const [animatedXp, setAnimatedXp] = useState(0);

  useEffect(() => {
    if (!open || !reward) return;
    const gained = reward.xpAfter - reward.xpBefore;
    if (gained <= 0) { setAnimatedXp(0); return; }
    let raf = 0;
    const start = performance.now();
    const dur = 900;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setAnimatedXp(Math.round(gained * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, reward]);

  if (!open || !reward) return null;
  const gained = reward.xpAfter - reward.xpBefore;
  const leveledUp = reward.levelAfter > reward.levelBefore;
  const curLevelXp = xpForLevel(reward.levelAfter);
  const nextLevelXp = xpForLevel(reward.levelAfter + 1);
  const progressInLevel = Math.max(0, reward.xpAfter - curLevelXp);
  const span = Math.max(1, nextLevelXp - curLevelXp);
  const pct = Math.min(100, Math.round((progressInLevel / span) * 100));

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 backdrop-blur-sm animate-fade-in p-4">
      <div className="relative w-full max-w-md bg-card border border-border rounded-3xl p-6 shadow-2xl animate-scale-in overflow-hidden">
        {/* Confetti dots */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {Array.from({ length: 24 }).map((_, i) => (
            <span
              key={i}
              className="absolute size-2 rounded-full opacity-80"
              style={{
                left: `${(i * 37) % 100}%`,
                top: `-10px`,
                background: ["#6366f1", "#a855f7", "#10b981", "#f59e0b", "#ef4444"][i % 5],
                animation: `reward-fall ${1.4 + (i % 5) * 0.3}s cubic-bezier(0.16,1,0.3,1) ${i * 0.04}s both`,
              }}
            />
          ))}
        </div>
        <style>{`@keyframes reward-fall { 0% { transform: translateY(0) rotate(0); opacity: 0; } 20% { opacity: 1; } 100% { transform: translateY(380px) rotate(360deg); opacity: 0; } }`}</style>

        <button onClick={onClose} className="absolute right-4 top-4 size-8 rounded-full grid place-items-center hover:bg-muted transition">
          <X className="size-4" />
        </button>

        <div className="text-center mb-5 relative">
          <div className="size-16 mx-auto rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 grid place-items-center mb-3 shadow-lg">
            <Sparkles className="size-7 text-white" />
          </div>
          <h2 className="font-heading text-2xl font-bold">Quiz complete!</h2>
          <p className="text-sm text-muted-foreground mt-1">{reward.correct} of {reward.total} correct</p>
        </div>

        <div className="bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-950/40 dark:to-violet-950/40 border border-indigo-100 dark:border-indigo-900/50 rounded-2xl p-5 mb-4">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">XP earned</span>
            <span className="font-heading text-3xl font-extrabold text-indigo-600 dark:text-indigo-300">+{animatedXp}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Level {reward.levelAfter}{leveledUp && <span className="ml-1 text-success font-bold">↑ Level up!</span>}</span>
            <span>{progressInLevel} / {span} XP</span>
          </div>
          <div className="h-2 bg-white/60 dark:bg-black/30 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-warning/10 border border-warning/20 rounded-2xl p-3 flex items-center gap-3">
            <Flame className="size-5 text-warning" />
            <div>
              <div className="text-xs text-muted-foreground">Streak</div>
              <div className="font-bold">{reward.streak} day{reward.streak === 1 ? "" : "s"}</div>
            </div>
          </div>
          <div className="bg-success/10 border border-success/20 rounded-2xl p-3 flex items-center gap-3">
            <TrendingUp className="size-5 text-success" />
            <div>
              <div className="text-xs text-muted-foreground">Total XP</div>
              <div className="font-bold">{reward.xpAfter.toLocaleString()}</div>
            </div>
          </div>
        </div>

        {reward.challengesCompleted.length > 0 && (
          <div className="mb-3">
            {reward.challengesCompleted.map((c, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-brand-soft rounded-xl mb-2">
                <Trophy className="size-5 text-brand" />
                <div className="flex-1 text-sm font-semibold">Challenge: {c.title}</div>
                <div className="text-xs font-bold text-brand">+{c.xp_reward} XP</div>
              </div>
            ))}
          </div>
        )}

        {reward.newBadges.length > 0 && (
          <div className="mb-3">
            <div className="text-xs uppercase font-bold tracking-wider text-muted-foreground mb-2">New badges</div>
            <div className="flex flex-wrap gap-2">
              {reward.newBadges.map((b, i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-2 bg-gradient-to-br from-amber-100 to-yellow-50 dark:from-amber-900/40 dark:to-yellow-900/30 border border-amber-200 dark:border-amber-800 rounded-xl">
                  <span className="text-lg">{b.icon ?? "🏅"}</span>
                  <span className="text-sm font-bold">{b.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <button onClick={onClose} className="w-full py-3 bg-brand text-brand-foreground font-bold rounded-2xl hover:scale-[1.01] transition mt-2">
          Keep learning
        </button>
      </div>
    </div>
  );
}
