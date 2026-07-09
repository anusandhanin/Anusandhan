import type { IntentAnalysis, IntentKind, RetrievalPlan, KnowledgeSourceKind, GroundingRequest } from "./types";

const RULES: { kind: IntentKind; re: RegExp }[] = [
  { kind: "quiz", re: /\b(quiz|mcq)\b/i },
  { kind: "mock", re: /\b(mock test|full test)\b/i },
  { kind: "flashcard", re: /\bflashcard/i },
  { kind: "mindmap", re: /\bmind ?map\b/i },
  { kind: "notes", re: /\b(revision|revise|notes|summary)\b/i },
  { kind: "formula", re: /\b(formula|equation|derive)\b/i },
  { kind: "definition", re: /\b(define|definition|meaning of|what is)\b/i },
  { kind: "pyq", re: /\b(pyq|previous year|past paper)\b/i },
  { kind: "current_affairs", re: /\b(current affairs|news|latest)\b/i },
  { kind: "strategy", re: /\b(strategy|plan|approach)\b/i },
  { kind: "motivation", re: /\b(motivate|motivation|stress|anxious)\b/i },
  { kind: "planning", re: /\b(planner|schedule|timetable)\b/i },
  { kind: "career", re: /\b(career|job|which exam)\b/i },
  { kind: "code", re: /```|\b(python|typescript|program|debug)\b/i },
  { kind: "math", re: /\b(solve|calculate|integrate|differentiate)\b/i },
  { kind: "ocr", re: /\b(ocr|scan(ned)?)\b/i },
  { kind: "comparison", re: /\b(compare|vs\.?|difference)\b/i },
  { kind: "summarization", re: /\bsummari[sz]e\b/i },
  { kind: "explanation", re: /\b(explain|describe|why|how)\b/i },
];

const STOP = new Set(["the","a","an","of","in","on","to","for","is","are","and","or","how","what","why","do","i","you","me"]);

export function analyzeIntent(req: GroundingRequest): IntentAnalysis {
  const text = req.query;
  const rule = RULES.find((r) => r.re.test(text));
  const hasImage = req.attachments?.some((a) => a.kind === "image" || a.kind === "scanned");
  const hasTable = req.attachments?.some((a) => a.kind === "table");
  const kind: IntentKind = hasImage ? "image" : hasTable ? "table" : rule?.kind ?? "question";
  const keywords = Array.from(new Set(
    text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)),
  ));
  return {
    kind,
    confidence: rule ? 0.85 : 0.55,
    needsRetrieval: !["motivation", "career", "strategy", "planning"].includes(kind),
    needsWeb: kind === "current_affairs" && !!req.allowWeb,
    needsOCR: !!hasImage,
    needsMultimodal: !!hasImage || !!hasTable,
    keywords,
  };
}

const SOURCES_BY_INTENT: Record<IntentKind, KnowledgeSourceKind[]> = {
  question: ["knowledge_graph", "notes", "concept_graph", "pyq"],
  explanation: ["knowledge_graph", "concept_graph", "notes", "examples"],
  summarization: ["notes", "knowledge_graph"],
  revision: ["notes", "flashcards", "mindmap"],
  quiz: ["knowledge_graph", "pyq", "concept_graph"],
  mock: ["pyq", "exam_pack", "knowledge_graph"],
  flashcard: ["flashcards", "concept_graph"],
  mindmap: ["mindmap", "concept_graph"],
  notes: ["notes", "knowledge_graph"],
  comparison: ["concept_graph", "definitions", "knowledge_graph"],
  formula: ["formula_library", "concept_graph", "examples"],
  definition: ["definitions", "glossary", "concept_graph"],
  pyq: ["pyq", "exam_pack"],
  current_affairs: ["current_affairs", "web"],
  strategy: ["ai_memory", "study_plan", "analytics"],
  motivation: ["ai_memory"],
  planning: ["study_plan", "syllabus", "analytics"],
  career: ["exam_pack", "syllabus"],
  code: ["knowledge_graph", "examples"],
  image: ["ocr", "knowledge_graph", "notes"],
  table: ["knowledge_graph", "notes"],
  math: ["formula_library", "examples", "knowledge_graph"],
  ocr: ["ocr", "uploaded_pdf"],
  multi_step: ["knowledge_graph", "concept_graph", "notes", "pyq"],
};

export function planRetrieval(req: GroundingRequest, intent: IntentAnalysis): RetrievalPlan {
  return {
    intent,
    sources: SOURCES_BY_INTENT[intent.kind],
    filters: {
      exam: req.examId,
      topic: req.topicId,
      language: req.language,
    },
    topK: intent.kind === "mock" || intent.kind === "quiz" ? 40 : 20,
    tokenBudget: req.tokenBudget ?? 8000,
  };
}
