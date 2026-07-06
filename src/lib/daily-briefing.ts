// Daily Briefing — aggregates verified learning data for Raman's morning mentor panel
// and drives the Intelligent Dashboard Cards. Read-only; reuses existing tables.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export type SubjectMastery = { subject: string; mastery: number; concepts: number };

export type IntelligentCard = {
  id: string;
  kind: "focus" | "review" | "attention" | "improved" | "almost";
  title: string;
  subtitle: string;
  to: string;
  metric?: string;
};

export type DailyBriefing = {
  dateKey: string;             // yyyy-mm-dd (local)
  greeting: "morning" | "afternoon" | "evening" | "night";
  yesterday: {
    subjects: string[];        // distinct subjects touched
    flashcardsReviewed: number;
    quizzesCompleted: number;
    notesTouched: number;
  };
  masteryBySubject: SubjectMastery[];
  priorities: Array<{ label: string; to: string; reason: string }>;
  estimatedMinutes: number;
  cards: IntelligentCard[];
};

function localDateKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function greetingBand(d = new Date()): DailyBriefing["greeting"] {
  const h = d.getHours();
  if (h < 5) return "night";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}
function topicSlug(label: string) {
  return encodeURIComponent(label.trim().toLowerCase());
}

async function buildBriefing(userId: string): Promise<DailyBriefing> {
  const now = new Date();
  const startOfYesterday = new Date(now); startOfYesterday.setDate(now.getDate() - 1); startOfYesterday.setHours(0, 0, 0, 0);
  const startOfToday = new Date(now); startOfToday.setHours(0, 0, 0, 0);
  const startOfSevenDays = new Date(now); startOfSevenDays.setDate(now.getDate() - 7);

  const [attemptsR, flashR, notesR, mistakesR, masteryR] = await Promise.all([
    supabase.from("ai_quiz_attempts")
      .select("id, quiz_id, accuracy, status, completed_at, created_at")
      .eq("user_id", userId)
      .gte("created_at", startOfSevenDays.toISOString())
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("ai_flashcard_reviews")
      .select("id, last_reviewed_at, deck_id")
      .eq("user_id", userId)
      .gte("last_reviewed_at", startOfYesterday.toISOString())
      .limit(500),
    supabase.from("ai_notes")
      .select("id, title, subject, topic, updated_at")
      .eq("user_id", userId)
      .gte("updated_at", startOfYesterday.toISOString())
      .limit(100),
    supabase.from("mistakes")
      .select("id, subject, chapter, mastery, next_review_at, last_seen_at, frequency, resolved_at")
      .eq("user_id", userId)
      .is("resolved_at", null)
      .order("next_review_at", { ascending: true })
      .limit(200),
    supabase.from("user_concept_mastery")
      .select("concept_id, mastery, updated_at, concepts!inner(subject, chapter, title)")
      .eq("user_id", userId)
      .limit(500),
  ]);

  const attempts = attemptsR.data ?? [];
  const yestAttempts = attempts.filter((a) => {
    const t = a.completed_at ?? a.created_at;
    return t && t >= startOfYesterday.toISOString() && t < startOfToday.toISOString();
  });
  const yestFlash = (flashR.data ?? []).filter((r) => r.last_reviewed_at && r.last_reviewed_at < startOfToday.toISOString());
  const yestNotes = (notesR.data ?? []).filter((n) => n.updated_at && n.updated_at < startOfToday.toISOString());

  const yestSubjects = new Set<string>();
  for (const n of yestNotes) if (n.subject) yestSubjects.add(String(n.subject));

  // Mastery by subject from user_concept_mastery
  const bySubject = new Map<string, { sum: number; n: number }>();
  const conceptRows = (masteryR.data as any[] | null) ?? [];
  for (const row of conceptRows) {
    const subj = row.concepts?.subject;
    if (!subj) continue;
    const cur = bySubject.get(subj) ?? { sum: 0, n: 0 };
    cur.sum += Number(row.mastery ?? 0);
    cur.n += 1;
    bySubject.set(subj, cur);
  }
  const masteryBySubject: SubjectMastery[] = Array.from(bySubject.entries())
    .map(([subject, { sum, n }]) => ({ subject, mastery: n ? sum / n : 0, concepts: n }))
    .sort((a, b) => b.mastery - a.mastery)
    .slice(0, 4);

  // Priorities: due mistakes, weakest concept, one medium quiz suggestion
  const nowIso = now.toISOString();
  const dueMistakes = (mistakesR.data ?? []).filter((m) => (m.next_review_at ?? "") <= nowIso);
  const priorities: DailyBriefing["priorities"] = [];
  if (dueMistakes.length > 0) {
    const label = dueMistakes[0].chapter || dueMistakes[0].subject || "your saved mistakes";
    priorities.push({
      label: `Revise ${label}`,
      to: "/mistake-book",
      reason: `${dueMistakes.length} mistake${dueMistakes.length > 1 ? "s" : ""} due for review`,
    });
  }
  const weakConcept = [...conceptRows].sort((a, b) => Number(a.mastery ?? 0) - Number(b.mastery ?? 0))[0];
  if (weakConcept?.concepts) {
    const label = weakConcept.concepts.chapter || weakConcept.concepts.title;
    if (label) {
      priorities.push({
        label: `Practice ${label}`,
        to: `/study-hub/${topicSlug(label)}`,
        reason: `Mastery at ${Math.round((weakConcept.mastery ?? 0) * 100)}%`,
      });
    }
  }
  if (priorities.length < 3) {
    priorities.push({
      label: "Complete one medium quiz",
      to: "/ai/quiz-studio",
      reason: "Keeps your streak and calibrates difficulty",
    });
  }

  const estimatedMinutes = Math.min(45, 10 + priorities.length * 8);

  // Intelligent dashboard cards
  const cards: IntelligentCard[] = [];
  if (priorities[0]) {
    cards.push({
      id: "focus",
      kind: "focus",
      title: "Current focus",
      subtitle: priorities[0].label,
      to: priorities[0].to,
      metric: priorities[0].reason,
    });
  }
  if (dueMistakes.length > 0) {
    cards.push({
      id: "review",
      kind: "review",
      title: "Ready for review",
      subtitle: `${dueMistakes.length} mistake${dueMistakes.length > 1 ? "s" : ""} due today`,
      to: "/mistake-book",
    });
  }
  // Needs attention: concept with lowest mastery
  if (weakConcept?.concepts) {
    const label = weakConcept.concepts.chapter || weakConcept.concepts.title;
    cards.push({
      id: "attention",
      kind: "attention",
      title: "Needs attention",
      subtitle: label,
      to: `/study-hub/${topicSlug(label)}`,
      metric: `${Math.round((weakConcept.mastery ?? 0) * 100)}% mastery`,
    });
  }
  // Recently improved: concept updated in last 7d with high mastery
  const improved = [...conceptRows]
    .filter((r) => r.updated_at && r.updated_at >= startOfSevenDays.toISOString())
    .sort((a, b) => Number(b.mastery ?? 0) - Number(a.mastery ?? 0))[0];
  if (improved?.concepts) {
    const label = improved.concepts.chapter || improved.concepts.title;
    cards.push({
      id: "improved",
      kind: "improved",
      title: "Recently improved",
      subtitle: label,
      to: `/study-hub/${topicSlug(label)}`,
      metric: `${Math.round((improved.mastery ?? 0) * 100)}%`,
    });
  }
  // Almost mastered: 0.7 <= mastery < 0.9
  const almost = [...conceptRows]
    .filter((r) => Number(r.mastery ?? 0) >= 0.7 && Number(r.mastery ?? 0) < 0.9)
    .sort((a, b) => Number(b.mastery ?? 0) - Number(a.mastery ?? 0))[0];
  if (almost?.concepts) {
    const label = almost.concepts.chapter || almost.concepts.title;
    cards.push({
      id: "almost",
      kind: "almost",
      title: "Almost mastered",
      subtitle: label,
      to: `/study-hub/${topicSlug(label)}`,
      metric: `${Math.round((almost.mastery ?? 0) * 100)}%`,
    });
  }

  return {
    dateKey: localDateKey(now),
    greeting: greetingBand(now),
    yesterday: {
      subjects: Array.from(yestSubjects),
      flashcardsReviewed: yestFlash.length,
      quizzesCompleted: yestAttempts.filter((a) => a.status === "completed" || a.completed_at).length,
      notesTouched: yestNotes.length,
    },
    masteryBySubject,
    priorities: priorities.slice(0, 3),
    estimatedMinutes,
    cards,
  };
}

export function useDailyBriefing() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["daily-briefing", user?.id, localDateKey(new Date())],
    enabled: !!user,
    staleTime: 15 * 60 * 1000,
    queryFn: () => buildBriefing(user!.id),
  });
}

/* ─── Local dismissal (per-user, per-day) ─────────────────────────── */
const dismissKey = (userId: string, dateKey: string) => `raman:briefing:${userId}:${dateKey}`;

export function isBriefingDismissed(userId: string | undefined, dateKey: string): boolean {
  if (!userId || typeof window === "undefined") return false;
  try { return window.localStorage.getItem(dismissKey(userId, dateKey)) === "dismissed"; } catch { return false; }
}
export function setBriefingDismissed(userId: string | undefined, dateKey: string, dismissed: boolean) {
  if (!userId || typeof window === "undefined") return;
  try {
    if (dismissed) window.localStorage.setItem(dismissKey(userId, dateKey), "dismissed");
    else window.localStorage.removeItem(dismissKey(userId, dateKey));
  } catch { /* ignore */ }
}
