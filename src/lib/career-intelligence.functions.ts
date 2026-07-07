// Phase 6.2 — Career Intelligence: exam notifications API.
// Editorial content managed by admins in Admin Studio; students read a
// personalized feed derived from user_exam_selection.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

export const NOTIFICATION_CATEGORIES = [
  "notification",
  "vacancy",
  "application_open",
  "last_date",
  "correction",
  "admit_card",
  "exam_date",
  "answer_key",
  "result",
  "cutoff",
  "counselling",
  "interview",
  "document_verification",
  "syllabus_update",
  "eligibility_change",
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export type ExamNotification = {
  id: string;
  exam_id: string | null;
  exam_name?: string | null;
  exam_slug?: string | null;
  category: string;
  title: string;
  summary: string | null;
  body: string | null;
  official_url: string | null;
  important_dates: Array<{ label: string; date: string }>;
  vacancies_total: number | null;
  eligibility: string | null;
  event_date: string | null;
  status: string;
  featured: boolean;
  ai_summary: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

// ---------- Personalized feed ----------

const FeedInput = z.object({
  category: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

export const getCareerFeed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => FeedInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as Ctx;

    const { data: selections } = await supabase
      .from("user_exam_selection")
      .select("exam_id")
      .eq("user_id", userId);

    const examIds = (selections ?? [])
      .map((r: { exam_id: string | null }) => r.exam_id)
      .filter((x): x is string => Boolean(x));

    let query = supabase
      .from("exam_notifications")
      .select("*, exams(name, slug)")
      .eq("status", "published")
      .order("featured", { ascending: false })
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(data.limit);

    if (examIds.length) {
      // Include exam-specific + global (null exam_id) notifications.
      query = query.or(
        `exam_id.in.(${examIds.join(",")}),exam_id.is.null`,
      );
    } else {
      query = query.is("exam_id", null);
    }

    if (data.category) query = query.eq("category", data.category);

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    return {
      items: (rows ?? []).map((r: Record<string, unknown>) => ({
        ...(r as ExamNotification),
        exam_name:
          ((r as { exams?: { name?: string } }).exams?.name) ?? null,
        exam_slug:
          ((r as { exams?: { slug?: string } }).exams?.slug) ?? null,
      })) as ExamNotification[],
      selected_exam_ids: examIds,
    };
  });

// ---------- Deadline tracker ----------

export const getUpcomingDeadlines = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as Ctx;
    const { data: selections } = await supabase
      .from("user_exam_selection")
      .select("exam_id")
      .eq("user_id", userId);
    const examIds = (selections ?? [])
      .map((r: { exam_id: string | null }) => r.exam_id)
      .filter((x): x is string => Boolean(x));

    let query = supabase
      .from("exam_notifications")
      .select("id, title, category, event_date, exam_id, exams(name)")
      .eq("status", "published")
      .not("event_date", "is", null)
      .gte("event_date", new Date().toISOString())
      .order("event_date", { ascending: true })
      .limit(20);

    if (examIds.length) {
      query = query.or(`exam_id.in.(${examIds.join(",")}),exam_id.is.null`);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: Record<string, unknown>) => ({
      id: r.id as string,
      title: r.title as string,
      category: r.category as string,
      event_date: r.event_date as string,
      exam_id: r.exam_id as string | null,
      exam_name:
        ((r as { exams?: { name?: string } }).exams?.name) ?? null,
    }));
  });

// ---------- Admin: list all ----------

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Forbidden");
}

export const listAllNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as Ctx;
    await assertAdmin(ctx);
    const { data, error } = await ctx.supabase
      .from("exam_notifications")
      .select("*, exams(name, slug)")
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: Record<string, unknown>) => ({
      ...(r as ExamNotification),
      exam_name:
        ((r as { exams?: { name?: string } }).exams?.name) ?? null,
      exam_slug:
        ((r as { exams?: { slug?: string } }).exams?.slug) ?? null,
    })) as ExamNotification[];
  });

// ---------- Admin: upsert ----------

const UpsertInput = z.object({
  id: z.string().uuid().optional(),
  exam_id: z.string().uuid().nullable().optional(),
  category: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().nullable().optional(),
  body: z.string().nullable().optional(),
  official_url: z.string().url().nullable().optional().or(z.literal("")),
  important_dates: z
    .array(z.object({ label: z.string(), date: z.string() }))
    .optional(),
  vacancies_total: z.number().int().nullable().optional(),
  eligibility: z.string().nullable().optional(),
  event_date: z.string().nullable().optional(),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
  featured: z.boolean().default(false),
  ai_summary: z.string().nullable().optional(),
});

export const upsertNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpsertInput.parse(input))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    await assertAdmin(ctx);

    const payload: Record<string, unknown> = {
      exam_id: data.exam_id ?? null,
      category: data.category,
      title: data.title,
      summary: data.summary ?? null,
      body: data.body ?? null,
      official_url: data.official_url || null,
      important_dates: data.important_dates ?? [],
      vacancies_total: data.vacancies_total ?? null,
      eligibility: data.eligibility ?? null,
      event_date: data.event_date || null,
      status: data.status,
      featured: data.featured,
      ai_summary: data.ai_summary ?? null,
      created_by: ctx.userId,
    };
    if (data.status === "published") {
      payload.published_at = new Date().toISOString();
    }

    const { data: row, error } = data.id
      ? await ctx.supabase
          .from("exam_notifications")
          .update(payload)
          .eq("id", data.id)
          .select("id")
          .maybeSingle()
      : await ctx.supabase
          .from("exam_notifications")
          .insert(payload)
          .select("id")
          .maybeSingle();

    if (error) throw new Error(error.message);
    return { id: row?.id ?? null };
  });

export const deleteNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx;
    await assertAdmin(ctx);
    const { error } = await ctx.supabase
      .from("exam_notifications")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- Exam list for admin form ----------

export const listExamsForNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = context as Ctx;
    await assertAdmin(ctx);
    const { data, error } = await ctx.supabase
      .from("exams")
      .select("id, name, short_name, slug")
      .order("name", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []) as {
      id: string;
      name: string;
      short_name: string | null;
      slug: string;
    }[];
  });
