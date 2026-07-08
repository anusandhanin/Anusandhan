// ============================================================================
// Learning Intelligence Engine
// ----------------------------------------------------------------------------
// Central orchestration layer for Raman's learning memory.
//
// This module is the SINGLE SOURCE OF TRUTH for:
//   1. Event ingestion (any studio: mock, quiz, pyq, daily, tutor, flashcards…)
//   2. AI classification orchestration (queue -> Gemini -> classifications)
//   3. Incremental student profile updates
//   4. Learning insight generation
//   5. Recovery plan generation
//   6. Cross-agent read APIs (profile, timeline, weak topics, recommendations)
//
// Rules of engagement:
//   - Route files and server functions MUST call this engine — never write
//     learning logic directly against tables.
//   - The engine owns *how* data is stored, when AI runs, how profiles evolve.
//   - This file is `.server.ts` — never imported at module scope of a
//     `.functions.ts` file (see tanstack-serverfn-splitting). Import it
//     dynamically inside handler bodies, or from other `.server.ts` files.
// ============================================================================

import type { SupabaseClient } from "@supabase/supabase-js";

/* =========================================================================
 * Public types
 * ========================================================================= */

export type LearningSource =
  | "mock"
  | "quiz"
  | "pyq"
  | "daily"
  | "tutor"
  | "flashcard"
  | "mindmap"
  | "revision"
  | "notes"
  | "other";

export type Outcome = "CORRECT" | "WRONG" | "SKIPPED";
export type ConfidenceLabel = "low" | "med" | "high";

export interface LearningQuestionEvent {
  question_id?: string | null;
  subject?: string | null;
  chapter?: string | null;
  topic?: string | null;
  concept_id?: string | null;
  concept_name?: string | null;
  difficulty?: string | null;
  question_type?: string | null;
  question_source?: string | null;
  outcome: Outcome;
  is_bookmarked?: boolean;
  confidence?: ConfidenceLabel | null;
  time_spent_ms?: number | null;
  student_answer?: unknown;
  correct_answer?: unknown;
  prompt?: string | null;
  explanation?: string | null;
}

export interface LearningActivityInput {
  attempt_id: string;
  source: LearningSource;
  exam?: string | null;
  exam_year?: number | null;
  mock_name?: string | null;
  submitted_at?: string | null;
  questions: LearningQuestionEvent[];
}

export interface EngineContext {
  supabase: SupabaseClient;
  userId: string;
}

/* =========================================================================
 * Engine
 * ========================================================================= */

export class LearningIntelligenceEngine {
  constructor(private readonly ctx: EngineContext) {}

  // ---- 1. Event ingestion ------------------------------------------------

