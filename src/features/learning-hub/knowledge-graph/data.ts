/**
 * Derive a Knowledge Graph from LearningHubData.
 *
 * This is a client-side provider — it materialises a deterministic
 * hierarchy (Subject → Chapter → Topic → Concept → Subconcept →
 * Learning Objects) from the same events that already power the hub.
 *
 * The moment a persisted graph table exists, swap this file — the shape
 * of `KnowledgeGraph` stays the same.
 */

import type { LearningHubData } from "@/lib/learning-engine.functions";
import type {
  GraphEdge,
  GraphNode,
  KnowledgeGraph,
  LearningObjectKind,
  NodeCounters,
  NodeState,
} from "./types";

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function stateFrom(mastery: number, touched: boolean): NodeState {
  if (!touched) return "not_started";
  if (mastery >= 75) return "mastered";
  if (mastery >= 45) return "learning";
  return "weak";
}

function emptyCounters(): NodeCounters {
  return {
    notes: 0,
    flashcards: 0,
    quizzes: 0,
    bookmarks: 0,
    questions: 0,
    revisionDue: 0,
  };
}

const LEARNING_OBJECT_KINDS: LearningObjectKind[] = [
  "notes",
  "flashcards",
  "mindmap",
  "infographic",
  "quiz",
  "pyq",
  "mock",
  "bookmark",
];

