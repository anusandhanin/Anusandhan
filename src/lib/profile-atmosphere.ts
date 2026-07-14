// Time-of-day + seasonal atmosphere for the Profile page.
// Pure functions — no side effects, safe for SSR.

export type TimeOfDay = "dawn" | "morning" | "afternoon" | "evening" | "night";
export type Season =
  | "monsoon"
  | "winter"
  | "spring"
  | "summer"
  | "independence-day"
  | "republic-day"
  | "new-academic-year"
  | "exam-season";

export function getTimeOfDay(d: Date = new Date()): TimeOfDay {
  const h = d.getHours();
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 20) return "evening";
  return "night";
}

export function getSeason(d: Date = new Date()): Season {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if (m === 8 && day >= 13 && day <= 17) return "independence-day";
  if (m === 1 && day >= 24 && day <= 28) return "republic-day";
  if (m === 6 && day <= 10) return "new-academic-year";
  if ((m === 2 || m === 3) && day <= 20) return "exam-season";
  if (m >= 6 && m <= 9) return "monsoon";
  if (m === 12 || m <= 2) return "winter";
  if (m >= 3 && m <= 5) return "spring";
  return "summer";
}

export function atmosphereGradient(t: TimeOfDay): string {
  switch (t) {
    case "dawn":
      return (
        "radial-gradient(60% 40% at 15% 0%, oklch(0.85 0.08 60 / 0.22) 0%, transparent 60%)," +
        "radial-gradient(50% 40% at 95% 10%, oklch(0.75 0.10 30 / 0.16) 0%, transparent 60%)"
      );
    case "morning":
      return (
        "radial-gradient(60% 40% at 20% 0%, oklch(0.9 0.06 90 / 0.22) 0%, transparent 60%)," +
        "radial-gradient(50% 40% at 90% 10%, oklch(0.85 0.07 200 / 0.14) 0%, transparent 60%)"
      );
    case "afternoon":
      return (
        "radial-gradient(60% 40% at 30% 0%, oklch(0.92 0.04 230 / 0.16) 0%, transparent 60%)," +
        "radial-gradient(50% 40% at 90% 10%, oklch(0.9 0.05 250 / 0.12) 0%, transparent 60%)"
      );
    case "evening":
      return (
        "radial-gradient(60% 40% at 20% 0%, oklch(0.7 0.14 50 / 0.24) 0%, transparent 60%)," +
        "radial-gradient(50% 40% at 90% 10%, oklch(0.55 0.12 30 / 0.18) 0%, transparent 60%)"
      );
    case "night":
      return (
        "radial-gradient(60% 40% at 20% 0%, oklch(0.35 0.06 260 / 0.28) 0%, transparent 60%)," +
        "radial-gradient(50% 40% at 90% 10%, oklch(0.3 0.08 280 / 0.22) 0%, transparent 60%)"
      );
  }
}

export function greetingFor(t: TimeOfDay, name: string): string {
  switch (t) {
    case "dawn": return `Early start, ${name}`;
    case "morning": return `Good morning, ${name}`;
    case "afternoon": return `Good afternoon, ${name}`;
    case "evening": return `Good evening, ${name}`;
    case "night": return `Studying late, ${name}`;
  }
}

export function seasonBadge(s: Season): { label: string; hint: string } | null {
  switch (s) {
    case "independence-day": return { label: "Independence Day", hint: "Jai Hind" };
    case "republic-day": return { label: "Republic Day", hint: "Salute to the Constitution" };
    case "new-academic-year": return { label: "New Academic Year", hint: "A fresh chapter begins" };
    case "exam-season": return { label: "Examination Season", hint: "Steady focus wins" };
    case "monsoon": return { label: "Monsoon", hint: "Study-by-the-window weather" };
    case "winter": return { label: "Winter Term", hint: "Warm light, cool minds" };
    case "spring": return { label: "Spring Term", hint: "Growth season" };
    default: return null;
  }
}
