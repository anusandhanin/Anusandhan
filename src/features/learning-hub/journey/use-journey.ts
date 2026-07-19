/**
 * Derive per-chapter journeys from the knowledge graph.
 * Each chapter walks through: started → reader → notes → quiz →
 * flashcards → mind map → infographic → revision → mock → mastered.
 */
import { useMemo } from "react";
import type { KnowledgeGraph } from "../knowledge-graph/types";
import type { ChapterJourney, JourneyStage, JourneyStageId } from "./types";

const STAGES: Array<{ id: JourneyStageId; label: string; minutes: number }> = [
  { id: "started", label: "Started", minutes: 0 },
  { id: "reader", label: "Reader", minutes: 15 },
  { id: "notes", label: "Notes", minutes: 12 },
  { id: "quiz", label: "Quiz", minutes: 10 },
  { id: "flashcards", label: "Flashcards", minutes: 10 },
  { id: "mindmap", label: "Mind map", minutes: 6 },
  { id: "infographic", label: "Infographic", minutes: 6 },
  { id: "revision", label: "Revision", minutes: 8 },
  { id: "mock", label: "Mock", minutes: 20 },
  { id: "mastered", label: "Mastered", minutes: 0 },
];

export function useJourneys(graph: KnowledgeGraph): ChapterJourney[] {
  return useMemo(() => {
    const chapters = graph.nodes.filter((n) => n.kind === "chapter");
    return chapters.map((chap) => {
      // Aggregate learning-object counts across the chapter's subtree.
      const objs = collectObjectCounts(graph, chap.id);

      const has = {
        started: Boolean(chap.lastTouchedAt),
        reader: objs.notes > 0 || objs.questions > 0,
        notes: objs.notes > 0,
        quiz: objs.quizzes > 0,
        flashcards: objs.flashcards > 0,
        mindmap: objs.mindmap > 0,
        infographic: objs.infographic > 0,
        revision: objs.revisionDue === 0 && chap.mastery >= 60,
        mock: objs.mocks > 0,
        mastered: chap.mastery >= 80,
      } as const;

      let hitActive = false;
      const stages: JourneyStage[] = STAGES.map((s) => {
        const done = Boolean(has[s.id]);
        const active = !done && !hitActive;
        if (active) hitActive = true;
        return { id: s.id, label: s.label, done, active };
      });

      const doneCount = stages.filter((s) => s.done).length;
      const completion = Math.round((doneCount / stages.length) * 100);
      const estimatedMinutesRemaining = stages
        .filter((s) => !s.done)
        .reduce((acc, s) => {
          const src = STAGES.find((x) => x.id === s.id);
          return acc + (src?.minutes ?? 0);
        }, 0);
      const confidence = Math.max(0, Math.min(100, Math.round((chap.mastery + completion) / 2)));

      return {
        chapterId: chap.id,
        chapterLabel: chap.label,
        subject: chap.subject,
        stages,
        completion,
        mastery: chap.mastery,
        confidence,
        estimatedMinutesRemaining,
      };
    });
  }, [graph]);
}

function collectObjectCounts(graph: KnowledgeGraph, rootId: string) {
  const acc = {
    notes: 0,
    flashcards: 0,
    quizzes: 0,
    mindmap: 0,
    infographic: 0,
    mocks: 0,
    questions: 0,
    revisionDue: 0,
  };
  const stack = [rootId];
  while (stack.length) {
    const id = stack.pop()!;
    const n = graph.byId.get(id);
    if (!n) continue;
    acc.notes += n.counters.notes;
    acc.flashcards += n.counters.flashcards;
    acc.quizzes += n.counters.quizzes;
    acc.questions += n.counters.questions;
    acc.revisionDue += n.counters.revisionDue;
    if (n.objectKind === "mindmap") acc.mindmap++;
    if (n.objectKind === "infographic") acc.infographic++;
    if (n.objectKind === "mock") acc.mocks++;
    const kids = graph.children.get(id) ?? [];
    stack.push(...kids);
  }
  return acc;
}
