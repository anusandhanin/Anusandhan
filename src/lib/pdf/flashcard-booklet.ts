// Premium Flashcard Booklet PDF — Anusandhan design language.
//
// A print-first, fold-to-quiz revision booklet. Two aligned columns
// (Question | Answer), numbered gold badges, soft charcoal/gold/gray
// palette, dashed fold guide, QR return-to-deck link, and a revision
// summary. Designed to be reused as the standard flashcard export.

import jsPDF from "jspdf";
import QRCode from "qrcode";

// ---------- design tokens ----------

const CHARCOAL: [number, number, number] = [28, 28, 30];
const INK: [number, number, number] = [46, 46, 50];
const BODY: [number, number, number] = [70, 70, 75];
const MUTED: [number, number, number] = [130, 130, 138];
const HAIRLINE: [number, number, number] = [222, 220, 214];
const GOLD: [number, number, number] = [176, 141, 60];
const GOLD_SOFT: [number, number, number] = [244, 236, 216];
const SURFACE: [number, number, number] = [252, 250, 245];

const PAGE_W = 210; // A4 portrait mm
const PAGE_H = 297;
// Symmetric margins so the printed booklet feels balanced on every edge.
const MARGIN_X = 18;
const MARGIN_TOP = 18;
const MARGIN_BOTTOM = 18;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const HEADER_H = 12;
const FOOTER_H = 12;
const BODY_TOP = MARGIN_TOP + HEADER_H;
const BODY_BOTTOM = PAGE_H - MARGIN_BOTTOM - FOOTER_H;
// (QR lives inside the footer strip now, so no extra last-page reserve
// is required — the footer height already accommodates it.)

// Two-column split for the Q|A booklet
const GUTTER = 4;
const COL_W = (CONTENT_W - GUTTER) / 2;
const COL_L_X = MARGIN_X;
const COL_R_X = MARGIN_X + COL_W + GUTTER;

// ---------- text helpers ----------

