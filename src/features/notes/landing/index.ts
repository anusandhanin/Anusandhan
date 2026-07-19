/**
 * Landing surface descriptors. The route renders these sections in order.
 * A first-time student never sees an empty dashboard — templates and
 * subject seeds fill the gap.
 */

export type LandingSectionId =
  | "hero" | "recent" | "pinned" | "continue"
  | "templates" | "subjects" | "collections"
  | "favorites" | "streak" | "activity";

export interface LandingSection {
  id: LandingSectionId;
  title: string;
  emptyCta: string;
}

export const LANDING_SECTIONS: readonly LandingSection[] = [
  { id: "hero", title: "Your notebook", emptyCta: "Create your first note" },
  { id: "continue", title: "Continue writing", emptyCta: "Start a new note" },
  { id: "recent", title: "Recent notes", emptyCta: "Recent notes appear here" },
  { id: "pinned", title: "Pinned", emptyCta: "Pin important notes for quick access" },
  { id: "templates", title: "Templates", emptyCta: "Pick a template to get started" },
  { id: "subjects", title: "Subjects", emptyCta: "Tag notes by subject" },
  { id: "collections", title: "Collections", emptyCta: "Group notes into collections" },
  { id: "favorites", title: "Favorites", emptyCta: "Star notes you revisit often" },
  { id: "streak", title: "Study streak", emptyCta: "Write today to start a streak" },
  { id: "activity", title: "Recent activity", emptyCta: "Your edits and revisions will show here" },
] as const;
