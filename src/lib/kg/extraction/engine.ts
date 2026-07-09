import type { Chunk, ExtractionOutput } from "../types";

export interface ExtractionProvider {
  id: string;
  extract: (chunk: Chunk) => Promise<ExtractionOutput>;
}

export class ExtractionEngine {
  constructor(private providers: ExtractionProvider[]) {
    if (!providers.length) throw new Error("at least one extraction provider is required");
  }
  async extract(chunk: Chunk): Promise<ExtractionOutput> {
    return this.providers[0].extract(chunk);
  }
  /** Run all providers and merge; keeps highest-confidence per field. */
  async extractEnsemble(chunk: Chunk): Promise<ExtractionOutput> {
    const results = await Promise.all(this.providers.map((p) => p.extract(chunk)));
    return mergeExtractions(chunk.id, results);
  }
}

export function mergeExtractions(chunkId: string, outputs: ExtractionOutput[]): ExtractionOutput {
  const best = outputs.reduce((a, b) => (b.confidence > a.confidence ? b : a));
  const uniq = <T>(items: T[], key: (t: T) => string) => {
    const seen = new Map<string, T>();
    for (const it of items) if (!seen.has(key(it))) seen.set(key(it), it);
    return [...seen.values()];
  };
  return {
    chunkId,
    title: best.title,
    summary: best.summary,
    keywords: uniq(outputs.flatMap((o) => o.keywords), (k) => k.toLowerCase()),
    concepts: uniq(outputs.flatMap((o) => o.concepts), (c) => c.title.toLowerCase()),
    definitions: uniq(outputs.flatMap((o) => o.definitions), (d) => d.term.toLowerCase()),
    formulas: uniq(outputs.flatMap((o) => o.formulas), (f) => f.latex),
    theorems: uniq(outputs.flatMap((o) => o.theorems), (t) => t.title.toLowerCase()),
    facts: uniq(outputs.flatMap((o) => o.facts), (f) => f.fact.toLowerCase()),
    examples: outputs.flatMap((o) => o.examples),
    flashcards: uniq(outputs.flatMap((o) => o.flashcards), (f) => f.front.toLowerCase()),
    questions: uniq(outputs.flatMap((o) => o.questions), (q) => q.text.toLowerCase()),
    learningObjectives: uniq(outputs.flatMap((o) => o.learningObjectives), (l) => l.toLowerCase()),
    difficulty: best.difficulty,
    estimatedStudyMinutes: best.estimatedStudyMinutes,
    commonMistakes: uniq(outputs.flatMap((o) => o.commonMistakes), (m) => m.toLowerCase()),
    examRelevance: best.examRelevance,
    confidence: outputs.reduce((a, b) => a + b.confidence, 0) / outputs.length,
  };
}
