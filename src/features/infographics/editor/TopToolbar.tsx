import type { ReactNode } from "react";
import {
  ChevronLeft, Undo2, Redo2, Save, Copy, Trash2, ZoomIn, ZoomOut,
  Maximize2, Minimize2, Printer, FileDown, Share2, Presentation,
  Wand2, Grid3x3, Palette,
} from "lucide-react";

export function ToolBtn({ children, onClick, active, disabled, label }: {
  children: ReactNode; onClick?: () => void; active?: boolean; disabled?: boolean; label: string;
}) {
  return (
    <button onClick={onClick} disabled={disabled} title={label} aria-label={label}
      className={`size-8 grid place-items-center rounded-lg transition ${disabled ? "opacity-40 cursor-not-allowed" : active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground"}`}>
      {children}
    </button>
  );
}

export function TopToolbar({
  title, onTitleChange, onClose,
  canUndo, canRedo, onUndo, onRedo,
  zoom, onZoom, onFit,
  showGrid, onToggleGrid,
  fullscreen, onToggleFullscreen,
  onDuplicate, onDelete, onSave, saving, lastSaved,
  onAutoLayout, onExportPdf, onExportPng, onPrint, onPresent, onShare,
  hasSelection,
}: {
  title: string;
  onTitleChange: (v: string) => void;
  onClose: () => void;
  canUndo: boolean; canRedo: boolean;
  onUndo: () => void; onRedo: () => void;
  zoom: number;
  onZoom: (n: number) => void;
  onFit: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onSave: () => void;
  saving: boolean;
  lastSaved: number | null;
  onAutoLayout: () => void;
  onExportPdf: () => void;
  onExportPng: () => void;
  onPrint: () => void;
  onPresent: () => void;
  onShare: () => void;
  hasSelection: boolean;
}) {
  return (
    <div className="sticky top-0 z-30 bg-card/90 backdrop-blur border-b border-border px-3 py-2 flex items-center gap-1.5 flex-wrap">
      <button onClick={onClose} className="text-sm font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1 px-2">
        <ChevronLeft className="size-4" /> Library
      </button>
      <div className="h-5 w-px bg-border mx-1" />
      <input
        value={title}
        onChange={(e) => onTitleChange(e.target.value)}
        aria-label="Document title"
        className="font-heading text-base font-bold bg-transparent border-0 focus:outline-none focus:ring-0 min-w-[160px] max-w-[280px]"
      />
      <div className="h-5 w-px bg-border mx-1" />

      <ToolBtn onClick={onUndo} disabled={!canUndo} label="Undo (⌘Z)"><Undo2 className="size-4" /></ToolBtn>
      <ToolBtn onClick={onRedo} disabled={!canRedo} label="Redo (⌘⇧Z)"><Redo2 className="size-4" /></ToolBtn>
      <ToolBtn onClick={onDuplicate} disabled={!hasSelection} label="Duplicate (⌘D)"><Copy className="size-4" /></ToolBtn>
      <ToolBtn onClick={onDelete} disabled={!hasSelection} label="Delete (Del)"><Trash2 className="size-4" /></ToolBtn>
      <div className="h-5 w-px bg-border mx-1" />

      <ToolBtn onClick={onAutoLayout} label="Auto layout"><Wand2 className="size-4" /></ToolBtn>
      <ToolBtn onClick={onToggleGrid} active={showGrid} label="Grid"><Grid3x3 className="size-4" /></ToolBtn>
      <div className="h-5 w-px bg-border mx-1" />

      <ToolBtn onClick={() => onZoom(Math.max(0.25, zoom - 0.1))} label="Zoom out (⌘-)"><ZoomOut className="size-4" /></ToolBtn>
      <button onClick={onFit} className="text-xs font-medium text-muted-foreground hover:text-foreground w-12 text-center" title="Fit width">
        {Math.round(zoom * 100)}%
      </button>
      <ToolBtn onClick={() => onZoom(Math.min(2, zoom + 0.1))} label="Zoom in (⌘=)"><ZoomIn className="size-4" /></ToolBtn>
      <ToolBtn onClick={onToggleFullscreen} label="Full screen">
        {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
      </ToolBtn>

      <div className="ml-auto flex items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground mr-2 hidden md:inline">
          {saving ? "Saving…" : lastSaved ? `Saved ${new Date(lastSaved).toLocaleTimeString()}` : "Unsaved"}
        </span>
        <ToolBtn onClick={onSave} label="Save version (⌘S)"><Save className="size-4" /></ToolBtn>
        <div className="h-5 w-px bg-border mx-1" />
        <ToolBtn onClick={onExportPng} label="Export PNG"><Palette className="size-4" /></ToolBtn>
        <ToolBtn onClick={onExportPdf} label="Export PDF"><FileDown className="size-4" /></ToolBtn>
        <ToolBtn onClick={onPrint} label="Print"><Printer className="size-4" /></ToolBtn>
        <ToolBtn onClick={onPresent} label="Present"><Presentation className="size-4" /></ToolBtn>
        <ToolBtn onClick={onShare} label="Share"><Share2 className="size-4" /></ToolBtn>
      </div>
    </div>
  );
}
