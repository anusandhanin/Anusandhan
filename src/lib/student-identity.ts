import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

/** Formats "ANU-2025-ABC123" from a user id + join date. */
export function formatStudentId(uid?: string, joinedAt?: string) {
  const year = joinedAt ? new Date(joinedAt).getFullYear() : new Date().getFullYear();
  const tail = (uid ?? "000000").replace(/-/g, "").slice(-6).toUpperCase();
  return `ANU-${year}-${tail}`;
}

export function xpForLevel(level: number) {
  return Math.max(0, (level - 1) ** 2 * 100);
}

export function rankForLevel(level: number) {
  if (level >= 30) return "Elite Scholar";
  if (level >= 20) return "Distinguished Scholar";
  if (level >= 10) return "Rising Scholar";
  if (level >= 5) return "Dedicated Learner";
  return "New Learner";
}

export type IdentityTheme =
  | "scholar" | "explorer" | "researcher" | "olympiad"
  | "civil-services" | "engineer" | "doctor" | "gold"
  | "campus-green" | "midnight";

export function themeForContext(examOrTrack?: string, level = 1): IdentityTheme {
  const t = (examOrTrack || "").toLowerCase();
  if (/upsc|ias|civil|rpsc/.test(t)) return "civil-services";
  if (/neet|medical|aiims/.test(t)) return "doctor";
  if (/jee|engineer|iit|gate/.test(t)) return "engineer";
  if (/olymp/.test(t)) return "olympiad";
  if (/research|phd/.test(t)) return "researcher";
  if (level >= 30) return "gold";
  if (level >= 15) return "scholar";
  if (level >= 5) return "explorer";
  return "campus-green";
}

export type StudentIdentity = {
  ready: boolean;
  userId?: string;
  fullName: string;
  initial: string;
  avatarUrl: string;
  studentId: string;
  level: number;
  totalXp: number;
  levelPct: number;   // 0..100 progress toward next level
  streak: number;
  longestStreak: number;
  track: string;          // exam/class/college text
  memberSinceIso?: string;
  verified: boolean;
  theme: IdentityTheme;
  rank: string;
};

/**
 * Shared, cached student identity. Reuses the same query keys as the profile
 * page so any surface reading the identity gets the same data instantly.
 */
export function useStudentIdentity(): StudentIdentity {
  const { user } = useAuth();

  const { data: xp } = useQuery({
    queryKey: ["user-xp", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_xp").select("total_xp, level").eq("user_id", user!.id).maybeSingle();
      return data ?? { total_xp: 0, level: 1 };
    },
    staleTime: 30_000,
  });

  const { data: streak } = useQuery({
    queryKey: ["user-streak", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_streaks").select("current_streak, longest_streak").eq("user_id", user!.id).maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
    staleTime: 30_000,
  });

  const { data: profileRow } = useQuery({
    queryKey: ["profile-row", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name, avatar_url, learner_profile").eq("id", user!.id).maybeSingle();
      return data;
    },
    staleTime: 60_000,
  });

  const level = xp?.level ?? 1;
  const totalXp = xp?.total_xp ?? 0;
  const cur = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const span = Math.max(1, next - cur);
  const levelPct = Math.min(100, Math.round(((totalXp - cur) / span) * 100));

  const fullName = (profileRow?.full_name as string) || (user?.user_metadata?.full_name as string) || user?.email?.split("@")[0] || "Learner";
  const avatarUrl = (profileRow?.avatar_url as string) || (user?.user_metadata?.avatar_url as string) || "";
  const learner = (profileRow?.learner_profile as Record<string, any> | null) ?? null;
  const track = learner?.exam || learner?.class || learner?.college || "Independent Learner";

  return {
    ready: !!user,
    userId: user?.id,
    fullName,
    initial: (fullName[0] || "L").toUpperCase(),
    avatarUrl,
    studentId: formatStudentId(user?.id, user?.created_at),
    level,
    totalXp,
    levelPct,
    streak: streak?.current_streak ?? 0,
    longestStreak: streak?.longest_streak ?? 0,
    track: String(track),
    memberSinceIso: user?.created_at,
    verified: !!user?.email_confirmed_at,
    theme: themeForContext(String(track), level),
    rank: rankForLevel(level),
  };
}
