/**
 * Auto Learning Package — one-click "Generate Study Kit".
 *
 * Orchestrates registered integration adapters (notes, flashcards, quiz,
 * mind map, planner, mock) to produce a bundle of linked resources from
 * a single infographic. Each step is independent and failure-tolerant.
 */

import type { InfographicArtifact, LearningResourceRef } from "./artifact";
import { linkResource } from "./artifact";
import {
  type AdapterContext,
  type QuizFormat,
  getIntegration,
} from "../integration/adapters";

export interface StudyKitOptions {
  notes?: boolean;
  flashcards?: boolean;
  quiz?: boolean;
  mindMap?: boolean;
  revisionSheet?: boolean;
  formulaSheet?: boolean;
  pyqs?: boolean;
  conceptSummary?: boolean;
  learningObjectives?: boolean;
  quizFormats?: QuizFormat[];
}

export interface StudyKitStepResult {
  step: string;
  ok: boolean;
  ref?: LearningResourceRef;
  error?: string;
}

export interface StudyKitResult {
  artifact: InfographicArtifact;
  steps: StudyKitStepResult[];
}

const DEFAULT_OPTS: Required<Omit<StudyKitOptions, "quizFormats">> & { quizFormats: QuizFormat[] } = {
  notes: true,
  flashcards: true,
  quiz: true,
  mindMap: true,
  revisionSheet: true,
  formulaSheet: true,
  pyqs: true,
  conceptSummary: true,
  learningObjectives: true,
  quizFormats: ["mcq", "true-false", "short"],
};

export async function generateStudyKit(
  input: InfographicArtifact,
  ctx: AdapterContext = {},
  opts: StudyKitOptions = {},
): Promise<StudyKitResult> {
  const options = { ...DEFAULT_OPTS, ...opts };
  const steps: StudyKitStepResult[] = [];
  let artifact = input;

  async function run(
    step: string,
    fn: () => Promise<LearningResourceRef | undefined>,
  ) {
    try {
      const ref = await fn();
      if (ref) {
        artifact = linkResource(artifact, { ...ref, origin: "generated" });
        steps.push({ step, ok: true, ref });
      } else {
        steps.push({ step, ok: false, error: "adapter not registered" });
      }
    } catch (e) {
      steps.push({ step, ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  }

  if (options.notes) {
    await run("notes", async () => {
      const a = getIntegration("notes");
      const res = await a?.createFromInfographic(artifact, ctx);
      return res?.ref;
    });
  }
  if (options.flashcards) {
    await run("flashcards", async () => {
      const a = getIntegration("flashcards");
      const res = await a?.createDeckFromInfographic(artifact, ctx);
      return res?.ref;
    });
  }
  if (options.quiz) {
    await run("quiz", async () => {
      const a = getIntegration("quiz");
      const res = await a?.generate(artifact, options.quizFormats, ctx);
      return res?.ref;
    });
  }
  if (options.mindMap) {
    await run("mind-map", async () => {
      const a = getIntegration("mindMap");
      const res = await a?.fromInfographic(artifact, ctx);
      return res?.ref;
    });
  }
  if (options.pyqs) {
    await run("pyqs", async () => {
      const a = getIntegration("mock");
      const refs = (await a?.recommendPYQs(artifact, ctx)) ?? [];
      for (const r of refs) artifact = linkResource(artifact, { ...r, origin: "generated" });
      return refs[0];
    });
  }

  // Purely local artefacts (revision sheet, formula sheet, concept summary,
  // learning objectives) are produced by the export pipeline on demand —
  // we just tag intent here so the UI can offer the download.
  for (const local of [
    ["revision-sheet", options.revisionSheet],
    ["formula-sheet", options.formulaSheet],
    ["concept-summary", options.conceptSummary],
    ["learning-objectives", options.learningObjectives],
  ] as const) {
    if (local[1]) steps.push({ step: local[0], ok: true });
  }

  return { artifact, steps };
}
