// Slice 5 — Intelligent Exam Notification & Timeline Engine.
//
// Single source of truth for exam_notifications reads across Dashboard,
// Exam Hub, Raman, and Home widgets. Consumers never query the table
// directly; they call `getPersonalizedNotifications()` (or the hook
// `usePersonalizedNotifications()`), which is exam-context aware.
//
// Pipeline:
//   fetch → dedupe (content_hash) → classify (type/impact) →
//   score (urgency, impact, relevance, deadline_proximity, confidence) →
//   tier by ExamContext (primary → secondary → category → other) →
//   build timeline (grouped by month) → emit smart alerts.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useExamContext, useExamScopedKey } from "@/contexts/exam-context";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type NotificationType =
  | "new_notification"
  | "application_started"
  | "application_closing_soon"
  | "admit_card"
  | "exam_date"
  | "answer_key"
  | "result"
  | "cutoff"
  | "vacancy_update"
  | "eligibility_change"
  | "syllabus_update"
  | "pattern_change"
  | "official_notice"
  | "counseling"
  | "document_verification"
  | "interview_schedule"
  | "joining_process";

export type NotificationTier = "primary" | "secondary" | "category" | "other";

export interface ScoredNotification {
  id: string;
  examId: string | null;
  examName: string | null;
  type: NotificationType;
  title: string;
  summary: string | null;
  officialUrl: string | null;
  applyUrl: string | null;
  eventDate: string | null;
  deadline: string | null;
  publishedAt: string | null;
  tier: NotificationTier;
  scores: {
    urgency: number;      // 0..1 — deadline proximity + type weight
    impact: number;       // 0..1 — "high"/"med"/"low" mapped
    relevance: number;    // 0..1 — tier + exam match
    deadlineProximity: number; // days until deadline (Infinity if none)
    confidence: number;   // 0..1 — source trust
    overall: number;      // 0..1 — weighted composite
  };
  alert: string | null;   // proactive smart alert text, or null
}

export interface TimelineBucket {
  monthKey: string;        // "2026-11"
  monthLabel: string;      // "November 2026"
  items: ScoredNotification[];
}

export interface NotificationEngineResult {
  primary: ScoredNotification[];
  secondary: ScoredNotification[];
  category: ScoredNotification[];
  other: ScoredNotification[];
  all: ScoredNotification[];
  timeline: TimelineBucket[];
  alerts: ScoredNotification[]; // top proactive alerts (already in `all`)
  telemetry: {
    fetched: number;
    deduped: number;
    scoreMs: number;
  };
}

// ---------------------------------------------------------------------------
// Type & impact catalog
// ---------------------------------------------------------------------------

const TYPE_META: Record<NotificationType, { icon: string; color: string; weight: number; label: string }> = {
  new_notification:        { icon: "megaphone",  color: "blue",    weight: 0.5, label: "New Notification" },
  application_started:     { icon: "file-plus",  color: "emerald", weight: 0.75, label: "Applications Open" },
  application_closing_soon:{ icon: "hourglass",  color: "amber",   weight: 0.95, label: "Closing Soon" },
  admit_card:              { icon: "id-card",    color: "violet",  weight: 0.9,  label: "Admit Card" },
  exam_date:               { icon: "calendar",   color: "rose",    weight: 0.85, label: "Exam Date" },
  answer_key:              { icon: "key",        color: "cyan",    weight: 0.7,  label: "Answer Key" },
  result:                  { icon: "trophy",     color: "emerald", weight: 0.85, label: "Result" },
  cutoff:                  { icon: "gauge",      color: "orange",  weight: 0.6,  label: "Cutoff" },
  vacancy_update:          { icon: "users",      color: "sky",     weight: 0.65, label: "Vacancy Update" },
  eligibility_change:      { icon: "shield",     color: "yellow",  weight: 0.7,  label: "Eligibility Change" },
  syllabus_update:         { icon: "book",       color: "indigo",  weight: 0.65, label: "Syllabus Update" },
  pattern_change:          { icon: "layout",     color: "fuchsia", weight: 0.75, label: "Pattern Change" },
  official_notice:         { icon: "scroll",     color: "slate",   weight: 0.5,  label: "Official Notice" },
  counseling:              { icon: "handshake",  color: "teal",    weight: 0.7,  label: "Counseling" },
  document_verification:   { icon: "clipboard-check", color: "lime", weight: 0.7, label: "Document Verification" },
  interview_schedule:      { icon: "mic",        color: "pink",    weight: 0.8,  label: "Interview" },
  joining_process:         { icon: "briefcase",  color: "green",   weight: 0.75, label: "Joining" },
};

