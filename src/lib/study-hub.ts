import { supabase } from "@/integrations/supabase/client";

export type TopicSummary = {
  key: string; // normalized lower-case identifier
  label: string; // display label (original casing from first source)
  subject: string | null;
  notes: number;
  decks: number;
  quizzes: number;
  attempts: number;
  mistakes: number;
  mindMaps: number;
  lastActivityAt: string | null;
  avgAccuracy: number | null;
  mastery: number | null;
};

export type SubjectGroup = {
  subject: string;
  topics: TopicSummary[];
  mastery: number | null;
};

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

export function slugifyTopic(label: string): string {
  return encodeURIComponent(label.trim().toLowerCase());
}
export function unslugifyTopic(slug: string): string {
  try { return decodeURIComponent(slug); } catch { return slug; }
}

/** Load ALL learning assets for the user and group them by topic. */
export async function loadTopicIndex(userId: string): Promise<SubjectGroup[]> {
  const [notesR, decksR, quizzesR, attemptsR, mistakesR, masteryR] = await Promise.all([
    supabase.from("ai_notes").select("id, title, topic, subject, format, updated_at, created_at").eq("user_id", userId),
    supabase.from("ai_flashcard_decks").select("id, title, subject, updated_at, created_at").eq("user_id", userId),
    supabase.from("ai_generated_quizzes").select("id, title, settings, created_at, updated_at").eq("user_id", userId),
    supabase.from("ai_quiz_attempts").select("id, quiz_id, accuracy, completed_at, created_at, status").eq("user_id", userId),
    supabase.from("mistakes").select("id, subject, chapter, resolved_at, last_seen_at, mastery").eq("user_id", userId),
    supabase.from("user_concept_mastery").select("concept_id, mastery, concepts!inner(subject, chapter, title)").eq("user_id", userId),
  ]);

  const topics = new Map<string, TopicSummary>();
  const touch = (rawLabel: string | null | undefined, subject: string | null | undefined, when: string | null | undefined) => {
    const label = (rawLabel || subject || "").trim();
    if (!label) return null;
    const key = norm(label);
    let t = topics.get(key);
    if (!t) {
      t = {
        key, label, subject: subject?.trim() || null,
        notes: 0, decks: 0, quizzes: 0, attempts: 0, mistakes: 0, mindMaps: 0,
        lastActivityAt: null, avgAccuracy: null, mastery: null,
      };
      topics.set(key, t);
    }
    if (!t.subject && subject) t.subject = subject.trim();
    if (when && (!t.lastActivityAt || when > t.lastActivityAt)) t.lastActivityAt = when;
    return t;
  };

  for (const n of notesR.data ?? []) {
    const t = touch(n.topic || n.subject, n.subject, n.updated_at || n.created_at);
    if (t) { if (n.format === "mindmap") t.mindMaps += 1; else t.notes += 1; }
  }
  for (const d of decksR.data ?? []) {
    const t = touch(d.title, d.subject, d.updated_at || d.created_at); if (t) t.decks += 1;
  }
  const quizTopic = new Map<string, string>();
  for (const q of quizzesR.data ?? []) {
    const settings = (q.settings as any) || {};
    const label = settings.topic || settings.subject || q.title;
    const subj = settings.subject || null;
    const t = touch(label, subj, q.updated_at || q.created_at);
    if (t) { t.quizzes += 1; quizTopic.set(q.id, t.key); }
  }
  const accByTopic = new Map<string, { sum: number; n: number }>();
  for (const a of attemptsR.data ?? []) {
    const key = quizTopic.get(a.quiz_id as string);
    if (!key) continue;
    const t = topics.get(key); if (!t) continue;
    t.attempts += 1;
    if (a.completed_at && (!t.lastActivityAt || a.completed_at > t.lastActivityAt)) t.lastActivityAt = a.completed_at;
    if (typeof a.accuracy === "number") {
      const cur = accByTopic.get(key) ?? { sum: 0, n: 0 };
      cur.sum += a.accuracy; cur.n += 1; accByTopic.set(key, cur);
    }
  }
  for (const [key, { sum, n }] of accByTopic) {
    const t = topics.get(key); if (t) t.avgAccuracy = n ? sum / n : null;
  }
  for (const m of mistakesR.data ?? []) {
    if (m.resolved_at) continue;
    const t = touch(m.chapter || m.subject, m.subject, m.last_seen_at); if (t) t.mistakes += 1;
  }
  const masteryByTopic = new Map<string, { sum: number; n: number }>();
  for (const row of (masteryR.data as any[] | null) ?? []) {
    const c = row.concepts; if (!c) continue;
    const t = touch(c.chapter || c.title, c.subject, null); if (!t) continue;
    const cur = masteryByTopic.get(t.key) ?? { sum: 0, n: 0 };
    cur.sum += row.mastery ?? 0; cur.n += 1; masteryByTopic.set(t.key, cur);
  }
  for (const [key, { sum, n }] of masteryByTopic) {
    const t = topics.get(key); if (t) t.mastery = n ? sum / n : null;
  }

  const bySubject = new Map<string, TopicSummary[]>();
  for (const t of topics.values()) {
    const s = (t.subject || "General").trim();
    if (!bySubject.has(s)) bySubject.set(s, []);
    bySubject.get(s)!.push(t);
  }
  const groups: SubjectGroup[] = [];
  for (const [subject, list] of bySubject) {
    list.sort((a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""));
    const withM = list.filter((t) => t.mastery != null);
    const mastery = withM.length ? withM.reduce((a, b) => a + (b.mastery ?? 0), 0) / withM.length : null;
    groups.push({ subject, topics: list, mastery });
  }
  groups.sort((a, b) => a.subject.localeCompare(b.subject));
  return groups;
}

