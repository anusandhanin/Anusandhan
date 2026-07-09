/**
 * Knowledge Workspace — sidebar model.
 *
 * Declarative panel/section registry the dockable Knowledge Sidebar reads
 * from. UI shell is out of scope for this slice; this module supplies the
 * data contract that the future React sidebar will render.
 */

export const KNOWLEDGE_SIDEBAR_SECTIONS = [
  "related-notes",
  "backlinks",
  "concept-graph",
  "prerequisites",
  "next-topics",
  "collections",
  "recently-connected",
] as const;

export type KnowledgeSidebarSectionId =
  (typeof KNOWLEDGE_SIDEBAR_SECTIONS)[number];

export type SidebarSection = {
  id: KnowledgeSidebarSectionId;
  label: string;
  description: string;
  defaultOpen: boolean;
  order: number;
};

export const KNOWLEDGE_SIDEBAR: Record<KnowledgeSidebarSectionId, SidebarSection> = {
  "related-notes":     { id: "related-notes",     label: "Related Notes",     description: "Notes that share concepts with what you're reading.", defaultOpen: true,  order: 1 },
  "backlinks":         { id: "backlinks",         label: "Backlinks",         description: "Notes that link into this one.",                     defaultOpen: true,  order: 2 },
  "concept-graph":     { id: "concept-graph",     label: "Concept Graph",     description: "Neighbouring concepts in the knowledge graph.",      defaultOpen: false, order: 3 },
  "prerequisites":     { id: "prerequisites",     label: "Prerequisites",     description: "Concepts you should master first.",                  defaultOpen: false, order: 4 },
  "next-topics":       { id: "next-topics",       label: "Next Topics",       description: "Concepts that build on this one.",                   defaultOpen: false, order: 5 },
  "collections":       { id: "collections",       label: "Collections",       description: "Smart and custom collections this note belongs to.", defaultOpen: false, order: 6 },
  "recently-connected":{ id: "recently-connected",label: "Recently Connected",description: "Targets you've linked or navigated to lately.",     defaultOpen: false, order: 7 },
};

export function listSidebarSections(): SidebarSection[] {
  return Object.values(KNOWLEDGE_SIDEBAR).sort((a, b) => a.order - b.order);
}