  /**
   * Idempotently record a learning activity (any source). Emits primary +
   * secondary events (HCW, LCC, slow/fast, bookmarks), queues wrongs for AI
   * classification, and touches the student profile.
   */
  async recordActivity(input: LearningActivityInput) {
    const { supabase, userId } = this.ctx;
    const occurredAt = input.submitted_at || new Date().toISOString();

    const times = input.questions.map((q) => q.time_spent_ms || 0).filter((t) => t > 0);
    const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;

    const rows: Record<string, unknown>[] = [];
    const push = (
      q: LearningQuestionEvent,
      i: number,
      event_type: string,
      suffix: string,
      extra: Record<string, unknown> = {},
    ) => {
      const timeSec = Math.round((q.time_spent_ms || 0) / 1000);
      rows.push({
        user_id: userId,
        event_type,
        source: input.source,
        outcome: q.outcome,
        subject: q.subject ?? null,
        chapter: q.chapter ?? null,
        topic: q.topic ?? null,
        concept_id: q.concept_id ?? null,
        concept_name: q.concept_name ?? null,
        difficulty: q.difficulty ?? null,
        confidence:
          q.confidence === "high" ? 0.9 :
          q.confidence === "med" ? 0.6 :
          q.confidence === "low" ? 0.3 : null,
        duration_seconds: timeSec || null,
        accuracy: q.outcome === "CORRECT" ? 1 : q.outcome === "WRONG" ? 0 : null,
        attempt_id: input.attempt_id,
        question_id: q.question_id ?? null,
        exam: input.exam ?? null,
        exam_year: input.exam_year ?? null,
        mock_name: input.mock_name ?? null,
        question_type: q.question_type ?? null,
        question_source: q.question_source ?? null,
        occurred_at: occurredAt,
        dedupe_key: `${input.source}:${input.attempt_id}:${q.question_id ?? i}:${suffix}`,
        metadata: {
          prompt: q.prompt ?? null,
          explanation: q.explanation ?? null,
          student_answer: q.student_answer ?? null,
          correct_answer: q.correct_answer ?? null,
          confidence_label: q.confidence ?? null,
          ...extra,
        },
      });
    };

    input.questions.forEach((q, i) => {
      push(q, i, q.outcome, "primary");
      const t = q.time_spent_ms || 0;
      if (q.outcome === "WRONG" && q.confidence === "high") push(q, i, "HIGH_CONFIDENCE_WRONG", "hcw");
      if (q.outcome === "CORRECT" && q.confidence === "low") push(q, i, "LOW_CONFIDENCE", "lcc");
      if (q.is_bookmarked) push(q, i, "BOOKMARKED", "bm");
      if (avg > 0 && t > avg * 1.6) push(q, i, "SLOW_RESPONSE", "slow", { avg_ms: Math.round(avg) });
      if (avg > 0 && t > 0 && t < avg * 0.4) push(q, i, "FAST_RESPONSE", "fast", { avg_ms: Math.round(avg) });
    });

    // Attempt-level summary
    const correct = input.questions.filter((q) => q.outcome === "CORRECT").length;
    const wrong = input.questions.filter((q) => q.outcome === "WRONG").length;
    const skipped = input.questions.filter((q) => q.outcome === "SKIPPED").length;
    rows.push({
      user_id: userId,
      event_type: `${input.source.toUpperCase()}_COMPLETED`,
      source: input.source,
      outcome: null,
      attempt_id: input.attempt_id,
      exam: input.exam ?? null,
      exam_year: input.exam_year ?? null,
      mock_name: input.mock_name ?? null,
      duration_seconds: Math.round(times.reduce((a, b) => a + b, 0) / 1000) || null,
      occurred_at: occurredAt,
      dedupe_key: `${input.source}:${input.attempt_id}:complete`,
      metadata: { correct, wrong, skipped, total: input.questions.length },
    });

    const { data: inserted, error } = await supabase
      .from("learning_events")
      .upsert(rows, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true })
      .select("id,event_type,outcome,subject,topic");

    if (error) return { ok: false, error: error.message, ingested: 0, queued: 0 };

    const ingested = inserted ?? [];
    const toClassify = ingested.filter(
      (r) => r.outcome === "WRONG" || r.outcome === "SKIPPED" || r.event_type === "HIGH_CONFIDENCE_WRONG",
    );
    let queued = 0;
    if (toClassify.length) {
      const { error: qErr } = await supabase.from("learning_classification_queue").upsert(
        toClassify.map((r) => ({
          user_id: userId,
          event_id: r.id,
          attempt_id: input.attempt_id,
          status: "queued",
        })),
        { onConflict: "event_id", ignoreDuplicates: true },
      );
      if (!qErr) queued = toClassify.length;
    }

    // Incremental profile touch (never rebuild from scratch)
    await this.touchProfile({ eventsAdded: ingested.length, occurredAt });

