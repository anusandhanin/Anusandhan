import type { BenchmarkResult, ExportFormat, LeaderboardEntry } from "./types";

export function exportResults(results: BenchmarkResult[], format: ExportFormat): string {
  switch (format) {
    case "json":
      return JSON.stringify(results, null, 2);
    case "csv":
      return toCsv(results);
    case "markdown":
      return toMarkdown(results);
    case "html":
      return toHtml(results);
    default:
      return JSON.stringify(results);
  }
}

export function exportLeaderboard(entries: LeaderboardEntry[], format: ExportFormat): string {
  if (format === "json") return JSON.stringify(entries, null, 2);
  if (format === "csv") {
    const header = "rank,provider,model,samples,accuracy,reasoning,hallucination,latencyP95,cost,composite";
    const rows = entries.map((e) =>
      [e.rank, e.model.provider, e.model.model, e.samples, e.accuracy, e.reasoning, e.hallucination, e.latencyP95, e.cost, e.composite].join(","),
    );
    return [header, ...rows].join("\n");
  }
  if (format === "markdown") {
    const header = "| Rank | Provider | Model | Accuracy | Hallucination | p95 (ms) | Cost | Composite |";
    const sep = "| --- | --- | --- | --- | --- | --- | --- | --- |";
    const rows = entries.map(
      (e) =>
        `| ${e.rank} | ${e.model.provider} | ${e.model.model} | ${e.accuracy.toFixed(3)} | ${e.hallucination.toFixed(3)} | ${e.latencyP95.toFixed(0)} | ${e.cost.toFixed(4)} | ${e.composite.toFixed(3)} |`,
    );
    return [header, sep, ...rows].join("\n");
  }
  return `<pre>${JSON.stringify(entries, null, 2)}</pre>`;
}

function toCsv(results: BenchmarkResult[]): string {
  const header = "runId,timestamp,provider,model,category,promptId,accuracy,hallucination,latencyMs,cost,error";
  const rows = results.map((r) =>
    [
      r.runId,
      r.timestamp,
      r.model.provider,
      r.model.model,
      r.prompt.category,
      r.prompt.id,
      r.score.accuracy,
      r.score.hallucination ?? 0,
      r.response.latencyMs,
      r.response.cost ?? 0,
      r.response.error ?? "",
    ]
      .map((v) => String(v).replace(/,/g, ";"))
      .join(","),
  );
  return [header, ...rows].join("\n");
}

function toMarkdown(results: BenchmarkResult[]): string {
  return results
    .map(
      (r) =>
        `### ${r.model.provider}/${r.model.model} — ${r.prompt.id}\n\n- Accuracy: **${r.score.accuracy.toFixed(2)}**\n- Latency: ${r.response.latencyMs}ms\n- Cost: ${(r.response.cost ?? 0).toFixed(4)}\n`,
    )
    .join("\n");
}

function toHtml(results: BenchmarkResult[]): string {
  const rows = results
    .map(
      (r) =>
        `<tr><td>${r.model.provider}</td><td>${r.model.model}</td><td>${r.prompt.category}</td><td>${r.score.accuracy.toFixed(2)}</td><td>${r.response.latencyMs}</td></tr>`,
    )
    .join("");
  return `<table><thead><tr><th>Provider</th><th>Model</th><th>Category</th><th>Accuracy</th><th>Latency</th></tr></thead><tbody>${rows}</tbody></table>`;
}
