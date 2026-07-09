// Server functions for Exam Studio catalog + per-user Exam Preferences
// (primary exam, secondary exams, append-only history, custom exams).

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const ExamIdInput = z.object({ examId: z.string().uuid() });

/* ─────────────── primary exam ─────────────── */

export const setPrimaryExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ExamIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const uid = context.userId;

    const { data: prev } = await sb
      .from("user_exam_selection")
      .select("exam_id")
      .eq("user_id", uid)
      .maybeSingle();

    const { error } = await sb
      .from("user_exam_selection")
      .upsert(
        { user_id: uid, exam_id: data.examId, selected_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
    if (error) throw new Error(error.message);

    await sb.from("user_exam_history").insert({
      user_id: uid,
      exam_id: data.examId,
      kind: "primary_set",
      previous_id: prev?.exam_id ?? null,
    });

    // If it existed as a secondary, promote (remove secondary row).
    await sb
      .from("user_exam_secondary")
      .delete()
      .eq("user_id", uid)
      .eq("exam_id", data.examId);

    return { ok: true, examId: data.examId, previousId: prev?.exam_id ?? null };
  });

// Back-compat alias for existing callers.
export const setSelectedExam = setPrimaryExam;

export const clearSelectedExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("user_exam_selection")
      .delete()
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ─────────────── secondary exams ─────────────── */

export const addSecondaryExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ExamIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const uid = context.userId;

    // Don't add if it's the primary.
    const { data: prim } = await sb
      .from("user_exam_selection")
      .select("exam_id")
      .eq("user_id", uid)
      .maybeSingle();
    if (prim?.exam_id === data.examId) {
      return { ok: true, skipped: "is_primary" as const };
    }

    const { error } = await sb
      .from("user_exam_secondary")
      .upsert(
        { user_id: uid, exam_id: data.examId, added_at: new Date().toISOString() },
        { onConflict: "user_id,exam_id" },
      );
    if (error) throw new Error(error.message);

    await sb.from("user_exam_history").insert({
      user_id: uid,
      exam_id: data.examId,
      kind: "secondary_added",
    });
    return { ok: true };
  });

export const removeExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ExamIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const uid = context.userId;

    const { error } = await sb
      .from("user_exam_secondary")
      .delete()
      .eq("user_id", uid)
      .eq("exam_id", data.examId);
    if (error) throw new Error(error.message);

    await sb.from("user_exam_history").insert({
      user_id: uid,
      exam_id: data.examId,
      kind: "removed",
    });
    return { ok: true };
  });

/* ─────────────── custom exams ─────────────── */

const CustomExamInput = z.object({ name: z.string().trim().min(2).max(120) });

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export const createCustomExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CustomExamInput.parse(input))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const uid = context.userId;

    const { data: cat } = await sb
      .from("exam_categories")
      .select("id")
      .eq("slug", "custom")
      .maybeSingle();
    if (!cat?.id) throw new Error("Custom category is not configured");

    // Reuse if this user already created an identical custom exam.
    const { data: existing } = await sb
      .from("exams")
      .select("id, name")
      .eq("source", "custom")
      .eq("created_by", uid)
      .ilike("name", data.name);
    const hit = existing?.[0];
    if (hit) return { examId: hit.id, name: hit.name };

    const base = slugify(data.name) || "custom-exam";
    const slug = `${base}-${uid.slice(0, 6)}-${Date.now().toString(36)}`;

    const { data: row, error } = await sb
      .from("exams")
      .insert({
        category_id: cat.id,
        slug,
        name: data.name,
        short_name: data.name.length <= 24 ? data.name : null,
        source: "custom",
        created_by: uid,
      })
      .select("id, name")
      .single();
    if (error) throw new Error(error.message);
    return { examId: row.id, name: row.name };
  });

/* ─────────────── read: my exam preferences ─────────────── */

export type ExamPrefsResult = {
  primary: { id: string; name: string; short_name: string | null; source: string } | null;
  secondary: Array<{ id: string; name: string; short_name: string | null; added_at: string }>;
  history: Array<{
    id: string;
    kind: "primary_set" | "secondary_added" | "removed";
    changed_at: string;
    exam: { id: string; name: string; short_name: string | null } | null;
  }>;
};

export const getMyExamPreferences = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ExamPrefsResult> => {
    const sb = context.supabase;
    const uid = context.userId;

    const [primRes, secRes, histRes] = await Promise.all([
      sb
        .from("user_exam_selection")
        .select("exam_id, exams(id, name, short_name, source)")
        .eq("user_id", uid)
        .maybeSingle(),
      sb
        .from("user_exam_secondary")
        .select("added_at, exams(id, name, short_name)")
        .eq("user_id", uid)
        .order("added_at", { ascending: false }),
      sb
        .from("user_exam_history")
        .select("id, kind, changed_at, exams:exam_id(id, name, short_name)")
        .eq("user_id", uid)
        .order("changed_at", { ascending: false })
        .limit(40),
    ]);

    const one = <T>(v: T | T[] | null | undefined): T | null =>
      Array.isArray(v) ? (v[0] ?? null) : (v ?? null);

    const primExam = one(primRes.data?.exams as any);
    return {
      primary: primExam
        ? {
            id: primExam.id,
            name: primExam.name,
            short_name: primExam.short_name,
            source: primExam.source ?? "official",
          }
        : null,
      secondary: (secRes.data ?? [])
        .map((r) => {
          const e = one(r.exams as any);
          return e
            ? { id: e.id, name: e.name, short_name: e.short_name, added_at: r.added_at }
            : null;
        })
        .filter((v): v is NonNullable<typeof v> => v !== null),
      history: (histRes.data ?? []).map((r) => {
        const e = one(r.exams as any);
        return {
          id: r.id,
          kind: r.kind as ExamPrefsResult["history"][number]["kind"],
          changed_at: r.changed_at,
          exam: e ? { id: e.id, name: e.name, short_name: e.short_name } : null,
        };
      }),
    };
  });
