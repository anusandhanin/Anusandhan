/**
 * Template catalog — professionally designed layouts grouped by subject.
 * Consumed by the landing gallery and the generation wizard.
 */
import type { VisualType } from "../types";

export interface TemplateDef {
  id: string;
  label: string;
  visualType: VisualType;
  subject: string;
  emoji: string;
  description: string;
}

export const SUBJECT_TEMPLATES: TemplateDef[] = [
  { id: "phy-laws", label: "Newton's Laws", visualType: "comparison-cards", subject: "Physics", emoji: "🧲", description: "Side-by-side laws with examples" },
  { id: "chem-periodic", label: "Periodic Trends", visualType: "matrix", subject: "Chemistry", emoji: "⚗️", description: "Visual matrix of properties" },
  { id: "bio-photosynthesis", label: "Photosynthesis", visualType: "cycle", subject: "Biology", emoji: "🌱", description: "Full cycle diagram" },
  { id: "his-french-rev", label: "French Revolution", visualType: "timeline", subject: "History", emoji: "🏛", description: "Key events on a timeline" },
  { id: "econ-supply-demand", label: "Supply & Demand", visualType: "cause-effect", subject: "Economics", emoji: "📈", description: "Cause-effect flow" },
  { id: "upsc-polity", label: "Indian Polity Map", visualType: "hierarchy", subject: "UPSC", emoji: "🇮🇳", description: "Government structure tree" },
  { id: "rpsc-geo", label: "Rajasthan Geography", visualType: "mindmap", subject: "RPSC", emoji: "🗺", description: "Regions and features" },
  { id: "ssc-quant", label: "Quant Formulas", visualType: "formula-sheet", subject: "SSC", emoji: "🧮", description: "Formulas at a glance" },
  { id: "med-heart", label: "Human Heart", visualType: "anatomy", subject: "Medical", emoji: "❤️", description: "Labeled anatomy sheet" },
  { id: "eng-sdlc", label: "SDLC", visualType: "engineering-process", subject: "Engineering", emoji: "⚙️", description: "Software lifecycle stages" },
  { id: "math-calculus", label: "Calculus Recap", visualType: "revision-sheet", subject: "Mathematics", emoji: "∫", description: "One-page revision" },
  { id: "cs-os", label: "Operating Systems", visualType: "hierarchy", subject: "Computer Science", emoji: "💻", description: "OS component hierarchy" },
  { id: "ai-nn", label: "Neural Networks", visualType: "process", subject: "AI", emoji: "🧠", description: "Forward + backward pass" },
  { id: "ml-algo", label: "ML Algorithms", visualType: "comparison-table", subject: "Machine Learning", emoji: "🤖", description: "Compare model families" },
];

export function templatesBySubject(): Record<string, TemplateDef[]> {
  return SUBJECT_TEMPLATES.reduce<Record<string, TemplateDef[]>>((acc, t) => {
    (acc[t.subject] ||= []).push(t);
    return acc;
  }, {});
}
