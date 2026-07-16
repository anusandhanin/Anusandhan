/**
 * Focus Profiles — declarative descriptors of what the interface
 * should look and feel like inside Focus Mode for a given class of
 * learning activity. Modules opt in by naming a profile
 * (`focusProfile: "reading"`) instead of forking the primitive.
 *
 * Profiles are purely data. The Focus Engine reads them; individual
 * modules never need to duplicate Focus Mode UI logic.
 */

export type FocusProfileId =
  | "reading" | "exam" | "canvas" | "chat"
  | "flashcards" | "video" | "presentation" | "coding" | "generic";

export type NotificationPolicy = "queue" | "urgent-only" | "all";
export type AnimationIntensity = "none" | "minimal" | "normal";

export interface FocusProfile {
  id: FocusProfileId;
  label: string;
  /** App chrome that stays visible (all others are hidden by CSS). */
  hideNavigation: boolean;
  hideSidebar: boolean;
  hideFooter: boolean;
  hideRecommendations: boolean;
  /** Floating tools this profile permits (module-defined ids). */
  allowedFloatingTools: readonly string[];
  toolbarPlacement: "top" | "bottom" | "left" | "right" | "none";
  contentMaxWidth: string;         // e.g. "72ch"
  typographyScale: number;         // 1 = base
  animations: AnimationIntensity;
  pointer: "default" | "reader";
  defaultZoom: number;             // 1 = 100%
  notificationPolicy: NotificationPolicy;
  analyticsCategory: string;
  /** Profile-specific keyboard shortcuts (registered lazily). */
  shortcutSet?: string;
}

const REGISTRY = new Map<FocusProfileId, FocusProfile>();

export function registerFocusProfile(profile: FocusProfile): void {
  REGISTRY.set(profile.id, profile);
}

export function getFocusProfile(id: FocusProfileId | undefined): FocusProfile {
  return REGISTRY.get(id ?? "generic") ?? REGISTRY.get("generic")!;
}

export function listFocusProfiles(): FocusProfile[] {
  return Array.from(REGISTRY.values());
}

/* -------------------------------- Defaults -------------------------------- */

const D = (p: FocusProfile) => (REGISTRY.set(p.id, p), p);

D({
  id: "generic", label: "Generic",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle"], toolbarPlacement: "top",
  contentMaxWidth: "80ch", typographyScale: 1, animations: "minimal",
  pointer: "default", defaultZoom: 1,
  notificationPolicy: "queue", analyticsCategory: "generic",
  shortcutSet: "global",
});
D({
  id: "reading", label: "Reading",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle", "reader-controls"], toolbarPlacement: "top",
  contentMaxWidth: "72ch", typographyScale: 1.05, animations: "none",
  pointer: "reader", defaultZoom: 1,
  notificationPolicy: "queue", analyticsCategory: "reading",
  shortcutSet: "reading",
});
D({
  id: "exam", label: "Exam",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle", "timer", "question-palette"], toolbarPlacement: "top",
  contentMaxWidth: "68ch", typographyScale: 1, animations: "none",
  pointer: "default", defaultZoom: 1,
  notificationPolicy: "urgent-only", analyticsCategory: "exam",
  shortcutSet: "exam",
});
D({
  id: "canvas", label: "Canvas",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle", "zoom", "pan", "tools"], toolbarPlacement: "left",
  contentMaxWidth: "100%", typographyScale: 1, animations: "minimal",
  pointer: "default", defaultZoom: 1,
  notificationPolicy: "queue", analyticsCategory: "canvas",
  shortcutSet: "canvas",
});
D({
  id: "chat", label: "Chat",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle"], toolbarPlacement: "none",
  contentMaxWidth: "48rem", typographyScale: 1, animations: "minimal",
  pointer: "default", defaultZoom: 1,
  notificationPolicy: "queue", analyticsCategory: "chat",
  shortcutSet: "global",
});
D({
  id: "flashcards", label: "Flashcards",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle", "progress"], toolbarPlacement: "top",
  contentMaxWidth: "44rem", typographyScale: 1.1, animations: "minimal",
  pointer: "default", defaultZoom: 1,
  notificationPolicy: "queue", analyticsCategory: "flashcards",
  shortcutSet: "flashcards",
});
D({
  id: "video", label: "Video",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle", "player"], toolbarPlacement: "bottom",
  contentMaxWidth: "100%", typographyScale: 1, animations: "minimal",
  pointer: "default", defaultZoom: 1,
  notificationPolicy: "queue", analyticsCategory: "video",
  shortcutSet: "global",
});
D({
  id: "presentation", label: "Presentation",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle"], toolbarPlacement: "none",
  contentMaxWidth: "100%", typographyScale: 1.15, animations: "minimal",
  pointer: "default", defaultZoom: 1,
  notificationPolicy: "urgent-only", analyticsCategory: "presentation",
  shortcutSet: "global",
});
D({
  id: "coding", label: "Coding",
  hideNavigation: true, hideSidebar: true, hideFooter: true, hideRecommendations: true,
  allowedFloatingTools: ["focus-toggle", "run", "console"], toolbarPlacement: "top",
  contentMaxWidth: "100%", typographyScale: 1, animations: "none",
  pointer: "default", defaultZoom: 1,
  notificationPolicy: "queue", analyticsCategory: "coding",
  shortcutSet: "global",
});
