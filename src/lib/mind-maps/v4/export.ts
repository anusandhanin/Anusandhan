/**
 * Mind Maps V4 — Export format registry.
 *
 * The exporters themselves live in the route (they need access to the
 * live canvas / ReactFlow / html2canvas instance). This module owns the
 * catalog, MIME types, and shared serialisation for the text-based
 * formats (Markdown outline, interactive HTML shell).
 */

export type ExportFormat =
  | "png"
  | "svg"
  | "pdf"
  | "markdown"
  | "html"
  | "pptx"
  | "a3-print";

export interface ExportFormatMeta {
  id: ExportFormat;
  label: string;
  description: string;
  extension: string;
  mime: string;
  icon: string;
  /** Whether this format needs the live canvas (vs. just JSON). */
  needsCanvas: boolean;
}

export const EXPORT_FORMATS: ExportFormatMeta[] = [
  { id: "png", label: "PNG image", description: "High-resolution raster snapshot", extension: "png", mime: "image/png", icon: "Image", needsCanvas: true },
  { id: "svg", label: "SVG vector", description: "Editable vector export", extension: "svg", mime: "image/svg+xml", icon: "Shapes", needsCanvas: true },
  { id: "pdf", label: "PDF", description: "Portable, print-safe document", extension: "pdf", mime: "application/pdf", icon: "FileText", needsCanvas: true },
  { id: "markdown", label: "Markdown outline", description: "Nested outline for notes apps", extension: "md", mime: "text/markdown", icon: "AlignLeft", needsCanvas: false },
  { id: "html", label: "Interactive HTML", description: "Self-contained interactive page", extension: "html", mime: "text/html", icon: "Code2", needsCanvas: false },
  { id: "pptx", label: "PowerPoint", description: "One branch per slide", extension: "pptx", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", icon: "Presentation", needsCanvas: false },
  { id: "a3-print", label: "Print-ready A3", description: "Paginated A3 layout for classroom printing", extension: "pdf", mime: "application/pdf", icon: "Printer", needsCanvas: true },
];

export interface OutlineNode {
  id: string;
  label: string;
  children: OutlineNode[];
  tag?: string | null;
  note?: string;
}

/** Convert a tree to a nested Markdown outline. */
export function toMarkdown(root: OutlineNode): string {
  const lines: string[] = [];
  const walk = (node: OutlineNode, depth: number) => {
    const indent = "  ".repeat(Math.max(0, depth - 1));
    const bullet = depth === 0 ? "# " : `${indent}- `;
    const tag = node.tag ? ` \`${node.tag}\`` : "";
    lines.push(`${bullet}${node.label}${tag}`);
    if (node.note) lines.push(`${indent}  > ${node.note}`);
    node.children.forEach((c) => walk(c, depth + 1));
  };
  walk(root, 0);
  return lines.join("\n") + "\n";
}

/** Minimal interactive HTML shell — collapsible tree, offline-safe. */
export function toInteractiveHtml(root: OutlineNode, title: string): string {
  const style = `
    :root { color-scheme: light; }
    body { font: 15px/1.55 -apple-system, system-ui, "Segoe UI", sans-serif;
      background: #fbfaf6; color: #1c1917; margin: 0; padding: 32px; max-width: 880px; }
    h1 { font-size: 28px; margin: 0 0 24px; }
    details { margin: 4px 0; padding: 4px 0 4px 8px; border-left: 2px solid #e7e5e0; }
    details > summary { cursor: pointer; list-style: none; padding: 4px 8px; border-radius: 8px; }
    details > summary::-webkit-details-marker { display: none; }
    details > summary:hover { background: #f4f2ec; }
    code { background: #f4f2ec; padding: 2px 6px; border-radius: 6px; font-size: 12px; }
    .note { color: #57534e; font-style: italic; margin: 4px 0 8px 16px; }
  `;
  const render = (n: OutlineNode): string => {
    const tag = n.tag ? ` <code>${escapeHtml(n.tag)}</code>` : "";
    const note = n.note ? `<div class="note">${escapeHtml(n.note)}</div>` : "";
    if (n.children.length === 0) {
      return `<div style="padding:4px 8px">${escapeHtml(n.label)}${tag}${note}</div>`;
    }
    const kids = n.children.map(render).join("");
    return `<details open><summary>${escapeHtml(n.label)}${tag}</summary>${note}${kids}</details>`;
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${escapeHtml(title)}</title><style>${style}</style></head>
<body><h1>${escapeHtml(title)}</h1>${render(root)}</body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;",
  );
}

export function download(filename: string, content: Blob | string, mime?: string) {
  const blob = typeof content === "string" ? new Blob([content], { type: mime ?? "text/plain" }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
