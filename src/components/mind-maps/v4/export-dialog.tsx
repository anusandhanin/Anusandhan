/**
 * Mind Maps V4 — Export dialog.
 *
 * Grid of supported formats with a single `onExport(format)` callback.
 * The route wires format-specific exporters (PNG/SVG via ReactFlow,
 * PDF via pdf-lib, PPTX via pptxgenjs, etc.).
 */

import * as Icons from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { EXPORT_FORMATS, type ExportFormat } from "@/lib/mind-maps/v4/export";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExport: (format: ExportFormat) => void;
  busyFormat?: ExportFormat | null;
}

export function ExportDialog({ open, onOpenChange, onExport, busyFormat }: ExportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[580px]">
        <DialogHeader>
          <DialogTitle>Export mind map</DialogTitle>
          <DialogDescription>
            Exports match what you see on the canvas — layout, colours, and annotations.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {EXPORT_FORMATS.map((fmt) => {
            const IconComp = (Icons as unknown as Record<string, React.FC<{ className?: string }>>)[fmt.icon] ?? Icons.FileDown;
            const busy = busyFormat === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onExport(fmt.id)}
                disabled={busyFormat !== null && busyFormat !== undefined}
                className="group flex h-[96px] flex-col items-start justify-between rounded-xl border border-border/60 bg-muted/30 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <IconComp className="size-4 text-foreground/70" />
                  {busy && <Icons.Loader2 className="size-3.5 animate-spin text-foreground/70" />}
                  {!busy && (
                    <span className="rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] font-mono uppercase text-muted-foreground">
                      .{fmt.extension}
                    </span>
                  )}
                </div>
                <div>
                  <div className="text-sm font-medium text-foreground">{fmt.label}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">{fmt.description}</div>
                </div>
              </button>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
