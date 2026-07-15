/**
 * Session export + share — markdown blob + Web Share API.
 */
import { Button } from "@/components/ui/button";
import type { SessionState } from "@/lib/session/types";
import { Download, Share2 } from "lucide-react";

function toMarkdown(s: SessionState): string {
  const total = s.answers.length;
  const correct = s.answers.filter((a) => a.correct).length;
  const acc = total ? Math.round((correct / total) * 100) : 0;
  const lines = [
    `# Session summary — ${s.scope.label}`,
    ``,
    `- Goal: **${s.goal}**`,
    `- Questions: ${total}`,
    `- Accuracy: ${acc}%`,
    `- XP: ${s.xp}`,
    ``,
    `## Answers`,
    ...s.answers.map((a, i) => `${i + 1}. ${a.correct ? "✓" : "✗"} · ${a.difficulty} · ${(a.timeMs / 1000).toFixed(1)}s${a.confidence ? ` · ${a.confidence}` : ""}`),
  ];
  return lines.join("\n");
}

export function SessionExport({ state }: { state: SessionState }) {
  const md = toMarkdown(state);
  const download = () => {
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `session-${state.id.slice(0, 8)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const share = async () => {
    const title = `My learning session — ${state.scope.label}`;
    const text = `Cleared ${state.answers.filter((a) => a.correct).length}/${state.answers.length} on Anusandhan.`;
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (nav && "share" in nav && typeof nav.share === "function") {
      try { await nav.share({ title, text }); return; } catch { /* cancelled */ }
    }
    if (nav?.clipboard?.writeText) await nav.clipboard.writeText(`${title}\n${text}`);
  };
  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={download}>
        <Download className="h-4 w-4 mr-1" aria-hidden /> Export
      </Button>
      <Button variant="outline" size="sm" onClick={share}>
        <Share2 className="h-4 w-4 mr-1" aria-hidden /> Share
      </Button>
    </div>
  );
}
