import { useEffect, useMemo, useState } from "react";
import { PartyPopper } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { Confetti } from "./confetti";

/**
 * Fires a one-shot celebration whenever the user reaches a fresh milestone
 * (streak day, level-up, or accuracy jump). Persists last-seen milestone
 * in localStorage so we don't celebrate the same thing twice.
 */
function currentMilestone(data: LearningHubData): { id: string; label: string } | null {
  const o = data.overview;
  if (o.streak_days > 0 && o.streak_days % 7 === 0) {
    return { id: `streak-${o.streak_days}`, label: `${o.streak_days}-day streak · keep going!` };
  }
  const level = 1 + Math.floor((o.total_events * 10) / 500);
  if (level >= 2 && o.total_events % 50 === 0) {
    return { id: `level-${level}`, label: `Level ${level} unlocked` };
  }
  const attempted = o.questions_attempted;
  if (attempted >= 20 && attempted % 25 === 0) {
    const acc = Math.round((o.correct / attempted) * 100);
    if (acc >= 70) return { id: `acc-${attempted}`, label: `${acc}% accuracy across ${attempted} Qs` };
  }
  return null;
}

export function MilestoneCelebration({ data }: { data: LearningHubData }) {
  const milestone = useMemo(() => currentMilestone(data), [data]);
  const [fire, setFire] = useState<number | null>(null);
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    if (!milestone) return;
    const KEY = "anusandhan:lastMilestone";
    let last: string | null = null;
    try { last = localStorage.getItem(KEY); } catch { /* no-op */ }
    if (last === milestone.id) return;
    try { localStorage.setItem(KEY, milestone.id); } catch { /* no-op */ }
    setFire(Date.now());
    setShowToast(true);
    const t = setTimeout(() => setShowToast(false), 3800);
    return () => clearTimeout(t);
  }, [milestone]);

  if (!milestone) return null;

  return (
    <>
      <Confetti trigger={fire} />
      {showToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] rounded-full border border-primary/25 bg-background/95 backdrop-blur shadow-lg px-4 py-2.5 text-sm inline-flex items-center gap-2 animate-fade-in">
          <PartyPopper className="h-4 w-4 text-primary" />
          <span className="font-medium">{milestone.label}</span>
        </div>
      )}
    </>
  );
}
