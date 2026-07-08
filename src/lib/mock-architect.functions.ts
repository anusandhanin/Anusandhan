// Mock Architect — typed server function wrapper.
//
// Non-breaking additive endpoint. Frontends call generateMockTest with a
// MockRequest; the server enforces auth and delegates to the agent.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const DifficultyMix = z.object({
  easy: z.number().min(0).max(1),
  medium: z.number().min(0).max(1),
  hard: z.number().min(0).max(1),
});

const StudentProfile = z.object({
  past_accuracy: z.number().optional(),
  avg_time_per_q_sec: z.number().optional(),
  common_mistake_types: z.array(z.string()).optional(),
});

const Input = z.object({
  exam: z.string().min(1),
  mode: z.enum([
    "full", "sectional", "topic", "pyq_style",
    "adaptive", "personalized", "custom_upload",
  ]),
  subject: z.string().optional(),
  topic: z.string().optional(),
  chapter: z.string().optional(),
  language: z.string().optional(),
  num_questions: z.number().int().min(1).max(200),
  duration_minutes: z.number().int().min(1).max(360),
  negative_marking: z.number().min(0).optional(),
  marks_per_correct: z.number().min(0).optional(),
  difficulty_mix: DifficultyMix.optional(),
  allowed_question_types: z.array(z.string()).optional(),
  syllabus_context: z.unknown().optional(),
  pyq_patterns: z.unknown().optional(),
  weak_topics: z.array(z.string()).optional(),
  strong_topics: z.array(z.string()).optional(),
  student_profile: StudentProfile.optional(),
  uploaded_paper_blueprint: z.unknown().optional(),
  extra_instructions: z.string().optional(),
});

export const generateMockTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Input.parse(i))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
    const { generateMockBundle } = await import("@/lib/mock-architect.server");
    return generateMockBundle(apiKey, data as any);
  });
