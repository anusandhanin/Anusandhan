// High-level templates for every Anusandhan document type. Each template
// composes the shared PdfDoc primitives, so exports look and behave
// identically no matter which feature triggers them. Only the presentation
// layer lives here — content comes from the caller.

import { PdfDoc } from "./doc";
import {
  ChapterTitle,
  ExamTipBox,
  FormulaBox,
  ProgressBar,
  RevisionSummary,
  SectionTitle,
  SummaryBox,
  WarningBox,
} from "./components";
import { PDF_COLORS, type RGB } from "./theme";

// ---------- Flashcards ----------

export type FlashcardExport = {
  front: string;
  back: string;
  hint?: string;
  card_type?: string;
};

export function buildFlashcardDeckPDF(opts: {
  title: string;
  subject?: string;
  cards: FlashcardExport[];
  summary?: string;
}) {
  const total = opts.cards.length;
  const pdf = new PdfDoc({
    title: opts.title,
    kind: "Flashcard Deck",
    subject: opts.subject,
    accent: PDF_COLORS.accent,
    meta: [`${total} cards`, opts.subject ?? "Study set"].filter(Boolean),
  });
  pdf.cover({
    hero:
      opts.summary ??
      `A ready-to-review deck of ${total} flashcards. Fold the page in half or cover the right column with a bookmark to self-test.`,
    note: "Tip: quiz yourself twice — recall, then recognise.",
  });

  pdf.eyebrow("Study cards");
  pdf.heading(opts.title, 1);
  opts.cards.forEach((c, i) => {
    pdf.qaCard({
      index: i + 1,
      question: c.front,
      answer: c.back,
      hint: c.hint,
      tag: c.card_type,
    });
  });
  return pdf;
}

// ---------- Study planner ----------

export type PlannerItem = {
  scheduled_date: string;      // ISO date
  title: string;
  item_type?: string;
  duration_minutes: number;
  completed?: boolean;
};

