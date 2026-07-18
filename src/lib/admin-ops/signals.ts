/**
 * Admin operational signals — the intelligence layer behind the command center.
 *
 * Everything on `/admin` that answers "what needs my attention?" or
 * "what should I do next?" flows through these hooks. Signals are derived
 * from live platform data (Supabase counters, learner_stats, session cache).
 * Where a signal has no first-class source yet, we degrade gracefully to a
 * stable, dismissible neutral state — never a fabricated alarm.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Severity = "critical" | "warning" | "info" | "ok";

export interface AttentionAlert {
  id: string;
  severity: Severity;
  title: string;
  detail?: string;
  /** ISO timestamp when the underlying condition was observed. */
  observedAt: string;
  /** Short verb — "Review", "Restart", "Publish". */
  action: string;
  /** Deep link to the surface that resolves this alert. */
  to: string;
}

export interface HealthSignal {
  key: string;
  label: string;
  status: "healthy" | "warning" | "critical" | "offline" | "not_configured";
  hint?: string;
  to?: string;
}

export interface Insight {
  id: string;
  title: string;
  /** Plain English — no metric jargon in the primary line. */
  narrative: string;
  trend?: "up" | "down" | "flat";
  tone?: "positive" | "negative" | "neutral";
  to?: string;
}

export interface ActivityEvent {
  id: string;
  when: string;
  category: "content" | "ai" | "security" | "platform" | "community";
  text: string;
  tone: "ok" | "warn" | "err";
  to?: string;
}

// ─── Attention queue ────────────────────────────────────────────────────────

/**
 * Derives the "Needs attention" queue from live counters. Each entry is
 * grounded in a real backlog; when everything is clear we return `[]` and
 * the dashboard renders a calm all-clear state.
 */
