// Anusandhan PDF design system — reusable content components.
//
// These helpers wrap the low-level PdfDoc primitives into higher-order
// building blocks that every template can compose. They exist so that a
// FormulaBox, DefinitionBox, ExamTip, WarningBox, or SummaryBox looks
// identical across Notes, Revision Booklets, Mock Test Reports, Mind Maps,
// Flashcards, and any future export — without duplicating styling code.
//
// Every helper takes a `PdfDoc` as its first argument so it can hook into
// the shared cursor / page-break machinery. Nothing here talks to jsPDF
// directly outside of what PdfDoc already exposes.

import QRCode from "qrcode";
import type { PdfDoc } from "./doc";
import { PDF_COLORS, PDF_TYPE, type RGB } from "./theme";

// ---------- Semantic callouts ----------

export const DefinitionBox = (pdf: PdfDoc, term: string, meaning: string) =>
  pdf.callout(`Definition · ${term}`, meaning, "info");

export const FormulaBox = (pdf: PdfDoc, label: string, formula: string) =>
  pdf.callout(label || "Formula", formula, "note");

export const ExampleBox = (pdf: PdfDoc, title: string, body: string) =>
  pdf.callout(`Example · ${title}`, body, "success");

export const ExamTipBox = (pdf: PdfDoc, tip: string) =>
  pdf.callout("Raman's exam tip", tip, "info");

export const WarningBox = (pdf: PdfDoc, warning: string) =>
  pdf.callout("Common mistake", warning, "warn");

export const SummaryBox = (pdf: PdfDoc, body: string) =>
  pdf.callout("Key takeaway", body, "note");

// ---------- Structural titles ----------

export const ChapterTitle = (pdf: PdfDoc, eyebrow: string, title: string) => {
  pdf.eyebrow(eyebrow);
  pdf.heading(title, 1);
};

export const SectionTitle = (pdf: PdfDoc, text: string) => {
  pdf.heading(text, 2);
};

// ---------- Data blocks ----------

export const MetadataGrid = (
  pdf: PdfDoc,
  pairs: { key: string; value: string }[],
  cols: 2 | 3 = 2,
) => pdf.keyValueGrid(pairs, cols);

/** Horizontal progress bar with % readout. */
export function ProgressBar(
  pdf: PdfDoc,
  label: string,
  pct: number,
  tone: "brand" | "success" | "warn" | "danger" = "brand",
) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const barH = 3.4;
  const totalH = 9;
  pdf.ensureSpace(totalH + 2);
  const d = pdf.doc;
  const barY = pdf.y + 4.5;
  const rightVal = `${clamped}%`;
  const valW = d.getTextWidth(rightVal) + 2;

  d.setFont("helvetica", "bold");
  d.setFontSize(PDF_TYPE.micro);
  d.setTextColor(...PDF_COLORS.muted);
  d.text(label.toUpperCase(), pdf.bodyLeft, pdf.y + 3, { charSpace: 0.3 });
  d.setTextColor(...PDF_COLORS.ink);
  d.text(rightVal, pdf.bodyRight, pdf.y + 3, { align: "right" });

  const trackW = pdf.bodyWidth - valW - 2;
  d.setFillColor(...PDF_COLORS.hairline);
  d.roundedRect(pdf.bodyLeft, barY, trackW, barH, barH / 2, barH / 2, "F");
  const fillW = (trackW * clamped) / 100;
  const color: RGB =
    tone === "success" ? PDF_COLORS.success
    : tone === "warn" ? PDF_COLORS.warning
    : tone === "danger" ? PDF_COLORS.danger
    : PDF_COLORS.brand;
  if (fillW > 0.5) {
    d.setFillColor(...color);
    d.roundedRect(pdf.bodyLeft, barY, fillW, barH, barH / 2, barH / 2, "F");
  }
  pdf.y += totalH;
}

/** Revision summary panel — total cards / estimated time / teacher tip. */
export function RevisionSummary(
  pdf: PdfDoc,
  opts: { total?: number; estMinutes?: number; tip?: string; label?: string },
) {
  const bits = [
    opts.total != null ? `${opts.total} items` : null,
    opts.estMinutes != null ? `~${opts.estMinutes} min` : null,
  ].filter(Boolean) as string[];
  const body =
    (bits.length ? bits.join("  ·  ") + "\n" : "") + (opts.tip ?? "");
  pdf.callout(opts.label ?? "Revision plan", body, "note");
}

// ---------- Page-break management ----------

/** Run `render` in a checkpoint. If it overflows the current page, roll
 *  back to a fresh page before drawing so a related block (a formula +
 *  its explanation, a table + its caption) never splits awkwardly. */
export function keepTogether(pdf: PdfDoc, estHeight: number, render: () => void) {
  if (pdf.y + estHeight > pdf.bodyBottom) {
    pdf.doc.addPage();
    // @ts-expect-error page counter is public on PdfDoc
    pdf.page += 1;
    pdf.y = pdf.bodyTop;
    pdf.drawChrome();
  }
  render();
}

// ---------- QR code footer ----------

/** Generate a small QR image for a URL. Returns a data URL suitable for
 *  jsPDF `addImage`. Resolves to undefined on failure so callers can
 *  degrade gracefully. */
export async function generateQrDataUrl(url: string): Promise<string | undefined> {
  try {
    return await QRCode.toDataURL(url, {
      margin: 0,
      width: 256,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    });
  } catch {
    return undefined;
  }
}

/** Stamp a small QR + caption in the current page's footer strip. Call
 *  after all pages have been drawn and iterate with `pdf.doc.setPage()`. */
export function QRFooter(
  pdf: PdfDoc,
  dataUrl: string,
  caption = "Reopen in Anusandhan",
) {
  const d = pdf.doc;
  const size = 10;
  const x = pdf.bodyRight - size;
  const y = pdf.pageH - pdf.margin - size - 1;
  d.addImage(dataUrl, "PNG", x, y, size, size, undefined, "FAST");
  d.setFont("helvetica", "normal");
  d.setFontSize(6.5);
  d.setTextColor(...PDF_COLORS.faint);
  d.text(caption, x - 2, y + size - 1, { align: "right" });
}
