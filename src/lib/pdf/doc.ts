// Shared PDF document primitive. Wraps jsPDF with the Anusandhan design
// system: branded cover pages, running header/footer, cursor-based flow,
// and reusable content blocks (headings, paragraphs, callouts, key/value
// grids, checklists, tables, dividers). Every template composes these
// primitives so the styling stays consistent across every export.

import jsPDF from "jspdf";
import {
  PDF_BRAND,
  PDF_COLORS,
  PDF_LAYOUT,
  PDF_LINE,
  PDF_TYPE,
  type RGB,
} from "./theme";

export type PdfDocInit = {
  title: string;
  subtitle?: string;
  subject?: string;
  kind?: string;                  // "Notes" | "Quiz" | ...
  orientation?: "portrait" | "landscape";
  format?: "a4" | "letter";
  accent?: RGB;                   // per-document accent colour
  meta?: string[];                // small pill/labels for cover + header
  brand?: string;
};

export class PdfDoc {
  readonly doc: jsPDF;
  readonly init: Required<Pick<PdfDocInit, "orientation" | "format" | "brand" | "accent">> & PdfDocInit;
  readonly pageW: number;
  readonly pageH: number;
  readonly margin: number;
  readonly bodyLeft: number;
  readonly bodyRight: number;
  readonly bodyTop: number;
  readonly bodyBottom: number;
  readonly bodyWidth: number;
  y: number;
  page = 1;
  private dateStr: string;