    return { ok: true, ingested: ingested.length, queued };
  }

  // ---- 2. Classification orchestration -----------------------------------

  /**
   * Drain the classification queue. Batches events, calls Gemini via the
   * Lovable AI Gateway, writes results to `learning_classifications`. Never
   * overwrites raw `learning_events`.
   */
  async classifyPending(opts: { batchSize?: number; maxBatches?: number } = {}) {
    const { supabase, userId } = this.ctx;
    const batchSize = opts.batchSize ?? 20;
    const maxBatches = opts.maxBatches ?? 3;

    let processed = 0;
    for (let b = 0; b < maxBatches; b++) {
      const { data: queued } = await supabase
        .from("learning_classification_queue")
        .select("id,event_id")
        .eq("user_id", userId)
        .eq("status", "queued")
        .limit(batchSize);
      if (!queued?.length) break;

      const ids = queued.map((q) => q.event_id);
      const { data: events } = await supabase
        .from("learning_events")
        .select("id,subject,topic,outcome,metadata")
        .in("id", ids);
      if (!events?.length) break;

      // Mark in-flight to avoid duplicate work
      await supabase
        .from("learning_classification_queue")
        .update({ status: "processing", updated_at: new Date().toISOString() })
        .in("id", queued.map((q) => q.id));

      try {
        const classifications = await this.callGeminiClassifier(events);
        if (classifications.length) {
          await supabase.from("learning_classifications").upsert(classifications, {
            onConflict: "event_id",
            ignoreDuplicates: false,
          });
        }
        await supabase
          .from("learning_classification_queue")
          .update({ status: "done", updated_at: new Date().toISOString() })
          .in("id", queued.map((q) => q.id));
        processed += events.length;
      } catch (err) {
        await supabase
          .from("learning_classification_queue")
          .update({
            status: "queued",
            attempts: (queued[0] as { attempts?: number } | undefined)?.attempts
              ? undefined
              : undefined,
            last_error: err instanceof Error ? err.message : String(err),
            updated_at: new Date().toISOString(),
          })
          .in("id", queued.map((q) => q.id));
        break; // stop draining on failure; retry next cycle
      }
    }
    return { processed };
  }

  private async callGeminiClassifier(
    events: Array<{ id: string; subject: string | null; topic: string | null; outcome: string | null; metadata: unknown }>,
  ) {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) return [];

    const prompt = [
      "You are Raman, a JEE/NEET/GATE learning coach. For each mistake below, return JSON:",
      '{"items":[{"event_id":"<id>","primary_reason":"conceptual|calculation|silly|misread|guessing|time_pressure|unknown","secondary_reasons":[],"ai_explanation":"<=2 sentences, plain, actionable"}]}',
      "Mistakes:",
      JSON.stringify(events.slice(0, 20).map((e) => ({
        id: e.id, subject: e.subject, topic: e.topic, outcome: e.outcome,
        // Trim metadata to only what the model needs
        prompt: (e.metadata as { prompt?: string })?.prompt ?? null,
        student_answer: (e.metadata as { student_answer?: unknown })?.student_answer ?? null,
        correct_answer: (e.metadata as { correct_answer?: unknown })?.correct_answer ?? null,
      }))),
    ].join("\n");

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) throw new Error(`gateway ${res.status}`);
    const json = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = json.choices?.[0]?.message?.content ?? "{}";
    let parsed: { items?: Array<{ event_id: string; primary_reason: string; secondary_reasons?: string[]; ai_explanation?: string }> } = {};
    try { parsed = JSON.parse(content); } catch { parsed = {}; }
    const now = new Date().toISOString();
    return (parsed.items ?? []).map((it) => ({
      event_id: it.event_id,
      user_id: this.ctx.userId,
      primary_reason: it.primary_reason,
      secondary_reasons: it.secondary_reasons ?? [],
      ai_explanation: it.ai_explanation ?? null,
      model: "google/gemini-3-flash-preview",
      classified_at: now,
    }));
  }

  // ---- 3. Student profile updates ---------------------------------------

  /** Incremental, cheap heartbeat — never a full rebuild. */
  async touchProfile(opts: { eventsAdded: number; occurredAt: string }) {
    const { supabase, userId } = this.ctx;
    const { data: cur } = await supabase
      .from("student_profile")
      .select("events_processed")
      .eq("user_id", userId)
      .maybeSingle();
    const events_processed = (cur?.events_processed ?? 0) + opts.eventsAdded;
    await supabase.from("student_profile").upsert(
      {
        user_id: userId,
        events_processed,
        last_event_at: opts.occurredAt,
        last_updated: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
  }

  /**
   * Recompute affected metrics (weak/strong topics, confidence, speed,
   * readiness) from a bounded event window. Called nightly or on demand.
   */
  async updateProfile() {
    const { supabase, userId } = this.ctx;
    const { data: events } = await supabase
      .from("learning_events")
      .select("subject,topic,concept_name,outcome,confidence,duration_seconds,occurred_at")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false })
      .limit(2000);
    const rows = events ?? [];

    const wrongByTopic = new Map<string, number>();
    const rightByTopic = new Map<string, number>();
    const timesBySubject = new Map<string, number[]>();
    let hc_wrong = 0, hc_correct = 0, lc_wrong = 0, lc_correct = 0;

    for (const e of rows) {
      const key = `${e.subject ?? ""}|${e.topic ?? ""}`;
      if (e.outcome === "WRONG") wrongByTopic.set(key, (wrongByTopic.get(key) ?? 0) + 1);
      if (e.outcome === "CORRECT") rightByTopic.set(key, (rightByTopic.get(key) ?? 0) + 1);
      if (e.duration_seconds && e.subject) {
        const arr = timesBySubject.get(e.subject) ?? [];
        arr.push(e.duration_seconds);
        timesBySubject.set(e.subject, arr);
      }
      const c = typeof e.confidence === "number" ? e.confidence : null;
      if (c !== null) {
        if (c >= 0.75 && e.outcome === "WRONG") hc_wrong++;
        if (c >= 0.75 && e.outcome === "CORRECT") hc_correct++;
        if (c <= 0.4 && e.outcome === "WRONG") lc_wrong++;
        if (c <= 0.4 && e.outcome === "CORRECT") lc_correct++;
      }
    }

    const weak_topics = [...wrongByTopic.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([k, mistakes]) => {
        const [subject, topic] = k.split("|");
        return { subject, topic, mistakes };
      });
    const strong_topics = [...rightByTopic.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([k, correct]) => {
        const [subject, topic] = k.split("|");
        return { subject, topic, correct };
      });
    const speed_trends = Object.fromEntries(
      [...timesBySubject.entries()].map(([s, arr]) => [
        s,
        { avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length), samples: arr.length },
      ]),
    );

    const totalQ = rows.filter((r) => r.outcome).length;
    const totalC = rows.filter((r) => r.outcome === "CORRECT").length;
    const accuracy = totalQ ? totalC / totalQ : 0;
    const exam_readiness = Math.round(accuracy * 100);

    await supabase.from("student_profile").upsert(
      {
        user_id: userId,
        weak_topics,
        strong_topics,
        speed_trends,
        confidence_trends: { hc_correct, hc_wrong, lc_correct, lc_wrong },
        exam_readiness,
        last_updated: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    return { weak: weak_topics.length, strong: strong_topics.length, exam_readiness };
  }

  // ---- 4. Insight generation --------------------------------------------

  /**
   * Convert profile deltas into human-friendly insights. Append-only into
   * `learning_insights`.
   */
  async generateInsights() {
    const { supabase, userId } = this.ctx;
    const profile = await this.getProfile();
    if (!profile) return { generated: 0 };

    const insights: Array<Record<string, unknown>> = [];
    const now = new Date().toISOString();

    const weak = (profile.weak_topics as Array<{ subject: string; topic: string; mistakes: number }> | null) ?? [];
    for (const w of weak.slice(0, 3)) {
      insights.push({
        user_id: userId,
        kind: "weak_topic",
        title: `Focus on ${w.topic || w.subject}`,
        body: `You've made ${w.mistakes} recent mistakes in ${w.topic || w.subject}. A short revision session would help.`,
        metric: w,
        created_at: now,
      });
    }
    const strong = (profile.strong_topics as Array<{ subject: string; topic: string; correct: number }> | null) ?? [];
    for (const s of strong.slice(0, 2)) {
      insights.push({
        user_id: userId,
        kind: "strong_topic",
        title: `${s.topic || s.subject} is your strength`,
        body: `You've consistently answered ${s.correct}+ questions correctly here. Keep it sharp.`,
        metric: s,
        created_at: now,
      });
    }
    if (typeof profile.exam_readiness === "number") {
      insights.push({
        user_id: userId,
        kind: "readiness",
        title: `Exam readiness: ${profile.exam_readiness}%`,
        body: profile.exam_readiness >= 70
          ? "You're on track. Maintain your pace."
          : "Prioritize weak topics and take one mock this week.",
        metric: { exam_readiness: profile.exam_readiness },
        created_at: now,
      });
    }

    if (!insights.length) return { generated: 0 };
    await supabase.from("learning_insights").insert(insights);
    return { generated: insights.length };
  }

  // ---- 5. Recovery plan --------------------------------------------------

  /** Generate prioritized recovery tasks from weak topics. */
  async generateRecoveryPlan() {
    const { supabase, userId } = this.ctx;
    const profile = await this.getProfile();
    const weak = (profile?.weak_topics as Array<{ subject: string; topic: string; mistakes: number }> | null) ?? [];

    const tasks: Array<Record<string, unknown>> = [];
    const now = new Date().toISOString();
    weak.slice(0, 5).forEach((w, idx) => {
      const bucket = idx === 0 ? "today" : idx < 3 ? "tomorrow" : "this_week";
      tasks.push({
        user_id: userId,
        bucket,
        kind: "practice_weak_topic",
        title: `Practice ${w.topic || w.subject}`,
        payload: { subject: w.subject, topic: w.topic, question_count: 10 },
        estimated_minutes: 15,
        priority: 100 - idx * 10,
        status: "pending",
        created_at: now,
      });
      tasks.push({
        user_id: userId,
        bucket,
        kind: "generate_notes",
        title: `Notes on ${w.topic || w.subject}`,
        payload: { subject: w.subject, topic: w.topic },
        estimated_minutes: 5,
        priority: 90 - idx * 10,
        status: "pending",
        created_at: now,
      });
    });

    if (!tasks.length) return { generated: 0 };
    await supabase.from("recovery_tasks").insert(tasks);
    return { generated: tasks.length };
  }

  // ---- 6. Read APIs (consumed by every future AI agent) -----------------

  async getProfile() {
    const { supabase, userId } = this.ctx;
    const { data } = await supabase.from("student_profile").select("*").eq("user_id", userId).maybeSingle();
    return data ?? null;
  }

  async getTimeline(opts: { limit?: number } = {}) {
    const { supabase, userId } = this.ctx;
    const { data } = await supabase
      .from("learning_events")
      .select("id,event_type,outcome,subject,topic,source,occurred_at,duration_seconds,mock_name")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false })
      .limit(opts.limit ?? 100);
    return data ?? [];
  }

  async getWeakTopics(limit = 10) {
    const profile = await this.getProfile();
    const weak = (profile?.weak_topics as Array<{ subject: string; topic: string; mistakes: number }> | null) ?? [];
    return weak.slice(0, limit);
  }

  async getStrongTopics(limit = 10) {
    const profile = await this.getProfile();
    const strong = (profile?.strong_topics as Array<{ subject: string; topic: string; correct: number }> | null) ?? [];
    return strong.slice(0, limit);
  }

  async getInsights(limit = 50) {
    const { supabase, userId } = this.ctx;
    const { data } = await supabase
      .from("learning_insights")
      .select("*")
      .eq("user_id", userId)
      .is("dismissed_at", null)
      .order("created_at", { ascending: false })
      .limit(limit);
    return data ?? [];
  }

  async getRecoveryPlan() {
    const { supabase, userId } = this.ctx;
    const { data } = await supabase
      .from("recovery_tasks")
      .select("*")
      .eq("user_id", userId)
      .neq("status", "completed")
      .order("priority", { ascending: false })
      .limit(100);
    return data ?? [];
  }

  /**
   * Unified recommendation surface for other agents (Study Planner, Mock
   * Generator, Tutor, Notification Agent…). Merges weak topics, insights,
   * and recovery tasks into a single ranked list.
   */
  async getRecommendations(limit = 10) {
    const [weak, insights, tasks] = await Promise.all([
      this.getWeakTopics(5),
      this.getInsights(10),
      this.getRecoveryPlan(),
    ]);
    const items = [
      ...weak.map((w, i) => ({
        kind: "weak_topic" as const,
        score: 100 - i * 5,
        payload: w,
      })),
      ...tasks.slice(0, 5).map((t) => ({
        kind: "recovery_task" as const,
        score: (t.priority as number) ?? 50,
        payload: t,
      })),
      ...insights.slice(0, 5).map((i, idx) => ({
        kind: "insight" as const,
        score: 60 - idx * 3,
        payload: i,
      })),
    ];
    return items.sort((a, b) => b.score - a.score).slice(0, limit);
  }
}

/** Factory used by server functions after `requireSupabaseAuth`. */
export function createLearningEngine(ctx: EngineContext) {
  return new LearningIntelligenceEngine(ctx);
}
