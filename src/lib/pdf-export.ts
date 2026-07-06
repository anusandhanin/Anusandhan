// Premium PDF export for Anusandhan study material.
//
// Renders the given markdown (with KaTeX, tables, code blocks, images, and
// headings) inside an off-screen container, snapshots each logical
// `[data-pdf-section]` block with html2canvas at 2x resolution, and stitches
// the captures into an A4 jsPDF document with branded header/footer, page
// numbers, and margins. Long equations scroll horizontally on screen but are
// fully visible in the PDF (the off-screen container has full width).

import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { MarkdownView } from "@/components/ai/markdown-view";

const A4_W_MM = 210;
const A4_H_MM = 297;
const MARGIN_MM = 15;
const HEADER_MM = 14;
const FOOTER_MM = 10;
const SECTION_GAP_MM = 4;

// Render width in CSS px for the off-screen container (matches a comfortable
// A4 reading width when later scaled into the PDF body).
const RENDER_WIDTH_PX = 800;

type Options = {
  title: string;
  subject?: string;
  markdown: string;
  brand?: string;
};

// Split markdown into "sections" that should not break across pages.
// We split on top-level headings (#, ##) — each chunk includes its heading.
function splitMarkdownIntoSections(md: string): string[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const sections: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (/^#{1,2}\s+/.test(line) && current.some((l) => l.trim() !== "")) {
      sections.push(current.join("\n").trim());
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.some((l) => l.trim() !== "")) sections.push(current.join("\n").trim());
  // Further split very long sections (>2000 chars) on blank lines so a
  // single chunk doesn't exceed one page.
  const final: string[] = [];
  for (const sec of sections) {
    if (sec.length <= 2500) {
      final.push(sec);
      continue;
    }
    const blocks = sec.split(/\n\n+/);
    let buf: string[] = [];
    let len = 0;
    for (const b of blocks) {
      if (len + b.length > 2000 && buf.length) {
        final.push(buf.join("\n\n"));
        buf = [b];
        len = b.length;
      } else {
        buf.push(b);
        len += b.length;
      }
    }
    if (buf.length) final.push(buf.join("\n\n"));
  }
  return final.length ? final : [md];
}

function makeOffscreen(): HTMLDivElement {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-10000px";
  host.style.top = "0";
  host.style.width = `${RENDER_WIDTH_PX}px`;
  host.style.background = "#ffffff";
  host.style.color = "#0f172a";
  host.style.fontFamily =
    "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
  host.style.padding = "0";
  host.style.zIndex = "-1";
  // Force a light color scheme for this subtree only — never touches <html>/<body>.
  host.style.colorScheme = "light";
  document.body.appendChild(host);
  return host;
}

// PDF-safe CSS variables applied ONLY to the offscreen host and to the cloned
// document inside html2canvas's onclone — never to the live document, so the
// user's theme (light/dark, CSS variables, html classes) is fully preserved.
const PDF_VARS: Record<string, string> = {
  "--background": "#ffffff",
  "--foreground": "#0f172a",
  "--card": "#ffffff",
  "--card-foreground": "#0f172a",
  "--popover": "#ffffff",
  "--popover-foreground": "#0f172a",
  "--primary": "#2563eb",
  "--primary-foreground": "#ffffff",
  "--brand": "#2563eb",
  "--brand-foreground": "#ffffff",
  "--brand-soft": "#eff6ff",
  "--secondary": "#f8fafc",
  "--secondary-foreground": "#0f172a",
  "--muted": "#f1f5f9",
  "--muted-foreground": "#64748b",
  "--accent": "#eef2ff",
  "--accent-foreground": "#3730a3",
  "--border": "#e2e8f0",
  "--input": "#e2e8f0",
  "--ring": "#2563eb",
  "--surface": "#ffffff",
};