  constructor(init: PdfDocInit) {
    const orientation = init.orientation ?? "portrait";
    const format = init.format ?? "a4";
    this.init = {
      ...init,
      orientation,
      format,
      brand: init.brand ?? PDF_BRAND.name,
      accent: init.accent ?? PDF_COLORS.brand,
    };
    this.doc = new jsPDF({ unit: "mm", format, orientation });
    this.pageW = this.doc.internal.pageSize.getWidth();
    this.pageH = this.doc.internal.pageSize.getHeight();
    this.margin = PDF_LAYOUT.margin;
    this.bodyLeft = this.margin;
    this.bodyRight = this.pageW - this.margin;
    this.bodyTop = this.margin + PDF_LAYOUT.header;
    this.bodyBottom = this.pageH - this.margin - PDF_LAYOUT.footer;
    this.bodyWidth = this.bodyRight - this.bodyLeft;
    this.y = this.bodyTop;
    this.dateStr = new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  // ---------- chrome ----------

  /** Full-bleed branded cover page. Advances to a fresh content page. */
  cover(opts?: { hero?: string; note?: string }) {
    const d = this.doc;
    const { accent } = this.init;

    // Deep gradient-like band
    d.setFillColor(...PDF_COLORS.brandDeep);
    d.rect(0, 0, this.pageW, this.pageH * 0.55, "F");
    d.setFillColor(...accent);
    d.rect(0, this.pageH * 0.55, this.pageW, this.pageH * 0.05, "F");

    // Logo mark
    d.setFillColor(255, 255, 255);
    d.roundedRect(this.margin, this.margin, 12, 12, 2.4, 2.4, "F");
    d.setTextColor(...PDF_COLORS.brandDeep);
    d.setFont("helvetica", "bold");
    d.setFontSize(11);
    d.text("A", this.margin + 6, this.margin + 8, { align: "center" });

    d.setTextColor(255, 255, 255);
    d.setFont("helvetica", "bold");
    d.setFontSize(11);
    d.text(this.init.brand, this.margin + 16, this.margin + 8);

    d.setFont("helvetica", "normal");
    d.setFontSize(9);
    d.setTextColor(220, 232, 255);
    d.text(PDF_BRAND.tagline, this.margin + 16, this.margin + 12.5);

    // Kind label
    if (this.init.kind) {
      d.setFont("helvetica", "bold");
      d.setFontSize(9);
      d.setTextColor(255, 255, 255);
      d.text(this.init.kind.toUpperCase(), this.margin, this.pageH * 0.34, {
        charSpace: 0.6,
      });
    }

    // Title
    d.setTextColor(255, 255, 255);
    d.setFont("helvetica", "bold");
    d.setFontSize(PDF_TYPE.coverTitle);
    const titleLines = d.splitTextToSize(this.init.title, this.bodyWidth) as string[];
    let ty = this.pageH * 0.42;
    for (const line of titleLines.slice(0, 3)) {
      d.text(line, this.margin, ty);
      ty += PDF_TYPE.coverTitle * 0.42;
    }

    if (this.init.subtitle) {
      d.setFont("helvetica", "normal");
      d.setFontSize(PDF_TYPE.coverSub);
      d.setTextColor(226, 236, 255);
      const subLines = d.splitTextToSize(this.init.subtitle, this.bodyWidth) as string[];
      for (const l of subLines.slice(0, 2)) {
        d.text(l, this.margin, ty + 2);
        ty += PDF_TYPE.coverSub * 0.5;
      }
    }

    // Meta pills
    if (this.init.meta?.length) {
      let px = this.margin;
      const py = this.pageH * 0.62;
      d.setFontSize(9);
      d.setFont("helvetica", "bold");
      for (const chip of this.init.meta) {
        const w = d.getTextWidth(chip) + 6;
        d.setFillColor(255, 255, 255);
        d.roundedRect(px, py - 4, w, 6.5, 1.6, 1.6, "F");
        d.setTextColor(...PDF_COLORS.brandDeep);
        d.text(chip, px + 3, py);
        px += w + 3;
      }
    }

    // Hero note
    if (opts?.hero || opts?.note) {
      d.setTextColor(...PDF_COLORS.body);
      d.setFont("helvetica", "normal");
      d.setFontSize(11);
      const y0 = this.pageH * 0.72;
      const hero = opts.hero ?? "";
      const heroLines = d.splitTextToSize(hero, this.bodyWidth) as string[];
      d.text(heroLines, this.margin, y0);
      if (opts.note) {
        d.setFontSize(9);
        d.setTextColor(...PDF_COLORS.muted);
        d.text(opts.note, this.margin, y0 + heroLines.length * 5 + 4);
      }
    }

    // Footer
    d.setDrawColor(...PDF_COLORS.hairline);
    d.setLineWidth(0.2);
    d.line(this.margin, this.pageH - this.margin - 6, this.pageW - this.margin, this.pageH - this.margin - 6);
    d.setFont("helvetica", "normal");
    d.setFontSize(8);
    d.setTextColor(...PDF_COLORS.muted);
    d.text(`Generated ${this.dateStr}`, this.margin, this.pageH - this.margin);
    d.text(`${this.init.brand} · Study material`, this.pageW - this.margin, this.pageH - this.margin, { align: "right" });

    // New content page with chrome
    this.addPage(/* skipChrome */ false);
  }

  /** Draw running header + footer on the current page. */
  drawChrome() {
    const d = this.doc;
    // Header logo pill
    d.setFillColor(...PDF_COLORS.brand);
    d.roundedRect(this.margin, this.margin - 2, 6, 6, 1.3, 1.3, "F");
    d.setTextColor(255, 255, 255);
    d.setFont("helvetica", "bold");
    d.setFontSize(6.5);
    d.text("A", this.margin + 3, this.margin + 2.2, { align: "center" });

    d.setFont("helvetica", "bold");
    d.setFontSize(9);
    d.setTextColor(...PDF_COLORS.brand);
    d.text(this.init.brand, this.margin + 8.5, this.margin + 2);

    d.setFont("helvetica", "normal");
    d.setFontSize(8.5);
    d.setTextColor(...PDF_COLORS.muted);
    const rightBits = [this.init.kind, this.init.subject, this.dateStr].filter(Boolean) as string[];
    d.text(rightBits.join("  ·  "), this.bodyRight, this.margin + 2, { align: "right" });

    d.setDrawColor(...PDF_COLORS.hairline);
    d.setLineWidth(0.2);
    d.line(this.margin, this.margin + 5, this.bodyRight, this.margin + 5);

    // Footer
    d.setDrawColor(...PDF_COLORS.hairline);
    d.line(this.margin, this.pageH - this.margin - 6, this.bodyRight, this.pageH - this.margin - 6);
    d.setFontSize(8);
    d.setTextColor(...PDF_COLORS.faint);
    d.text(this.init.title, this.margin, this.pageH - this.margin - 1);
    d.text(`Page ${this.page}`, this.pageW / 2, this.pageH - this.margin - 1, { align: "center" });
    d.text(`${this.init.brand}`, this.bodyRight, this.pageH - this.margin - 1, { align: "right" });
  }

  addPage(skipChrome = false) {
    if (this.page > 0 && (this.y !== this.bodyTop || skipChrome === false)) {
      // Only add a new page if we've already drawn something.
      if (this.y !== this.bodyTop || this.page === 1) {
        // First real page after cover is currently blank — reuse it.
        if (!(this.page === 1 && this.y === this.bodyTop && !skipChrome && this._chromeDrawn === false)) {
          this.doc.addPage();
          this.page += 1;
        }
      }
    }
    this.y = this.bodyTop;
    if (!skipChrome) {
      this.drawChrome();
      this._chromeDrawn = true;
    }
  }
  private _chromeDrawn = false;

  /** Reserve `h` mm of vertical space, page-break if needed. */
  ensureSpace(h: number) {
    if (this.y + h > this.bodyBottom) {
      this.doc.addPage();
      this.page += 1;
      this.y = this.bodyTop;
      this.drawChrome();
    }
  }

  // ---------- primitives ----------

  spacer(mm = 3) {
    this.y += mm;
  }

  divider(mm = 4) {
    this.ensureSpace(mm + 1);
    this.y += mm / 2;
    this.doc.setDrawColor(...PDF_COLORS.hairline);
    this.doc.setLineWidth(0.2);
    this.doc.line(this.bodyLeft, this.y, this.bodyRight, this.y);
    this.y += mm / 2;
  }

  heading(text: string, level: 1 | 2 | 3 = 2) {
    const sizes = { 1: PDF_TYPE.h1, 2: PDF_TYPE.h2, 3: PDF_TYPE.h3 } as const;
    const size = sizes[level];
    const lineH = size * 0.42 * PDF_LINE.heading;
    const lines = this.doc.splitTextToSize(text, this.bodyWidth) as string[];
    this.ensureSpace(lines.length * lineH + (level === 1 ? 4 : 2));
    if (level === 1) {
      // Coloured left accent
      this.doc.setFillColor(...this.init.accent);
      this.doc.rect(this.bodyLeft, this.y - 3, 1.4, lines.length * lineH + 1, "F");
    }
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(size);
    this.doc.setTextColor(...PDF_COLORS.ink);
    const x = level === 1 ? this.bodyLeft + 4 : this.bodyLeft;
    for (const l of lines) {
      this.doc.text(l, x, this.y + size * 0.35);
      this.y += lineH;
    }
    this.spacer(level === 1 ? 2 : 1.5);
  }

  eyebrow(text: string) {
    this.ensureSpace(5);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(PDF_TYPE.micro);
    this.doc.setTextColor(...this.init.accent);
    this.doc.text(text.toUpperCase(), this.bodyLeft, this.y, { charSpace: 0.4 });
    this.y += 4;
  }

  paragraph(text: string, opts?: { color?: RGB; size?: number; bold?: boolean }) {
    const size = opts?.size ?? PDF_TYPE.body;
    const lineH = size * 0.42 * PDF_LINE.body;
    const lines = this.doc.splitTextToSize(text, this.bodyWidth) as string[];
    this.doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
    this.doc.setFontSize(size);
    this.doc.setTextColor(...(opts?.color ?? PDF_COLORS.body));
    for (const l of lines) {
      this.ensureSpace(lineH);
      this.doc.text(l, this.bodyLeft, this.y + size * 0.3);
      this.y += lineH;
    }
    this.spacer(1.5);
  }

  /** Bulleted or numbered list. */
  list(items: string[], opts?: { numbered?: boolean }) {
    const size = PDF_TYPE.body;
    const lineH = size * 0.42 * PDF_LINE.body;
    items.forEach((item, i) => {
      const bullet = opts?.numbered ? `${i + 1}.` : "•";
      const lines = this.doc.splitTextToSize(item, this.bodyWidth - 8) as string[];
      this.ensureSpace(lines.length * lineH + 1);
      this.doc.setFont("helvetica", "bold");
      this.doc.setFontSize(size);
      this.doc.setTextColor(...this.init.accent);
      this.doc.text(bullet, this.bodyLeft + 1, this.y + size * 0.3);
      this.doc.setFont("helvetica", "normal");
      this.doc.setTextColor(...PDF_COLORS.body);
      for (const l of lines) {
        this.ensureSpace(lineH);
        this.doc.text(l, this.bodyLeft + 6, this.y + size * 0.3);
        this.y += lineH;
      }
    });
    this.spacer(1.5);
  }

  checklist(items: { label: string; done?: boolean; meta?: string }[]) {
    const size = PDF_TYPE.body;
    const lineH = size * 0.42 * PDF_LINE.body + 1;
    for (const it of items) {
      this.ensureSpace(lineH + 1);
      const boxY = this.y + 0.5;
      this.doc.setDrawColor(...(it.done ? PDF_COLORS.success : PDF_COLORS.faint));
      this.doc.setLineWidth(0.3);
      this.doc.roundedRect(this.bodyLeft, boxY, 3.6, 3.6, 0.6, 0.6, "S");
      if (it.done) {
        this.doc.setFillColor(...PDF_COLORS.success);
        this.doc.roundedRect(this.bodyLeft + 0.6, boxY + 0.6, 2.4, 2.4, 0.4, 0.4, "F");
      }
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(size);
      this.doc.setTextColor(...(it.done ? PDF_COLORS.muted : PDF_COLORS.body));
      const label = it.meta ? `${it.label}  ·  ${it.meta}` : it.label;
      const lines = this.doc.splitTextToSize(label, this.bodyWidth - 8) as string[];
      let ly = this.y + size * 0.3;
      for (const l of lines) {
        this.doc.text(l, this.bodyLeft + 6, ly);
        ly += lineH;
      }
      this.y = Math.max(this.y + lineH, ly - size * 0.3);
    }
    this.spacer(1.5);
  }

  /** Boxed callout (info | success | warn | danger | note). */
  callout(title: string, body: string, tone: "info" | "success" | "warn" | "danger" | "note" = "info") {
    const map: Record<string, { bar: RGB; bg: RGB; text: RGB }> = {
      info: { bar: PDF_COLORS.brand, bg: PDF_COLORS.brandSoft, text: PDF_COLORS.brandDeep },
      success: { bar: PDF_COLORS.success, bg: [236, 253, 245], text: [22, 101, 52] },
      warn: { bar: PDF_COLORS.warning, bg: [254, 249, 195], text: [113, 63, 18] },
      danger: { bar: PDF_COLORS.danger, bg: [254, 226, 226], text: [127, 29, 29] },
      note: { bar: PDF_COLORS.accent, bg: [245, 243, 255], text: [76, 29, 149] },
    };
    const s = map[tone];
    const bodyLines = this.doc.splitTextToSize(body, this.bodyWidth - 10) as string[];
    const boxH = 8 + bodyLines.length * 5;
    this.ensureSpace(boxH + 3);
    this.doc.setFillColor(...s.bg);
    this.doc.roundedRect(this.bodyLeft, this.y, this.bodyWidth, boxH, 2, 2, "F");
    this.doc.setFillColor(...s.bar);
    this.doc.rect(this.bodyLeft, this.y, 1.6, boxH, "F");
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(PDF_TYPE.small);
    this.doc.setTextColor(...s.text);
    this.doc.text(title.toUpperCase(), this.bodyLeft + 5, this.y + 5, { charSpace: 0.4 });
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(PDF_TYPE.body);
    this.doc.setTextColor(...PDF_COLORS.body);
    let by = this.y + 10;
    for (const l of bodyLines) {
      this.doc.text(l, this.bodyLeft + 5, by);
      by += 5;
    }
    this.y += boxH + 3;
  }

  /** Two-column key/value grid — great for cover meta and summaries. */
  keyValueGrid(pairs: { key: string; value: string }[], cols = 2) {
    const colW = this.bodyWidth / cols;
    const rowH = 12;
    for (let i = 0; i < pairs.length; i += cols) {
      this.ensureSpace(rowH + 1);
      for (let c = 0; c < cols; c++) {
        const p = pairs[i + c];
        if (!p) continue;
        const x = this.bodyLeft + c * colW;
        this.doc.setFillColor(...PDF_COLORS.surface);
        this.doc.roundedRect(x + 1, this.y, colW - 2, rowH - 1, 1.5, 1.5, "F");
        this.doc.setFont("helvetica", "normal");
        this.doc.setFontSize(PDF_TYPE.micro);
        this.doc.setTextColor(...PDF_COLORS.muted);
        this.doc.text(p.key.toUpperCase(), x + 4, this.y + 4, { charSpace: 0.3 });
        this.doc.setFont("helvetica", "bold");
        this.doc.setFontSize(PDF_TYPE.body);
        this.doc.setTextColor(...PDF_COLORS.ink);
        const val = this.doc.splitTextToSize(p.value, colW - 8)[0] as string;
        this.doc.text(val, x + 4, this.y + 9);
      }
      this.y += rowH;
    }
    this.spacer(2);
  }

  /** Simple horizontal stat row: label + value pairs across the page. */
  statRow(stats: { label: string; value: string; tone?: "brand" | "success" | "warn" | "danger" }[]) {
    const w = this.bodyWidth / stats.length;
    const h = 16;
    this.ensureSpace(h + 2);
    stats.forEach((s, i) => {
      const x = this.bodyLeft + i * w;
      this.doc.setFillColor(...PDF_COLORS.surface);
      this.doc.roundedRect(x + 1, this.y, w - 2, h, 2, 2, "F");
      const accent = s.tone === "success" ? PDF_COLORS.success
        : s.tone === "warn" ? PDF_COLORS.warning
        : s.tone === "danger" ? PDF_COLORS.danger
        : this.init.accent;
      this.doc.setFillColor(...accent);
      this.doc.rect(x + 1, this.y, w - 2, 1.2, "F");
      this.doc.setFont("helvetica", "bold");
      this.doc.setFontSize(14);
      this.doc.setTextColor(...PDF_COLORS.ink);
      this.doc.text(s.value, x + 4, this.y + 8);
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(PDF_TYPE.micro);
      this.doc.setTextColor(...PDF_COLORS.muted);
      this.doc.text(s.label.toUpperCase(), x + 4, this.y + 13, { charSpace: 0.3 });
    });
    this.y += h + 3;
  }

  /** Zebra-striped data table. */
  table(headers: string[], rows: string[][], colFrac?: number[]) {
    const cols = headers.length;
    const fr = colFrac && colFrac.length === cols ? colFrac : Array(cols).fill(1);
    const totalFr = fr.reduce((a, b) => a + b, 0);
    const widths = fr.map((f) => (f / totalFr) * this.bodyWidth);
    const rowPad = 2.2;
    const drawRow = (cells: string[], head: boolean, zebra: boolean) => {
      const wrapped = cells.map((c, i) =>
        this.doc.splitTextToSize(String(c ?? ""), widths[i] - 4) as string[],
      );
      const rowLines = Math.max(...wrapped.map((w) => w.length));
      const rowH = rowLines * 4.6 + rowPad * 2;
      this.ensureSpace(rowH);
      if (head) {
        this.doc.setFillColor(...PDF_COLORS.brandDeep);
        this.doc.rect(this.bodyLeft, this.y, this.bodyWidth, rowH, "F");
      } else if (zebra) {
        this.doc.setFillColor(...PDF_COLORS.surface);
        this.doc.rect(this.bodyLeft, this.y, this.bodyWidth, rowH, "F");
      }
      this.doc.setFont("helvetica", head ? "bold" : "normal");
      this.doc.setFontSize(head ? PDF_TYPE.small : PDF_TYPE.small);
      this.doc.setTextColor(...(head ? [255, 255, 255] as RGB : PDF_COLORS.body));
      let x = this.bodyLeft;
      wrapped.forEach((lines, i) => {
        let ty = this.y + rowPad + 3;
        for (const l of lines) {
          this.doc.text(l, x + 2, ty);
          ty += 4.6;
        }
        x += widths[i];
      });
      // Row separator
      this.doc.setDrawColor(...PDF_COLORS.hairline);
      this.doc.setLineWidth(0.15);
      this.doc.line(this.bodyLeft, this.y + rowH, this.bodyRight, this.y + rowH);
      this.y += rowH;
    };
    drawRow(headers, true, false);
    rows.forEach((r, i) => drawRow(r, false, i % 2 === 1));
    this.spacer(2);
  }

  /** Q&A card block, used by quiz/flashcard/mock templates. */
  qaCard(opts: {
    index: number | string;
    question: string;
    answer?: string;
    hint?: string;
    tag?: string;
    correct?: boolean | null;
    explanation?: string;
  }) {
    const {
      index, question, answer, hint, tag,
      correct = null, explanation,
    } = opts;
    // measure
    const qLines = this.doc.splitTextToSize(question, this.bodyWidth - 12) as string[];
    const aLines = answer ? this.doc.splitTextToSize(`Answer  ${answer}`, this.bodyWidth - 12) as string[] : [];
    const eLines = explanation ? this.doc.splitTextToSize(explanation, this.bodyWidth - 12) as string[] : [];
    const hLines = hint ? this.doc.splitTextToSize(`Hint  ${hint}`, this.bodyWidth - 12) as string[] : [];
    const h = 10 + qLines.length * 5
      + (aLines.length ? aLines.length * 5 + 2 : 0)
      + (hLines.length ? hLines.length * 4.5 + 1 : 0)
      + (eLines.length ? eLines.length * 4.5 + 3 : 0) + 4;
    this.ensureSpace(h + 3);
    // card
    this.doc.setFillColor(...PDF_COLORS.paper);
    this.doc.setDrawColor(...PDF_COLORS.hairline);
    this.doc.setLineWidth(0.25);
    this.doc.roundedRect(this.bodyLeft, this.y, this.bodyWidth, h, 2.2, 2.2, "FD");
    // index pill
    this.doc.setFillColor(...this.init.accent);
    this.doc.roundedRect(this.bodyLeft + 3, this.y + 3, 8, 5.5, 1.2, 1.2, "F");
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(PDF_TYPE.micro);
    this.doc.setTextColor(255, 255, 255);
    this.doc.text(String(index), this.bodyLeft + 7, this.y + 6.8, { align: "center" });
    // tag / correctness
    if (tag) {
      this.doc.setFont("helvetica", "bold");
      this.doc.setFontSize(PDF_TYPE.micro);
      this.doc.setTextColor(...PDF_COLORS.muted);
      this.doc.text(tag.toUpperCase(), this.bodyRight - 3, this.y + 6.5, { align: "right", charSpace: 0.3 });
    }
    if (correct !== null) {
      const c = correct ? PDF_COLORS.success : PDF_COLORS.danger;
      this.doc.setFillColor(...c);
      this.doc.circle(this.bodyRight - 4, this.y + 5.5, 1.4, "F");
    }
    // question
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(PDF_TYPE.body);
    this.doc.setTextColor(...PDF_COLORS.ink);
    let ty = this.y + 12;
    for (const l of qLines) {
      this.doc.text(l, this.bodyLeft + 6, ty);
      ty += 5;
    }
    if (aLines.length) {
      ty += 1;
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(PDF_TYPE.body);
      this.doc.setTextColor(...PDF_COLORS.body);
      for (const l of aLines) {
        this.doc.text(l, this.bodyLeft + 6, ty);
        ty += 5;
      }
    }
    if (hLines.length) {
      ty += 1;
      this.doc.setFont("helvetica", "italic");
      this.doc.setFontSize(PDF_TYPE.small);
      this.doc.setTextColor(...PDF_COLORS.muted);
      for (const l of hLines) {
        this.doc.text(l, this.bodyLeft + 6, ty);
        ty += 4.5;
      }
    }
    if (eLines.length) {
      ty += 2;
      this.doc.setDrawColor(...PDF_COLORS.hairline);
      this.doc.line(this.bodyLeft + 5, ty - 1, this.bodyRight - 5, ty - 1);
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(PDF_TYPE.small);
      this.doc.setTextColor(...PDF_COLORS.body);
      for (const l of eLines) {
        this.doc.text(l, this.bodyLeft + 6, ty + 1);
        ty += 4.5;
      }
    }
    this.y += h + 3;
  }

  // ---------- outputs ----------

  blob(): Blob {
    return this.doc.output("blob");
  }

  save(filename: string) {
    const safe = (filename || "document").replace(/[^\w\-]+/g, "_");
    this.doc.save(safe.endsWith(".pdf") ? safe : `${safe}.pdf`);
  }
}