export function getNotificationTypeMeta(t: NotificationType) {
  return TYPE_META[t] ?? TYPE_META.new_notification;
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

function normalizeType(raw: string | null | undefined): NotificationType {
  const v = (raw ?? "").toLowerCase().replace(/[\s-]/g, "_");
  if (v in TYPE_META) return v as NotificationType;
  return "new_notification";
}

function impactScore(impact: string | null | undefined): number {
  switch ((impact ?? "").toLowerCase()) {
    case "high": case "critical": return 1;
    case "medium": case "med": return 0.66;
    case "low": return 0.33;
    default: return 0.5;
  }
}

function tierRelevance(tier: NotificationTier): number {
  return { primary: 1, secondary: 0.75, category: 0.5, other: 0.25 }[tier];
}

function daysUntil(iso: string | null): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return Number.POSITIVE_INFINITY;
  return (t - Date.now()) / 86_400_000;
}

function urgencyFromDays(days: number, typeWeight: number): number {
  if (!Number.isFinite(days)) return typeWeight * 0.3;
  if (days < 0) return 0.1; // past
  if (days <= 2) return Math.min(1, 0.85 + typeWeight * 0.15);
  if (days <= 7) return Math.min(1, 0.7 + typeWeight * 0.15);
  if (days <= 21) return 0.55 * typeWeight + 0.2;
  return 0.35 * typeWeight;
}

function buildAlert(type: NotificationType, days: number, title: string): string | null {
  if (!Number.isFinite(days)) return null;
  const d = Math.max(0, Math.round(days));
  if (type === "application_closing_soon" && d <= 7) return `Application closes in ${d} day${d === 1 ? "" : "s"}.`;
  if (type === "admit_card" && d <= 7) return `Admit card expected in ~${d} day${d === 1 ? "" : "s"}.`;
  if (type === "exam_date" && d <= 14) return `Exam in ${d} day${d === 1 ? "" : "s"}: ${title}.`;
  if (type === "result" && d <= 3) return `Result expected in ~${d} day${d === 1 ? "" : "s"}.`;
  return null;
}

function scoreOne(row: RawRow, tier: NotificationTier, examName: string | null): ScoredNotification {
  const type = normalizeType(row.notification_type ?? row.category);
  const meta = TYPE_META[type];
  const deadline = row.deadline ?? row.application_end ?? null;
  const eventDate = row.event_date ?? null;
  const days = Math.min(daysUntil(deadline), daysUntil(eventDate));
  const urgency = urgencyFromDays(days, meta.weight);
  const impact = impactScore(row.impact);
  const relevance = tierRelevance(tier);
  const confidence = row.source_provider ? 0.9 : 0.6;
  const overall = urgency * 0.4 + impact * 0.2 + relevance * 0.3 + confidence * 0.1;

  return {
    id: row.id,
    examId: row.exam_id,
    examName,
    type,
    title: row.title,
    summary: row.ai_summary ?? row.summary,
    officialUrl: row.official_url,
    applyUrl: row.apply_url,
    eventDate,
    deadline,
    publishedAt: row.published_at,
    tier,
    scores: { urgency, impact, relevance, deadlineProximity: days, confidence, overall },
    alert: buildAlert(type, days, row.title),
  };
}

// ---------------------------------------------------------------------------
// Timeline builder
// ---------------------------------------------------------------------------

function buildTimeline(items: ScoredNotification[]): TimelineBucket[] {
  const byMonth = new Map<string, ScoredNotification[]>();
  for (const it of items) {
    const iso = it.deadline ?? it.eventDate ?? it.publishedAt;
    if (!iso) continue;
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) continue;
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const arr = byMonth.get(key) ?? [];
    arr.push(it);
    byMonth.set(key, arr);
  }
  const monthLabels = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
  return [...byMonth.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([monthKey, arr]) => {
      const [y, m] = monthKey.split("-").map(Number);
      const label = monthLabels.format(new Date(Date.UTC(y, m - 1, 1)));
      arr.sort((a, b) => {
        const ta = new Date(a.deadline ?? a.eventDate ?? a.publishedAt ?? 0).getTime();
        const tb = new Date(b.deadline ?? b.eventDate ?? b.publishedAt ?? 0).getTime();
        return ta - tb;
      });
      return { monthKey, monthLabel: label, items: arr };
    });
}

