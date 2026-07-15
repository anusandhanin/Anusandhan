/**
 * Raman Quest — server functions (client-safe module).
 *
 * All Quest CRUD + generation flows through here. Every function requires
 * the signed-in Supabase user via `requireSupabaseAuth`.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type {
  QuestAttempt, QuestDefinition, QuestBlueprint, RoomResult, QuestMedal,
} from "./types";
import { computeQuestSummary } from "./scoring";

/* -------------------- Shared row → domain mappers -------------------- */

type DefinitionRow = {
  id: string; owner_id: string; title: string; subtitle: string | null;
  source_kind: string; source_id: string | null;
  exam: string | null; subject: string | null; chapter: string | null;
  difficulty: string; estimated_minutes: number;
  concept_keys: unknown; blueprint: unknown;
  created_at: string; updated_at: string;
};

function toDefinition(row: DefinitionRow): QuestDefinition {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    subtitle: row.subtitle,
    sourceKind: row.source_kind as QuestDefinition["sourceKind"],
    sourceId: row.source_id,
    exam: row.exam,
    subject: row.subject,
    chapter: row.chapter,
    difficulty: row.difficulty as QuestDefinition["difficulty"],
    estimatedMinutes: row.estimated_minutes,
    conceptKeys: Array.isArray(row.concept_keys) ? (row.concept_keys as string[]) : [],
    blueprint: row.blueprint as QuestBlueprint,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

type AttemptRow = {
  id: string; user_id: string; quest_id: string; status: string;
  current_room_index: number; hints_used: number; retries: number;
  accuracy_pct: string | number | null; avg_time_ms: number | null;
  medal: string | null; xp_earned: number;
  state: unknown; started_at: string; completed_at: string | null; updated_at: string;
};

function toAttempt(row: AttemptRow): QuestAttempt {
  return {
    id: row.id,
    userId: row.user_id,
    questId: row.quest_id,
    status: row.status as QuestAttempt["status"],
    currentRoomIndex: row.current_room_index,
    hintsUsed: row.hints_used,
    retries: row.retries,
    accuracyPct: row.accuracy_pct == null ? null : Number(row.accuracy_pct),
    avgTimeMs: row.avg_time_ms,
    medal: (row.medal ?? null) as QuestMedal | null,
    xpEarned: row.xp_earned,
    
    startedAt: row.started_at,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
  };
}

/* -------------------- Listing / reading -------------------- */

export const listQuests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: quests }, { data: attempts }] = await Promise.all([
      supabase.from("quest_definitions")
        .select("*")
        .eq("owner_id", userId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("quest_attempts")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(50),
    ]);
    return {
      quests: (quests ?? []).map((r) => toDefinition(r as DefinitionRow)),
      attempts: (attempts ?? []).map((r) => toAttempt(r as AttemptRow)),
    };
  });

export const getQuest = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ questId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: quest, error } = await supabase
      .from("quest_definitions").select("*")
      .eq("id", data.questId).eq("owner_id", userId).maybeSingle();
    if (error) throw error;
    if (!quest) throw new Error("Quest not found");
    const { data: attempt } = await supabase
      .from("quest_attempts").select("*")
      .eq("quest_id", data.questId).eq("user_id", userId)
      .order("updated_at", { ascending: false }).limit(1).maybeSingle();
    const { data: results } = await supabase
      .from("quest_room_results").select("*")
      .eq("user_id", userId)
      .eq("attempt_id", attempt?.id ?? "00000000-0000-0000-0000-000000000000")
      .order("room_index", { ascending: true });
    const roomResults: RoomResult[] = (results ?? []).map((r) => ({
      accuracyPct: Number(r.accuracy_pct),
      timeMs: r.time_ms,
      hintsUsed: r.hints_used,
      correctItemCount: Number((r.raw_result as { correctItemCount?: number } | null)?.correctItemCount ?? 0),
      totalItemCount: Number((r.raw_result as { totalItemCount?: number } | null)?.totalItemCount ?? 0),
      conceptKeys: Array.isArray(r.concept_keys) ? (r.concept_keys as string[]) : [],
    }));
    return {
      quest: toDefinition(quest as DefinitionRow),
      attempt: attempt ? toAttempt(attempt as AttemptRow) : null,
      roomResults,
    };
  });

/* -------------------- Generation -------------------- */

const GenerateInput = z.object({
  sourceKind: z.enum(["chapter","document","note","mock","pyq","manual"]),
  sourceId: z.string().optional().nullable(),
  sourceLabel: z.string().min(1),
  contextSnippet: z.string().max(20000).optional(),
  exam: z.string().optional().nullable(),
  subject: z.string().optional().nullable(),
  chapter: z.string().optional().nullable(),
  difficulty: z.enum(["gentle","balanced","intense"]).default("balanced"),
  roomCount: z.number().int().min(3).max(8).optional(),
  conceptHints: z.array(z.string()).optional(),
});