function applyHostStyles(host: HTMLElement) {
  for (const [k, v] of Object.entries(PDF_VARS)) host.style.setProperty(k, v);
  host.style.backgroundColor = "#ffffff";
  host.style.color = "#0f172a";
  host.style.borderColor = "#e2e8f0";
  host.style.boxShadow = "none";
  host.style.textShadow = "none";

  const all = [host, ...Array.from(host.querySelectorAll<HTMLElement>("*"))];
  for (const el of all) {
    el.classList.remove("dark");
    el.style.color = "#0f172a";
    el.style.borderColor = "#e2e8f0";
    el.style.boxShadow = "none";
    el.style.textShadow = "none";
    if (el.tagName === "PRE") {
      el.style.backgroundColor = "#0f172a";
      el.style.color = "#f8fafc";
      el.style.borderRadius = "8px";
      el.style.padding = "12px";
      el.style.overflow = "visible";
      el.style.whiteSpace = "pre-wrap";
    } else if (el.tagName === "CODE") {
      el.style.backgroundColor = el.closest("pre") ? "transparent" : "#f1f5f9";
      el.style.color = el.closest("pre") ? "#f8fafc" : "#334155";
    } else if (el.tagName === "TH") {
      el.style.backgroundColor = "#f1f5f9";
      el.style.color = "#0f172a";
    } else if (el.tagName === "TD") {
      el.style.backgroundColor = "#ffffff";
    } else {
      const bg = getComputedStyle(el).backgroundColor;
      if (!bg || bg === "rgba(0, 0, 0, 0)" || bg === "transparent" || bg.includes("oklch")) {
        el.style.backgroundColor = "transparent";
      }
    }
  }
  for (const katex of host.querySelectorAll<HTMLElement>(".katex-display")) {
    katex.style.overflow = "visible";
    katex.style.whiteSpace = "normal";
  }
  for (const table of host.querySelectorAll<HTMLElement>("table")) {
    table.style.display = "table";
    table.style.width = "100%";
    table.style.borderCollapse = "collapse";
    table.style.overflow = "visible";
  }
}

function applyClonedDocStyles(clonedDoc: Document, clonedNode: HTMLElement) {
  // Mutations here affect ONLY the cloned document html2canvas builds in
  // memory. The live page is untouched, so the user's theme is preserved.
  for (const style of Array.from(clonedDoc.querySelectorAll<HTMLStyleElement>("style"))) {
    if (style.textContent?.includes("oklch(")) {
      style.textContent = style.textContent.replace(/oklch\([^)]*\)/g, "#ffffff");
    }
  }
  for (const [k, v] of Object.entries(PDF_VARS)) {
    clonedDoc.documentElement.style.setProperty(k, v);
    clonedDoc.body?.style.setProperty(k, v);
  }
  clonedDoc.documentElement.classList.remove("dark");
  clonedDoc.body?.classList.remove("dark");
  applyHostStyles(clonedNode);
}


