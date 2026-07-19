/**
 * Live preview descriptors. The wizard preview panel consumes these
 * to render animated cards with real typography, icons, and arrows —
 * never lorem-ipsum placeholders.
 */

import { iconForSubject, type LucideIconName } from "../icons";

export interface PreviewNode {
  id: string;
  label: string;
  icon: LucideIconName;
  accent: "primary" | "success" | "warning" | "info";
  connectsTo?: string[];
}

export interface PreviewSpec {
  title: string;
  subject: string;
  visualType: string;
  nodes: PreviewNode[];
  arrows: { from: string; to: string; label?: string }[];
}

export function buildPreview(topic: string, subject: string, visualType: string): PreviewSpec {
  const icon = iconForSubject(subject);
  const base: PreviewNode[] = [
    { id: "n1", label: topic.split(" ").slice(0, 3).join(" ") || "Concept", icon, accent: "primary" },
    { id: "n2", label: "Key idea", icon: "Lightbulb", accent: "info" },
    { id: "n3", label: "Application", icon: "Wand2", accent: "success" },
    { id: "n4", label: "Common trap", icon: "Compass", accent: "warning" },
  ];
  const arrows =
    visualType === "timeline"
      ? [
          { from: "n1", to: "n2", label: "then" },
          { from: "n2", to: "n3", label: "then" },
          { from: "n3", to: "n4", label: "watch" },
        ]
      : visualType === "flowchart"
        ? [
            { from: "n1", to: "n2" },
            { from: "n2", to: "n3" },
            { from: "n2", to: "n4", label: "or" },
          ]
        : [
            { from: "n1", to: "n2" },
            { from: "n1", to: "n3" },
            { from: "n1", to: "n4" },
          ];
  return { title: topic || "Preview", subject, visualType, nodes: base, arrows };
}
