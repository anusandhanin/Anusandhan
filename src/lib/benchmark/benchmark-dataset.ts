import type { BenchmarkCategory, BenchmarkDataset, BenchmarkPrompt } from "./types";

/**
 * Registry of golden benchmark datasets. Additive: register more via `registerDataset`.
 * The built-in seed datasets are intentionally tiny — real datasets can be attached
 * at runtime from JSON files or fetched from the Knowledge Graph.
 */
export class DatasetRegistry {
  private datasets = new Map<string, BenchmarkDataset>();

  register(dataset: BenchmarkDataset) {
    this.datasets.set(dataset.id, dataset);
  }

  get(id: string): BenchmarkDataset | undefined {
    return this.datasets.get(id);
  }

  list(): BenchmarkDataset[] {
    return [...this.datasets.values()];
  }

  byCategory(category: BenchmarkCategory): BenchmarkDataset[] {
    return this.list().filter((d) => d.category === category);
  }
}

const seed = (
  id: string,
  category: BenchmarkCategory,
  prompts: Array<Omit<BenchmarkPrompt, "id" | "category">>,
): BenchmarkDataset => ({
  id,
  category,
  description: `Seed dataset for ${category}`,
  prompts: prompts.map((p, i) => ({ ...p, id: `${id}-${i}`, category })),
});

export const SEED_DATASETS: BenchmarkDataset[] = [
  seed("tutoring.basic", "educational", [
    { prompt: "Explain Newton's second law to a 10th grader.", rubric: ["formula F=ma", "example", "clear language"] },
    { prompt: "Teach the concept of derivatives with an intuitive example.", rubric: ["slope", "rate of change"] },
  ]),
  seed("notes.basic", "notes", [
    { prompt: "Generate structured notes on Photosynthesis.", rubric: ["headings", "bullet points", "equation"] },
  ]),
  seed("flashcards.basic", "flashcards", [
    { prompt: "Create 5 flashcards on the French Revolution.", rubric: ["question/answer", "diverse"] },
  ]),
  seed("mock.basic", "mock-generation", [
    { prompt: "Generate 3 MCQs on Kinematics with 4 options and explanations.", rubric: ["4 options", "explanation", "difficulty tag"] },
  ]),
  seed("ocr.basic", "ocr", [
    { prompt: "OCR the following image description and preserve layout.", rubric: ["layout", "accuracy"] },
  ]),
  seed("reasoning.basic", "reasoning", [
    { prompt: "If a train covers 60 km in 45 minutes, what is the speed in km/h?", expected: "80 km/h" },
  ]),
  seed("coding.basic", "coding", [
    { prompt: "Write a TypeScript function that debounces another function.", rubric: ["types", "closure", "clearTimeout"] },
  ]),
  seed("planner.basic", "planner", [
    { prompt: "Decompose 'launch a study app MVP' into 6 workflow steps with dependencies.", rubric: ["ordering", "dependencies"] },
  ]),
];
