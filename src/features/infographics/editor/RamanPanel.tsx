/**
 * Right sidebar Raman AI panel. Actions apply either to the current
 * selection or the entire document.
 */
import { useState } from "react";
import { Sparkles, Palette, MinusCircle, PlusCircle, Type, Image as ImageIcon, LayoutGrid, Contrast } from "lucide-react";
import { AI_ACTIONS, type AiActionId } from "./ai/actions";
import type { Block, ThemeDef, PaletteDef } from "./shared";
import { THEMES, PALETTES } from "./shared";
import { Inspector } from "./Inspector";

export type Scope = "selection" | "document";

const QUICK = [
  { id: "improve-layout", label: "Beautify", icon: Sparkles },
  { id: "reduce", label: "Compress", icon: MinusCircle },
  { id: "expand", label: "Expand", icon: PlusCircle },
  { id: "generate-icons", label: "Add icons", icon: ImageIcon },
  { id: "improve-colors", label: "Typography", icon: Type },
  { id: "visual-balance", label: "Contrast", icon: Contrast },
  { id: "highlight-important", label: "Hierarchy", icon: LayoutGrid },
  { id: "improve-colors", label: "Illustrate", icon: Palette },
] as const;

export function RamanPanel({
  selectedBlocks,
  onPatchSelected,
  onDuplicate, onDelete,
  themeId, onThemeChange,
  paletteId, onPaletteChange,
  onRunAction,
}: {
  selectedBlocks: Block[];
  onPatchSelected: (patch: Partial<Block>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  themeId: string;
  onThemeChange: (id: string) => void;
  paletteId: string;
  onPaletteChange: (id: string) => void;
  onRunAction: (id: AiActionId, scope: Scope) => void;
}) {
  const [scope, setScope] = useState<Scope>(selectedBlocks.length > 0 ? "selection" : "document");
  const scopeLabel = scope === "selection"
    ? (selectedBlocks.length === 0 ? "no selection" : `${selectedBlocks.length} selected`)
    : "entire document";

  return (
    <aside className="h-full flex flex-col bg-card border-l border-border overflow-y-auto">
      <Inspector blocks={selectedBlocks} onPatch={onPatchSelected} onDuplicate={onDuplicate} onDelete={onDelete} />

      <div className="border-t border-border p-4">
        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Theme</div>
        <div className="grid grid-cols-4 gap-1.5">
          {THEMES.map((t: ThemeDef) => (
            <button key={t.id} onClick={() => onThemeChange(t.id)}
              aria-label={`Theme ${t.label}`} aria-pressed={themeId === t.id}
              className={`h-9 rounded-lg border ${themeId === t.id ? "border-brand ring-2 ring-brand/30" : "border-border"}`}
              style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.accent})` }}
              title={t.label} />
          ))}
        </div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-3 mb-2">Palette</div>
        <div className="grid grid-cols-5 gap-1.5">
          {PALETTES.map((p: PaletteDef) => (
            <button key={p.id} onClick={() => onPaletteChange(p.id)}
              aria-label={`Palette ${p.label}`} aria-pressed={paletteId === p.id}
              className={`h-8 rounded-md overflow-hidden border ${paletteId === p.id ? "border-brand ring-2 ring-brand/30" : "border-border"}`}
              title={p.label}>
              <div className="h-full flex">
                <div className="flex-1" style={{ background: p.primary }} />
                <div className="flex-1" style={{ background: p.secondary }} />
                <div className="flex-1" style={{ background: p.accent }} />
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-border p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
            <Sparkles className="size-3 text-brand" /> Raman
          </div>
          <select value={scope} onChange={(e) => setScope(e.target.value as Scope)}
            className="text-[10px] px-1.5 py-0.5 rounded-md bg-background border border-border">
            <option value="selection" disabled={selectedBlocks.length === 0}>Selection</option>
            <option value="document">Entire document</option>
          </select>
        </div>
        <div className="text-[10px] text-muted-foreground mb-2">Applies to {scopeLabel}.</div>

        <div className="grid grid-cols-4 gap-1.5 mb-3">
          {QUICK.map((q, i) => (
            <button key={i} onClick={() => onRunAction(q.id as AiActionId, scope)}
              className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-muted border border-transparent hover:border-border">
              <q.icon className="size-4 text-brand" />
              <span className="text-[9px] font-medium">{q.label}</span>
            </button>
          ))}
        </div>

        <div className="space-y-1">
          {AI_ACTIONS.map((a) => (
            <button key={a.id} onClick={() => onRunAction(a.id, scope)}
              className="w-full text-left px-2 py-1.5 rounded-md hover:bg-muted">
              <div className="text-xs font-medium">{a.label}</div>
              <div className="text-[10px] text-muted-foreground">{a.description}</div>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
