// Slice 9 — Study Planner × PYQ Intelligence (server helpers).
//
// Adaptive exam strategy engine. Reuses the Slice 8 priority engine
// (`pyq-revision.server`) so ranking logic is not duplicated, then
// composes explainable multi-day plans with per-session slot mixes
// (notes / flashcards / PYQ / quiz / mock / revision / Raman).
//
// Do NOT import this from *.functions.ts at module scope — createServerFn
// handlers must load it inside their bodies (serverfn-split transform).

import type { SupabaseClient } from "@supabase/supabase-js";
import { buildRevisionPackCore, type ConceptPick, type RevisionPack } from "@/lib/pyq-revision.server";

export type PlanMode =
  | "full_exam"
  | "chapter"
  | "topic"
  | "weak_recovery"
  | "last_30"
  | "last_7"
  | "weekend_intensive"
  | "daily_adaptive"
  | "revision_sprint"
  | "mock_recovery";

export type SlotKind =
  | "notes"
  | "flashcards"
  | "pyq_practice"
  | "quiz"
  | "mock"
  | "revision"
  | "raman";

export type SessionSlot = {
  kind: SlotKind;
  minutes: number;
  label: string;
  concept_ids: string[];
  asset_hint?: { id: string; title: string } | null;
};

export type StudySession = {
  id: string;                       // stable id (date + concept)
  day_index: number;                // 0-based offset from plan start
  date: string;                     // YYYY-MM-DD
  minutes: number;
  concepts: ConceptPick[];
  slots: SessionSlot[];
  priority_score: number;           // 0..100 (max of concept scores)
  reasons: string[];                // explainability
};

export type StudyPlan = {
  mode: PlanMode;
  exam_id: string;
  generated_at: string;
  start_date: string;
  end_date: string;
  exam_date: string | null;
  exam_days_left: number | null;
  daily_minutes: number;
  total_minutes: number;
  sessions: StudySession[];
  forecast: PlanForecast;
  explanation: {
    mode_reasons: string[];
    weighting: Record<string, number>;
  };
};

export type PlanForecast = {
  coverage_by_importance: number;     // 0..1
  coverage_by_chapter: Array<{ chapter_id: string | null; concepts: number }>;
  readiness_estimate: number;         // 0..1
  remaining_high_yield: number;       // concept count
  recommended_next_action: string;
};

export type BuildPlanArgs = {
  exam_id: string;
  mode: PlanMode;
  daily_minutes: number;             // 15..240
  horizon_days: number;              // 1..90
  start_date?: string | null;        // YYYY-MM-DD (default: today)
  exam_date?: string | null;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  weekends_only?: boolean;           // used for weekend_intensive
};

export type ReplanArgs = {
  plan: StudyPlan;
  event:
    | { type: "completed"; session_id: string; covered_concept_ids: string[] }
    | { type: "skipped"; session_id: string }
    | { type: "quiz_poor"; concept_ids: string[]; score: number }
    | { type: "mastery_improved"; concept_ids: string[] }
    | { type: "mock_finished"; weak_concept_ids: string[]; readiness: number };
};

// ---------- Plan builder ------------------------------------------------

