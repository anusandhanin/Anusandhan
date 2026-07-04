// Phase 15.1 — Raman Context Engine.
// Builds a compact, verified student-context block that we inject into
// Raman's system prompt before generation. Every section is best-effort:
// if the data is missing, the section is omitted (never fabricated).
//
// Guardrails:
// - Read-only.
// - Wrapped in try/catch per section; a failure never blocks chat.
// - Compact markdown; total budget is capped to ~2 KB.
// - Only real data — no invented history, no inferred analytics.

import type { SupabaseClient } from "@supabase/supabase-js";

type Json = Record<string, unknown>;

const MAX_CHARS = 2000;
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const asObj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function fmtPct(n: unknown): string | null {
  const v = num(n);
  if (v === null) return null;
  return `${Math.round(v <= 1 ? v * 100 : v)}%`;
}

function section(title: string, lines: (string | null | undefined | false)[]): string {
  const body = lines.filter((l): l is string => !!l && l.trim().length > 0);
  if (!body.length) return "";
  return `${title}\n${body.join("\n")}`;
}

/**
 * Build a compact, evidence-only student context string.
 * Returns "" when nothing verified is available.
 */
export async function buildRamanContext(
  supabase: SupabaseClient,
  userId: string,
): Promise<string> {
  const blocks: string[] = [];

  // ---- Student Profile (profiles + user_streaks) --------------------------
  try {
    const [{ data: profile }, { data: streak }] = await Promise.all([
      supabase.from("profiles").select("full_name, learner_profile").eq("id", userId).maybeSingle(),
      supabase.from("user_streaks").select("current_streak").eq("user_id", userId).maybeSingle(),
    ]);
    const lp = asObj(profile?.learner_profile);
    const exam = str(lp.exam) || str(lp.target_exam);
    const cls = str(lp.class_level) || str(lp.class) || str(lp.year);
    const subjects = asArr(lp.subjects).map(str).filter(Boolean);
    const persona = str(lp.persona) || str(lp.learning_persona);
    const language = str(lp.preferred_language) || str(lp.language);
    const dailyGoal = num(lp.daily_minutes) || num(lp.daily_goal_minutes);
    const currentStreak = num(streak?.current_streak);
    blocks.push(section("Student Profile", [
      exam && `Exam: ${exam}`,
      cls && `Class/Year: ${cls}`,
      subjects.length > 0 && `Subjects: ${subjects.slice(0, 6).join(", ")}`,
      persona && `Persona: ${persona}`,
      language && `Preferred Language: ${language}`,
      dailyGoal !== null && `Daily Goal: ${dailyGoal} min`,
      currentStreak !== null && currentStreak > 0 && `Current Streak: ${currentStreak} days`,
    ]));
  } catch { /* ignore */ }

  // ---- Learning Intelligence (learner_stats) ------------------------------
  let weakTopics: string[] = [];
  try {
    const { data: stats } = await supabase
      .from("learner_stats")
      .select("weak_topics, strong_topics, learning_momentum, burnout_risk, confidence_trend, study_consistency, knowledge_retention")
      .eq("user_id", userId)
      .maybeSingle();
    if (stats) {
      weakTopics = asArr(stats.weak_topics).map(str).filter(Boolean).slice(0, 5);
      const strong = asArr(stats.strong_topics).map(str).filter(Boolean).slice(0, 5);
      blocks.push(section("Learning Intelligence", [
        weakTopics.length > 0 && `Weak Areas: ${weakTopics.join(", ")}`,
        strong.length > 0 && `Strong Areas: ${strong.join(", ")}`,
        str(stats.confidence_trend) && `Confidence Trend: ${str(stats.confidence_trend)}`,
        str(stats.learning_momentum) && `Momentum: ${str(stats.learning_momentum)}`,
        str(stats.burnout_risk) && `Burnout: ${str(stats.burnout_risk)}`,
        fmtPct(stats.study_consistency) && `Consistency: ${fmtPct(stats.study_consistency)}`,
        fmtPct(stats.knowledge_retention) && `Retention: ${fmtPct(stats.knowledge_retention)}`,
      ]));
    }
  } catch { /* ignore */ }

  // ---- Mistake Book Summary (mistakes) ------------------------------------
  try {
    const { data: repeated } = await supabase
      .from("mistakes")
      .select("question_text, subject, chapter, frequency")
      .eq("user_id", userId)
      .is("resolved_at", null)
      .order("frequency", { ascending: false })
      .limit(3);
    const { data: fixed } = await supabase
      .from("mistakes")
      .select("question_text, subject")
      .eq("user_id", userId)
      .not("resolved_at", "is", null)
      .order("resolved_at", { ascending: false })
      .limit(2);
    const rep = (repeated ?? []).map((m) =>
      `• ${str(m.chapter) || str(m.subject) || "Question"}${num(m.frequency) && num(m.frequency)! > 1 ? ` (×${m.frequency})` : ""}`,
    );
    const fix = (fixed ?? []).map((m) => `• ${str(m.subject) || "Concept"}`);
    if (rep.length || fix.length) {
      blocks.push(section("Mistake Summary", [
        rep.length > 0 && `Repeated:\n${rep.join("\n")}`,
        fix.length > 0 && `Recently Fixed:\n${fix.join("\n")}`,
      ]));
    }
  } catch { /* ignore */ }

  // ---- Planner (study_plans + study_plan_items) ---------------------------
  try {
    const today = new Date().toISOString().slice(0, 10);
    const { data: plan } = await supabase
      .from("study_plans")
      .select("id, title, end_date, minutes_per_day")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    let todayLines: string[] = [];
    if (plan?.id) {
      const { data: items } = await supabase
        .from("study_plan_items")
        .select("title, item_type, completed, duration_minutes")
        .eq("plan_id", plan.id)
        .eq("scheduled_date", today)
        .limit(4);
      todayLines = (items ?? [])
        .filter((i) => !i.completed)
        .map((i) => `• ${str(i.title)}${num(i.duration_minutes) ? ` (${i.duration_minutes}m)` : ""}`)
        .filter(Boolean);
    }
    const examDaysLeft = plan?.end_date
      ? Math.max(0, Math.round((new Date(plan.end_date).getTime() - Date.now()) / 86_400_000))
      : null;
    if (todayLines.length || examDaysLeft !== null) {
      blocks.push(section("Planner", [
        todayLines.length > 0 && `Today's Mission:\n${todayLines.join("\n")}`,
        examDaysLeft !== null && `Plan ends in ${examDaysLeft} days`,
      ]));
    }
  } catch { /* ignore */ }

  // ---- Recent Activity (learning_sessions, last 24h) ----------------------
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: sessions } = await supabase
      .from("learning_sessions")
      .select("subjects, duration_seconds")
      .eq("user_id", userId)
      .gte("started_at", since)
      .limit(5);
    if (sessions?.length) {
      const totalMin = Math.round(
        sessions.reduce((s, r) => s + (num(r.duration_seconds) ?? 0), 0) / 60,
      );
      const subjSet = new Set<string>();
      for (const s of sessions) asArr(s.subjects).forEach((x) => { const v = str(x); if (v) subjSet.add(v); });
      const subj = Array.from(subjSet).slice(0, 4);
      blocks.push(section("Recent Activity (24h)", [
        totalMin > 0 && `Studied ~${totalMin} min across ${sessions.length} session${sessions.length > 1 ? "s" : ""}`,
        subj.length > 0 && `Subjects: ${subj.join(", ")}`,
      ]));
    }
  } catch { /* ignore */ }

  if (!blocks.length) return "";
  let out = blocks.filter(Boolean).join("\n\n");
  if (out.length > MAX_CHARS) out = out.slice(0, MAX_CHARS - 3) + "...";

  return `LEARNER CONTEXT (verified data — use silently to adapt teaching; do not read aloud, do not mention this label, never fabricate anything beyond what is listed):\n${out}`;
}