export type TopicWorkspace = {
  topic: TopicSummary;
  notes: Array<{ id: string; title: string; format: string | null; updated_at: string | null }>;
  mindMaps: Array<{ id: string; title: string; updated_at: string | null }>;
  decks: Array<{ id: string; title: string; updated_at: string | null }>;
  quizzes: Array<{ id: string; title: string; updated_at: string | null }>;
  attempts: Array<{ id: string; quiz_id: string; accuracy: number | null; completed_at: string | null; status: string | null }>;
  mistakes: Array<{ id: string; question_text: string; subject: string | null; chapter: string | null; mastery: number | null; last_seen_at: string | null }>;
};

/** Load a specific topic workspace by label (case-insensitive). */
export async function loadTopicWorkspace(userId: string, label: string): Promise<TopicWorkspace> {
  const key = norm(label);
  const like = `%${label}%`;
  const [notesR, decksR, quizzesR, attemptsR, mistakesR] = await Promise.all([
    supabase.from("ai_notes").select("id, title, topic, subject, format, updated_at, created_at")
      .eq("user_id", userId).or(`topic.ilike.${like},subject.ilike.${like}`),
    supabase.from("ai_flashcard_decks").select("id, title, subject, updated_at, created_at")
      .eq("user_id", userId).or(`title.ilike.${like},subject.ilike.${like}`),
    supabase.from("ai_generated_quizzes").select("id, title, settings, updated_at, created_at")
      .eq("user_id", userId),
    supabase.from("ai_quiz_attempts").select("id, quiz_id, accuracy, completed_at, status, created_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
    supabase.from("mistakes").select("id, question_text, subject, chapter, mastery, last_seen_at, resolved_at")
      .eq("user_id", userId).is("resolved_at", null)
      .or(`chapter.ilike.${like},subject.ilike.${like}`),
  ]);

  const quizzes = (quizzesR.data ?? []).filter((q: any) => {
    const s = q.settings || {}; const bag = `${q.title ?? ""} ${s.topic ?? ""} ${s.subject ?? ""}`.toLowerCase();
    return bag.includes(key);
  });
  const quizIds = new Set(quizzes.map((q) => q.id));
  const attempts = (attemptsR.data ?? []).filter((a) => quizIds.has(a.quiz_id as string));

  const notes = (notesR.data ?? []).filter((n: any) => n.format !== "mindmap");
  const mindMaps = (notesR.data ?? []).filter((n: any) => n.format === "mindmap");

  let lastActivityAt: string | null = null;
  const touchDate = (d: string | null | undefined) => { if (d && (!lastActivityAt || d > lastActivityAt)) lastActivityAt = d; };
  notes.forEach((n) => touchDate(n.updated_at || n.created_at));
  mindMaps.forEach((n) => touchDate(n.updated_at || n.created_at));
  (decksR.data ?? []).forEach((d: any) => touchDate(d.updated_at || d.created_at));
  quizzes.forEach((q: any) => touchDate(q.updated_at || q.created_at));
  attempts.forEach((a) => touchDate(a.completed_at ?? undefined));

  const accs = attempts.map((a) => a.accuracy).filter((n): n is number => typeof n === "number");
  const avgAccuracy = accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : null;

  const firstSubject = (notes[0] as any)?.subject ?? (decksR.data?.[0] as any)?.subject ?? null;

  const topic: TopicSummary = {
    key, label,
    subject: firstSubject,
    notes: notes.length, decks: (decksR.data ?? []).length, quizzes: quizzes.length,
    attempts: attempts.length, mistakes: (mistakesR.data ?? []).length,
    mindMaps: mindMaps.length, lastActivityAt, avgAccuracy, mastery: null,
  };

  return {
    topic,
    notes: notes.map((n: any) => ({ id: n.id, title: n.title, format: n.format, updated_at: n.updated_at || n.created_at })),
    mindMaps: mindMaps.map((n: any) => ({ id: n.id, title: n.title, updated_at: n.updated_at || n.created_at })),
    decks: (decksR.data ?? []).map((d: any) => ({ id: d.id, title: d.title, updated_at: d.updated_at || d.created_at })),
    quizzes: quizzes.map((q: any) => ({ id: q.id, title: q.title, updated_at: q.updated_at || q.created_at })),
    attempts: attempts.map((a: any) => ({ id: a.id, quiz_id: a.quiz_id, accuracy: a.accuracy, completed_at: a.completed_at, status: a.status })),
    mistakes: (mistakesR.data ?? []).map((m: any) => ({ id: m.id, question_text: m.question_text, subject: m.subject, chapter: m.chapter, mastery: m.mastery, last_seen_at: m.last_seen_at })),
  };
}