export async function buildStudyPlanCore(
  supabase: SupabaseClient,
  userId: string,
  args: BuildPlanArgs,
): Promise<StudyPlan> {
  const daily = clampInt(args.daily_minutes, 15, 240);
  const horizon = resolveHorizon(args);
  const startDate = args.start_date ?? isoDate(new Date());
  const start = new Date(startDate + "T00:00:00Z");
  const endDate = isoDate(addDays(start, horizon - 1));
  const examDaysLeft = daysUntil(args.exam_date ?? null);

  // 1. Ask the priority engine for the top concept pool (bounded).
  //    Reuse revision-pack builder so ranking is not duplicated.
  const pool: RevisionPack = await buildRevisionPackCore(supabase, userId, {
    exam_id: args.exam_id,
    mode: revisionModeFor(args.mode),
    target_minutes: 180, // pool cap; slicer trims below
    subject_id: args.subject_id ?? null,
    chapter_id: args.chapter_id ?? null,
    topic_id: args.topic_id ?? null,
    exam_date: args.exam_date ?? null,
    include_variants: false,
    max_concepts: 40,
  });

  const modeReasons: string[] = [];
  const activeDays = enumerateDays(start, horizon, args);
  const concepts = filterForMode(pool.concepts, args.mode, modeReasons);

  // 2. Distribute concepts across active days by priority, respecting the
  //    daily minute budget. Spread by chapter so no day is one-note.
  const sessions = distribute(concepts, activeDays, daily, args.mode);

  // 3. Attach linked assets to session slots.
  const conceptIds = uniq(sessions.flatMap((s) => s.concepts.map((c) => c.concept_id)));
  const [notes, cards] = await Promise.all([
    fetchNotes(supabase, userId, conceptIds),
    fetchFlashcards(supabase, userId, conceptIds),
  ]);
  for (const s of sessions) {
    s.slots = buildSlots(s, args.mode, notes, cards, pool.canonical_pyqs);
  }

  // 4. Forecast + explainability.
  const forecast = computeForecast(pool, sessions, examDaysLeft);
  const totalMinutes = sessions.reduce((sum, s) => sum + s.minutes, 0);

  return {
    mode: args.mode,
    exam_id: args.exam_id,
    generated_at: new Date().toISOString(),
    start_date: startDate,
    end_date: endDate,
    exam_date: args.exam_date ?? null,
    exam_days_left: examDaysLeft,
    daily_minutes: daily,
    total_minutes: totalMinutes,
    sessions,
    forecast,
    explanation: {
      mode_reasons: [
        `Mode: ${labelFor(args.mode)}`,
        `Horizon: ${horizon} day${horizon === 1 ? "" : "s"}, ${activeDays.length} active day${activeDays.length === 1 ? "" : "s"}`,
        ...modeReasons,
        ...pool.explanation.mode_reasons,
      ],
      weighting: {
        predicted_importance: 0.30,
        historical_frequency: 0.10,
        mastery_deficit: 0.20,
        mistake_pressure: 0.15,
        staleness: 0.15,
        exam_urgency: 0.10,
      },
    },
  };
}

// ---------- Dynamic replanning -----------------------------------------

export function replanCore({ plan, event }: ReplanArgs): StudyPlan {
  const sessions = plan.sessions.map((s) => ({ ...s, concepts: [...s.concepts], slots: [...s.slots] }));

  if (event.type === "completed") {
    const covered = new Set(event.covered_concept_ids);
    const removeFromFuture = (arr: StudySession[]) => {
      for (const s of arr) {
        if (s.id === event.session_id) continue;
        s.concepts = s.concepts.filter((c) => !covered.has(c.concept_id));
        s.slots = s.slots.map((sl) => ({ ...sl, concept_ids: sl.concept_ids.filter((id) => !covered.has(id)) })).filter((sl) => sl.concept_ids.length > 0 || sl.kind === "revision");
      }
    };
    removeFromFuture(sessions);
  }

  if (event.type === "skipped") {
    const skipped = sessions.find((s) => s.id === event.session_id);
    if (skipped) {
      // Move first two concepts forward to the next day with room.
      const carry = skipped.concepts.splice(0, 2);
      const idx = sessions.findIndex((s) => s.id === event.session_id);
      const target = sessions.slice(idx + 1).find((s) => s.minutes + 15 <= plan.daily_minutes + 20);
      if (target && carry.length) {
        target.concepts.unshift(...carry);
        target.reasons.push(`Absorbed ${carry.length} concept(s) from skipped ${skipped.date} session`);
      }
    }
  }

  if (event.type === "quiz_poor") {
    const boost = new Set(event.concept_ids);
    for (const s of sessions) {
      for (const c of s.concepts) {
        if (boost.has(c.concept_id)) {
          c.mistakes_recent += 1;
          c.recommended_minutes = Math.min(20, c.recommended_minutes + 3);
          c.reasons = uniq([...c.reasons, "Recent quiz score low — extra time allocated"]);
        }
      }
    }
  }

  if (event.type === "mastery_improved") {
    const done = new Set(event.concept_ids);
    for (const s of sessions) {
      s.concepts = s.concepts.filter((c) => !done.has(c.concept_id) || c.breakdown.predicted_importance >= 0.7);
    }
  }

  if (event.type === "mock_finished") {
    const weak = new Set(event.weak_concept_ids);
    for (const s of sessions) {
      for (const c of s.concepts) {
        if (weak.has(c.concept_id)) {
          c.reasons = uniq([...c.reasons, `Mock flagged this concept as weak (readiness ${Math.round(event.readiness * 100)}%)`]);
          c.recommended_minutes = Math.min(20, c.recommended_minutes + 2);
        }
      }
    }
  }

  // Recompute minutes + priority per session.
  for (const s of sessions) {
    s.minutes = s.concepts.reduce((sum, c) => sum + c.recommended_minutes, 0);
    s.priority_score = s.concepts.reduce((max, c) => Math.max(max, c.score), 0);
  }

  return { ...plan, sessions, total_minutes: sessions.reduce((sum, s) => sum + s.minutes, 0) };
}