export function buildStudyPlannerPDF(opts: {
  title: string;
  startDate: string;
  endDate: string;
  mode?: string;
  items: PlannerItem[];
}) {
  const completed = opts.items.filter((i) => i.completed).length;
  const totalMin = opts.items.reduce((s, i) => s + (i.duration_minutes || 0), 0);
  const pct = opts.items.length ? Math.round((completed / opts.items.length) * 100) : 0;
  const pdf = new PdfDoc({
    title: opts.title,
    subtitle: `${opts.startDate} → ${opts.endDate}${opts.mode ? " · " + opts.mode : ""}`,
    kind: "Study Planner",
    accent: PDF_COLORS.brand,
    meta: [`${opts.items.length} tasks`, `${Math.round(totalMin / 60)}h planned`],
  });
  pdf.cover({
    hero: "Your personalised study schedule. Tick items as you finish them and revisit this plan every morning.",
    note: `${completed} of ${opts.items.length} tasks complete (${pct}%)`,
  });

  pdf.statRow([
    { label: "Tasks", value: `${opts.items.length}` },
    { label: "Completed", value: `${completed}`, tone: "success" },
    { label: "Hours", value: `${(totalMin / 60).toFixed(1)}` },
    { label: "Progress", value: `${pct}%`, tone: pct >= 80 ? "success" : pct >= 40 ? "brand" : "warn" },
  ]);

  // Group by date.
  const byDate = new Map<string, PlannerItem[]>();
  for (const it of opts.items) {
    const k = it.scheduled_date;
    if (!byDate.has(k)) byDate.set(k, []);
    byDate.get(k)!.push(it);
  }
  const dates = [...byDate.keys()].sort();
  for (const d of dates) {
    pdf.heading(new Date(d).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" }), 3);
    pdf.checklist(
      byDate.get(d)!.map((it) => ({
        label: `${it.item_type ? `[${it.item_type}] ` : ""}${it.title}`,
        meta: `${it.duration_minutes}m`,
        done: it.completed,
      })),
    );
  }
  return pdf;
}

// ---------- Mind map ----------

export function buildMindMapPDF(opts: {
  title: string;
  subject?: string;
  outline: { depth: number; label: string }[];
  summary?: string;
}) {
  const pdf = new PdfDoc({
    title: opts.title,
    kind: "Mind Map",
    subject: opts.subject,
    accent: PDF_COLORS.accent,
    orientation: "portrait",
    meta: [`${opts.outline.length} nodes`],
  });
  pdf.cover({
    hero: opts.summary ?? "A structured outline of the concept, ready for revision and lesson planning.",
    note: "Follow the indentation to see how ideas branch out.",
  });
  pdf.eyebrow("Concept outline");
  pdf.heading(opts.title, 1);
  for (const n of opts.outline) {
    const indent = "    ".repeat(Math.max(0, n.depth));
    const bullet = n.depth === 0 ? "◆" : n.depth === 1 ? "▸" : "•";
    pdf.paragraph(`${indent}${bullet}  ${n.label}`, {
      size: n.depth === 0 ? 13 : n.depth === 1 ? 11 : 10,
      bold: n.depth <= 1,
      color: n.depth === 0 ? PDF_COLORS.ink : n.depth === 1 ? PDF_COLORS.body : PDF_COLORS.muted,
    });
  }
  return pdf;
}

// ---------- Infographic ----------

export type InfographicBlock = { kind: "heading" | "subheading" | "text" | "stat" | "note"; content: string };

export function buildInfographicPDF(opts: {
  title: string;
  template?: string;
  orientation?: "portrait" | "landscape";
  blocks: InfographicBlock[];
}) {
  const pdf = new PdfDoc({
    title: opts.title,
    kind: "Infographic",
    subtitle: opts.template,
    orientation: opts.orientation ?? "portrait",
    accent: PDF_COLORS.brand,
  });
  pdf.cover({ hero: "A visual summary designed for quick scanning and long-term memory." });
  for (const b of opts.blocks) {
    if (b.kind === "heading") pdf.heading(b.content, 1);
    else if (b.kind === "subheading") pdf.heading(b.content, 2);
    else if (b.kind === "stat") pdf.statRow([{ label: "Insight", value: b.content }]);
    else if (b.kind === "note") pdf.callout("Note", b.content, "note");
    else pdf.paragraph(b.content);
  }
  return pdf;
}

// ---------- Quiz ----------

export type QuizQuestionExport = {
  question: string;
  options?: string[];
  answer?: string;
  explanation?: string;
  topic?: string;
  correct?: boolean | null;
};

export function buildQuizPDF(opts: {
  title: string;
  subject?: string;
  questions: QuizQuestionExport[];
  includeAnswers?: boolean;
}) {
  const pdf = new PdfDoc({
    title: opts.title,
    kind: opts.includeAnswers ? "Quiz · Answer Key" : "Practice Quiz",
    subject: opts.subject,
    accent: PDF_COLORS.brand,
    meta: [`${opts.questions.length} questions`, opts.subject ?? "Practice"].filter(Boolean),
  });
  pdf.cover({
    hero: `A ${opts.questions.length}-question practice set. Attempt each question honestly before flipping to the explanations.`,
    note: opts.includeAnswers ? "Answer key included." : "Answers omitted — check the paired key.",
  });
  opts.questions.forEach((q, i) => {
    pdf.qaCard({
      index: i + 1,
      question: q.question + (q.options?.length ? "\n" + q.options.map((o, j) => `${String.fromCharCode(65 + j)}. ${o}`).join("   ") : ""),
      answer: opts.includeAnswers ? q.answer : undefined,
      explanation: opts.includeAnswers ? q.explanation : undefined,
      tag: q.topic,
      correct: opts.includeAnswers ? q.correct ?? null : null,
    });
  });
  return pdf;
}

// ---------- Mock test report ----------

export function buildMockReportPDF(opts: {
  title: string;
  subject?: string;
  score: number;                 // 0..100
  correct: number;
  total: number;
  timeSpentMin?: number;
  topics: { name: string; accuracy: number; attempts: number }[];
  strengths?: string[];
  focus?: string[];
  teacherNote?: string;
}) {
  const pdf = new PdfDoc({
    title: opts.title,
    kind: "Mock Test Report",
    subject: opts.subject,
    accent: opts.score >= 75 ? PDF_COLORS.success : opts.score >= 50 ? PDF_COLORS.brand : PDF_COLORS.warning,
    meta: [`Score ${opts.score}%`, `${opts.correct}/${opts.total} correct`],
  });
  pdf.cover({
    hero: `You scored ${opts.score}% on ${opts.title}. This report explains what went well and what to revise next.`,
    note: opts.timeSpentMin ? `Time on test: ${opts.timeSpentMin} minutes` : undefined,
  });
  pdf.statRow([
    { label: "Score", value: `${opts.score}%`, tone: opts.score >= 75 ? "success" : opts.score >= 50 ? "brand" : "warn" },
    { label: "Correct", value: `${opts.correct}/${opts.total}` },
    { label: "Accuracy", value: `${Math.round((opts.correct / Math.max(1, opts.total)) * 100)}%` },
    ...(opts.timeSpentMin ? [{ label: "Time", value: `${opts.timeSpentMin}m` }] : []),
  ]);
  if (opts.teacherNote) pdf.callout("Raman's note", opts.teacherNote, "info");
  if (opts.topics.length) {
    pdf.heading("Topic-wise breakdown", 2);
    pdf.table(
      ["Topic", "Accuracy", "Attempts"],
      opts.topics.map((t) => [t.name, `${t.accuracy}%`, String(t.attempts)]),
      [3, 1, 1],
    );
  }
  if (opts.strengths?.length) {
    pdf.heading("What went well", 3);
    pdf.list(opts.strengths);
  }
  if (opts.focus?.length) {
    pdf.heading("Focus for next week", 3);
    pdf.list(opts.focus, { numbered: true });
  }
  // Add richer detail using shared components so the report reads like a
  // teacher's write-up rather than a raw statistics dump.
  if (opts.topics.length) {
    pdf.heading("Accuracy by topic", 3);
    for (const t of opts.topics.slice(0, 8)) {
      ProgressBar(
        pdf,
        `${t.name} · ${t.attempts} attempts`,
        t.accuracy,
        t.accuracy >= 75 ? "success" : t.accuracy >= 50 ? "brand" : "warn",
      );
    }
    pdf.spacer(2);
  }
  return pdf;
}

// ---------- Revision booklet ----------

export type RevisionSection = {
  eyebrow?: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  definitions?: { term: string; meaning: string }[];
  formulas?: { label: string; formula: string }[];
  tips?: string[];
  mistakes?: string[];
};

/** Printable last-minute revision guide. Structured like a premium
 *  crash-course handbook: cover, plan, one section per concept with
 *  definitions / formulas / tips / mistakes, and a closing summary. */
export function buildRevisionBookletPDF(opts: {
  title: string;
  subject?: string;
  exam?: string;
  sections: RevisionSection[];
  planMinutes?: number;
  finalAdvice?: string;
  studentName?: string;
}) {
  const totalNodes = opts.sections.reduce(
    (n, s) =>
      n + (s.paragraphs?.length ?? 0) + (s.bullets?.length ?? 0)
        + (s.definitions?.length ?? 0) + (s.formulas?.length ?? 0),
    0,
  );
  const pdf = new PdfDoc({
    title: opts.title,
    subtitle: [opts.subject, opts.exam].filter(Boolean).join(" · "),
    kind: "Revision Booklet",
    subject: opts.subject,
    accent: PDF_COLORS.brandDeep,
    meta: [
      opts.subject ?? "Revision",
      opts.exam ?? "Exam prep",
      `${opts.sections.length} sections`,
    ].filter(Boolean) as string[],
  });
  pdf.cover({
    hero:
      "A printable last-minute revision guide. Work through it once end-to-end, then flip back to the sections you're weakest on.",
    note: opts.studentName ? `Prepared for ${opts.studentName}` : undefined,
  });

  ChapterTitle(pdf, "Revision plan", opts.title);
  RevisionSummary(pdf, {
    total: totalNodes,
    estMinutes: opts.planMinutes,
    tip:
      "Skim every section first, then revisit the callouts marked as common mistakes.",
  });

  for (const s of opts.sections) {
    if (s.eyebrow) pdf.eyebrow(s.eyebrow);
    SectionTitle(pdf, s.title);
    for (const p of s.paragraphs ?? []) pdf.paragraph(p);
    if (s.bullets?.length) pdf.list(s.bullets);
    for (const d of s.definitions ?? []) pdf.callout(`Definition · ${d.term}`, d.meaning, "info");
    for (const f of s.formulas ?? []) FormulaBox(pdf, f.label, f.formula);
    for (const t of s.tips ?? []) ExamTipBox(pdf, t);
    for (const m of s.mistakes ?? []) WarningBox(pdf, m);
    pdf.divider();
  }

  if (opts.finalAdvice) {
    pdf.heading("Raman's final advice", 2);
    SummaryBox(pdf, opts.finalAdvice);
  }
  return pdf;
}

// ---------- Certificate ----------

export function buildCertificatePDF(opts: {
  title: string;
  subtitle?: string;
  serial: string;
  kindLabel: string;
  issuedAt: string;
  recipient?: string;
  accent?: RGB;
}) {
  const pdf = new PdfDoc({
    title: opts.title,
    kind: "Certificate",
    orientation: "landscape",
    accent: opts.accent ?? PDF_COLORS.brand,
  });
  const d = pdf.doc;
  const W = pdf.pageW;
  const H = pdf.pageH;

  // Full-bleed brand background
  d.setFillColor(...PDF_COLORS.brandDeep);
  d.rect(0, 0, W, H, "F");
  d.setFillColor(...(opts.accent ?? PDF_COLORS.accent));
  d.rect(0, H - 12, W, 12, "F");

  // Ornamental border
  d.setDrawColor(255, 255, 255);
  d.setLineWidth(0.6);
  d.rect(10, 10, W - 20, H - 20);
  d.setLineWidth(0.15);
  d.rect(13, 13, W - 26, H - 26);

  d.setTextColor(255, 255, 255);
  d.setFont("helvetica", "bold");
  d.setFontSize(11);
  d.text("ANUSANDHAN", W / 2, 28, { align: "center", charSpace: 1.4 });

  d.setFont("helvetica", "normal");
  d.setFontSize(13);
  d.setTextColor(214, 226, 250);
  d.text(`Certificate of ${opts.kindLabel}`, W / 2, 40, { align: "center" });

  d.setFont("helvetica", "normal");
  d.setFontSize(11);
  d.setTextColor(214, 226, 250);
  d.text("This certifies that", W / 2, 62, { align: "center" });

  if (opts.recipient) {
    d.setFont("helvetica", "bold");
    d.setFontSize(24);
    d.setTextColor(255, 255, 255);
    d.text(opts.recipient, W / 2, 78, { align: "center" });
  }

  d.setFont("helvetica", "normal");
  d.setFontSize(11);
  d.setTextColor(214, 226, 250);
  d.text("has successfully completed", W / 2, opts.recipient ? 90 : 78, { align: "center" });

  d.setFont("helvetica", "bold");
  d.setFontSize(28);
  d.setTextColor(255, 255, 255);
  const titleLines = d.splitTextToSize(opts.title, W - 60) as string[];
  let ty = opts.recipient ? 110 : 100;
  for (const l of titleLines.slice(0, 2)) {
    d.text(l, W / 2, ty, { align: "center" });
    ty += 12;
  }

  if (opts.subtitle) {
    d.setFont("helvetica", "italic");
    d.setFontSize(12);
    d.setTextColor(214, 226, 250);
    d.text(opts.subtitle, W / 2, ty + 4, { align: "center" });
  }

  // Signature lines
  const sigY = H - 30;
  d.setDrawColor(214, 226, 250);
  d.setLineWidth(0.3);
  d.line(30, sigY, 90, sigY);
  d.line(W - 90, sigY, W - 30, sigY);
  d.setFont("helvetica", "bold");
  d.setFontSize(9);
  d.setTextColor(255, 255, 255);
  d.text("Anusandhan Academy", 60, sigY + 5, { align: "center" });
  d.text("Verified digitally", W - 60, sigY + 5, { align: "center" });

  // Serial + issue
  d.setFont("helvetica", "normal");
  d.setFontSize(8);
  d.setTextColor(214, 226, 250);
  d.text(`Serial: ${opts.serial}`, 16, H - 15);
  d.text(
    `Issued: ${new Date(opts.issuedAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}`,
    W - 16,
    H - 15,
    { align: "right" },
  );

  return pdf;
}
