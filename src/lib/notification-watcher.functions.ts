// Notification Watcher Agent — typed server function wrapper.
//
// Non-breaking additive endpoint. Aggregates event evidence (either
// caller-supplied or optionally pulled from Supabase tables) and runs
// the agent to produce a prioritized notification bundle.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const EventSchema = z.object({
  id: z.string(),
  source: z.string(),
  type: z.string(),
  payload: z.record(z.unknown()).default({}),
  occurred_at: z.string().optional(),
  due_at: z.string().optional(),
  priority_hint: z.enum(["Critical", "High", "Medium", "Low"]).optional(),
});

const Input = z.object({
  now: z.string().optional(),
  timezone: z.string().optional(),
  quiet_hours: z
    .object({ start: z.string(), end: z.string() })
    .optional(),
  dnd: z.boolean().optional(),
  focus_mode: z.boolean().optional(),
  channel_prefs: z
    .record(z.enum(["in_app", "push", "email", "browser", "whatsapp", "sms"]), z.boolean())
    .optional(),
  exam_id: z.string().optional(),
  exam_date: z.string().optional(),
  preferred_study_time: z.string().optional(),
  streak_days: z.number().int().optional(),
  inactivity_days: z.number().int().optional(),
  weak_topics: z.array(z.string()).optional(),
  strong_topics: z.array(z.string()).optional(),
  events: z.array(EventSchema).default([]),
  already_sent_keys: z.array(z.string()).optional(),
  digest_request: z
    .enum(["morning", "evening", "weekly", "monthly"])
    .nullable()
    .optional(),
});

export const runNotificationWatcherAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Input.parse(i))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const { runNotificationWatcher } = await import(
      "@/lib/notification-watcher.server"
    );

    const evidence = {
      now: data.now ?? new Date().toISOString(),
      user: {
        id: context.userId,
        timezone: data.timezone,
        quiet_hours: data.quiet_hours,
        dnd: data.dnd,
        focus_mode: data.focus_mode,
        channel_prefs: data.channel_prefs,
        preferred_study_time: data.preferred_study_time,
        exam_id: data.exam_id,
        exam_date: data.exam_date,
        streak_days: data.streak_days,
        inactivity_days: data.inactivity_days,
        weak_topics: data.weak_topics,
        strong_topics: data.strong_topics,
      },
      events: data.events,
      already_sent_keys: data.already_sent_keys,
      digest_request: data.digest_request ?? null,
    };

    const result = await runNotificationWatcher(evidence, apiKey);
    return result.bundle;
  });