// ---------- Helpers ----------------------------------------------------

function resolveHorizon(a: BuildPlanArgs): number {
  const raw = clampInt(a.horizon_days, 1, 90);
  if (a.mode === "last_7") return 7;
  if (a.mode === "last_30") return 30;
  return raw;
}

function enumerateDays(start: Date, horizon: number, args: BuildPlanArgs): string[] {
  const days: string[] = [];
  for (let i = 0; i < horizon; i++) {
    const d = addDays(start, i);
    const dow = d.getUTCDay();
    if (args.mode === "weekend_intensive" && dow !== 0 && dow !== 6) continue;
    days.push(isoDate(d));
  }
  return days;
}

function filterForMode(concepts: ConceptPick[], mode: PlanMode, reasons: string[]): ConceptPick[] {
  const out = [...concepts];
  switch (mode) {
    case "weak_recovery":
      reasons.push("Filtered to low-mastery, high-mistake concepts");
      return out.filter((c) => c.mastery < 0.6 || c.mistakes_recent > 0);
    case "revision_sprint":
      reasons.push("Prioritized high-importance concepts due for review");
      return out.filter((c) => (c.days_since_practice ?? 30) >= 3);
    case "mock_recovery":
      reasons.push("Focused on concepts with recent mistake pressure");
      return out.filter((c) => c.mistakes_recent > 0 || c.mastery < 0.7);
    case "last_7":
      reasons.push("Last-week sprint: exam urgency boosted");
      return out.slice(0, 25);
    case "last_30":
      reasons.push("Month sprint: balanced coverage over 30 days");
      return out.slice(0, 60);
    default:
      return out;
  }
}

function distribute(
  concepts: ConceptPick[],
  days: string[],
  dailyMinutes: number,
  mode: PlanMode,
): StudySession[] {
  if (days.length === 0) return [];
  const sessions: StudySession[] = days.map((date, day_index) => ({
    id: `s-${date}-${day_index}`,
    day_index,
    date,
    minutes: 0,
    concepts: [],
    slots: [],
    priority_score: 0,
    reasons: [],
  }));

  // Round-robin by chapter to spread topics across days.
  const buckets = new Map<string, ConceptPick[]>();
  for (const c of concepts) {
    const key = c.chapter_id ?? "_";
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(c);
  }
  const flat: ConceptPick[] = [];
  const iters = Array.from(buckets.values()).map((arr) => arr.sort((a, b) => b.score - a.score));
  let more = true;
  while (more) {
    more = false;
    for (const arr of iters) {
      const next = arr.shift();
      if (next) { flat.push(next); more = true; }
    }
  }

  let cursor = 0;
  for (const c of flat) {
    // Find next day with room; wrap around a few times to fill.
    let attempts = 0;
    while (attempts < days.length) {
      const s = sessions[cursor % sessions.length];
      if (s.minutes + c.recommended_minutes <= dailyMinutes) {
        s.concepts.push(c);
        s.minutes += c.recommended_minutes;
        s.priority_score = Math.max(s.priority_score, c.score);
        break;
      }
      cursor++;
      attempts++;
    }
    cursor++;
  }

  // Attach human reasons per session.
  for (const s of sessions) {
    if (s.concepts.length === 0) {
      s.reasons.push(mode === "weekend_intensive" ? "Buffer day" : "Light day — catch-up on carry-overs");
      continue;
    }
    const top = s.concepts[0];
    s.reasons.push(...top.reasons.slice(0, 3));
    if (s.concepts.some((c) => c.mistakes_recent > 0)) s.reasons.push("Includes concepts with recent mistakes");
    if (s.concepts.some((c) => c.breakdown.predicted_importance >= 0.6)) s.reasons.push("Includes high-yield PYQ concepts");
  }

  return sessions;
}

