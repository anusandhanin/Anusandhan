/**
 * Subject-aware asset library + shape catalog. Uses lucide-react icons —
 * curated per subject; no generic emoji packs.
 */
import {
  Dna, Microscope, Leaf, HeartPulse, FlaskConical, Atom, TestTube,
  Zap, Waves, Magnet, Radio, Cpu, Database, Binary, Network, Server,
  Landmark, Crown, Scroll, Globe, Mountain, Waves as River,
  Sigma, PiSquare, Divide, Calculator,
  Circle, Square, Triangle, Diamond, Hexagon, Cloud, ArrowRight,
  ChevronRight, Cylinder, FileText, Folder, StickyNote, MessageSquare,
  GitBranch, Minus,
} from "lucide-react";
import type { ComponentType } from "react";

export type AssetSubject =
  | "biology" | "chemistry" | "physics" | "computer-science"
  | "history" | "geography" | "mathematics" | "general";

export type AssetDef = {
  id: string;
  label: string;
  subject: AssetSubject;
  icon: ComponentType<{ className?: string }>;
};

export const SUBJECT_ASSETS: AssetDef[] = [
  { id: "dna", label: "DNA", subject: "biology", icon: Dna },
  { id: "cell", label: "Cell", subject: "biology", icon: Microscope },
  { id: "leaf", label: "Leaf", subject: "biology", icon: Leaf },
  { id: "heart", label: "Heart", subject: "biology", icon: HeartPulse },
  { id: "microscope", label: "Microscope", subject: "biology", icon: Microscope },

  { id: "beaker", label: "Beaker", subject: "chemistry", icon: FlaskConical },
  { id: "atom", label: "Atom", subject: "chemistry", icon: Atom },
  { id: "tube", label: "Test tube", subject: "chemistry", icon: TestTube },

  { id: "circuit", label: "Circuit", subject: "physics", icon: Zap },
  { id: "wave", label: "Wave", subject: "physics", icon: Waves },
  { id: "magnet", label: "Magnet", subject: "physics", icon: Magnet },
  { id: "radio", label: "Radio", subject: "physics", icon: Radio },

  { id: "cpu", label: "CPU", subject: "computer-science", icon: Cpu },
  { id: "database", label: "Database", subject: "computer-science", icon: Database },
  { id: "binary", label: "Binary", subject: "computer-science", icon: Binary },
  { id: "network", label: "Network", subject: "computer-science", icon: Network },
  { id: "server", label: "Server", subject: "computer-science", icon: Server },

  { id: "temple", label: "Temple", subject: "history", icon: Landmark },
  { id: "crown", label: "Crown", subject: "history", icon: Crown },
  { id: "scroll", label: "Scroll", subject: "history", icon: Scroll },

  { id: "globe", label: "Globe", subject: "geography", icon: Globe },
  { id: "mountain", label: "Mountain", subject: "geography", icon: Mountain },
  { id: "river", label: "River", subject: "geography", icon: River },

  { id: "sigma", label: "Sum", subject: "mathematics", icon: Sigma },
  { id: "pi", label: "Pi", subject: "mathematics", icon: PiSquare },
  { id: "divide", label: "Divide", subject: "mathematics", icon: Divide },
  { id: "calc", label: "Calculator", subject: "mathematics", icon: Calculator },
];

export const SUBJECT_LABELS: Record<AssetSubject, string> = {
  biology: "Biology",
  chemistry: "Chemistry",
  physics: "Physics",
  "computer-science": "Computer Science",
  history: "History",
  geography: "Geography",
  mathematics: "Mathematics",
  general: "General",
};

export type ShapeDef = {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

export const SHAPES: ShapeDef[] = [
  { id: "circle", label: "Circle", icon: Circle },
  { id: "square", label: "Square", icon: Square },
  { id: "triangle", label: "Triangle", icon: Triangle },
  { id: "diamond", label: "Diamond", icon: Diamond },
  { id: "hexagon", label: "Hexagon", icon: Hexagon },
  { id: "cloud", label: "Cloud", icon: Cloud },
  { id: "arrow", label: "Arrow", icon: ArrowRight },
  { id: "chevron", label: "Chevron", icon: ChevronRight },
  { id: "cylinder", label: "Cylinder", icon: Cylinder },
  { id: "database", label: "Database", icon: Database },
  { id: "decision", label: "Decision", icon: Diamond },
  { id: "process", label: "Process", icon: Square },
  { id: "document", label: "Document", icon: FileText },
  { id: "folder", label: "Folder", icon: Folder },
  { id: "sticky", label: "Sticky Note", icon: StickyNote },
  { id: "speech", label: "Speech", icon: MessageSquare },
  { id: "connector", label: "Connector", icon: GitBranch },
  { id: "divider", label: "Divider", icon: Minus },
];