async function waitForFonts() {
  // KaTeX glyphs use webfonts; ensure they're loaded before snapshotting.
  if (typeof document !== "undefined" && (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts) {
    try {
      await (document as Document & { fonts: { ready: Promise<unknown> } }).fonts.ready;
    } catch {
      /* ignore */
    }
  }
  // Small grace period for KaTeX layout + image loads.
  await new Promise((r) => setTimeout(r, 250));
}

export async function exportNotesToPDF(opts: Options): Promise<void> {
  const { blob, filename } = await buildNotesPDF(opts);
  saveBlob(blob, filename);
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function buildNotesPDF(opts: Options): Promise<{ blob: Blob; filename: string }> {
  const { title, subject, markdown, brand = "Anusandhan" } = opts;
  const sections = splitMarkdownIntoSections(markdown);

  const host = makeOffscreen();
  const root = createRoot(host);

  try {
    // Render every section into the off-screen host, each wrapped in a
    // `data-pdf-section` div so we can snapshot one at a time.
    root.render(
      createElement(
        "div",
        { style: { padding: "0 8px" } },
        sections.map((sec, i) =>
          createElement(
            "div",
            {
              key: i,
              "data-pdf-section": "true",
              style: { padding: "12px 4px", breakInside: "avoid" },
            },
            createElement(MarkdownView, { text: sec }),
          ),
        ),
      ),
    );
    await waitForFonts();
    applyHostStyles(host);

    const nodes = Array.from(
      host.querySelectorAll<HTMLDivElement>("[data-pdf-section]"),
    );

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const bodyTop = MARGIN_MM + HEADER_MM;
    const bodyBottom = A4_H_MM - MARGIN_MM - FOOTER_MM;
    const bodyHeight = bodyBottom - bodyTop;
    const bodyWidth = A4_W_MM - MARGIN_MM * 2;
    const dateStr = new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

    let currentY = bodyTop;
    let pageNum = 1;

    const drawChrome = (p: number) => {
      // Header
      pdf.setFillColor(37, 99, 235);
      pdf.roundedRect(MARGIN_MM, MARGIN_MM - 1, 8, 8, 2, 2, "F");
      pdf.setFillColor(124, 58, 237);
      pdf.circle(MARGIN_MM + 6.1, MARGIN_MM + 1.4, 2.2, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7);
      pdf.text("A", MARGIN_MM + 4, MARGIN_MM + 4.2, { align: "center" });
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.setTextColor(37, 99, 235);
      pdf.text(brand, MARGIN_MM + 11, MARGIN_MM + 4);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(100, 116, 139);
      const headerRight = subject ? `${subject} • ${dateStr}` : dateStr;
      pdf.text(headerRight, A4_W_MM - MARGIN_MM, MARGIN_MM + 4, { align: "right" });
      // Title line on first page only handled by caller below.
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.2);
      pdf.line(MARGIN_MM, MARGIN_MM + 8, A4_W_MM - MARGIN_MM, MARGIN_MM + 8);

      // Footer
      pdf.setFontSize(8);
      pdf.setTextColor(148, 163, 184);
      pdf.text(`Page ${p}`, A4_W_MM / 2, A4_H_MM - MARGIN_MM + 2, {
        align: "center",
      });
      pdf.text(
        `Generated by ${brand} AI`,
        MARGIN_MM,
        A4_H_MM - MARGIN_MM + 2,
      );
      pdf.text(dateStr, A4_W_MM - MARGIN_MM, A4_H_MM - MARGIN_MM + 2, {
        align: "right",
      });
    };

    drawChrome(pageNum);
    // Title block on first page
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.setTextColor(15, 23, 42);
    const titleLines = pdf.splitTextToSize(title, bodyWidth) as string[];
    pdf.text(titleLines, MARGIN_MM, currentY + 2);
    currentY += titleLines.length * 7 + 4;
    if (subject) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.setTextColor(100, 116, 139);
      pdf.text(subject, MARGIN_MM, currentY);
      currentY += 6;
    }
    currentY += 2;

    for (const node of nodes) {
      // Snapshot the section at 2x for crisp text.
      const canvas = await html2canvas(node, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        onclone: (doc, clonedNode) => applyClonedDocStyles(doc, clonedNode as HTMLElement),
        logging: false,
      });
      const imgWmm = bodyWidth;
      const imgHmm = (canvas.height * imgWmm) / canvas.width;

      const remaining = bodyBottom - currentY;
      if (imgHmm <= remaining) {
        const data = canvas.toDataURL("image/jpeg", 0.92);
        pdf.addImage(data, "JPEG", MARGIN_MM, currentY, imgWmm, imgHmm);
        currentY += imgHmm + SECTION_GAP_MM;
        continue;
      }

      // Section taller than remaining space. If it fits a full page, push to
      // next page and place whole. Otherwise slice it across pages.
      if (imgHmm <= bodyHeight) {
        pdf.addPage();
        pageNum += 1;
        drawChrome(pageNum);
        currentY = bodyTop;
        const data = canvas.toDataURL("image/jpeg", 0.92);
        pdf.addImage(data, "JPEG", MARGIN_MM, currentY, imgWmm, imgHmm);
        currentY += imgHmm + SECTION_GAP_MM;
        continue;
      }

      // Slice the large canvas vertically into page-sized chunks.
      const pxPerMm = canvas.width / imgWmm;
      const sliceHpx = Math.floor(bodyHeight * pxPerMm);
      // First slice may use remaining space on current page.
      let consumedPx = 0;
      // Decide if we start on current page or push to next.
      let firstSliceHpx = Math.max(0, Math.floor((bodyBottom - currentY) * pxPerMm));
      if (firstSliceHpx < pxPerMm * 30) {
        // Less than 30mm left: start on a fresh page.
        pdf.addPage();
        pageNum += 1;
        drawChrome(pageNum);
        currentY = bodyTop;
        firstSliceHpx = sliceHpx;
      }
      while (consumedPx < canvas.height) {
        const isFirst = consumedPx === 0 && currentY !== bodyTop;
        const targetHpx = isFirst ? firstSliceHpx : sliceHpx;
        const hpx = Math.min(targetHpx, canvas.height - consumedPx);
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = hpx;
        const ctx = slice.getContext("2d");
        if (!ctx) break;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(
          canvas,
          0, consumedPx, canvas.width, hpx,
          0, 0, canvas.width, hpx,
        );
        const hmm = hpx / pxPerMm;
        const data = slice.toDataURL("image/jpeg", 0.92);
        pdf.addImage(data, "JPEG", MARGIN_MM, currentY, imgWmm, hmm);
        consumedPx += hpx;
        currentY += hmm;
        if (consumedPx < canvas.height) {
          pdf.addPage();
          pageNum += 1;
          drawChrome(pageNum);
          currentY = bodyTop;
        } else {
          currentY += SECTION_GAP_MM;
        }
      }
    }

    const filename = `${title.replace(/[^\w\-]+/g, "_") || "Anusandhan-notes"}.pdf`;
    const blob = pdf.output("blob");
    return { blob, filename };
  } finally {
    try { root.unmount(); } catch { /* ignore */ }
    host.remove();
  }
}