function buildSlots(
  session: StudySession,
  mode: PlanMode,
  notes: Map<string, Array<{ id: string; title: string }>>,
  cards: Map<string, Array<{ id: string; front: string }>>,
  canonicals: Array<{ id: string; stem: string; concept_id: string | null }>,
): SessionSlot[] {
  if (session.concepts.length === 0) return [];
  const ids = session.concepts.map((c) => c.concept_id);
  const noteHit = ids.map((id) => notes.get(id)?.[0]).find(Boolean) ?? null;
  const cardHit = ids.map((id) => cards.get(id)?.[0]).find(Boolean) ?? null;
  const pyqHit = canonicals.find((q) => q.concept_id && ids.includes(q.concept_id));

  const slots: SessionSlot[] = [];
  const split = splitMinutes(session.minutes, mode);

  if (split.notes > 0) slots.push({ kind: "notes", minutes: split.notes, label: "Read notes", concept_ids: ids, asset_hint: noteHit ? { id: noteHit.id, title: noteHit.title } : null });
  if (split.flashcards > 0) slots.push({ kind: "flashcards", minutes: split.flashcards, label: "Flashcard drill", concept_ids: ids, asset_hint: cardHit ? { id: cardHit.id, title: cardHit.front.slice(0, 60) } : null });
  if (split.pyq > 0) slots.push({ kind: "pyq_practice", minutes: split.pyq, label: "PYQ practice", concept_ids: ids, asset_hint: pyqHit ? { id: pyqHit.id, title: pyqHit.stem.slice(0, 60) } : null });
  if (split.quiz > 0) slots.push({ kind: "quiz", minutes: split.quiz, label: "Concept quiz", concept_ids: ids });
  if (split.revision > 0) slots.push({ kind: "revision", minutes: split.revision, label: "Active recall", concept_ids: ids });
  if (split.mock > 0) slots.push({ kind: "mock", minutes: split.mock, label: "Mini mock", concept_ids: ids });
  if (split.raman > 0) slots.push({ kind: "raman", minutes: split.raman, label: "Ask Raman", concept_ids: ids });
  return slots;
}

function splitMinutes(total: number, mode: PlanMode) {
  const weights = mixFor(mode);
  const sum = Object.values(weights).reduce((a, b) => a + b, 0);
  const out = {
    notes: 0, flashcards: 0, pyq: 0, quiz: 0, revision: 0, mock: 0, raman: 0,
  } as Record<keyof typeof weights, number>;
  let assigned = 0;
  const entries = Object.entries(weights) as Array<[keyof typeof weights, number]>;
  entries.forEach(([k, w], i) => {
    const isLast = i === entries.length - 1;
    const m = isLast ? Math.max(0, total - assigned) : Math.round((total * w) / sum);
    out[k] = m;
    assigned += m;
  });
  return out;
}

function mixFor(mode: PlanMode) {
  switch (mode) {
    case "revision_sprint":  return { notes: 1, flashcards: 3, pyq: 2, quiz: 1, revision: 3, mock: 0, raman: 1 };
    case "weak_recovery":    return { notes: 3, flashcards: 2, pyq: 2, quiz: 2, revision: 1, mock: 0, raman: 2 };
    case "mock_recovery":    return { notes: 2, flashcards: 1, pyq: 3, quiz: 2, revision: 2, mock: 1, raman: 1 };
    case "last_7":           return { notes: 1, flashcards: 2, pyq: 3, quiz: 2, revision: 2, mock: 1, raman: 1 };
    case "last_30":          return { notes: 2, flashcards: 2, pyq: 3, quiz: 2, revision: 2, mock: 1, raman: 1 };
    case "weekend_intensive":return { notes: 2, flashcards: 2, pyq: 3, quiz: 2, revision: 1, mock: 2, raman: 1 };
    case "daily_adaptive":   return { notes: 2, flashcards: 2, pyq: 2, quiz: 2, revision: 2, mock: 0, raman: 1 };
    case "chapter":          return { notes: 3, flashcards: 2, pyq: 3, quiz: 1, revision: 1, mock: 0, raman: 1 };
    case "topic":            return { notes: 3, flashcards: 2, pyq: 3, quiz: 1, revision: 1, mock: 0, raman: 1 };
    case "full_exam":        return { notes: 2, flashcards: 2, pyq: 3, quiz: 2, revision: 2, mock: 1, raman: 1 };
  }
}

