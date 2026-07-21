/**
 * Notebook — deterministic derivations from `ai_notes` (+ optional
 * flashcard/quiz counts). No schema changes. Everything is a pure
 * function of the rows the notebook already loads, so the same
 * inputs always produce the same graph, concepts, and buckets.
 *
 * Reuses the mastery grammar established in
 * `src/features/notes/dashboard/note-derivations.ts` so the notebook
 * agrees with the dashboard down to the percent.
 */

import type { UnifiedGraphSnapshot } from "@/lib/rc6/types";
import { buildUnifiedGraph } from "@/lib/rc6/graph";
import {
  masteryPercent, readingMinutes, readingProgress, revisionDueAt, revisionStage,
} from "@/features/notes/dashboard/note-derivations";

export type NotebookNote = {
  id: string;
  title: string;
  content: string;
  subject: string | null;
  topic: string | null;
  tags: string[] | null;
  pinned?: boolean;
  favorited?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
  last_opened_at?: string | null;
};

export type ConceptRef = {
  id: string;         // slug
  name: string;
  subject: string;
  chapter: string;
  noteIds: string[];
  mentions: number;
};

export type ChapterRef = {
  id: string;
  name: string;
  subject: string;
  noteIds: string[];
  conceptIds: string[];
};

export type SubjectRef = {
  id: string;
  name: string;
  noteIds: string[];
  chapterIds: string[];
  conceptIds: string[];
};

export type NotebookIndex = {
  notes: NotebookNote[];
  subjects: SubjectRef[];
  chapters: ChapterRef[];
  concepts: ConceptRef[];
  byId: {
    subject: Record<string, SubjectRef>;
    chapter: Record<string, ChapterRef>;
    concept: Record<string, ConceptRef>;
    note: Record<string, NotebookNote>;
  };
};

export function slug(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96) || "untitled";
}

function subjectOf(n: NotebookNote): string {
  return (n.subject || "General").trim();
}

function chapterOf(n: NotebookNote): string {
  const t = (n.topic || "").trim();
  if (t) return t;
  const tag = (n.tags ?? []).find((x) => x && !x.startsWith("#"));
  return tag || "Uncategorised";
}

/**
 * Extract candidate concept phrases from the note body. Uses markdown
 * headings (## / ###), bold spans (**...**), and the note title as
 * candidates. Deduped and capped so long notes don't dominate.
 */