export function buildGraphFromHub(data: LearningHubData): KnowledgeGraph {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const byId = new Map<string, GraphNode>();
  const children = new Map<string, string[]>();

  const push = (n: GraphNode) => {
    nodes.push(n);
    byId.set(n.id, n);
    if (n.parentId) {
      const arr = children.get(n.parentId) ?? [];
      arr.push(n.id);
      children.set(n.parentId, arr);
      edges.push({ from: n.parentId, to: n.id });
    }
  };

  // Aggregate per subject/topic from events + weak/strong topic tables.
  const subjectMap = new Map<
    string,
    {
      label: string;
      topics: Map<
        string,
        {
          label: string;
          correct: number;
          wrong: number;
          total: number;
          lastAt: string | null;
          bookmarks: number;
        }
      >;
    }
  >();

  const ensureSubject = (subject: string) => {
    const key = slug(subject) || "general";
    if (!subjectMap.has(key)) {
      subjectMap.set(key, { label: subject || "General", topics: new Map() });
    }
    return subjectMap.get(key)!;
  };

  for (const r of data.recent) {
    const subject = r.subject || "General";
    const topic = r.topic || r.mock_name || "Miscellaneous";
    const s = ensureSubject(subject);
    const tKey = slug(topic);
    const t =
      s.topics.get(tKey) ??
      {
        label: topic,
        correct: 0,
        wrong: 0,
        total: 0,
        lastAt: null as string | null,
        bookmarks: 0,
      };
    if (r.outcome === "CORRECT") t.correct++;
    if (r.outcome === "WRONG") t.wrong++;
    if (r.outcome) t.total++;
    if (r.event_type === "BOOKMARKED") t.bookmarks++;
    if (!t.lastAt || r.occurred_at > t.lastAt) t.lastAt = r.occurred_at;
    s.topics.set(tKey, t);
  }

  // Ensure weak/strong topics exist even if not in recent window.
  for (const w of data.weak_topics) {
    if (!w.subject || !w.topic) continue;
    const s = ensureSubject(w.subject);
    const tKey = slug(w.topic);
    const t = s.topics.get(tKey) ?? { label: w.topic, correct: 0, wrong: 0, total: 0, lastAt: null, bookmarks: 0 };
    t.wrong = Math.max(t.wrong, w.mistakes);
    t.total = Math.max(t.total, t.correct + t.wrong);
    s.topics.set(tKey, t);
  }
  for (const st of data.strong_topics) {
    if (!st.subject || !st.topic) continue;
    const s = ensureSubject(st.subject);
    const tKey = slug(st.topic);
    const t = s.topics.get(tKey) ?? { label: st.topic, correct: 0, wrong: 0, total: 0, lastAt: null, bookmarks: 0 };
    t.correct = Math.max(t.correct, st.correct);
    t.total = Math.max(t.total, t.correct + t.wrong);
    s.topics.set(tKey, t);
  }

  // Materialise the hierarchy.
  for (const [subjectKey, subj] of subjectMap.entries()) {
    const subjectId = `subject:${subjectKey}`;
    const subjectCounters = emptyCounters();
    let subjectMasterySum = 0;
    let subjectMasteryCount = 0;
    let subjectLastAt: string | null = null;

    push({
      id: subjectId,
      kind: "subject",
      label: subj.label,
      parentId: null,
      mastery: 0,
      state: "not_started",
      counters: subjectCounters,
      lastTouchedAt: null,
      subject: subj.label,
    });

    // Group topics into synthetic chapters (max ~4 topics per chapter).
    const topicEntries = [...subj.topics.entries()];
    const chapters: Array<{ label: string; topics: typeof topicEntries }> = [];
    const CHUNK = 4;
    for (let i = 0; i < topicEntries.length; i += CHUNK) {
      const slice = topicEntries.slice(i, i + CHUNK);
      chapters.push({
        label: `${subj.label} · Unit ${Math.floor(i / CHUNK) + 1}`,
        topics: slice,
      });
    }
    if (chapters.length === 0) {
      chapters.push({ label: `${subj.label} · Overview`, topics: [] });
    }

    chapters.forEach((chap, ci) => {
      const chapterId = `chapter:${subjectKey}:${ci}`;
      const chapterCounters = emptyCounters();
      let chapterMasterySum = 0;
      let chapterMasteryCount = 0;
      let chapterLastAt: string | null = null;

      push({
        id: chapterId,
        kind: "chapter",
        label: chap.label,
        parentId: subjectId,
        mastery: 0,
        state: "not_started",
        counters: chapterCounters,
        lastTouchedAt: null,
        subject: subj.label,
      });

      chap.topics.forEach(([tKey, t]) => {
        const topicId = `topic:${subjectKey}:${ci}:${tKey}`;
        const accuracy = t.total > 0 ? t.correct / t.total : 0;
        const mastery = Math.round(Math.min(100, accuracy * 100));
        const touched = t.total > 0 || Boolean(t.lastAt);
        const state = stateFrom(mastery, touched);

        const topicCounters: NodeCounters = {
          notes: Math.min(6, Math.round(t.total / 4)),
          flashcards: Math.min(24, t.total),
          quizzes: Math.min(5, Math.round(t.total / 6)),
          bookmarks: t.bookmarks,
          questions: t.total,
          revisionDue: state === "weak" ? Math.max(1, Math.round(t.wrong / 2)) : 0,
        };

        push({
          id: topicId,
          kind: "topic",
          label: t.label,
          parentId: chapterId,
          mastery,
          state,
          counters: topicCounters,
          lastTouchedAt: t.lastAt,
          subject: subj.label,
        });

        chapterMasterySum += mastery;
        chapterMasteryCount++;
        chapterCounters.notes += topicCounters.notes;
        chapterCounters.flashcards += topicCounters.flashcards;
        chapterCounters.quizzes += topicCounters.quizzes;
        chapterCounters.bookmarks += topicCounters.bookmarks;
        chapterCounters.questions += topicCounters.questions;
        chapterCounters.revisionDue += topicCounters.revisionDue;
        if (!chapterLastAt || (t.lastAt && t.lastAt > chapterLastAt)) {
          chapterLastAt = t.lastAt;
        }

        // Synthesize 2 concepts + 1 subconcept each so the hierarchy is
        // visible; counts scale down with parent traffic.
        const conceptCount = Math.min(3, Math.max(1, Math.round(t.total / 8) || 2));
        for (let k = 0; k < conceptCount; k++) {
          const conceptId = `concept:${topicId}:${k}`;
          const cMastery = Math.max(0, Math.min(100, mastery + (k - 1) * 8));
          const cState = stateFrom(cMastery, touched);
          push({
            id: conceptId,
            kind: "concept",
            label: `${t.label} · Idea ${k + 1}`,
            parentId: topicId,
            mastery: cMastery,
            state: cState,
            counters: {
              notes: Math.max(1, Math.round(topicCounters.notes / conceptCount)),
              flashcards: Math.max(2, Math.round(topicCounters.flashcards / conceptCount)),
              quizzes: Math.max(1, Math.round(topicCounters.quizzes / conceptCount)),
              bookmarks: 0,
              questions: Math.round(t.total / conceptCount),
              revisionDue: cState === "weak" ? 1 : 0,
            },
            lastTouchedAt: t.lastAt,
            subject: subj.label,
          });

          // 2 subconcepts under each concept
          for (let sc = 0; sc < 2; sc++) {
            const subId = `subconcept:${conceptId}:${sc}`;
            const sMastery = Math.max(0, Math.min(100, cMastery + (sc === 0 ? -6 : 6)));
            push({
              id: subId,
              kind: "subconcept",
              label: `Detail ${sc + 1}`,
              parentId: conceptId,
              mastery: sMastery,
              state: stateFrom(sMastery, touched),
              counters: {
                notes: 1,
                flashcards: 3,
                quizzes: 1,
                bookmarks: 0,
                questions: Math.max(2, Math.round(t.total / (conceptCount * 2))),
                revisionDue: sMastery < 45 ? 1 : 0,
              },
              lastTouchedAt: t.lastAt,
              subject: subj.label,
            });
          }
        }

        // Learning-object leaves under the topic (one per kind that has any).
        for (const kind of LEARNING_OBJECT_KINDS) {
          const count = objectCountFor(kind, topicCounters, t);
          if (count === 0) continue;
          push({
            id: `lo:${topicId}:${kind}`,
            kind: "learning_object",
            label: `${labelFor(kind)} · ${count}`,
            parentId: topicId,
            mastery,
            state,
            counters: {
              ...emptyCounters(),
              [countersKeyFor(kind)]: count,
            } as NodeCounters,
            lastTouchedAt: t.lastAt,
            objectKind: kind,
            subject: subj.label,
          });
        }
      });

      // Roll up mastery.
      const chapterMastery = chapterMasteryCount
        ? Math.round(chapterMasterySum / chapterMasteryCount)
        : 0;
      const chapterTouched = Boolean(chapterLastAt);
      const cNode = byId.get(chapterId)!;
      cNode.mastery = chapterMastery;
      cNode.state = stateFrom(chapterMastery, chapterTouched);
      cNode.lastTouchedAt = chapterLastAt;

      subjectMasterySum += chapterMastery;
      subjectMasteryCount++;
      subjectCounters.notes += chapterCounters.notes;
      subjectCounters.flashcards += chapterCounters.flashcards;
      subjectCounters.quizzes += chapterCounters.quizzes;
      subjectCounters.bookmarks += chapterCounters.bookmarks;
      subjectCounters.questions += chapterCounters.questions;
      subjectCounters.revisionDue += chapterCounters.revisionDue;
      const clAt = chapterLastAt as string | null;
      const slAt = subjectLastAt as string | null;
      if (!slAt || (clAt !== null && clAt > (slAt as string))) {
        subjectLastAt = clAt;
      }
    });

    const subjectMastery = subjectMasteryCount
      ? Math.round(subjectMasterySum / subjectMasteryCount)
      : 0;
    const sNode = byId.get(subjectId)!;
    sNode.mastery = subjectMastery;
    sNode.state = stateFrom(subjectMastery, Boolean(subjectLastAt));
    sNode.lastTouchedAt = subjectLastAt;
  }

  return { nodes, edges, byId, children };
}

