/**
 * Mind Maps V4 — Smart print layout.
 *
 * Splits a mind-map outline into printable pages using a simple
 * capacity model. The route renders each `PrintPage` with large
 * typography, generous spacing, and an optional legend.
 */

import type { OutlineNode } from "./export";

export interface PrintPage {
  index: number;
  title: string;
  branch: OutlineNode;
  itemCount: number;
}

export interface PrintPlan {
  pages: PrintPage[];
  totalItems: number;
  qrCodeUrl: string;
  legend: string[];
}

const NODES_PER_PAGE = 40;

function countNodes(node: OutlineNode): number {
  return 1 + node.children.reduce((sum, c) => sum + countNodes(c), 0);
}

/** Break a large branch into sub-pages if needed. */
function splitBranch(branch: OutlineNode): OutlineNode[] {
  if (countNodes(branch) <= NODES_PER_PAGE) return [branch];
  // Split by child; each child becomes its own page under a fresh root
  return branch.children.map((child) => ({
    id: `${branch.id}::${child.id}`,
    label: `${branch.label} — ${child.label}`,
    children: [child],
    tag: branch.tag,
  }));
}

export function planPrint(
  root: OutlineNode,
  liveUrl: string,
  opts: { includeLegend?: boolean } = {},
): PrintPlan {
  const pages: PrintPage[] = [];
  let idx = 0;

  // Page 1: title + first-level overview
  pages.push({
    index: idx++,
    title: root.label,
    branch: {
      id: root.id,
      label: root.label,
      children: root.children.map((c) => ({ ...c, children: [] })),
    },
    itemCount: root.children.length + 1,
  });

  root.children.forEach((branch) => {
    splitBranch(branch).forEach((sub) => {
      pages.push({
        index: idx++,
        title: sub.label,
        branch: sub,
        itemCount: countNodes(sub),
      });
    });
  });

  return {
    pages,
    totalItems: countNodes(root),
    qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(liveUrl)}`,
    legend: opts.includeLegend
      ? [
          "◆ Formula",
          "☆ Mnemonic",
          "! Common mistake",
          "★ Frequently tested",
          "✓ Revised",
        ]
      : [],
  };
}
