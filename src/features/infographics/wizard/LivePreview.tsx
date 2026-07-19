/**
 * LivePreview — miniature infographic that reflects wizard choices.
 * Renders actual sample cards, not empty placeholders.
 */
import type { VisualType } from "../types";
import { THEMES, PALETTES, type ThemeId, type PaletteId } from "./types";

export function LivePreview({
  topic, theme, palette, visual,
}: { topic: string; theme: ThemeId; palette: PaletteId; visual: VisualType }) {
  const th = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  const pal = PALETTES.find((p) => p.id === palette) ?? PALETTES[0];
  const [c0, c1, c2, c3] = pal.colors;

  const chip = (t: string, i: number) => (
    <div key={i} className="rounded-lg px-2.5 py-1.5 text-[10px] font-medium"
      style={{ background: `${[c1, c2, c3][i % 3]}22`, color: th.ink }}>
      {t}
    </div>
  );

  const cards = visualCards(visual);

  return (
    <div className="rounded-2xl border shadow-sm overflow-hidden"
      style={{ background: th.bg, borderColor: `${th.ink}18` }}>
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="size-2 rounded-full" style={{ background: c0 }} />
          <div className="size-2 rounded-full" style={{ background: c1 }} />
          <div className="size-2 rounded-full" style={{ background: c2 }} />
          <span className="ml-auto text-[10px] uppercase tracking-widest opacity-60" style={{ color: th.ink }}>
            {visual.replace(/-/g, " ")}
          </span>
        </div>
        <div className="text-base font-bold leading-tight" style={{ color: th.ink }}>
          {topic || "Your topic previews here"}
        </div>
        <div className="h-1 w-16 rounded-full" style={{ background: th.accent }} />

        <div className="grid grid-cols-2 gap-2 pt-2">
          {cards.map((c, i) => (
            <div key={i} className="rounded-xl p-3 space-y-1.5"
              style={{ background: `${c3}`, border: `1px solid ${th.ink}12` }}>
              <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: c0 }}>
                {c.tag}
              </div>
              <div className="text-[11px] leading-snug" style={{ color: th.ink }}>
                {c.body}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2">
          {["Key idea", "Formula", "Example", "Exam tip"].map(chip)}
        </div>
      </div>
    </div>
  );
}

function visualCards(v: VisualType): { tag: string; body: string }[] {
  switch (v) {
    case "cycle":     return [{ tag: "Stage 1", body: "Input" }, { tag: "Stage 2", body: "Reaction" }, { tag: "Stage 3", body: "Output" }, { tag: "Loop", body: "Repeats" }];
    case "timeline":  return [{ tag: "1857", body: "Revolt" }, { tag: "1885", body: "INC founded" }, { tag: "1919", body: "Jallianwala" }, { tag: "1947", body: "Independence" }];
    case "comparison-cards":
    case "comparison-table":
    case "matrix":    return [{ tag: "Option A", body: "Strengths" }, { tag: "Option B", body: "Strengths" }, { tag: "Option A", body: "Weakness" }, { tag: "Option B", body: "Weakness" }];
    case "hierarchy":
    case "tree":
    case "pyramid":   return [{ tag: "Root", body: "Parent" }, { tag: "Level 1", body: "Child A" }, { tag: "Level 1", body: "Child B" }, { tag: "Leaf", body: "Detail" }];
    case "formula-sheet": return [{ tag: "Formula", body: "F = ma" }, { tag: "Formula", body: "E = mc²" }, { tag: "Identity", body: "sin²+cos²=1" }, { tag: "Rule", body: "d/dx xⁿ" }];
    case "algorithm-flow":
    case "flowchart":
    case "decision-tree": return [{ tag: "Start", body: "Read input" }, { tag: "Decision", body: "If x > 0" }, { tag: "Action", body: "Do step" }, { tag: "End", body: "Return" }];
    case "mindmap":
    case "concept-network":
    case "cause-effect":  return [{ tag: "Central", body: "Core idea" }, { tag: "Branch", body: "Related" }, { tag: "Branch", body: "Related" }, { tag: "Branch", body: "Related" }];
    case "revision-sheet":
    case "cheatsheet":
    case "infographic-notes":
    case "study-poster":
    case "flash-summary":
    case "exam-card": return [{ tag: "Concept", body: "Definition" }, { tag: "Formula", body: "Key eqn" }, { tag: "Example", body: "Worked case" }, { tag: "Tip", body: "Exam trick" }];
    case "anatomy":   return [{ tag: "Label 1", body: "Structure" }, { tag: "Label 2", body: "Function" }, { tag: "Label 3", body: "Blood flow" }, { tag: "Label 4", body: "Nerve" }];
    default:          return [{ tag: "Concept", body: "Overview" }, { tag: "Idea", body: "Detail" }, { tag: "Example", body: "Case" }, { tag: "Tip", body: "Recall" }];
  }
}