// Strip markdown noise and convert common TeX/HTML into Unicode so the
// default jsPDF font can typeset expressions cleanly. Not a full KaTeX
// substitute — but produces readable, professional output for the
// science/math the flashcards contain.
function beautifyText(input: string): string {
  if (!input) return "";
  let s = String(input).trim();
  // Extract math delimiters
  s = s.replace(/\$\$([^$]+)\$\$/g, "$1").replace(/\$([^$]+)\$/g, "$1");
  s = s.replace(/\\\(([^)]+)\\\)/g, "$1").replace(/\\\[([^\]]+)\\\]/g, "$1");
  // Markdown emphasis/code
  s = s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/(^|[^*])\*([^*]+)\*/g, "$1$2");
  s = s.replace(/__([^_]+)__/g, "$1").replace(/`([^`]+)`/g, "$1");
  // Simple LaTeX symbols
  const sym: Record<string, string> = {
    "\\alpha": "α", "\\beta": "β", "\\gamma": "γ", "\\delta": "δ",
    "\\epsilon": "ε", "\\zeta": "ζ", "\\eta": "η", "\\theta": "θ",
    "\\lambda": "λ", "\\mu": "μ", "\\nu": "ν", "\\pi": "π",
    "\\rho": "ρ", "\\sigma": "σ", "\\tau": "τ", "\\phi": "φ",
    "\\chi": "χ", "\\psi": "ψ", "\\omega": "ω",
    "\\Delta": "Δ", "\\Sigma": "Σ", "\\Omega": "Ω", "\\Theta": "Θ",
    "\\Lambda": "Λ", "\\Phi": "Φ", "\\Pi": "Π",
    "\\times": "×", "\\cdot": "·", "\\pm": "±", "\\mp": "∓",
    "\\leq": "≤", "\\geq": "≥", "\\neq": "≠", "\\approx": "≈",
    "\\rightarrow": "→", "\\leftarrow": "←", "\\Rightarrow": "⇒",
    "\\infty": "∞", "\\partial": "∂", "\\nabla": "∇",
    "\\deg": "°", "\\degree": "°",
  };
  for (const [k, v] of Object.entries(sym)) s = s.split(k).join(v);
  // \sqrt{x} → √(x); bare \sqrt → √
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, "√($1)").replace(/\\sqrt\b/g, "√");
  // Fractions \frac{a}{b} → (a/b)
  s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)");
  // Sub/superscripts a^{2}, a_{n}
  const sup: Record<string, string> = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
    "+": "⁺", "-": "⁻", "n": "ⁿ", "i": "ⁱ",
  };
  const sub: Record<string, string> = {
    "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄",
    "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
    "+": "₊", "-": "₋", "n": "ₙ", "a": "ₐ",
  };
  s = s.replace(/\^\{([^{}]+)\}/g, (_, g) => [...g].map((c) => sup[c] ?? `^${c}`).join(""));
  s = s.replace(/\^(\w)/g, (_, c) => sup[c] ?? `^${c}`);
  s = s.replace(/_\{([^{}]+)\}/g, (_, g) => [...g].map((c) => sub[c] ?? `_${c}`).join(""));
  s = s.replace(/_(\w)/g, (_, c) => sub[c] ?? `_${c}`);
  // Collapse whitespace
  s = s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n");
  return s;
}

function detectDifficulty(card: { front: string; back: string; hint?: string; card_type?: string; difficulty?: string }): "easy" | "medium" | "hard" {
  const d = String(card.difficulty ?? "").toLowerCase();
  if (d.includes("easy") || d === "1") return "easy";
  if (d.includes("hard") || d === "3") return "hard";
  if (d.includes("med") || d === "2") return "medium";
  const len = (card.back ?? "").length + (card.front ?? "").length;
  if (len < 80) return "easy";
  if (len > 260) return "hard";
  return "medium";
}

function detectTag(card: { front: string; back: string; card_type?: string }): string {
  if (card.card_type && card.card_type !== "basic") return card.card_type;
  const t = `${card.front} ${card.back}`.toLowerCase();
  if (/=|\+|-|\/|\*|\\frac|\\times|\bformula\b/.test(t)) return "Formula";
  if (/^(define|what is|meaning of)/i.test(card.front)) return "Definition";
  if (/calculate|find|solve|value of|how much/i.test(card.front)) return "Numerical";
  if (/mistake|common error|misconception/i.test(t)) return "Common Mistake";
  return "Concept";
}

// ---------- chrome ----------

function drawHeader(pdf: jsPDF, opts: { title: string; subject?: string }) {
  // Left mark: gold rule + wordmark
  pdf.setFillColor(...GOLD);
  pdf.rect(MARGIN_X, MARGIN_TOP - 2, 2.4, 6, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...CHARCOAL);
  pdf.text("ANUSANDHAN", MARGIN_X + 4.5, MARGIN_TOP + 2);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text("Flashcards", MARGIN_X + 4.5, MARGIN_TOP + 6);

  // Right: title + subject. Truncate against real text width so long
  // titles never collide with the wordmark.
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...CHARCOAL);
  const maxRightW = CONTENT_W - 40;
  let rightTitle = opts.title;
  while (pdf.getTextWidth(rightTitle) > maxRightW && rightTitle.length > 4) {
    rightTitle = rightTitle.slice(0, -2);
  }
  if (rightTitle !== opts.title) rightTitle = rightTitle.replace(/\s+$/, "") + "…";
  pdf.text(rightTitle, PAGE_W - MARGIN_X, MARGIN_TOP + 2, { align: "right" });
  if (opts.subject) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(...MUTED);
    pdf.text(opts.subject, PAGE_W - MARGIN_X, MARGIN_TOP + 6, { align: "right" });
  }
  // Hairline divider — same y on every page for perfect header alignment.
  pdf.setDrawColor(...HAIRLINE);
  pdf.setLineWidth(0.2);
  pdf.line(MARGIN_X, MARGIN_TOP + 9, PAGE_W - MARGIN_X, MARGIN_TOP + 9);
}

function drawFooter(pdf: jsPDF, pageNum: number, totalPages: number, qrDataUrl?: string) {
  // Divider sits at a fixed offset from the page bottom so it's identical on
  // every page — this is what "footer alignment" actually means in a book.
  const dividerY = PAGE_H - MARGIN_BOTTOM - FOOTER_H + 2;
  pdf.setDrawColor(...HAIRLINE);
  pdf.setLineWidth(0.2);
  pdf.line(MARGIN_X, dividerY, PAGE_W - MARGIN_X, dividerY);

  const baselineY = dividerY + 6;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.5);
  pdf.setTextColor(...CHARCOAL);
  pdf.text("ANUSANDHAN", MARGIN_X, baselineY, { charSpace: 0.7 });

  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text("Generated by Raman AI", PAGE_W / 2, baselineY, { align: "center" });

  // Page counter is pushed left when the QR occupies the right of the strip.
  const hasQr = !!qrDataUrl && pageNum === totalPages;
  const qrSize = 9; // mm — compact, lives inside the footer strip only
  const pageX = hasQr ? PAGE_W - MARGIN_X - qrSize - 4 : PAGE_W - MARGIN_X;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text(`Page ${pageNum} / ${totalPages}`, pageX, baselineY, { align: "right" });

  if (hasQr) {
    const qx = PAGE_W - MARGIN_X - qrSize;
    const qy = dividerY + 1.5;
    pdf.addImage(qrDataUrl!, "PNG", qx, qy, qrSize, qrSize);
  }
}

function drawFoldGuide(pdf: jsPDF, endY = BODY_BOTTOM) {
  const cx = PAGE_W / 2;
  pdf.setDrawColor(...HAIRLINE);
  pdf.setLineWidth(0.15);
  pdf.setLineDashPattern([1.2, 1.6], 0);
  pdf.line(cx, BODY_TOP + 2, cx, endY - 2);
  pdf.setLineDashPattern([], 0);
  // "fold" label sits precisely on the same centreline on every page.
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  pdf.setTextColor(...MUTED);
  pdf.text("fold", cx, BODY_TOP - 1, { align: "center" });
}

// ---------- cover ----------

function drawCover(
  pdf: jsPDF,
  opts: {
    title: string;
    total: number;
    subject?: string;
    chapter?: string;
    difficulty?: string;
    studentName?: string;
  },
) {
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: "numeric", month: "long", day: "numeric",
  });

  // Eyebrow
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...GOLD);
  pdf.text(
    `FLASHCARDS  ·  ${opts.total} CARD${opts.total === 1 ? "" : "S"}`,
    MARGIN_X,
    52,
    { charSpace: 1.4 },
  );

  // Gold underline accent
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(0.5);
  pdf.line(MARGIN_X, 56, MARGIN_X + 22, 56);

  // Title
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(30);
  pdf.setTextColor(...CHARCOAL);
  const titleLines = pdf.splitTextToSize(opts.title, CONTENT_W - 10) as string[];
  let ty = 78;
  for (const line of titleLines.slice(0, 4)) {
    pdf.text(line, MARGIN_X, ty);
    ty += 12;
  }

  // Subtitle / study instruction
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(12);
  pdf.setTextColor(...BODY);
  const sub = "Fold along the center line to quiz yourself, then unfold to check your answers.";
  const subLines = pdf.splitTextToSize(sub, CONTENT_W - 20) as string[];
  ty += 6;
  for (const l of subLines) {
    pdf.text(l, MARGIN_X, ty);
    ty += 6;
  }

  // Metadata block
  ty = Math.max(ty + 14, 170);
  const pairs: [string, string][] = [];
  if (opts.subject) pairs.push(["Subject", opts.subject]);
  if (opts.chapter) pairs.push(["Chapter", opts.chapter]);
  if (opts.difficulty) pairs.push(["Level", opts.difficulty]);
  pairs.push(["Cards", String(opts.total)]);
  pairs.push(["Generated", dateStr]);
  if (opts.studentName) pairs.push(["Student", opts.studentName]);

  pdf.setDrawColor(...HAIRLINE);
  pdf.setLineWidth(0.2);
  pdf.line(MARGIN_X, ty - 6, PAGE_W - MARGIN_X, ty - 6);

  const colW = CONTENT_W / 3;
  const rowH = 12;
  pairs.forEach((p, i) => {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const x = MARGIN_X + col * colW;
    const yy = ty + row * rowH;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(...GOLD);
    pdf.text(p[0].toUpperCase(), x, yy, { charSpace: 0.8 });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10.5);
    pdf.setTextColor(...CHARCOAL);
    pdf.text(p[1], x, yy + 5);
  });

  // Bottom brand
  pdf.setDrawColor(...HAIRLINE);
  pdf.setLineWidth(0.2);
  pdf.line(MARGIN_X, PAGE_H - 30, PAGE_W - MARGIN_X, PAGE_H - 30);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...CHARCOAL);
  pdf.text("ANUSANDHAN", MARGIN_X, PAGE_H - 22, { charSpace: 1.2 });
  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  pdf.text("A premium revision booklet", MARGIN_X, PAGE_H - 17);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  pdf.text(dateStr, PAGE_W - MARGIN_X, PAGE_H - 22, { align: "right" });
}

// ---------- row measurement + draw ----------

type PreparedCard = {
  index: number;
  front: string;
  back: string;
  hint?: string;
  tag: string;
  difficulty: "easy" | "medium" | "hard";
  qLines: string[];
  aLines: string[];
  metaLines: string[];
  rowH: number;
};

const LINE_H = 4.8;
const ROW_PAD_Y = 5;
const BADGE_COL = 9; // space reserved on the left of the Q column for the badge

function prepareCards(
  pdf: jsPDF,
  cards: {
    front: string;
    back: string;
    hint?: string;
    card_type?: string;
    difficulty?: string;
  }[],
): PreparedCard[] {
  return cards.map((c, i) => {
    const front = beautifyText(c.front);
    const back = beautifyText(c.back);
    const hint = c.hint ? beautifyText(c.hint) : undefined;
    const tag = detectTag(c);
    const difficulty = detectDifficulty(c);

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10.5);
    const qLines = pdf.splitTextToSize(front, COL_W - BADGE_COL - 2) as string[];

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    const aLines = pdf.splitTextToSize(back, COL_W - 4) as string[];

    const metaLines: string[] = [];
    if (hint) {
      pdf.setFont("helvetica", "italic");
      pdf.setFontSize(8.5);
      const hLines = pdf.splitTextToSize(`Hint · ${hint}`, COL_W - 4) as string[];
      metaLines.push(...hLines);
    }

    const qBlock = qLines.length * LINE_H + 6; // top tag line
    const aBlock = aLines.length * LINE_H + (metaLines.length ? metaLines.length * 4 + 2 : 0) + 6;
    const rowH = Math.max(qBlock, aBlock) + ROW_PAD_Y * 2;

    return { index: i + 1, front, back, hint, tag, difficulty, qLines, aLines, metaLines, rowH };
  });
}

function difficultyDot(d: PreparedCard["difficulty"]): { label: string; color: [number, number, number] } {
  if (d === "easy") return { label: "Easy", color: [140, 140, 140] };
  if (d === "hard") return { label: "Hard", color: CHARCOAL };
  return { label: "Medium", color: [176, 141, 60] };
}

function drawRow(pdf: jsPDF, card: PreparedCard, y: number) {
  const top = y;
  const rowH = card.rowH;

  // Row separator (very light)
  pdf.setDrawColor(...HAIRLINE);
  pdf.setLineWidth(0.15);
  pdf.line(MARGIN_X, top, PAGE_W - MARGIN_X, top);

  // Left col: badge + tag + question
  // Circular badge
  const badgeCX = COL_L_X + 4;
  const badgeCY = top + ROW_PAD_Y + 3.4;
  pdf.setFillColor(...GOLD_SOFT);
  pdf.circle(badgeCX, badgeCY, 3.4, "F");
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(0.3);
  pdf.circle(badgeCX, badgeCY, 3.4, "S");
  const label = String(card.index);
  // Shrink the numeral for 3+ digit decks so it stays optically centred
  // in the badge without touching the ring.
  const numSize = label.length >= 3 ? 6 : label.length === 2 ? 7 : 7.5;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(numSize);
  pdf.setTextColor(...CHARCOAL);
  pdf.text(label, badgeCX, badgeCY + numSize * 0.32, { align: "center" });

  // Tag row (right side of Q col)
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(6.8);
  pdf.setTextColor(...GOLD);
  pdf.text(card.tag.toUpperCase(), COL_L_X + BADGE_COL, top + ROW_PAD_Y + 2, { charSpace: 0.7 });

  // Question text
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10.5);
  pdf.setTextColor(...CHARCOAL);
  let qy = top + ROW_PAD_Y + 8;
  for (const line of card.qLines) {
    pdf.text(line, COL_L_X + BADGE_COL, qy);
    qy += LINE_H;
  }

  // Right col: difficulty + answer + hint
  const diff = difficultyDot(card.difficulty);
  pdf.setFillColor(...diff.color);
  pdf.circle(COL_R_X + 2, top + ROW_PAD_Y + 2, 1.1, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(6.8);
  pdf.setTextColor(...MUTED);
  pdf.text(diff.label.toUpperCase(), COL_R_X + 5, top + ROW_PAD_Y + 2, { charSpace: 0.7 });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(...INK);
  let ay = top + ROW_PAD_Y + 8;
  for (const line of card.aLines) {
    pdf.text(line, COL_R_X, ay);
    ay += LINE_H;
  }
  if (card.metaLines.length) {
    ay += 1.5;
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(8.5);
    pdf.setTextColor(...MUTED);
    for (const line of card.metaLines) {
      pdf.text(line, COL_R_X, ay);
      ay += 4;
    }
  }

  return top + rowH;
}

function drawColumnHeader(pdf: jsPDF, y: number) {
  pdf.setFillColor(...SURFACE);
  pdf.rect(MARGIN_X, y, CONTENT_W, 8, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.5);
  pdf.setTextColor(...GOLD);
  pdf.text("QUESTION", COL_L_X + BADGE_COL, y + 5.2, { charSpace: 1.2 });
  pdf.text("ANSWER", COL_R_X, y + 5.2, { charSpace: 1.2 });
  return y + 8;
}

function drawSummary(
  pdf: jsPDF,
  y: number,
  opts: { total: number; tip: string; estMinutes: number },
) {
  const h = 26;
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(0.4);
  pdf.setFillColor(...GOLD_SOFT);
  pdf.roundedRect(MARGIN_X, y, CONTENT_W, h, 2, 2, "FD");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...GOLD);
  pdf.text("REVISION SUMMARY", MARGIN_X + 5, y + 6, { charSpace: 1 });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...CHARCOAL);
  pdf.text(
    `${opts.total} cards  ·  ~${opts.estMinutes} min revision`,
    MARGIN_X + 5,
    y + 13,
  );
  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(9.5);
  pdf.setTextColor(...BODY);
  const tipLines = pdf.splitTextToSize(`Raman's tip · ${opts.tip}`, CONTENT_W - 10) as string[];
  let ty = y + 19;
  for (const l of tipLines.slice(0, 2)) {
    pdf.text(l, MARGIN_X + 5, ty);
    ty += 4.5;
  }
}

