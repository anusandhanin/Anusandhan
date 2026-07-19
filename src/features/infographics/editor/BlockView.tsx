/**
 * Renders a single block on the canvas. Extracted from the legacy Editor
 * so the StudioEditor and the export/preview paths share one renderer.
 */
import { memo } from "react";
import {
  Sparkles, Lightbulb, Star, X, Image as ImageIcon,
  Circle, Square, Triangle, Diamond, Hexagon, Cloud, ArrowRight,
} from "lucide-react";
import type { Block, ThemeDef } from "./shared";

const SHAPE_MAP = {
  circle: Circle, square: Square, triangle: Triangle, diamond: Diamond,
  hexagon: Hexagon, cloud: Cloud, arrow: ArrowRight,
} as const;

function BlockViewImpl({
  block, theme, selected, multiSelected, onSelect,
}: {
  block: Block;
  theme: ThemeDef;
  selected: boolean;
  multiSelected?: boolean;
  onSelect: (e: React.MouseEvent) => void;
}) {
  if (block.hidden) return null;
  const style: React.CSSProperties = {
    gridColumn: `${block.col + 1} / span ${block.w}`,
    gridRow: `${block.row + 1} / span ${block.h}`,
    zIndex: block.z ?? 1,
  };
  const ring = selected
    ? "ring-2 ring-brand"
    : multiSelected ? "ring-2 ring-brand/60"
    : "hover:ring-1 hover:ring-brand/40";

  const inner = () => {
    switch (block.kind) {
      case "heading":
        return <div className="font-heading font-bold text-2xl" style={{ color: block.color }}>{block.content}</div>;
      case "subheading":
        return <div className="font-heading font-semibold text-lg" style={{ color: block.color }}>{block.content}</div>;
      case "stat": {
        const [num, ...rest] = block.content.split("\n");
        return (
          <div className="h-full flex flex-col justify-center">
            <div className="font-heading font-bold text-3xl" style={{ color: block.color }}>{num}</div>
            <div className="text-xs text-muted-foreground">{rest.join(" ")}</div>
          </div>
        );
      }
      case "bullet":
        return <div className="text-sm whitespace-pre-wrap leading-relaxed">{block.content}</div>;
      case "callout":
        return (
          <div className="h-full flex items-center gap-2 px-2 rounded-lg" style={{ background: block.color + "1a", borderLeft: `4px solid ${block.color}` }}>
            <Lightbulb className="size-4 shrink-0" style={{ color: block.color }} />
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "formula":
        return (
          <div className="h-full flex items-center justify-center font-mono text-lg rounded-lg" style={{ background: "white", border: `1px dashed ${block.color}` }}>
            {block.content}
          </div>
        );
      case "definition":
        return (
          <div className="h-full">
            <div className="text-[10px] uppercase font-bold tracking-widest mb-1" style={{ color: block.color }}>Definition</div>
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "example":
        return (
          <div className="h-full">
            <div className="text-[10px] uppercase font-bold tracking-widest mb-1" style={{ color: block.color }}>Example</div>
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "tip":
        return (
          <div className="h-full flex items-start gap-2 p-2 rounded-lg" style={{ background: "#fef3c7" }}>
            <Star className="size-4 shrink-0 text-amber-600" />
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "warning":
        return (
          <div className="h-full flex items-start gap-2 p-2 rounded-lg" style={{ background: "#fee2e2" }}>
            <X className="size-4 shrink-0 text-red-600" />
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "step": {
        const [num, ...rest] = block.content.split("\n");
        return (
          <div className="h-full flex items-center gap-3 p-2 rounded-lg" style={{ background: "white", border: `1px solid ${block.color}40` }}>
            <div className="size-9 rounded-full grid place-items-center font-heading font-bold text-white shrink-0" style={{ background: block.color }}>{num}</div>
            <div className="text-sm whitespace-pre-wrap">{rest.join("\n")}</div>
          </div>
        );
      }
      case "badge":
        return <div className="inline-block px-3 py-1 rounded-full text-xs font-bold text-white" style={{ background: block.color }}>{block.content}</div>;
      case "divider":
        return <div className="h-full flex items-center"><div className="w-full h-px" style={{ background: block.color }} /></div>;
      case "icon":
        return <div className="h-full grid place-items-center"><Sparkles className="size-8" style={{ color: block.color }} /></div>;
      case "shape": {
        const Ico = SHAPE_MAP[(block.shape as keyof typeof SHAPE_MAP) ?? "circle"] ?? Circle;
        return <div className="h-full grid place-items-center"><Ico className="size-16" style={{ color: block.color }} /></div>;
      }
      case "chart":
        return (
          <div className="h-full flex items-end gap-1.5 p-2 rounded-lg bg-white">
            {[40, 70, 55, 90, 65, 80].map((h, i) => (
              <div key={i} className="flex-1 rounded-t" style={{ height: `${h}%`, background: i % 2 ? block.color : theme.accent }} />
            ))}
          </div>
        );
      case "table":
        return (
          <div className="h-full overflow-hidden rounded-lg bg-white text-xs">
            <div className="grid grid-cols-3 font-bold text-white" style={{ background: block.color }}>
              <div className="p-1.5">Col A</div><div className="p-1.5">Col B</div><div className="p-1.5">Col C</div>
            </div>
            {[1, 2, 3].map((r) => (
              <div key={r} className="grid grid-cols-3 border-t border-border">
                <div className="p-1.5">Row {r}</div><div className="p-1.5">—</div><div className="p-1.5">—</div>
              </div>
            ))}
          </div>
        );
      case "image":
        return (
          <div className="h-full grid place-items-center rounded-lg" style={{ background: block.color + "1a" }}>
            <ImageIcon className="size-6" style={{ color: block.color }} />
          </div>
        );
      default:
        return <div className="text-sm whitespace-pre-wrap">{block.content}</div>;
    }
  };

  return (
    <div
      style={style}
      onClick={onSelect}
      className={`relative rounded-xl p-3 overflow-hidden cursor-pointer transition ${ring} ${block.locked ? "opacity-95" : ""}`}
      data-block-kind={block.kind}
      data-block-id={block.id}
    >
      <div className="absolute inset-0 bg-white/60 rounded-xl" />
      <div className="relative z-10 h-full">{inner()}</div>
    </div>
  );
}

export const BlockView = memo(BlockViewImpl);
