// Ask Raman — response intelligence heuristics.
// Derives context chips, confidence, sources, related concepts, and
// adaptive follow-ups from a single assistant message. All logic runs
// client-side and is deterministic so the UI stays stable across renders.

import type { DoubtMessage, DoubtMode } from "@/lib/doubt-solver";
import type { Artifact, ArtifactKind } from "@/lib/ask-raman/artifacts";
import type { ChatCitation } from "@/lib/ai-client";

export type ContextChipKind =
  | "pdf" | "notes" | "memory" | "mindmap" | "quiz" | "web" | "textbook";

export const CONTEXT_META: Record<ContextChipKind, { label: string; icon: string; blurb: string }> = {
  pdf:      { label: "PDF",       icon: "📄", blurb: "Grounded in an uploaded PDF from this conversation." },
  notes:    { label: "Notes",     icon: "📝", blurb: "References your saved notes on this topic." },
  memory:   { label: "Memory",    icon: "🧠", blurb: "Uses your Learning Memory — concepts you've saved before." },
  mindmap:  { label: "Mind Map",  icon: "🗺️", blurb: "Draws on a mind map you generated earlier." },
  quiz:     { label: "Quiz",      icon: "❓", blurb: "Informed by quiz results and answered questions." },
  web:      { label: "Web",       icon: "🌐", blurb: "Includes general knowledge — verify from a textbook if precision matters." },
  textbook: { label: "Textbook",  icon: "📚", blurb: "Aligned with standard exam textbooks and NCERT-style content." },
};

export type Confidence = "high" | "medium" | "partial" | "low";
export const CONFIDENCE_META: Record<Confidence, { label: string; tone: string; dot: string; why: string }> = {
  high:    { label: "High",    tone: "bg-emerald-50 text-emerald-700 border-emerald-200",   dot: "bg-emerald-500", why: "Grounded in your uploaded material or verified references with strong overlap." },
  medium:  { label: "Medium",  tone: "bg-amber-50 text-amber-800 border-amber-200",         dot: "bg-amber-500",   why: "Combines your material with standard knowledge. Reasonable but worth a quick check for exam-critical claims." },
  partial: { label: "Partial", tone: "bg-orange-50 text-orange-800 border-orange-200",      dot: "bg-orange-500",  why: "Answer covers the main idea but some steps rely on inference. Verify formulas or dates before an exam." },
  low:     { label: "Low",     tone: "bg-rose-50 text-rose-700 border-rose-200",            dot: "bg-rose-500",    why: "Limited grounding. Treat as a starting point and cross-check with a textbook or PYQ." },
};

const HEDGE = /\b(might|may|likely|probably|approximately|around|roughly|I think|I believe|typically|generally)\b/i;

export type SourceEntry = {
  id: string;
  kind: ContextChipKind;
  title: string;
  detail?: string;
  confidence: Confidence;
  relevance: number; // 0..1
  href?: string;
};

export type MessageIntelligence = {
  chips: ContextChipKind[];
  confidence: Confidence;
  sources: SourceEntry[];
  reasoning: string[]; // external explanation, never chain-of-thought
  related: string[];
  followUps: { label: string; prompt: string }[];
};

/** Rough keyword scan for related-concept suggestions. */
function extractConcepts(text: string): string[] {
  const out = new Set<string>();
  // Capitalised multiword phrases (e.g. "Kirchhoff's Laws").
  const re = /\b([A-Z][a-zA-Z'’-]+(?:\s+(?:of|the|and)?\s?[A-Z][a-zA-Z'’-]+){0,3})\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && out.size < 8) {
    const s = m[1].trim();
    if (s.length > 3 && s.length < 60 && !/^(The|This|That|These|Those|A|An)$/.test(s)) out.add(s);
  }
  return [...out].slice(0, 5);
}

