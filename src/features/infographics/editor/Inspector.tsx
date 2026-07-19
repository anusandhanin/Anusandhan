/**
 * Contextual inspector — text + card properties. Renders on the right
 * sidebar above the Raman panel. Multi-selection edits apply to every
 * selected block.
 */
import type { Block } from "./shared";

export function Inspector({
  blocks, onPatch, onDuplicate, onDelete,
}: {
  blocks: Block[];
  onPatch: (patch: Partial<Block>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  if (blocks.length === 0) {
    return (
      <div className="p-4 text-xs text-muted-foreground text-center">
        Select a block to edit its properties.
      </div>
    );
  }
  const b = blocks[0];
  const multi = blocks.length > 1;

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          {multi ? `${blocks.length} blocks` : "Block"}
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-soft text-brand font-bold">{b.kind}</span>
      </div>

      {!multi && (
        <div>
          <label className="text-xs text-muted-foreground">Content</label>
          <textarea value={b.content} onChange={(e) => onPatch({ content: e.target.value })}
            rows={4}
            className="mt-1 w-full px-2 py-1.5 rounded-lg bg-background border border-border text-xs resize-none" />
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs text-muted-foreground">Color</label>
          <input type="color" value={b.color} onChange={(e) => onPatch({ color: e.target.value })}
            className="mt-1 w-full h-8 rounded-lg border border-border" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Role</label>
          <select value={b.role ?? "neutral"} onChange={(e) => onPatch({ role: e.target.value as Block["role"] })}
            className="mt-1 w-full h-8 px-2 rounded-lg bg-background border border-border text-xs">
            <option value="primary">Primary</option>
            <option value="secondary">Secondary</option>
            <option value="accent">Accent</option>
            <option value="neutral">Neutral</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Field label="Width" value={b.w} min={1} max={12} onChange={(v) => onPatch({ w: v })} />
        <Field label="Height" value={b.h} min={1} max={20} onChange={(v) => onPatch({ h: v })} />
        <Field label="Column" value={b.col} min={0} max={11} onChange={(v) => onPatch({ col: v })} />
        <Field label="Row" value={b.row} min={0} max={99} onChange={(v) => onPatch({ row: v })} />
      </div>

      <div className="flex gap-1.5">
        <button onClick={onDuplicate}
          className="flex-1 py-1.5 rounded-lg border border-border text-xs">Duplicate</button>
        <button onClick={onDelete}
          className="flex-1 py-1.5 rounded-lg border border-destructive/40 text-destructive text-xs">Delete</button>
      </div>
    </div>
  );
}

function Field({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="text-xs text-muted-foreground">{label}</label>
      <input type="number" min={min} max={max} value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, +e.target.value)))}
        className="mt-1 w-full px-2 py-1 rounded-lg bg-background border border-border text-xs" />
    </div>
  );
}
