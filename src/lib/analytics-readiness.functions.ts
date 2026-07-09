// Analytics & Readiness Agent — server function entrypoint.
// Composes the existing Student Intelligence snapshot with optional
// per-call signals (mocks, PYQs, daily challenges, focus). Read-only.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  generateAnalyticsReadinessReport,
  type AnalyticsReadinessReport,
} from "@/lib/analytics-readiness.server";
import { getStudentIntelligence } from "@/lib/student-intelligence.functions";

const InputSchema = z
  .object({
    mocks: z
      .array(
        z.object({
          score_pct: z.number().min(0).max(100),
          attempted_at: z.string(),
          avg_time_sec: z.number().optional(),
        }),
      )
      .optional(),
    daily_challenge_history: z
      .array(z.object({ accuracy_pct: z.number(), completed_at: z.string() }))
      .optional(),
    pyq_sessions: z
      .array(z.object({ accuracy_pct: z.number(), year: z.number().optional() }))
      .optional(),
    focus_signals: z
      .object({
        avg_session_min: z.number().optional(),
        interruptions_per_hour: z.number().optional(),
        late_night_sessions: z.number().optional(),
      })
      .optional(),
    upcoming_exam_in_days: z.number().nullable().optional(),
  })
  .default({});

export const runAnalyticsReadiness = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => InputSchema.parse(data ?? {}))
  .handler(async ({ data }): Promise<AnalyticsReadinessReport> => {
    const si = await (getStudentIntelligence as unknown as () => Promise<
      Awaited<ReturnType<typeof getStudentIntelligence>>
    >)();
    return generateAnalyticsReadinessReport({
      si,
      mocks: data.mocks,
      daily_challenge_history: data.daily_challenge_history,
      pyq_sessions: data.pyq_sessions,
      focus_signals: data.focus_signals,
      upcoming_exam_in_days: data.upcoming_exam_in_days ?? null,
    });
  });
