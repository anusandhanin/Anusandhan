import type { RetrievalQuery, RetrievalIntent, RetrievalPlan, RetrievalStrategyId } from "./types";

const FORMULA_HINT = /\b(formula|equation|derive|derivation|calculate|compute)\b/i;
const PYQ_HINT = /\b(pyq|previous year|past paper|exam question)\b/i;
const DEF_HINT = /\b(define|definition|meaning of|what is)\b/i;
const HOW_HINT = /\b(how (do|to)|steps|procedure)\b/i;
const EXAMPLE_HINT = /\b(example|worked example|illustration)\b/i;
const COMPARE_HINT = /\b(difference|compare|vs\.?|versus)\b/i;

const STOP = new Set(["the","a","an","of","in","on","to","for","is","are","and","or","how","what","why","do","i","you"]);

export function analyzeQuery(query: RetrievalQuery): RetrievalIntent {
  const text = query.text;
  const lower = text.toLowerCase();
  const kind: RetrievalIntent["kind"] =
    FORMULA_HINT.test(text) ? "formula" :
    PYQ_HINT.test(text) ? "pyq" :
    DEF_HINT.test(text) ? "definition" :
    COMPARE_HINT.test(text) ? "compare" :
    HOW_HINT.test(text) ? "howto" :
    EXAMPLE_HINT.test(text) ? "example" :
    /explain|describe|discuss/i.test(text) ? "explain" : "search";

  const keywords = Array.from(new Set(
    lower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)),
  ));
  const entityHints = keywords.filter((k) => /^[A-Z]/.test(text.match(new RegExp(`\\b${k}\\b`, "i"))?.[0] ?? ""));

  const needs: RetrievalStrategyId[] = (() => {
    switch (kind) {
      case "formula": return ["formula", "concept", "notes", "vector"];
      case "pyq": return ["pyq", "metadata", "vector"];
      case "definition": return ["concept", "vector", "keyword"];
      case "compare": return ["vector", "graph", "concept"];
      case "howto": return ["notes", "vector", "graph"];
      case "example": return ["notes", "vector", "concept"];
      case "explain": return ["vector", "graph", "notes", "concept"];
      default: return ["vector", "keyword", "graph", "metadata"];
    }
  })();

  return {
    kind,
    subject: query.subject,
    topic: query.topic,
    concept: entityHints[0],
    keywords,
    entityHints,
    needs,
    reasoningDepth: kind === "explain" || kind === "compare" ? "deep" : "medium",
  };
}

export function rewriteQuery(query: RetrievalQuery, intent: RetrievalIntent): string[] {
  const base = query.text.trim();
  const rewrites = new Set<string>([base]);
  const topic = query.topic ?? intent.topic ?? intent.concept;
  if (intent.kind === "formula" && topic) {
    rewrites.add(`${topic} formula`);
    rewrites.add(`${topic} derivation`);
    rewrites.add(`${topic} numerical example`);
    rewrites.add(`${topic} solved question`);
  }
  if (intent.kind === "pyq" && topic) {
    rewrites.add(`${topic} previous year question`);
    rewrites.add(`${query.exam ?? ""} ${topic} PYQ`.trim());
  }
  if (intent.kind === "definition" && topic) rewrites.add(`definition of ${topic}`);
  if (intent.kind === "explain" && topic) {
    rewrites.add(`${topic} explanation`);
    rewrites.add(`${topic} notes`);
  }
  return [...rewrites].filter(Boolean);
}

export function planRetrieval(query: RetrievalQuery, intent: RetrievalIntent): RetrievalPlan {
  const strategies = query.strategies ?? intent.needs;
  const weightMap: Record<RetrievalStrategyId, number> = {
    vector: 0.35, keyword: 0.20, graph: 0.15, metadata: 0.10,
    formula: 0.25, pyq: 0.25, notes: 0.20, flashcard: 0.15,
    concept: 0.20, resource: 0.10,
  };
  const perStrategyLimit = Math.max(5, Math.ceil(query.limit / Math.max(1, strategies.length)) * 2);
  return {
    intent,
    rewrites: rewriteQuery(query, intent),
    strategies: strategies.map((id) => ({ id, weight: weightMap[id] ?? 0.1, limit: perStrategyLimit })),
  };
}
