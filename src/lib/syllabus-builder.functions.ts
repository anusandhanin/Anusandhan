// Syllabus Builder Agent — server function surface.
//
// Admin-only. Generates or refreshes the deep syllabus tree for an exam.
// Read access to the resulting syllabus is via the canonical
// getExamContext() provider (syllabus lives in exam_intelligence).

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const GenerateInput = z.object({
  examId: z.string().uuid(),
  officialSyllabus: z.string().optional(),
  extraContext: z.string().max(4000).optional(),
  usePreviousAsBasis: z.boolean().optional().default(true),
});

export const generateSyllabus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => GenerateInput.parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("Missing LOVABLE_API_KEY");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const builder = await import("./syllabus-builder.server");

    const [{ data: exam }, { data: prev }] = await Promise.all([
      supabaseAdmin
        .from("exams")
        .select("id, name, code, category_id, conducting_body")
        .eq("id", data.examId)
        .maybeSingle(),
      data.usePreviousAsBasis
        ? supabaseAdmin
            .from("exam_intelligence")
            .select("syllabus_graph")
            .eq("exam_id", data.examId)
            .eq("is_latest", true)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    if (!exam) throw new Error("Exam not found");

    const started = Date.now();
    const { tree, tokens } = await builder.buildSyllabusTree(apiKey, {
      examName: exam.name,
      examCode: exam.code ?? undefined,
      conductingBody: (exam as any).conducting_body ?? undefined,
      officialSyllabus: data.officialSyllabus,
      previousSyllabus: prev?.syllabus_graph ?? undefined,
      extraContext: data.extraContext,
    });

    const validation = builder.validateSyllabus(tree);
    const diff = prev?.syllabus_graph
      ? builder.diffSyllabus(prev.syllabus_graph as any, tree)
      : null;

    return {
      ok: validation.ok,
      tree,
      diff,
      validation,
      meta: {
        model: builder.SYLLABUS_MODEL,
        prompt_version: builder.SYLLABUS_PROMPT_VERSION,
        tokens,
        runtime_ms: Date.now() - started,
      },
    };
  });

const DiffInput = z.object({
  examId: z.string().uuid(),
  oldVersion: z.number().int(),
  newVersion: z.number().int(),
});

export const diffSyllabusVersions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => DiffInput.parse(i))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { diffSyllabus } = await import("./syllabus-builder.server");

    const { data: rows, error } = await supabaseAdmin
      .from("exam_intelligence")
      .select("version, syllabus_graph")
      .eq("exam_id", data.examId)
      .in("version", [data.oldVersion, data.newVersion]);
    if (error) throw error;

    const oldT = rows?.find((r) => r.version === data.oldVersion)?.syllabus_graph as any;
    const newT = rows?.find((r) => r.version === data.newVersion)?.syllabus_graph as any;
    if (!oldT || !newT) throw new Error("One or both syllabus versions not found");
    return diffSyllabus(oldT, newT);
  });