// ---------- public API ----------

export type FlashcardBookletCard = {
  front: string;
  back: string;
  hint?: string;
  card_type?: string;
  difficulty?: string;
};

export type FlashcardBookletOpts = {
  title: string;
  cards: FlashcardBookletCard[];
  subject?: string;
  chapter?: string;
  difficulty?: string;         // overall level for cover meta
  studentName?: string;
  qrUrl?: string;              // scanned to reopen this deck in Anusandhan
  raman_tip?: string;
};

export type BuiltPdf = {
  save: (filename: string) => void;
  blob: () => Blob;
  doc: jsPDF;
};

const REVISION_TIPS = [
  "Quiz recall first, recognition second — the effort is the learning.",
  "Space your reviews: today, tomorrow, then in three days.",
  "Say the answer out loud before flipping the card.",
  "Star the three cards that surprised you and revisit them tonight.",
  "If you get one wrong, try to teach it to an imaginary student.",
];

export async function buildFlashcardBookletPDF(
  opts: FlashcardBookletOpts,
): Promise<BuiltPdf> {
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const cards = opts.cards ?? [];
  const total = cards.length;

  // --- Cover page ---
  drawCover(pdf, {
    title: opts.title,
    total,
    subject: opts.subject,
    chapter: opts.chapter,
    difficulty: opts.difficulty,
    studentName: opts.studentName,
  });

  // --- Prepare rows ---
  const prepared = prepareCards(pdf, cards);

  // Layout tuning for very small decks: give each row extra breathing room
  if (total > 0 && total <= 8) {
    const target = (BODY_BOTTOM - BODY_TOP - 12) / total;
    for (const p of prepared) {
      if (p.rowH < target) p.rowH = Math.min(target, p.rowH * 1.6 + 6);
    }
  }

  // --- Content pages ---
  if (total > 0) {
    pdf.addPage();
    let y = BODY_TOP;
    y = drawColumnHeader(pdf, y);
    drawFoldGuide(pdf);
    for (const card of prepared) {
      if (y + card.rowH > BODY_BOTTOM) {
        pdf.addPage();
        y = BODY_TOP;
        y = drawColumnHeader(pdf, y);
        drawFoldGuide(pdf);
      }
      y = drawRow(pdf, card, y);
    }

    // --- Revision summary on the final content page (if space) ---
    const estMinutes = Math.max(3, Math.round(total * 0.6));
    const tip = opts.raman_tip ?? REVISION_TIPS[total % REVISION_TIPS.length];
    if (y + 32 > BODY_BOTTOM) {
      pdf.addPage();
      y = BODY_TOP;
      drawFoldGuide(pdf);
    } else {
      y += 6;
    }
    drawSummary(pdf, y, { total, tip, estMinutes });
  }

  // --- QR code (only rendered on the last page footer) ---
  let qrDataUrl: string | undefined;
  if (opts.qrUrl) {
    try {
      qrDataUrl = await QRCode.toDataURL(opts.qrUrl, {
        margin: 0, width: 256,
        color: { dark: "#1c1c1e", light: "#ffffff" },
      });
    } catch { /* ignore QR failure */ }
  }

  // --- Draw header + footer on every page except the cover ---
  const totalPages = pdf.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    pdf.setPage(p);
    drawHeader(pdf, { title: opts.title, subject: opts.subject });
    drawFooter(pdf, p - 1, totalPages - 1, qrDataUrl);
  }

  return {
    doc: pdf,
    blob: () => pdf.output("blob"),
    save: (filename: string) => {
      const safe = (filename || "flashcards").replace(/[^\w\-]+/g, "_");
      pdf.save(safe.endsWith(".pdf") ? safe : `${safe}.pdf`);
    },
  };
}
