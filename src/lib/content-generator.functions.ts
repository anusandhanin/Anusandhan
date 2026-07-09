// Content Generator Agent — auth-gated server function entrypoint.
// Delegates to the pure planner and returns a validated GeneratedContent.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateContent } from "@/lib/content-generator.server";
import { ContentInputSchema, type GeneratedContent } from "@/lib/schema/content-generator";

export const runContentGenerator = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ContentInputSchema.parse(data))
  .handler(async ({ data }): Promise<GeneratedContent> => {
    return generateContent(data);
  });
