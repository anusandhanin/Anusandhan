/**
 * Raman Mentor Voice — deterministic phrasing helpers.
 *
 * Raman's personality is calm, precise, teacher-first, never guilt-inducing.
 * These helpers turn raw signals into short mentor sentences so we don't
 * accidentally ship robotic "You have studied X hours" lines.
 */

export function greetingFor(name: string, now = new Date()): string {
  const h = now.getHours();
  const base =
    h < 5 ? "Still up" :
    h < 12 ? "Good morning" :
    h < 17 ? "Good afternoon" :
    h < 22 ? "Good evening" : "Good night";
  return `${base}, ${name}.`;
}

export function periodOfDay(now = new Date()): "morning" | "afternoon" | "night" {
  const h = now.getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "night";
}

/** Short calm sub-headline that changes with the time of day. */
export function heroSubcopy(now = new Date()): string {
  const h = now.getHours();
  if (h < 5)  return "Finish strong for today.";
  if (h < 12) return "Ready to make progress today?";
  if (h < 17) return "Pick up where you left off.";
  if (h < 22) return "One more session will keep your streak alive.";
  return "Finish strong for today.";
}

/** Turn "on track" percentage into a mentor sentence. */
export function onTrackLine(pct: number): string {
  if (pct >= 90) return `You're ${pct}% on track — excellent pace.`;
  if (pct >= 60) return `You're ${pct}% on track. One focused session will take you the rest of the way.`;
  if (pct >= 25) return `You're ${pct}% on track. A short revision now compounds tomorrow's mock.`;
  if (pct > 0) return `You're just getting started today. A calm 20 minutes is enough to build momentum.`;
  return `Let's begin the day. One small session is enough to start.`;
}

/** Short encouragement based on streak. */
export function streakLine(streak: number): string | null {
  if (streak >= 30) return `${streak} days in a row — this is exam-level consistency.`;
  if (streak >= 7) return `You've maintained a ${streak}-day streak. Excellent consistency.`;
  if (streak >= 3) return `${streak} days in a row. Momentum is building.`;
  if (streak === 1) return `First day back. Small and steady is the pattern that works.`;
  return null;
}

/** Compact mentor line for weak-topic recovery. */
export function recoveryLine(topic: string | null): string | null {
  if (!topic) return null;
  return `You've had trouble with ${topic} recently. One revision session now will help retain it much better.`;
}

/** Compact mentor line for mastered concept. */
export function masteryLine(topic: string | null): string | null {
  if (!topic) return null;
  return `You finally mastered ${topic}. Nice work.`;
}

export function firstName(user: { user_metadata?: { full_name?: string }; email?: string } | null | undefined): string {
  const full = user?.user_metadata?.full_name;
  if (full) return full.split(" ")[0];
  if (user?.email) return user.email.split("@")[0];
  return "there";
}