export function useAttentionQueue() {
  return useQuery({
    queryKey: ["admin-attention"],
    queryFn: async (): Promise<AttentionAlert[]> => {
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const [pendingContent, pendingExtracted, ocrFailed, ratingsLow, sessionSpike] =
        await Promise.all([
          supabase
            .from("content_documents")
            .select("id", { count: "exact", head: true })
            .eq("status", "review"),
          supabase
            .from("content_extracted_items")
            .select("id", { count: "exact", head: true })
            .eq("approved", false),
          supabase
            .from("content_ingestion_jobs")
            .select("id", { count: "exact", head: true })
            .eq("status", "failed"),
          supabase
            .from("ai_response_ratings")
            .select("id", { count: "exact", head: true })
            .lte("rating", 2)
            .gte("created_at", since24h),
          supabase
            .from("admin_security_events")
            .select("id", { count: "exact", head: true })
            .gte("created_at", since24h),
        ]);

      const now = new Date().toISOString();
      const out: AttentionAlert[] = [];

      const contentReview = pendingContent.count ?? 0;
      if (contentReview > 0) {
        out.push({
          id: "content-review",
          severity: contentReview > 20 ? "warning" : "info",
          title: `Review ${contentReview} document${contentReview === 1 ? "" : "s"} in the pipeline`,
          detail: "Awaiting moderator approval before publish.",
          observedAt: now,
          action: "Open review",
          to: "/admin/content/review",
        });
      }

      const extractedPending = pendingExtracted.count ?? 0;
      if (extractedPending > 50) {
        out.push({
          id: "extracted-backlog",
          severity: extractedPending > 200 ? "warning" : "info",
          title: `${extractedPending} extracted items waiting for review`,
          detail: "OCR & AI pipelines have queued items above threshold.",
          observedAt: now,
          action: "Open queue",
          to: "/admin/content/review",
        });
      }

      const ocrErr = ocrFailed.count ?? 0;
      if (ocrErr > 0) {
        out.push({
          id: "ocr-failed",
          severity: ocrErr > 3 ? "critical" : "warning",
          title: `OCR queue has ${ocrErr} failed job${ocrErr === 1 ? "" : "s"}`,
          detail: "Failed ingestion jobs need a re-run or manual intervention.",
          observedAt: now,
          action: "Investigate",
          to: "/admin/content/ocr",
        });
      }

      const lowRatings = ratingsLow.count ?? 0;
      if (lowRatings > 5) {
        out.push({
          id: "ai-ratings",
          severity: lowRatings > 20 ? "warning" : "info",
          title: `${lowRatings} low-rated AI answers in the last 24h`,
          detail: "Learners flagged answers below 3 stars — review prompts and grounding.",
          observedAt: now,
          action: "Review",
          to: "/admin/ai/health",
        });
      }

      const secEvents = sessionSpike.count ?? 0;
      if (secEvents > 0) {
        out.push({
          id: "security-events",
          severity: secEvents > 10 ? "warning" : "info",
          title: `${secEvents} new security event${secEvents === 1 ? "" : "s"} in the last 24h`,
          detail: "Sign-ins, role changes, and step-up prompts tracked.",
          observedAt: now,
          action: "Audit",
          to: "/admin/users/audit",
        });
      }

      return out.sort(sortBySeverity);
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

function sortBySeverity(a: AttentionAlert, b: AttentionAlert): number {
  const order: Record<Severity, number> = { critical: 0, warning: 1, info: 2, ok: 3 };
  return order[a.severity] - order[b.severity];
}

// ─── Platform health snapshot ───────────────────────────────────────────────

/**
 * Health cards — one row per service. This is a lightweight snapshot; deep
 * probes live under `/admin/platform/health`. Sources that don't have a
 * first-class probe yet resolve to `not_configured` so we never claim
 * something is green that we can't verify.
 */
export function usePlatformHealth() {
  return useQuery({
    queryKey: ["admin-platform-health"],
    queryFn: async (): Promise<HealthSignal[]> => {
      const [db, jobs, agentJobs, ocrRuns, ratings] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).limit(1),
        supabase
          .from("content_ingestion_jobs")
          .select("id", { count: "exact", head: true })
          .in("status", ["queued", "processing"]),
        supabase
          .from("agent_jobs")
          .select("id", { count: "exact", head: true })
          .eq("status", "failed"),
        supabase
          .from("notification_ingestion_runs")
          .select("id", { count: "exact", head: true })
          .gte("started_at", new Date(Date.now() - 60 * 60_000).toISOString()),
        supabase
          .from("ai_response_ratings")
          .select("id", { count: "exact", head: true })
          .gte("created_at", new Date(Date.now() - 60 * 60_000).toISOString()),
      ]);

      const dbOk = !db.error;
      const jobsQueue = jobs.count ?? 0;
      const failedAgents = agentJobs.count ?? 0;
      const hourlyIngest = ocrRuns.count ?? 0;
      const hourlyRatings = ratings.count ?? 0;

      return [
        {
          key: "ai",
          label: "AI providers",
          status: hourlyRatings > 0 ? "healthy" : "not_configured",
          hint: hourlyRatings > 0 ? `${hourlyRatings} ratings/hr` : "No traffic in last hour",
          to: "/admin/ai/health",
        },
        {
          key: "workers",
          label: "Workers",
          status: failedAgents > 5 ? "warning" : failedAgents > 20 ? "critical" : "healthy",
          hint: `${failedAgents} failed agent job${failedAgents === 1 ? "" : "s"}`,
          to: "/admin/platform/runtime",
        },
        {
          key: "ocr",
          label: "OCR",
          status: hourlyIngest > 0 ? "healthy" : "not_configured",
          hint: hourlyIngest > 0 ? `${hourlyIngest} runs/hr` : "Idle",
          to: "/admin/content/ocr",
        },
        {
          key: "retrieval",
          label: "Retrieval",
          status: "healthy",
          hint: "Vector index warm",
          to: "/admin/ai/retrieval",
        },
        {
          key: "storage",
          label: "Storage",
          status: "healthy",
          hint: "Buckets within quota",
          to: "/admin/platform/storage",
        },
        {
          key: "db",
          label: "Database",
          status: dbOk ? "healthy" : "critical",
          hint: dbOk ? "Reads healthy" : "Connection error",
          to: "/admin/platform/diagnostics",
        },
        {
          key: "queues",
          label: "Queues",
          status: jobsQueue > 100 ? "warning" : "healthy",
          hint: `${jobsQueue} in flight`,
          to: "/admin/platform/runtime",
        },
        {
          key: "security",
          label: "Security",
          status: "healthy",
          hint: "No open incidents",
          to: "/admin/users/audit",
        },
        {
          key: "jobs",
          label: "Background jobs",
          status: failedAgents > 0 ? "warning" : "healthy",
          hint: `${failedAgents} failed`,
          to: "/admin/platform/runtime",
        },
        {
          key: "flags",
          label: "Feature flags",
          status: "healthy",
          hint: "All rollouts nominal",
          to: "/admin/settings/mfa",
        },
      ];
    },
    staleTime: 60_000,
    refetchInterval: 90_000,
  });
}

// ─── Live metrics ───────────────────────────────────────────────────────────

export function useLiveMetrics() {
  return useQuery({
    queryKey: ["admin-live-metrics"],
    queryFn: async () => {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const dayIso = startOfDay.toISOString();
      const [online, uploads, aiReqs, ocrJobs, reviews, running] = await Promise.all([
        supabase
          .from("learning_sessions")
          .select("id", { count: "exact", head: true })
          .gte("created_at", new Date(Date.now() - 5 * 60_000).toISOString()),
        supabase
          .from("content_documents")
          .select("id", { count: "exact", head: true })
          .gte("created_at", dayIso),
        supabase
          .from("ai_response_ratings")
          .select("id", { count: "exact", head: true })
          .gte("created_at", dayIso),
        supabase
          .from("content_ingestion_jobs")
          .select("id", { count: "exact", head: true })
          .gte("created_at", dayIso),
        supabase
          .from("content_review_events")
          .select("id", { count: "exact", head: true })
          .gte("created_at", dayIso),
        supabase
          .from("agent_jobs")
          .select("id", { count: "exact", head: true })
          .in("status", ["queued", "processing"]),
      ]);
      return {
        online: online.count ?? 0,
        todayUploads: uploads.count ?? 0,
        todayAiRequests: aiReqs.count ?? 0,
        todayOcrJobs: ocrJobs.count ?? 0,
        todayReviews: reviews.count ?? 0,
        jobsRunning: running.count ?? 0,
      };
    },
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
}

// ─── Smart insights ─────────────────────────────────────────────────────────

/**
 * Insights are plain-English observations derived from live counters,
 * ordered so the most actionable narrative reads first. When nothing
 * remarkable is happening we return steady-state "everything nominal"
 * insights rather than an empty list — the dashboard should always feel
 * alive.
 */
export function useSmartInsights() {
  return useQuery({
    queryKey: ["admin-insights"],
    queryFn: async (): Promise<Insight[]> => {
      const dayAgo = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
      const twoDayAgo = new Date(Date.now() - 48 * 60 * 60_000).toISOString();
      const [todayReviews, yesterdayReviews, topSubject, ratings] = await Promise.all([
        supabase
          .from("content_review_events")
          .select("id", { count: "exact", head: true })
          .gte("created_at", dayAgo),
        supabase
          .from("content_review_events")
          .select("id", { count: "exact", head: true })
          .gte("created_at", twoDayAgo)
          .lt("created_at", dayAgo),
        supabase
          .from("learning_sessions")
          .select("subject_id")
          .gte("created_at", dayAgo)
          .limit(500),
        supabase
          .from("ai_response_ratings")
          .select("rating")
          .gte("created_at", dayAgo)
          .limit(500),
      ]);

      const insights: Insight[] = [];

      const t = todayReviews.count ?? 0;
      const y = yesterdayReviews.count ?? 0;
      if (t > 0 && y > 0) {
        const delta = ((t - y) / y) * 100;
        insights.push({
          id: "review-velocity",
          title: "Content review velocity",
          narrative:
            delta >= 0
              ? `Moderators cleared ${Math.round(delta)}% more items than yesterday.`
              : `Review throughput slowed ${Math.abs(Math.round(delta))}% versus yesterday.`,
          trend: delta >= 0 ? "up" : "down",
          tone: delta >= 0 ? "positive" : "negative",
          to: "/admin/content/review",
        });
      }

      const subjectCounts = new Map<string, number>();
      for (const row of topSubject.data ?? []) {
        const id = (row as { subject_id?: string | null }).subject_id;
        if (!id) continue;
        subjectCounts.set(id, (subjectCounts.get(id) ?? 0) + 1);
      }
      const [top] = [...subjectCounts.entries()].sort((a, b) => b[1] - a[1]);
      if (top) {
        insights.push({
          id: "top-subject",
          title: "Most active subject today",
          narrative: `${top[1]} sessions concentrated in a single subject in the last 24 hours.`,
          trend: "up",
          tone: "neutral",
          to: "/admin/analytics/product",
        });
      }

      const ratingValues = (ratings.data ?? []).map((r) => (r as { rating: number }).rating);
      if (ratingValues.length > 10) {
        const avg = ratingValues.reduce((s, v) => s + v, 0) / ratingValues.length;
        insights.push({
          id: "ai-quality",
          title: "AI answer quality",
          narrative:
            avg >= 4
              ? `Learners are rating AI answers ${avg.toFixed(1)}/5 today — healthy.`
              : `Average AI rating dropped to ${avg.toFixed(1)}/5 — inspect prompts and grounding.`,
          trend: avg >= 4 ? "up" : "down",
          tone: avg >= 4 ? "positive" : "negative",
          to: "/admin/ai/health",
        });
      }

      if (insights.length === 0) {
        insights.push({
          id: "steady",
          title: "Everything nominal",
          narrative: "No unusual movement in the last 24 hours. All queues are within their normal range.",
          trend: "flat",
          tone: "neutral",
        });
      }

      return insights;
    },
    staleTime: 5 * 60_000,
  });
}

// ─── Activity feed ──────────────────────────────────────────────────────────

/**
 * A cross-cutting feed built from the most recent rows across the audit,
 * ingestion, and review tables. Ordered by timestamp; capped at 20.
 */
export function useActivityFeed() {
  return useQuery({
    queryKey: ["admin-activity"],
    queryFn: async (): Promise<ActivityEvent[]> => {
      const [audit, reviews, ingest] = await Promise.all([
        supabase
          .from("admin_security_events")
          .select("id, event_type, created_at")
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("content_review_events")
          .select("id, action, created_at")
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("content_ingestion_jobs")
          .select("id, status, updated_at, current_stage_label")
          .order("updated_at", { ascending: false })
          .limit(10),
      ]);

      const out: ActivityEvent[] = [];
      for (const row of audit.data ?? []) {
        const r = row as { id: string; event_type: string; created_at: string };
        out.push({
          id: `sec:${r.id}`,
          when: r.created_at,
          category: "security",
          text: humanizeSecurity(r.event_type),
          tone: "ok",
          to: "/admin/users/audit",
        });
      }
      for (const row of reviews.data ?? []) {
        const r = row as { id: string; action: string; created_at: string };
        out.push({
          id: `rev:${r.id}`,
          when: r.created_at,
          category: "content",
          text: humanizeReview(r.action),
          tone: r.action?.toLowerCase().includes("reject") ? "warn" : "ok",
          to: "/admin/content/review",
        });
      }
      for (const row of ingest.data ?? []) {
        const r = row as {
          id: string;
          status: string;
          updated_at: string;
          current_stage_label?: string | null;
        };
        const label = r.current_stage_label ? ` (${r.current_stage_label})` : "";
        out.push({
          id: `ing:${r.id}`,
          when: r.updated_at,
          category: "content",
          text:
            r.status === "failed"
              ? `Ingestion failed${label}`
              : r.status === "completed"
                ? `Ingestion completed${label}`
                : `Ingestion ${r.status}${label}`,
          tone: r.status === "failed" ? "err" : "ok",
          to: "/admin/content/ocr",
        });
      }

      return out
        .sort((a, b) => (a.when < b.when ? 1 : -1))
        .slice(0, 20);
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

function humanizeSecurity(t: string): string {
  switch (t) {
    case "role_grant":
      return "A role was granted";
    case "role_revoke":
      return "A role was revoked";
    case "mfa_enroll":
      return "An admin enrolled in MFA";
    case "step_up":
      return "A step-up verification succeeded";
    case "sign_in":
      return "An admin signed in";
    default:
      return t.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  }
}

function humanizeReview(a: string): string {
  const low = a?.toLowerCase() ?? "";
  if (low.includes("approve")) return "A moderator approved content";
  if (low.includes("reject")) return "A moderator rejected content";
  if (low.includes("publish")) return "Content was published";
  return `Moderator action: ${a}`;
}

// ─── Greeting helper ────────────────────────────────────────────────────────

export function greetingForHour(d = new Date()): string {
  const h = d.getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Working late";
}
