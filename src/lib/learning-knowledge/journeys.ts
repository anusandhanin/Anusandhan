/**
 * Concept-cluster journey helpers. Turns raw concept selections into
 * journey goals the existing Adaptive Learning Journey Engine can
 * consume — without changing any journey code.
 */

import { conceptRegistry } from "./registry";
import { weakConcepts, examConcepts } from "./retrieval";
import type { Concept, ConceptId } from "./types";

export interface ConceptJourneyGoal {
  kind:
    | "master_cluster"
    | "recover_weak"
    | "revise_formula"
    | "practice_domain"
    | "exam_focus";
  label: string;
  concepts: ConceptId[];
  rationale: string;
}

export function goalMasterCluster(seedId: ConceptId): ConceptJourneyGoal | null {
  const seed = conceptRegistry.get(seedId);
  if (!seed) return null;
  const ids = [seed.id, ...seed.relatedConcepts, ...seed.dependencies];
  return {
    kind: "master_cluster",
    label: `Master ${seed.title} cluster`,
    concepts: ids,
    rationale: `Builds mastery of ${seed.title} together with directly connected concepts.`,
  };
}

export function goalRecoverWeak(userId: string, limit = 6): ConceptJourneyGoal {
  const weak = weakConcepts(userId, limit);
  return {
    kind: "recover_weak",
    label: `Recover ${weak.length} weak concepts`,
    concepts: weak.map((c) => c.id),
    rationale: "Targets the concepts with the lowest current mastery.",
  };
}

export function goalReviseFormula(): ConceptJourneyGoal {
  const withFormulae = conceptRegistry.list().filter((c) => c.formulae.length > 0);
  return {
    kind: "revise_formula",
    label: "Revise formula concepts",
    concepts: withFormulae.map((c) => c.id),
    rationale: "Formula-heavy concepts benefit from spaced revision before assessments.",
  };
}

export function goalPracticeDomain(subject: string): ConceptJourneyGoal {
  const concepts = conceptRegistry.list().filter((c) => c.subject?.toLowerCase() === subject.toLowerCase());
  return {
    kind: "practice_domain",
    label: `Practice ${subject} concepts`,
    concepts: concepts.map((c) => c.id),
    rationale: `Focused practice across all ${subject} concepts on record.`,
  };
}

export function goalExamFocus(exam: string, limit = 20): ConceptJourneyGoal {
  const concepts: Concept[] = examConcepts(exam, limit);
  return {
    kind: "exam_focus",
    label: `Exam focus: ${exam}`,
    concepts: concepts.map((c) => c.id),
    rationale: `Prioritises high-weight ${exam} concepts.`,
  };
}
