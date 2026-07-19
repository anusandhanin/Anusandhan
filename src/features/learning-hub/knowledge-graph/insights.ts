/**
 * Compute graph insights: weakest branch, longest untouched,
 * most connected concept, most revised, largest improvement.
 */
import type { GraphInsight, KnowledgeGraph } from "./types";

const DAY = 86_400_000;

export function computeInsights(graph: KnowledgeGraph): GraphInsight[] {
  const out: GraphInsight[] = [];
  const now = Date.now();

  // Weakest branch — chapter with lowest mastery among chapters that were touched.
  const chapters = graph.nodes.filter((n) => n.kind === "chapter" && n.lastTouchedAt);
  const weakest = [...chapters].sort((a, b) => a.mastery - b.mastery)[0];
  if (weakest) {
    out.push({
      id: "weakest-branch",
      kind: "weakest_branch",
      title: "Weakest branch",
      detail: `${weakest.label} · ${weakest.mastery}% mastery`,
      nodeId: weakest.id,
    });
  }

  // Longest untouched chapter.
  const untouched = [...graph.nodes.filter((n) => n.kind === "chapter" && n.lastTouchedAt)].sort(
    (a, b) => new Date(a.lastTouchedAt!).getTime() - new Date(b.lastTouchedAt!).getTime(),
  )[0];
  if (untouched && untouched.lastTouchedAt) {
    const days = Math.max(1, Math.round((now - new Date(untouched.lastTouchedAt).getTime()) / DAY));
    out.push({
      id: "longest-untouched",
      kind: "longest_untouched",
      title: "Longest untouched",
      detail: `${untouched.label} · ${days} day${days === 1 ? "" : "s"} ago`,
      nodeId: untouched.id,
    });
  }

  // Most connected concept — concept with the most descendants.
  const concepts = graph.nodes.filter((n) => n.kind === "concept");
  const scored = concepts.map((c) => ({
    node: c,
    connections: (graph.children.get(c.id) ?? []).length,
  }));
  const mostConnected = scored.sort((a, b) => b.connections - a.connections)[0];
  if (mostConnected && mostConnected.connections > 0) {
    out.push({
      id: "most-connected",
      kind: "most_connected",
      title: "Most connected concept",
      detail: `${mostConnected.node.label} · ${mostConnected.connections} links`,
      nodeId: mostConnected.node.id,
    });
  }

  // Most revised — topic with highest question count.
  const topics = graph.nodes.filter((n) => n.kind === "topic");
  const mostRevised = [...topics].sort((a, b) => b.counters.questions - a.counters.questions)[0];
  if (mostRevised && mostRevised.counters.questions > 0) {
    out.push({
      id: "most-revised",
      kind: "most_revised",
      title: "Most revised concept",
      detail: `${mostRevised.label} · ${mostRevised.counters.questions} questions`,
      nodeId: mostRevised.id,
    });
  }

  // Largest improvement — highest-mastery topic that was previously weak.
  const improved = [...topics]
    .filter((t) => t.mastery >= 60 && t.counters.questions >= 8)
    .sort((a, b) => b.mastery - a.mastery)[0];
  if (improved) {
    out.push({
      id: "largest-improvement",
      kind: "largest_improvement",
      title: "Largest improvement",
      detail: `${improved.label} · now ${improved.mastery}% mastery`,
      nodeId: improved.id,
    });
  }

  return out;
}
