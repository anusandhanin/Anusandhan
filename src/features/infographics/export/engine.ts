/**
 * Export Engine — unified surface for every export/print target.
 *
 * The engine is format-agnostic: each format registers a handler.
 * Concrete implementations (jspdf, html-to-image, pptxgenjs, etc.) live
 * in sibling files and register themselves lazily to avoid pulling large
 * deps into the base bundle.
 */

import type { InfographicArtifact } from "../learning/artifact";

export type ExportFormat =
  | "pdf"
  | "png"
  | "svg"
  | "jpeg"
  | "pptx"
  | "markdown"
  | "html"
  | "notion"
  | "canvas-json"
  | "project"
  | "zip"
  | "print-ready-pdf";

export type PdfProfile = "standard" | "high-dpi" | "low-ink" | "dark-mode" | "print-ready";

export interface PrintOptions {
  paper: "A4" | "A3" | "letter";
  orientation: "portrait" | "landscape";
  margin: { top: number; right: number; bottom: number; left: number };
  header?: string;
  footer?: string;
  pageNumbers?: boolean;
  scale?: number;
  inkSaving?: boolean;
  cropMarks?: boolean;
  profile?: PdfProfile;
}

export interface ExportRequest {
  artifact: InfographicArtifact;
  /** Serialized editor document (blocks). Type kept opaque here. */
  document: unknown;
  format: ExportFormat;
  print?: PrintOptions;
  filename?: string;
}

export interface ExportResult {
  format: ExportFormat;
  filename: string;
  mime: string;
  /** Either a Blob for browser download or a URL for hosted artifacts. */
  blob?: Blob;
  url?: string;
  bytes?: number;
}

export type ExportHandler = (req: ExportRequest) => Promise<ExportResult>;

const handlers = new Map<ExportFormat, ExportHandler>();

export function registerExportHandler(format: ExportFormat, handler: ExportHandler): void {
  handlers.set(format, handler);
}

export function hasExportHandler(format: ExportFormat): boolean {
  return handlers.has(format);
}

export async function runExport(req: ExportRequest): Promise<ExportResult> {
  const h = handlers.get(req.format);
  if (!h) throw new Error(`No handler registered for export format "${req.format}"`);
  return h(req);
}

/** Default filename builder — safe, extensionless. */
export function suggestFilename(a: InfographicArtifact, format: ExportFormat): string {
  const safe = a.title.trim().replace(/[^a-z0-9-_ ]+/gi, "").replace(/\s+/g, "-").slice(0, 60) || "infographic";
  const ext: Record<ExportFormat, string> = {
    pdf: "pdf", png: "png", svg: "svg", jpeg: "jpg", pptx: "pptx",
    markdown: "md", html: "html", notion: "md", "canvas-json": "json",
    project: "anusandhan-infographic.json", zip: "zip", "print-ready-pdf": "print.pdf",
  };
  return `${safe}.${ext[format]}`;
}
