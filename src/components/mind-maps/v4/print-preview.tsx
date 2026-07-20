/**
 * Mind Maps V4 — Smart print preview.
 *
 * Renders the plan produced by `planPrint()` as A3 pages with large
 * typography, generous spacing, and an optional legend / QR code. The
 * route triggers `window.print()` when the user confirms.
 */

import { Printer, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { PrintPlan } from "@/lib/mind-maps/v4/print";
import type { OutlineNode } from "@/lib/mind-maps/v4/export";

interface PrintPreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: PrintPlan | null;
  mapTitle: string;
}

export function PrintPreview({ open, onOpenChange, plan, mapTitle }: PrintPreviewProps) {
  if (!plan) return null;

  const doPrint = () => window.print();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[860px] p-0">
        <DialogHeader className="border-b border-border/60 px-5 py-3">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-base">
              Print preview — {plan.pages.length} page{plan.pages.length === 1 ? "" : "s"}
            </DialogTitle>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={doPrint} className="gap-1.5">
                <Printer className="size-3.5" /> Print
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                className="size-8 p-0"
                aria-label="Close"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="max-h-[70vh] space-y-6 overflow-y-auto bg-neutral-100 p-6" id="mm-print-root">
          {plan.pages.map((page) => (
            <PrintPageCard
              key={page.index}
              title={page.title}
              subtitle={mapTitle}
              branch={page.branch}
              index={page.index + 1}
              total={plan.pages.length}
              qr={plan.qrCodeUrl}
              legend={plan.legend}
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PrintPageCard({
  title,
  subtitle,
  branch,
  index,
  total,
  qr,
  legend,
}: {
  title: string;
  subtitle: string;
  branch: OutlineNode;
  index: number;
  total: number;
  qr: string;
  legend: string[];
}) {
  return (
    <article className="aspect-[1.414/1] w-full overflow-hidden rounded-md border border-border/50 bg-white p-8 text-neutral-900 shadow-sm print:aspect-auto print:h-[420mm] print:w-[297mm] print:rounded-none print:shadow-none">
      <header className="mb-6 flex items-start justify-between">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-neutral-500">{subtitle}</div>
          <h2 className="mt-1 text-3xl font-semibold">{title}</h2>
        </div>
        <img src={qr} alt="Scan to open the live mind map" className="size-20" />
      </header>
      <OutlineTree node={branch} depth={0} />
      {legend.length > 0 && (
        <footer className="mt-8 border-t border-neutral-200 pt-4 text-xs text-neutral-500">
          <div className="flex flex-wrap gap-4">
            {legend.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </div>
        </footer>
      )}
      <div className="mt-3 text-right text-[11px] text-neutral-400">
        Page {index} of {total}
      </div>
    </article>
  );
}

function OutlineTree({ node, depth }: { node: OutlineNode; depth: number }) {
  const size =
    depth === 0
      ? "text-2xl font-semibold"
      : depth === 1
        ? "text-lg font-medium"
        : depth === 2
          ? "text-base"
          : "text-sm";
  return (
    <div style={{ marginLeft: depth === 0 ? 0 : 20 }}>
      <div className={`${size} leading-snug`}>
        <span>{node.label}</span>
        {node.tag && (
          <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-xs font-medium text-neutral-500">
            {node.tag}
          </span>
        )}
      </div>
      {node.note && <div className="mt-1 text-sm italic text-neutral-500">{node.note}</div>}
      {node.children.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {node.children.map((c) => (
            <li key={c.id}>
              <OutlineTree node={c} depth={depth + 1} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
