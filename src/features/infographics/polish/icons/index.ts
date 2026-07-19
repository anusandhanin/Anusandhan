/**
 * Subject-aware icon language. Names map to `lucide-react` component names
 * so consumers can `import * as Lucide from "lucide-react"` and resolve
 * `Lucide[iconFor(subject)]`. No emoji anywhere.
 */

export type LucideIconName =
  | "Atom" | "FlaskConical" | "Leaf" | "Landmark" | "Scale" | "Globe"
  | "Coins" | "Cpu" | "Sigma" | "BookOpen" | "GraduationCap" | "Sparkles"
  | "Lightbulb" | "Compass" | "Microscope" | "Building2" | "Gavel"
  | "TrendingUp" | "Palette" | "Layers" | "Timer" | "Wand2";

export function iconForSubject(subject: string | null | undefined): LucideIconName {
  const s = (subject ?? "").toLowerCase();
  if (s.includes("bio")) return "Leaf";
  if (s.includes("chem")) return "FlaskConical";
  if (s.includes("phys")) return "Atom";
  if (s.includes("math")) return "Sigma";
  if (s.includes("hist")) return "Landmark";
  if (s.includes("polit") || s.includes("civic")) return "Gavel";
  if (s.includes("econ")) return "TrendingUp";
  if (s.includes("geo")) return "Globe";
  if (s.includes("comp") || s.includes("cs")) return "Cpu";
  if (s.includes("art") || s.includes("design")) return "Palette";
  return "BookOpen";
}

export function iconForExam(exam: string | null | undefined): LucideIconName {
  const e = (exam ?? "").toLowerCase();
  if (e.includes("upsc")) return "Landmark";
  if (e.includes("jee")) return "Atom";
  if (e.includes("neet")) return "Microscope";
  if (e.includes("cat")) return "TrendingUp";
  if (e.includes("gate")) return "Cpu";
  if (e.includes("ssc")) return "Building2";
  return "GraduationCap";
}

export function iconForAction(action: string): LucideIconName {
  const a = action.toLowerCase();
  if (a.includes("generate") || a.includes("ai")) return "Wand2";
  if (a.includes("timer") || a.includes("time")) return "Timer";
  if (a.includes("layer")) return "Layers";
  if (a.includes("theme") || a.includes("palette")) return "Palette";
  if (a.includes("insight") || a.includes("tip")) return "Lightbulb";
  return "Sparkles";
}

export const ICON_SIZE_TOKENS = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
} as const;
