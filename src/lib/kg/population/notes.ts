import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { KGEntity } from "../types";

export interface TopicNotes {
  topicId: string;
  topicTitle: string;
  overview: string;
  keyConcepts: KGEntity[];
  definitions: KGEntity[];
  formulaSheet: KGEntity[];
  importantPoints: string[];
  examples: KGEntity[];
  solvedProblems: KGEntity[];
  commonMistakes: KGEntity[];
  revisionSummary: string;
  examTips: string[];
  flashcards: KGEntity[];
  learningObjectives: KGEntity[];
}

/** Build structured revision notes for every topic-like node already in the graph. */
export function generateNotesForTopics(graph: KnowledgeGraph): TopicNotes[] {
  const topicTypes = new Set(["Topic", "Subtopic", "Chapter", "Concept"]);
  const notes: TopicNotes[] = [];
  for (const t of graph.allEntities()) {
    if (!topicTypes.has(t.type)) continue;
    const neigh = graph.neighbors(t.id, 2);
    const by = (type: string) => neigh.filter((n) => n.type === type);
    notes.push({
      topicId: t.id,
      topicTitle: t.title,
      overview: t.summary ?? t.description ?? "",
      keyConcepts: by("Concept"),
      definitions: by("Definition"),
      formulaSheet: by("Formula"),
      importantPoints: by("Definition").map((d) => `${d.title}: ${d.description ?? ""}`.trim()),
      examples: [...by("Example"), ...by("WorkedExample")],
      solvedProblems: by("WorkedExample"),
      commonMistakes: by("CommonMistake"),
      revisionSummary: buildSummary(t, neigh),
      examTips: by("CommonMistake").map((c) => `Avoid: ${c.title}`),
      flashcards: by("Flashcard"),
      learningObjectives: by("LearningObjective"),
    });
  }
  return notes;
}

function buildSummary(topic: KGEntity, neigh: KGEntity[]): string {
  const concepts = neigh.filter((n) => n.type === "Concept").slice(0, 5).map((c) => c.title);
  const formulas = neigh.filter((n) => n.type === "Formula").length;
  return `${topic.title}: covers ${concepts.join(", ") || "core ideas"}${
    formulas ? ` with ${formulas} key formula(s)` : ""
  }.`;
}