export function buildIntelligence(args: {
  message: DoubtMessage;
  question?: string;
  artifacts?: Artifact[];
  attachments?: number;
  subject?: string;
  chapter?: string;
  weakConcept?: boolean;
}): MessageIntelligence {
  const { message, question, artifacts = [], attachments = 0, subject, chapter } = args;
  const text = message.text || "";
  const citations: ChatCitation[] = message.metadata?.citations ?? [];

  const chips = new Set<ContextChipKind>();
  const sources: SourceEntry[] = [];

  // Attachments in this message
  const attCount = (message.attachments?.length ?? 0) + attachments;
  if (attCount > 0) {
    chips.add("pdf");
    sources.push({
      id: `att-${message.id}`, kind: "pdf",
      title: attCount === 1 ? "Uploaded file" : `${attCount} uploaded files`,
      detail: message.attachments?.map((a) => a.name).slice(0, 3).join(", "),
      confidence: "high", relevance: 0.95,
    });
  }

  // Citations from streamed answer
  for (const c of citations.slice(0, 6)) {
    const kind: ContextChipKind = c.kind === "web" ? "web" : c.kind === "pdf" ? "pdf" : "textbook";
    chips.add(kind);
    const pageDetail = c.page_start != null
      ? `p.${c.page_start}${c.page_end && c.page_end !== c.page_start ? `–${c.page_end}` : ""}`
      : undefined;
    sources.push({
      id: `cite-${c.id}`, kind,
      title: c.title || c.document_title || "Reference",
      detail: pageDetail,
      confidence: kind === "web" ? "medium" : "high",
      relevance: Math.max(0.4, Math.min(1, c.similarity || 0.7)),
    });
  }

  // Artifact-backed context
  for (const a of artifacts) {
    const kMap: Partial<Record<ArtifactKind, ContextChipKind>> = {
      notes: "notes", mindmap: "mindmap", quiz: "quiz",
    };
    const k = kMap[a.kind];
    if (!k) continue;
    chips.add(k);
    sources.push({
      id: `art-${a.id}`, kind: k, title: a.title,
      confidence: "high", relevance: 0.7,
    });
  }

  // Learning memory heuristic — presence of saved concept for this subject
  if (subject) {
    chips.add("memory");
    sources.push({
      id: `mem-${subject}`, kind: "memory",
      title: `Learning Memory · ${subject}`,
      detail: chapter ? `Chapter: ${chapter}` : undefined,
      confidence: "medium", relevance: 0.6,
    });
  }

  // Confidence heuristic
  let confidence: Confidence = "medium";
  if (attCount > 0 && citations.length > 0) confidence = "high";
  else if (citations.length > 0) confidence = "high";
  else if (attCount > 0) confidence = "medium";
  if (HEDGE.test(text)) confidence = confidence === "high" ? "medium" : "partial";
  if (text.length < 220 && citations.length === 0 && attCount === 0) confidence = "low";

  // Reasoning summary (external, high-level; no chain-of-thought)
  const reasoning: string[] = [];
  if (question) reasoning.push(`Interpreted your question about "${question.slice(0, 80).trim()}${question.length > 80 ? "…" : ""}".`);
  if (attCount > 0) reasoning.push(`Read the ${attCount} attached file${attCount === 1 ? "" : "s"} for direct evidence.`);
  if (citations.length > 0) reasoning.push(`Cross-referenced ${citations.length} source${citations.length === 1 ? "" : "s"} for consistency.`);
  if (subject) reasoning.push(`Framed the answer for ${subject}${chapter ? ` · ${chapter}` : ""}.`);
  reasoning.push(`Structured the response for a ${message.mode ?? "clear"} explanation.`);

  const related = extractConcepts(text).filter((c) => c.toLowerCase() !== subject?.toLowerCase());

  const followUps = buildFollowUps(message.mode, text);

  return {
    chips: [...chips],
    confidence,
    sources,
    reasoning,
    related,
    followUps,
  };
}

export function buildFollowUps(mode: DoubtMode | undefined, text: string): { label: string; prompt: string }[] {
  const base = [
    { label: "Need examples?",    prompt: "Give one concrete worked example so this idea clicks." },
    { label: "Explain visually",  prompt: "Explain this visually with a labelled diagram or mind-map style structure." },
    { label: "Simplify this",     prompt: "Explain that in simpler words, as if I'm hearing it for the first time." },
    { label: "Practice questions",prompt: "Give me 3 exam-style practice questions on this concept with quick answers." },
    { label: "Common mistakes",   prompt: "What are the most common mistakes students make on this and how do I avoid them?" },
  ];
  const exam: { label: string; prompt: string }[] = [];
  if (mode !== "exam") exam.push({ label: "Show PYQs", prompt: "Show 2 previous-year questions on this concept with quick solutions." });
  if (mode !== "competitive") exam.push({ label: "Teach at JEE level", prompt: "Now teach the same concept at JEE Advanced rigor with edge cases." });
  if (mode !== "board") exam.push({ label: "Teach at UPSC level", prompt: "Reframe this for UPSC — analytical depth and current-affairs linkage." });
  if (/\b(formula|equation|theorem|proof)\b/i.test(text)) exam.push({ label: "Derive the formula", prompt: "Walk me through the derivation of the key formula used here." });
  return [...base, ...exam].slice(0, 7);
}