// ---------------------------------------------------------------------------
// Server function
// ---------------------------------------------------------------------------

type RawRow = {
  id: string;
  exam_id: string | null;
  category: string | null;
  title: string;
  summary: string | null;
  ai_summary: string | null;
  official_url: string | null;
  apply_url: string | null;
  event_date: string | null;
  deadline: string | null;
  application_end: string | null;
  published_at: string | null;
  impact: string | null;
  notification_type: string | null;
  content_hash: string | null;
  source_provider: string | null;
};

const InputSchema = z.object({
  primaryExamId: z.string().uuid().nullable(),
  secondaryExamIds: z.array(z.string().uuid()).default([]),
  categoryId: z.string().uuid().nullable().default(null),
  limit: z.number().int().min(1).max(500).default(200),
});

export const getPersonalizedNotifications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => InputSchema.parse(v))
  .handler(async ({ data, context }): Promise<NotificationEngineResult> => {
    const t0 = Date.now();
    const { supabase } = context;

    // Collect exam-id sets we care about (dedup)
    const primaryIds = data.primaryExamId ? [data.primaryExamId] : [];
    const secondaryIds = data.secondaryExamIds.filter((id) => id !== data.primaryExamId);

    // Category peers (excluding primary + secondary)
    let categoryPeers: string[] = [];
    if (data.categoryId) {
      const { data: peers } = await supabase
        .from("exams")
        .select("id")
        .eq("category_id", data.categoryId);
      const known = new Set([...primaryIds, ...secondaryIds]);
      categoryPeers = (peers ?? []).map((r: any) => r.id).filter((id: string) => !known.has(id));
    }

    // Single fetch: pull recent notifications for the union + a small "other"
    // window so the feed still shows something under Explore.
    const { data: rows, error } = await supabase
      .from("exam_notifications")
      .select(
        "id, exam_id, category, title, summary, ai_summary, official_url, apply_url, event_date, deadline, application_end, published_at, impact, notification_type, content_hash, source_provider, exams:exam_id(name)",
      )
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(data.limit);

    if (error) throw new Error(error.message);
    const raw = (rows ?? []) as (RawRow & { exams: { name: string } | null })[];

    // Deduplicate by content_hash (fall back to id).
    const seen = new Set<string>();
    const deduped: typeof raw = [];
    for (const r of raw) {
      const key = r.content_hash ?? r.id;
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(r);
    }

    const primarySet = new Set(primaryIds);
    const secondarySet = new Set(secondaryIds);
    const categorySet = new Set(categoryPeers);

    const scored: ScoredNotification[] = deduped.map((r) => {
      const examId = r.exam_id;
      const tier: NotificationTier =
        examId && primarySet.has(examId)
          ? "primary"
          : examId && secondarySet.has(examId)
          ? "secondary"
          : examId && categorySet.has(examId)
          ? "category"
          : "other";
      return scoreOne(r, tier, r.exams?.name ?? null);
    });

    scored.sort((a, b) => b.scores.overall - a.scores.overall);

    const primary = scored.filter((n) => n.tier === "primary");
    const secondary = scored.filter((n) => n.tier === "secondary");
    const category = scored.filter((n) => n.tier === "category");
    const other = scored.filter((n) => n.tier === "other");
    const alerts = scored.filter((n) => n.alert && n.tier !== "other").slice(0, 5);

    return {
      primary,
      secondary,
      category,
      other,
      all: scored,
      timeline: buildTimeline([...primary, ...secondary, ...category]),
      alerts,
      telemetry: { fetched: raw.length, deduped: deduped.length, scoreMs: Date.now() - t0 },
    };
  });

// ---------------------------------------------------------------------------
// Client hook — auto-reactive via useExamScopedKey
// ---------------------------------------------------------------------------

export function usePersonalizedNotifications(options?: { limit?: number }) {
  const exam = useExamContext();
  const fetchFn = useServerFn(getPersonalizedNotifications);
  const key = useExamScopedKey(["notifications", "personalized", options?.limit ?? 200]);

  return useQuery({
    queryKey: [...key],
    queryFn: () =>
      fetchFn({
        data: {
          primaryExamId: exam.currentPrimaryExam?.id ?? null,
          secondaryExamIds: exam.secondaryExams.map((s) => s.id),
          categoryId: exam.examCategory?.id ?? null,
          limit: options?.limit ?? 200,
        },
      }),
    enabled: !exam.isLoading,
    staleTime: 60_000,
  });
}