export function extractConcepts(note: NotebookNote, cap = 12): string[] {
  const out = new Set<string>();
  const push = (s: string) => {
    const t = s.replace(/\s+/g, " ").trim();
    if (t.length >= 3 && t.length <= 64) out.add(t);
  };
  push(note.title);
  const body = note.content || "";
  for (const m of body.matchAll(/^\s{0,3}(#{2,4})\s+(.+?)\s*$/gm)) push(m[2]);
  for (const m of body.matchAll(/\*\*([^*\n]{3,60})\*\*/g)) push(m[1]);
  return Array.from(out).slice(0, cap);
}

export function buildNotebook(notes: NotebookNote[]): NotebookIndex {
  const subjectMap = new Map<string, SubjectRef>();
  const chapterMap = new Map<string, ChapterRef>();
  const conceptMap = new Map<string, ConceptRef>();
  const noteMap: Record<string, NotebookNote> = {};

  for (const n of notes) {
    noteMap[n.id] = n;
    const subjName = subjectOf(n);
    const subjId = slug(subjName);
    const chapName = chapterOf(n);
    const chapId = `${subjId}::${slug(chapName)}`;

    let subj = subjectMap.get(subjId);
    if (!subj) {
      subj = { id: subjId, name: subjName, noteIds: [], chapterIds: [], conceptIds: [] };
      subjectMap.set(subjId, subj);
    }
    subj.noteIds.push(n.id);

    let chap = chapterMap.get(chapId);
    if (!chap) {
      chap = { id: chapId, name: chapName, subject: subjName, noteIds: [], conceptIds: [] };
      chapterMap.set(chapId, chap);
      subj.chapterIds.push(chapId);
    }
    chap.noteIds.push(n.id);

    for (const conceptName of extractConcepts(n)) {
      const cId = `${chapId}::${slug(conceptName)}`;
      let c = conceptMap.get(cId);
      if (!c) {
        c = { id: cId, name: conceptName, subject: subjName, chapter: chapName, noteIds: [], mentions: 0 };
        conceptMap.set(cId, c);
        chap.conceptIds.push(cId);
        subj.conceptIds.push(cId);
      }
      if (!c.noteIds.includes(n.id)) c.noteIds.push(n.id);
      c.mentions += 1;
    }
  }

  return {
    notes,
    subjects: Array.from(subjectMap.values()).sort((a, b) => b.noteIds.length - a.noteIds.length),
    chapters: Array.from(chapterMap.values()),
    concepts: Array.from(conceptMap.values()).sort((a, b) => b.mentions - a.mentions),
    byId: {
      subject: Object.fromEntries(subjectMap),
      chapter: Object.fromEntries(chapterMap),
      concept: Object.fromEntries(conceptMap),
      note: noteMap,
    },
  };
}

/** Mastery of a concept = mean mastery of the notes that mention it. */
export function conceptMastery(concept: ConceptRef, byNote: Record<string, NotebookNote>): number {
  if (!concept.noteIds.length) return 0;
  const total = concept.noteIds.reduce((sum, id) => sum + masteryPercent(byNote[id] ?? ({ id } as NotebookNote)), 0);
  return Math.round(total / concept.noteIds.length);
}

export function conceptConfidence(concept: ConceptRef, byNote: Record<string, NotebookNote>): number {
  // Confidence blends mastery with mention density (more notes = more evidence).
  const m = conceptMastery(concept, byNote);
  const density = Math.min(1, concept.noteIds.length / 4);
  return Math.round(m * 0.7 + density * 100 * 0.3);
}

/** Adaptive revision buckets driven by mastery + last-opened + due dates. */
export type RevisionBuckets = {
  today: NotebookNote[];
  tomorrow: NotebookNote[];
  thisWeek: NotebookNote[];
  highPriority: NotebookNote[];
  lowConfidence: NotebookNote[];
  forgotten: NotebookNote[];
};

export function revisionBuckets(notes: NotebookNote[]): RevisionBuckets {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const weekEnd = new Date(today); weekEnd.setDate(today.getDate() + 7);
  const b: RevisionBuckets = { today: [], tomorrow: [], thisWeek: [], highPriority: [], lowConfidence: [], forgotten: [] };
  for (const n of notes) {
    const due = revisionDueAt(n);
    const m = masteryPercent(n);
    const opened = n.last_opened_at ? new Date(n.last_opened_at) : null;
    const daysSince = opened ? Math.floor((Date.now() - opened.getTime()) / 86400000) : 999;
    const dueDay = new Date(due); dueDay.setHours(0, 0, 0, 0);
    if (dueDay.getTime() === today.getTime()) b.today.push(n);
    else if (dueDay.getTime() === tomorrow.getTime()) b.tomorrow.push(n);
    else if (dueDay <= weekEnd) b.thisWeek.push(n);
    if (m < 45) b.lowConfidence.push(n);
    if (m < 60 && daysSince >= 7) b.highPriority.push(n);
    if (daysSince >= 21) b.forgotten.push(n);
  }
  return b;
}

/** Knowledge gaps: chapters mentioned in one note but not covered in siblings. */
export type Gap = {
  id: string;
  chapter: string;
  subject: string;
  missing: string;   // suggested concept
  reason: string;
  seedNoteId?: string;
};

const COMMON_PAIRS: Array<[string, string]> = [
  ["heat transfer", "conduction"],
  ["heat transfer", "convection"],
  ["heat transfer", "radiation"],
  ["acids", "bases"],
  ["acids", "buffers"],
  ["bases", "salts"],
  ["derivatives", "integrals"],
  ["integrals", "definite integrals"],
  ["kinematics", "kinetics"],
  ["fundamental rights", "fundamental duties"],
  ["fundamental rights", "directive principles"],
  ["mughal empire", "mughal administration"],
  ["photosynthesis", "respiration"],
  ["dna", "rna"],
];

export function detectGaps(idx: NotebookIndex): Gap[] {
  const out: Gap[] = [];
  const conceptNames = new Set(idx.concepts.map((c) => c.name.toLowerCase()));
  const seen = new Set<string>();
  for (const c of idx.concepts) {
    const lower = c.name.toLowerCase();
    for (const [a, b] of COMMON_PAIRS) {
      if (lower.includes(a) && !conceptNames.has(b)) {
        const key = `${c.chapter}::${b}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          id: `gap-${slug(key)}`,
          chapter: c.chapter,
          subject: c.subject,
          missing: b.replace(/\b\w/g, (m) => m.toUpperCase()),
          reason: `You covered "${c.name}" but haven't touched "${b}" — often studied together.`,
          seedNoteId: c.noteIds[0],
        });
      }
    }
  }
  // Chapters with a single note are also gaps ("thin coverage").
  for (const ch of idx.chapters) {
    if (ch.noteIds.length === 1 && ch.name !== "Uncategorised") {
      out.push({
        id: `gap-thin-${ch.id}`,
        chapter: ch.name,
        subject: ch.subject,
        missing: `${ch.name} — expanded notes`,
        reason: `Only 1 note covers this chapter. Generate a companion to broaden the base.`,
        seedNoteId: ch.noteIds[0],
      });
    }
  }
  return out.slice(0, 24);
}

/** Build a unified graph via RC6 so the notebook agrees with Home/Reader/Raman. */
export function buildNotebookGraph(idx: NotebookIndex): UnifiedGraphSnapshot {
  const nodes: Array<{ id: string; kind: "subject" | "chapter" | "concept" | "note"; title: string; metadata?: Record<string, unknown> }> = [];
  const edges: Array<{ from: string; to: string; kind: "appears_in" | "related" | "similar"; weight?: number }> = [];

  for (const s of idx.subjects) nodes.push({ id: s.id, kind: "subject", title: s.name });
  for (const c of idx.chapters) {
    nodes.push({ id: c.id, kind: "chapter", title: c.name, metadata: { subject: c.subject } });
    edges.push({ from: slug(c.subject), to: c.id, kind: "appears_in", weight: 1 });
  }
  for (const c of idx.concepts) {
    nodes.push({ id: c.id, kind: "concept", title: c.name, metadata: { subject: c.subject, chapter: c.chapter, mentions: c.mentions } });
    const chapterId = `${slug(c.subject)}::${slug(c.chapter)}`;
    edges.push({ from: chapterId, to: c.id, kind: "appears_in", weight: 1 });
  }
  // Similar-concept edges within the same chapter (dense but capped).
  const byChap = new Map<string, ConceptRef[]>();
  for (const c of idx.concepts) {
    const key = `${slug(c.subject)}::${slug(c.chapter)}`;
    if (!byChap.has(key)) byChap.set(key, []);
    byChap.get(key)!.push(c);
  }
  for (const list of byChap.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < Math.min(list.length, i + 4); j++) {
        edges.push({ from: list[i].id, to: list[j].id, kind: "related_to", weight: 0.5 });
      }
    }
  }
  return buildUnifiedGraph([{ nodes: nodes as never, edges: edges as never }]);
}

