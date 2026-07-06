// Server functions for the Exam Studio catalog and per-user selection.
//
// Catalog reads use the browser Supabase client directly from components
// (RLS makes the catalog world-readable), so most of this module is the
// small mutation surface for setting the current user's active exam.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const SetInput = z.object({ examId: z.string().uuid() });

export const setSelectedExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SetInput.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("user_exam_selection")
      .upsert(
        { user_id: context.userId, exam_id: data.examId, selected_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true, examId: data.examId };
  });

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
