// Anusandhan PDF design system — public surface.
//
// Every export in the app (Notes, Flashcards, Quizzes, Mock Test reports,
// Study Planners, Mind Maps, Infographics, Certificates, and any future
// document type) should build its output from these primitives so the
// visual language stays consistent. The existing HTML-driven notes
// pipeline (`src/lib/pdf-export.ts`) remains available for markdown +
// KaTeX rendering; new templates below cover structured data exports.

export { PdfDoc } from "./doc";
export {
  PDF_BRAND,
  PDF_COLORS,
  PDF_LAYOUT,
  PDF_LINE,
  PDF_TYPE,
  type RGB,
} from "./theme";
export {
  buildFlashcardDeckPDF,
  buildStudyPlannerPDF,
  buildMindMapPDF,
  buildInfographicPDF,
  buildQuizPDF,
  buildMockReportPDF,
  buildCertificatePDF,
  buildRevisionBookletPDF,
  type FlashcardExport,
  type PlannerItem,
  type InfographicBlock,
  type QuizQuestionExport,
  type RevisionSection,
} from "./templates";
export {
  buildFlashcardBookletPDF,
  type FlashcardBookletCard,
  type FlashcardBookletOpts,
} from "./flashcard-booklet";
export {
  ChapterTitle,
  DefinitionBox,
  ExampleBox,
  ExamTipBox,
  FormulaBox,
  MetadataGrid,
  ProgressBar,
  QRFooter,
  RevisionSummary,
  SectionTitle,
  SummaryBox,
  WarningBox,
  generateQrDataUrl,
  keepTogether,
} from "./components";


