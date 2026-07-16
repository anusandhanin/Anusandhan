/**
 * Extended Deep Focus analytics — computed from the existing
 * session store (`deep-focus-analytics.listSessions`). No new
 * storage is introduced; every derived metric is a pure function
 * over the sessions list so Raman and the Analytics page can share
 * the same view.
 */

import {
  DEEP_FOCUS_MIN_MS, listSessions, type DeepFocusSession, type FocusModule,
} from "./deep-focus-analytics";

export type TimeOfDay = "morning" | "afternoon" | "evening" | "night";

export interface ExtendedFocusStats {
  average_session_ms: number;
  best_day: { date: string; total_ms: number } | null;
  longest_daily_streak: number;
  longest_session_ms: number;
  most_focused_module: FocusModule | null;
  total_sessions: number;
  interrupted_sessions: number;
  early_exits: number;
  completion_rate: number;              // 0..1
  preferred_time: TimeOfDay | null;
  weekly_heatmap: number[];             // 7 buckets, minutes per weekday (Sun..Sat)
  monthly_trend: { date: string; total_ms: number }[]; // last 30 days
  module_distribution: Record<FocusModule, number>;    // ms per module
}

function bucketTime(iso: string): TimeOfDay {
  const h = new Date(iso).getHours();
  if (h < 6)  return "night";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}

function dayKey(d: Date | string): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toISOString().slice(0, 10);
}

export function computeExtendedStats(rows: DeepFocusSession[] = listSessions()): ExtendedFocusStats {
  const deep = rows.filter((r) => r.duration_ms >= DEEP_FOCUS_MIN_MS);
  const total_sessions = rows.length;
  const interrupted_sessions = rows.filter((r) => r.interrupted).length;
  const early_exits = rows.filter((r) => r.interrupted && r.duration_ms < DEEP_FOCUS_MIN_MS).length;
  const completion_rate = total_sessions ? 1 - interrupted_sessions / total_sessions : 0;

  const average_session_ms = deep.length
    ? Math.round(deep.reduce((a, r) => a + r.duration_ms, 0) / deep.length)
    : 0;

  const longest_session_ms = deep.reduce((a, r) => Math.max(a, r.duration_ms), 0);

  const byDay = new Map<string, number>();
  const byModule = {} as Record<FocusModule, number>;
  const byTod: Record<TimeOfDay, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const r of deep) {
    const k = dayKey(r.ended_at);
    byDay.set(k, (byDay.get(k) ?? 0) + r.duration_ms);
    byModule[r.module] = (byModule[r.module] ?? 0) + r.duration_ms;
    byTod[bucketTime(r.ended_at)] += r.duration_ms;
    byWeekday[new Date(r.ended_at).getDay()] += Math.round(r.duration_ms / 60000);
  }

  let best_day: ExtendedFocusStats["best_day"] = null;
  for (const [date, total_ms] of byDay) {
    if (!best_day || total_ms > best_day.total_ms) best_day = { date, total_ms };
  }

  // Longest daily streak (any qualifying session on that day).
  const days = Array.from(byDay.keys()).sort();
  let longest_daily_streak = 0, run = 0, prev: string | null = null;
  for (const d of days) {
    if (!prev) { run = 1; prev = d; }
    else {
      const diff = (new Date(d).getTime() - new Date(prev).getTime()) / 86_400_000;
      run = diff === 1 ? run + 1 : 1;
      prev = d;
    }
    if (run > longest_daily_streak) longest_daily_streak = run;
  }

  let most_focused_module: FocusModule | null = null;
  for (const m of Object.keys(byModule) as FocusModule[]) {
    if (!most_focused_module || byModule[m] > byModule[most_focused_module]) most_focused_module = m;
  }

  let preferred_time: TimeOfDay | null = null;
  (Object.keys(byTod) as TimeOfDay[]).forEach((t) => {
    if (!preferred_time || byTod[t] > byTod[preferred_time]) preferred_time = t;
  });

  const monthly_trend: { date: string; total_ms: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const k = dayKey(d);
    monthly_trend.push({ date: k, total_ms: byDay.get(k) ?? 0 });
  }

  return {
    average_session_ms, best_day, longest_daily_streak, longest_session_ms,
    most_focused_module, total_sessions, interrupted_sessions, early_exits,
    completion_rate, preferred_time,
    weekly_heatmap: byWeekday, monthly_trend, module_distribution: byModule,
  };
}