export function insightsFor(idx: NotebookIndex): {
  totals: { notes: number; subjects: number; chapters: number; concepts: number; readingMinutes: number };
  averages: { mastery: number; readingProgress: number };
  bySubject: Array<{ subject: string; notes: number; mastery: number; concepts: number }>;
  strongest: string | null;
  weakest: string | null;
  consistency: number;   // 0..100
  velocity: number;      // notes/week (last 4 weeks)
} {
  const notes = idx.notes;
  const totalRead = notes.reduce((s, n) => s + readingMinutes(n.content), 0);
  const avgMastery = notes.length ? Math.round(notes.reduce((s, n) => s + masteryPercent(n), 0) / notes.length) : 0;
  const avgProgress = notes.length ? Math.round(notes.reduce((s, n) => s + readingProgress(n), 0) / notes.length) : 0;

  const bySubject = idx.subjects.map((s) => ({
    subject: s.name,
    notes: s.noteIds.length,
    concepts: s.conceptIds.length,
    mastery: s.noteIds.length
      ? Math.round(s.noteIds.reduce((sum, id) => sum + masteryPercent(idx.byId.note[id] ?? ({ id } as NotebookNote)), 0) / s.noteIds.length)
      : 0,
  }));
  const strongest = [...bySubject].sort((a, b) => b.mastery - a.mastery)[0]?.subject ?? null;
  const weakest = [...bySubject].sort((a, b) => a.mastery - b.mastery)[0]?.subject ?? null;

  // Consistency: distinct days with updates in the last 14 days.
  const now = Date.now();
  const days = new Set<string>();
  let last4Weeks = 0;
  for (const n of notes) {
    const t = new Date(n.updated_at || n.created_at || 0).getTime();
    if (!t) continue;
    const age = (now - t) / 86400000;
    if (age <= 14) days.add(new Date(t).toDateString());
    if (age <= 28) last4Weeks += 1;
  }
  const consistency = Math.min(100, Math.round((days.size / 14) * 100));
  const velocity = Math.round((last4Weeks / 4) * 10) / 10;

  return {
    totals: { notes: notes.length, subjects: idx.subjects.length, chapters: idx.chapters.length, concepts: idx.concepts.length, readingMinutes: totalRead },
    averages: { mastery: avgMastery, readingProgress: avgProgress },
    bySubject,
    strongest,
    weakest,
    consistency,
    velocity,
  };
}

export { masteryPercent, readingMinutes, readingProgress, revisionDueAt, revisionStage };
