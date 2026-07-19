/**
 * Left sidebar — tabs: Document, Layers, Assets, Shapes, Sections, History.
 * The sidebar is presentational; state lives in the StudioEditor.
 */
import { useState } from "react";
import {
  FileText, Layers, Shapes as ShapesIcon, Sparkles, History,
  Eye, EyeOff, Lock, Unlock, Trash2, GripVertical, Image as ImageIcon,
} from "lucide-react";
import type { Block, TemplateKey, Infographic, Version } from "./shared";
import { SHAPES, SUBJECT_ASSETS, SUBJECT_LABELS, type AssetSubject } from "./assets";

type Tab = "document" | "layers" | "assets" | "shapes" | "sections" | "history";

const SMART_SECTIONS = [
  { id: "card", label: "Card" },
  { id: "timeline", label: "Timeline" },
  { id: "callout", label: "Callout" },
  { id: "process", label: "Process" },
  { id: "comparison", label: "Comparison" },
  { id: "definition", label: "Definition" },
  { id: "example", label: "Example" },
  { id: "tip", label: "Exam Tip" },
  { id: "warning", label: "Warning" },
  { id: "formula", label: "Formula" },
  { id: "key-point", label: "Key Point" },
];

export function LeftSidebar({
  infographic, selectedIds, onSelect,
  onAddAsset, onAddShape, onApplySmartSection,
  onUpdateBlock, onDeleteBlock, onDocMeta,
  onRestoreVersion,
}: {
  infographic: Infographic;
  selectedIds: Set<string>;
  onSelect: (id: string, multi: boolean) => void;
  onAddAsset: (assetId: string, label: string) => void;
  onAddShape: (shapeId: string) => void;
  onApplySmartSection: (sectionId: string) => void;
  onUpdateBlock: (id: string, patch: Partial<Block>) => void;
  onDeleteBlock: (id: string) => void;
  onDocMeta: (patch: Partial<Infographic>) => void;
  onRestoreVersion: (v: Version) => void;
}) {
  const [tab, setTab] = useState<Tab>("layers");
  const [subject, setSubject] = useState<AssetSubject>("biology");

  const TabBtn = ({ id, icon: Ico, label }: { id: Tab; icon: any; label: string }) => (
    <button
      onClick={() => setTab(id)}
      aria-pressed={tab === id}
      className={`flex flex-col items-center gap-1 px-1.5 py-2 text-[10px] font-medium border-l-2 transition ${tab === id ? "bg-muted text-foreground border-brand" : "text-muted-foreground hover:text-foreground border-transparent"}`}
    >
      <Ico className="size-4" />
      <span>{label}</span>
    </button>
  );

  return (
    <aside className="h-full flex bg-card border-r border-border">
      <nav className="w-14 flex flex-col border-r border-border" aria-label="Editor tools">
        <TabBtn id="document" icon={FileText} label="Doc" />
        <TabBtn id="layers" icon={Layers} label="Layers" />
        <TabBtn id="assets" icon={ImageIcon} label="Assets" />
        <TabBtn id="shapes" icon={ShapesIcon} label="Shapes" />
        <TabBtn id="sections" icon={Sparkles} label="Sections" />
        <TabBtn id="history" icon={History} label="History" />
      </nav>

      <div className="flex-1 overflow-y-auto p-3">
        {tab === "document" && (
          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Title</label>
              <input value={infographic.title} onChange={(e) => onDocMeta({ title: e.target.value })}
                className="mt-1 w-full px-2 py-1.5 rounded-lg bg-background border border-border text-xs" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Template</label>
              <div className="mt-1 text-xs px-2 py-1.5 rounded-lg bg-muted">{infographic.template}</div>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Orientation</label>
              <div className="mt-1 flex gap-1.5">
                {(["portrait", "landscape"] as const).map((o) => (
                  <button key={o} onClick={() => onDocMeta({ orientation: o })}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium border ${infographic.orientation === o ? "border-brand bg-brand-soft text-brand" : "border-border"}`}>
                    {o}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Blocks</label>
              <div className="mt-1 text-xs text-muted-foreground">{infographic.blocks.length} elements</div>
            </div>
          </div>
        )}

        {tab === "layers" && (
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 px-1">Layers</div>
            {infographic.blocks.slice().reverse().map((b) => (
              <div
                key={b.id}
                onClick={(e) => onSelect(b.id, e.shiftKey || e.metaKey || e.ctrlKey)}
                className={`group flex items-center gap-1.5 px-1.5 py-1 rounded-md cursor-pointer ${selectedIds.has(b.id) ? "bg-brand-soft" : "hover:bg-muted"}`}
              >
                <GripVertical className="size-3 text-muted-foreground/50" />
                <span className="text-[10px] uppercase font-bold text-muted-foreground w-14 shrink-0">{b.kind}</span>
                <span className="flex-1 text-xs truncate">{b.content.split("\n")[0] || "—"}</span>
                <button onClick={(e) => { e.stopPropagation(); onUpdateBlock(b.id, { hidden: !b.hidden }); }} className="opacity-0 group-hover:opacity-100 p-0.5">
                  {b.hidden ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                </button>
                <button onClick={(e) => { e.stopPropagation(); onUpdateBlock(b.id, { locked: !b.locked }); }} className="opacity-0 group-hover:opacity-100 p-0.5">
                  {b.locked ? <Lock className="size-3" /> : <Unlock className="size-3" />}
                </button>
                <button onClick={(e) => { e.stopPropagation(); onDeleteBlock(b.id); }} className="opacity-0 group-hover:opacity-100 p-0.5 text-destructive">
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === "assets" && (
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 px-1">Assets</div>
            <select value={subject} onChange={(e) => setSubject(e.target.value as AssetSubject)}
              className="w-full mb-2 px-2 py-1.5 rounded-lg bg-background border border-border text-xs">
              {(Object.keys(SUBJECT_LABELS) as AssetSubject[]).map((s) => (
                <option key={s} value={s}>{SUBJECT_LABELS[s]}</option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-1.5">
              {SUBJECT_ASSETS.filter((a) => a.subject === subject).map((a) => (
                <button key={a.id} onClick={() => onAddAsset(a.id, a.label)}
                  className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-muted border border-transparent hover:border-border"
                  title={a.label}>
                  <a.icon className="size-5 text-brand" />
                  <span className="text-[9px] text-muted-foreground">{a.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "shapes" && (
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 px-1">Shapes</div>
            <div className="grid grid-cols-3 gap-1.5">
              {SHAPES.map((s) => (
                <button key={s.id} onClick={() => onAddShape(s.id)}
                  className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-muted border border-transparent hover:border-border"
                  title={s.label}>
                  <s.icon className="size-5 text-brand" />
                  <span className="text-[9px] text-muted-foreground">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "sections" && (
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 px-1">Smart sections</div>
            <div className="space-y-1">
              {SMART_SECTIONS.map((s) => (
                <button key={s.id} onClick={() => onApplySmartSection(s.id)}
                  className="w-full text-left px-2 py-1.5 rounded-md hover:bg-muted text-xs font-medium text-muted-foreground hover:text-foreground">
                  {selectedIds.size > 0 ? `Transform selection → ${s.label}` : `+ Add ${s.label}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === "history" && (
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 px-1">Version history</div>
            {(infographic.versions ?? []).length === 0 ? (
              <div className="text-xs text-muted-foreground px-1">No versions yet. Press ⌘S to snapshot.</div>
            ) : (
              <div className="space-y-1">
                {(infographic.versions ?? []).map((v) => (
                  <button key={v.id} onClick={() => onRestoreVersion(v)}
                    className="w-full text-left px-2 py-1.5 rounded-md hover:bg-muted text-xs">
                    <div className="font-medium">{v.label || "Snapshot"}</div>
                    <div className="text-[10px] text-muted-foreground">{new Date(v.ts).toLocaleString()} · {v.snapshot.length} blocks</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

// Re-export types the orchestrator needs for the sidebar API surface.
export type { TemplateKey };