export const generateQuest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => GenerateInput.parse(i))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
    const { generateQuestBlueprint } = await import("./generator.server");
    const bp = await generateQuestBlueprint(apiKey, {
      sourceLabel: data.sourceLabel,
      contextSnippet: data.contextSnippet,
      exam: data.exam ?? null,
      subject: data.subject ?? null,
      chapter: data.chapter ?? null,
      difficulty: data.difficulty,
      roomCount: data.roomCount,
      conceptHints: data.conceptHints,
    });
    const { supabase, userId } = context;
    const { data: inserted, error } = await supabase
      .from("quest_definitions")
      .insert({
        owner_id: userId,
        title: bp.title,
        subtitle: bp.subtitle,
        source_kind: data.sourceKind,
        source_id: data.sourceId ?? null,
        exam: data.exam ?? null,
        subject: data.subject ?? null,
        chapter: data.chapter ?? null,
        difficulty: data.difficulty,
        estimated_minutes: Math.max(5, bp.rooms.length * 3),
        concept_keys: bp.conceptKeys,
        blueprint: { version: bp.version, rooms: bp.rooms, conceptKeys: bp.conceptKeys },
      })
      .select("*").single();
    if (error) throw error;
    return toDefinition(inserted as DefinitionRow);
  });

/* -------------------- Attempt lifecycle -------------------- */

export const startAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ questId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Reuse an active in_progress attempt if one exists.
    const { data: existing } = await supabase
      .from("quest_attempts").select("*")
      .eq("quest_id", data.questId).eq("user_id", userId)
      .eq("status", "in_progress")
      .order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (existing) return toAttempt(existing as AttemptRow);
    const { data: inserted, error } = await supabase
      .from("quest_attempts")
      .insert({ user_id: userId, quest_id: data.questId })
      .select("*").single();
    if (error) throw error;
    return toAttempt(inserted as AttemptRow);
  });

const SubmitRoomInput = z.object({
  attemptId: z.string().uuid(),
  questId: z.string().uuid(),
  roomIndex: z.number().int().min(0),
  challengeKind: z.string().min(1),
  result: z.object({
    accuracyPct: z.number().min(0).max(100),
    timeMs: z.number().int().min(0),
    hintsUsed: z.number().int().min(0),
    correctItemCount: z.number().int().min(0),
    totalItemCount: z.number().int().min(0),
    conceptKeys: z.array(z.string()).default([]),
  }),
  nextRoomIndex: z.number().int().min(0),
});

export const submitRoom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => SubmitRoomInput.parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error: e1 } = await supabase
      .from("quest_room_results")
      .insert({
        user_id: userId,
        attempt_id: data.attemptId,
        quest_id: data.questId,
        room_index: data.roomIndex,
        challenge_kind: data.challengeKind,
        accuracy_pct: data.result.accuracyPct,
        time_ms: data.result.timeMs,
        hints_used: data.result.hintsUsed,
        concept_keys: data.result.conceptKeys,
        raw_result: data.result,
      });
    if (e1) throw e1;
    const { data: updated, error: e2 } = await supabase
      .from("quest_attempts")
      .update({
        current_room_index: data.nextRoomIndex,
        hints_used: (data.result.hintsUsed) as unknown as number, // additive handled below
      })
      .eq("id", data.attemptId).eq("user_id", userId)
      .select("*").single();
    if (e2) throw e2;
    return toAttempt(updated as AttemptRow);
  });

export const finishAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ attemptId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: results, error: e0 } = await supabase
      .from("quest_room_results").select("*")
      .eq("attempt_id", data.attemptId).eq("user_id", userId);
    if (e0) throw e0;
    const roomResults: RoomResult[] = (results ?? []).map((r: {
      accuracy_pct: number | string; time_ms: number; hints_used: number;
      concept_keys: unknown; raw_result: { correctItemCount?: number; totalItemCount?: number };
    }) => ({
      accuracyPct: Number(r.accuracy_pct),
      timeMs: r.time_ms,
      hintsUsed: r.hints_used,
      correctItemCount: r.raw_result?.correctItemCount ?? 0,
      totalItemCount: r.raw_result?.totalItemCount ?? 0,
      conceptKeys: Array.isArray(r.concept_keys) ? (r.concept_keys as string[]) : [],
    }));
    const summary = computeQuestSummary(roomResults);
    const { data: updated, error } = await supabase
      .from("quest_attempts")
      .update({
        status: "completed",
        accuracy_pct: summary.accuracyPct,
        avg_time_ms: summary.avgTimeMs,
        medal: summary.medal,
        xp_earned: summary.xpEarned,
        completed_at: new Date().toISOString(),
      })
      .eq("id", data.attemptId).eq("user_id", userId)
      .select("*").single();
    if (error) throw error;
    return { attempt: toAttempt(updated as AttemptRow), summary };
  });