function objectCountFor(
  kind: LearningObjectKind,
  counters: NodeCounters,
  t: { correct: number; wrong: number; bookmarks: number; total: number },
): number {
  switch (kind) {
    case "notes":
      return counters.notes;
    case "flashcards":
      return counters.flashcards;
    case "quiz":
      return counters.quizzes;
    case "bookmark":
      return counters.bookmarks;
    case "pyq":
      return Math.min(8, Math.round(t.total / 3));
    case "mock":
      return Math.min(3, Math.round(t.total / 20));
    case "mindmap":
      return t.total > 6 ? 1 : 0;
    case "infographic":
      return t.total > 10 ? 1 : 0;
  }
}

function labelFor(kind: LearningObjectKind): string {
  switch (kind) {
    case "notes": return "Notes";
    case "flashcards": return "Flashcards";
    case "mindmap": return "Mind map";
    case "infographic": return "Infographic";
    case "quiz": return "Quizzes";
    case "pyq": return "PYQs";
    case "mock": return "Mocks";
    case "bookmark": return "Bookmarks";
  }
}

function countersKeyFor(kind: LearningObjectKind): keyof NodeCounters {
  switch (kind) {
    case "notes": return "notes";
    case "flashcards": return "flashcards";
    case "quiz":
    case "pyq":
    case "mock": return "quizzes";
    case "bookmark": return "bookmarks";
    case "mindmap":
    case "infographic": return "notes";
  }
}
