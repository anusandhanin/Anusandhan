/**
 * StudioEditor — three-panel visual workspace for infographics.
 * Left: layers/assets/shapes/sections/history. Center: canvas.
 * Right: inspector + Raman AI panel. Autosaves to localStorage.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { InfographicBlock } from "@/lib/pdf";
import { TopToolbar } from "./TopToolbar";
import { LeftSidebar } from "./LeftSidebar";
import { RamanPanel, type Scope } from "./RamanPanel";
import { BlockView } from "./BlockView";
import { GRID_COLS, THEMES, uid, type Block, type Infographic, type Version } from "./shared";
import { applyLayout, applyPalette, applyTheme, snapToGrid } from "./theme-engine";
import { useAutosave, useHistory, useHotkeys, pushVersion } from "./hooks";
import { runAiAction, type AiActionId } from "./ai/actions";

export function StudioEditor({
  infographic, onClose, onChange, onDownloadInc,
}: {
  infographic: Infographic;
  onClose: () => void;
  onChange: (patch: Partial<Infographic>) => void;
  onDownloadInc: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [paletteId, setPaletteId] = useState<string>("ocean");
  const canvasRef = useRef<HTMLDivElement>(null);

  const theme = useMemo(() => THEMES.find((t) => t.id === infographic.theme) ?? THEMES[0], [infographic.theme]);
  const blocks = infographic.blocks;

  const history = useHistory<Block[]>(blocks);
  const setBlocks = useCallback((next: Block[]) => {
    onChange({ blocks: next.map(snapToGrid) });
    history.push(next);
  }, [history, onChange]);

  const { saving, lastSaved } = useAutosave(infographic);

  const selectedBlocks = useMemo(
    () => blocks.filter((b) => selectedIds.has(b.id)),
    [blocks, selectedIds],
  );

  const selectBlock = useCallback((id: string, multi: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(multi ? prev : []);
      if (prev.has(id) && multi) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const patchSelected = useCallback((patch: Partial<Block>) => {
    if (selectedIds.size === 0) return;
    setBlocks(blocks.map((b) => selectedIds.has(b.id) ? { ...b, ...patch } : b));
  }, [blocks, selectedIds, setBlocks]);

  const updateBlock = useCallback((id: string, patch: Partial<Block>) => {
    setBlocks(blocks.map((b) => b.id === id ? { ...b, ...patch } : b));
  }, [blocks, setBlocks]);

  const deleteBlock = useCallback((id: string) => {
    setBlocks(blocks.filter((b) => b.id !== id));
    setSelectedIds((s) => { const n = new Set(s); n.delete(id); return n; });
  }, [blocks, setBlocks]);

  const deleteSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    setBlocks(blocks.filter((b) => !selectedIds.has(b.id)));
    setSelectedIds(new Set());
  }, [blocks, selectedIds, setBlocks]);

  const duplicateSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    const dups = blocks.filter((b) => selectedIds.has(b.id))
      .map((b) => ({ ...b, id: uid(), row: b.row + b.h }));
    setBlocks([...blocks, ...dups]);
  }, [blocks, selectedIds, setBlocks]);

  const undo = useCallback(() => { const v = history.undo(); if (v) onChange({ blocks: v }); }, [history, onChange]);
  const redo = useCallback(() => { const v = history.redo(); if (v) onChange({ blocks: v }); }, [history, onChange]);

  const onThemeChange = useCallback((themeId: string) => {
    onChange({ theme: themeId });
    setBlocks(applyTheme(blocks, themeId));
    toast.success("Theme applied");
  }, [blocks, onChange, setBlocks]);

  const onPaletteChange = useCallback((id: string) => {
    setPaletteId(id);
    setBlocks(applyPalette(blocks, id));
    toast.success("Palette applied");
  }, [blocks, setBlocks]);

  const runAction = useCallback((id: AiActionId, scope: Scope) => {
    const scopeIds = scope === "selection" ? selectedIds : null;
    const next = runAiAction(id, blocks, scopeIds);
    setBlocks(next);
    toast.success(`Raman: ${id}`);
  }, [blocks, selectedIds, setBlocks]);

  const addAsset = useCallback((_id: string, label: string) => {
    const nextRow = blocks.reduce((m, x) => Math.max(m, x.row + x.h), 0);
    const b: Block = { id: uid(), kind: "icon", content: label, color: theme.primary, bg: theme.bg, col: 0, row: nextRow, w: 2, h: 2 };
    setBlocks([...blocks, b]);
  }, [blocks, setBlocks, theme]);

  const addShape = useCallback((shapeId: string) => {
    const nextRow = blocks.reduce((m, x) => Math.max(m, x.row + x.h), 0);
    const b: Block = { id: uid(), kind: "shape", shape: shapeId, content: "", color: theme.accent, bg: theme.bg, col: 0, row: nextRow, w: 3, h: 3 };
    setBlocks([...blocks, b]);
  }, [blocks, setBlocks, theme]);

  const applySmartSection = useCallback((sectionId: string) => {
    const kindMap: Record<string, Block["kind"]> = {
      card: "callout", timeline: "step", callout: "callout", process: "step",
      comparison: "text", definition: "definition", example: "example",
      tip: "tip", warning: "warning", formula: "formula", "key-point": "callout",
    };
    const kind = kindMap[sectionId] ?? "callout";
    if (selectedIds.size > 0) {
      setBlocks(blocks.map((b) => selectedIds.has(b.id) ? { ...b, kind } : b));
      toast.success(`Transformed → ${sectionId}`);
    } else {
      const nextRow = blocks.reduce((m, x) => Math.max(m, x.row + x.h), 0);
      const label = sectionId.replace(/-/g, " ");
      const b: Block = { id: uid(), kind, content: `${label}\n\nAdd your content here.`, color: theme.accent, bg: theme.bg, col: 0, row: nextRow, w: 12, h: 3 };
      setBlocks([...blocks, b]);
      toast.success(`Added ${label}`);
    }
  }, [blocks, selectedIds, setBlocks, theme]);

  const autoLayout = useCallback(() => {
    setBlocks(applyLayout(blocks, "balanced"));
    toast.success("Auto-arranged");
  }, [blocks, setBlocks]);

  const restoreVersion = useCallback((v: Version) => {
    setBlocks(v.snapshot);
    toast.success(`Restored ${new Date(v.ts).toLocaleTimeString()}`);
  }, [setBlocks]);

  const saveVersion = useCallback(() => {
    const next = pushVersion(infographic, `v${(infographic.versions?.length ?? 0) + 1}`);
    onChange({ versions: next.versions });
    toast.success("Version saved");
  }, [infographic, onChange]);

  const exportPdf = useCallback(async () => {
    const templateLabel = infographic.template;
    const { buildInfographicPDF } = await import("@/lib/pdf");
    const pdf = buildInfographicPDF({
      title: infographic.title,
      template: templateLabel,
      orientation: infographic.orientation,
      blocks: blocks.map((b): InfographicBlock => {
        const k = (b.kind === "heading" || b.kind === "subheading") ? b.kind
          : (b.kind === "callout" || b.kind === "warning" || b.kind === "tip") ? "note"
          : "text";
        return { kind: k, content: b.content };
      }),
    });
    pdf.save(infographic.title);
    onDownloadInc();
    toast.success("PDF exported");
  }, [blocks, infographic, onDownloadInc]);

  const exportPng = useCallback(() => {
    toast.info("PNG export coming soon — try PDF for now.");
  }, []);

  const share = useCallback(() => {
    navigator.clipboard.writeText(`${location.origin}/share/infographic/${infographic.id}`);
    toast.success("Share link copied");
  }, [infographic.id]);

  useHotkeys(useMemo(() => ({
    "mod+z": undo,
    "mod+shift+z": redo,
    "mod+y": redo,
    "mod+d": duplicateSelected,
    "delete": deleteSelected,
    "backspace": deleteSelected,
    "mod+s": (e) => { e.preventDefault(); saveVersion(); },
    "mod+=": () => setZoom((z) => Math.min(2, z + 0.1)),
    "mod+-": () => setZoom((z) => Math.max(0.25, z - 0.1)),
    "mod+0": () => setZoom(1),
    "escape": () => setSelectedIds(new Set()),
  }), [undo, redo, duplicateSelected, deleteSelected, saveVersion]));

  const pageW = infographic.orientation === "portrait" ? 794 : 1123;
  const pageH = infographic.orientation === "portrait" ? 1123 : 794;

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 bg-background flex flex-col" : "flex flex-col h-[calc(100vh-3rem)] -mx-4"}>
      <TopToolbar
        title={infographic.title}
        onTitleChange={(v) => onChange({ title: v })}
        onClose={onClose}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onUndo={undo}
        onRedo={redo}
        zoom={zoom}
        onZoom={setZoom}
        onFit={() => setZoom(1)}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((g) => !g)}
        fullscreen={fullscreen}
        onToggleFullscreen={() => setFullscreen((f) => !f)}
        onDuplicate={duplicateSelected}
        onDelete={deleteSelected}
        onSave={saveVersion}
        saving={saving}
        lastSaved={lastSaved}
        onAutoLayout={autoLayout}
        onExportPdf={exportPdf}
        onExportPng={exportPng}
        onPrint={() => window.print()}
        onPresent={() => toast.info("Presentation mode coming soon")}
        onShare={share}
        hasSelection={selectedIds.size > 0}
      />

      <div className="flex-1 grid grid-cols-[280px_1fr_340px] min-h-0 max-lg:grid-cols-1">
        <div className="max-lg:hidden">
          <LeftSidebar
            infographic={infographic}
            selectedIds={selectedIds}
            onSelect={selectBlock}
            onAddAsset={addAsset}
            onAddShape={addShape}
            onApplySmartSection={applySmartSection}
            onUpdateBlock={updateBlock}
            onDeleteBlock={deleteBlock}
            onDocMeta={(p) => onChange(p)}
            onRestoreVersion={restoreVersion}
          />
        </div>

        <div className="overflow-auto bg-muted/30 p-6" onClick={() => setSelectedIds(new Set())}>
          <div className="mx-auto" style={{ width: pageW * zoom, maxWidth: "100%" }}>
            <div
              ref={canvasRef}
              onClick={(e) => e.stopPropagation()}
              className="relative rounded-2xl shadow-soft border border-border overflow-hidden mx-auto"
              style={{
                background: theme.bg,
                width: pageW,
                minHeight: pageH,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
                backgroundImage: showGrid
                  ? `linear-gradient(to right, rgba(0,0,0,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.04) 1px, transparent 1px)`
                  : undefined,
                backgroundSize: showGrid ? `${100 / GRID_COLS}% 40px` : undefined,
              }}
            >
              <div className="grid gap-2 p-4" style={{ gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`, gridAutoRows: "40px" }}>
                {blocks.map((b) => (
                  <BlockView
                    key={b.id}
                    block={b}
                    theme={theme}
                    selected={selectedIds.has(b.id) && selectedIds.size === 1}
                    multiSelected={selectedIds.has(b.id) && selectedIds.size > 1}
                    onSelect={(e) => { e.stopPropagation(); selectBlock(b.id, e.shiftKey || e.metaKey || e.ctrlKey); }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="max-lg:hidden">
          <RamanPanel
            selectedBlocks={selectedBlocks}
            onPatchSelected={patchSelected}
            onDuplicate={duplicateSelected}
            onDelete={deleteSelected}
            themeId={infographic.theme}
            onThemeChange={onThemeChange}
            paletteId={paletteId}
            onPaletteChange={onPaletteChange}
            onRunAction={runAction}
          />
        </div>
      </div>
    </div>
  );
}
