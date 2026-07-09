// Countdown helpers for Exam Hub. Pure functions; no side effects.

export type Countdown = {
  target: Date | null;
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
};

/** Best-effort extraction of the earliest ISO/parsable date from the free-form
 *  `importantDates` string in the exam catalog. Returns null when nothing
 *  parseable is found. */
export function guessNextExamDate(dates: string, now = new Date()): Date | null {
  // Match "May-Jun", "May 2026", etc. — grab month names and pair with the
  // current or next year so we never return a past date.
  const months = [
    "january","february","march","april","may","june",
    "july","august","september","october","november","december",
  ];
  const lower = dates.toLowerCase();
  for (let i = 0; i < months.length; i++) {
    const m = months[i];
    if (!lower.includes(m.slice(0, 3))) continue;
    const y = now.getFullYear();
    let candidate = new Date(y, i, 15);
    if (candidate < now) candidate = new Date(y + 1, i, 15);
    return candidate;
  }
  return null;
}

export function computeCountdown(target: Date | null, from = new Date()): Countdown {
  if (!target) {
    return { target: null, totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false };
  }
  const totalMs = target.getTime() - from.getTime();
  const abs = Math.abs(totalMs);
  const days = Math.floor(abs / 86_400_000);
  const hours = Math.floor((abs % 86_400_000) / 3_600_000);
  const minutes = Math.floor((abs % 3_600_000) / 60_000);
  const seconds = Math.floor((abs % 60_000) / 1000);
  return { target, totalMs, days, hours, minutes, seconds, isPast: totalMs < 0 };
}