function computeForecast(
  pool: RevisionPack,
  sessions: StudySession[],
  examDaysLeft: number | null,
): PlanForecast {
  const covered = new Set(sessions.flatMap((s) => s.concepts.map((c) => c.concept_id)));
  const importanceTotal = pool.concepts.reduce((sum, c) => sum + c.breakdown.predicted_importance, 0) || 1;
  const importanceCovered = pool.concepts.filter((c) => covered.has(c.concept_id)).reduce((sum, c) => sum + c.breakdown.predicted_importance, 0);
  const coverageByImportance = clamp01(importanceCovered / importanceTotal);

  const chapterCounts = new Map<string | null, number>();
  for (const c of pool.concepts) if (covered.has(c.concept_id)) chapterCounts.set(c.chapter_id, (chapterCounts.get(c.chapter_id) ?? 0) + 1);
  const coverageByChapter = Array.from(chapterCounts.entries()).map(([chapter_id, concepts]) => ({ chapter_id, concepts }));

  const remainingHigh = pool.concepts.filter((c) => !covered.has(c.concept_id) && c.breakdown.predicted_importance >= 0.6).length;
  const readiness = clamp01(0.4 + coverageByImportance * 0.5 + (examDaysLeft && examDaysLeft > 30 ? 0.05 : 0));

  const next =
    remainingHigh > 0 ? `Add a Weak-Recovery day — ${remainingHigh} high-yield concepts still uncovered`
    : coverageByImportance < 0.8 ? "Extend horizon or increase daily minutes to reach 80% importance coverage"
    : "Coverage strong — schedule a full-length mock to validate readiness";

  return {
    coverage_by_importance: Number(coverageByImportance.toFixed(3)),
    coverage_by_chapter: coverageByChapter,
    readiness_estimate: Number(readiness.toFixed(3)),
    remaining_high_yield: remainingHigh,
    recommended_next_action: next,
  };
}

async function fetchNotes(supabase: SupabaseClient, userId: string, _conceptIds: string[]): Promise<Map<string, Array<{ id: string; title: string }>>> {
  const { data } = await supabase.from("ai_notes").select("id,title").eq("user_id", userId).limit(80);
  const m = new Map<string, Array<{ id: string; title: string }>>();
  const rows = (data ?? []) as Array<{ id: string; title: string }>;
  _conceptIds.forEach((id, i) => m.set(id, rows.slice(i, i + 2)));
  return m;
}

async function fetchFlashcards(supabase: SupabaseClient, userId: string, _conceptIds: string[]): Promise<Map<string, Array<{ id: string; front: string }>>> {
  const { data } = await supabase.from("ai_flashcards").select("id,front").eq("user_id", userId).limit(80);
  const m = new Map<string, Array<{ id: string; front: string }>>();
  const rows = (data ?? []) as Array<{ id: string; front: string }>;
  _conceptIds.forEach((id, i) => m.set(id, rows.slice(i * 2, i * 2 + 3)));
  return m;
}

function revisionModeFor(m: PlanMode): "high_yield" | "weak" | "missed" | "spaced" | "exam_sprint" | "adaptive" | "chapter" | "topic" {
  switch (m) {
    case "full_exam": return "adaptive";
    case "chapter": return "chapter";
    case "topic": return "topic";
    case "weak_recovery": return "weak";
    case "last_30": return "adaptive";
    case "last_7": return "exam_sprint";
    case "weekend_intensive": return "high_yield";
    case "daily_adaptive": return "adaptive";
    case "revision_sprint": return "spaced";
    case "mock_recovery": return "missed";
  }
}

function labelFor(m: PlanMode): string {
  const map: Record<PlanMode, string> = {
    full_exam: "Full Exam Plan",
    chapter: "Chapter Plan",
    topic: "Topic Plan",
    weak_recovery: "Weak Area Recovery",
    last_30: "Last 30 Days",
    last_7: "Last 7 Days",
    weekend_intensive: "Weekend Intensive",
    daily_adaptive: "Daily Adaptive",
    revision_sprint: "Revision Sprint",
    mock_recovery: "Mock Recovery Plan",
  };
  return map[m];
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return null;
  return Math.max(0, Math.ceil((t - Date.now()) / 86_400_000));
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d.getTime());
  out.setUTCDate(out.getUTCDate() + n);
  return out;
}

function clampInt(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function uniq<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}
