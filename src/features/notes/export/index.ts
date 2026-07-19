/**
 * Export registry — declarative descriptors so a single UI can render
 * every option. The real serializers live behind the boundary and are
 * loaded on first export intent.
 */

export type ExportFormat =
  | "pdf" | "markdown" | "docx" | "html"
  | "print" | "presentation" | "notion" | "obsidian" | "txt";

export interface ExportOption {
  id: ExportFormat;
  label: string;
  extension: string;
  mimeType: string;
  supportsInkSaver?: boolean;
  supportsDarkMode?: boolean;
  supportsHighDpi?: boolean;
}

export const EXPORTS: Record<ExportFormat, ExportOption> = {
  pdf:          { id: "pdf",          label: "PDF",           extension: "pdf",  mimeType: "application/pdf", supportsInkSaver: true, supportsDarkMode: true, supportsHighDpi: true },
  markdown:     { id: "markdown",     label: "Markdown",      extension: "md",   mimeType: "text/markdown" },
  docx:         { id: "docx",         label: "Word (DOCX)",   extension: "docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  html:         { id: "html",         label: "HTML",          extension: "html", mimeType: "text/html" },
  print:        { id: "print",        label: "Print",         extension: "pdf",  mimeType: "application/pdf", supportsInkSaver: true },
  presentation: { id: "presentation", label: "Presentation",  extension: "pdf",  mimeType: "application/pdf", supportsDarkMode: true },
  notion:       { id: "notion",       label: "Notion",        extension: "md",   mimeType: "text/markdown" },
  obsidian:     { id: "obsidian",     label: "Obsidian",      extension: "md",   mimeType: "text/markdown" },
  txt:          { id: "txt",          label: "Plain text",    extension: "txt",  mimeType: "text/plain" },
};

export function listExports(): ExportOption[] {
  return Object.values(EXPORTS);
}
