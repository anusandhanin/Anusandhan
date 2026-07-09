/**
 * Study Workspace — presets.
 *
 * Presets are named layouts. Built-ins are frozen; users may save custom
 * presets which get persisted alongside the active layout.
 */

import { addPanel, emptyLayout, type WorkspaceLayout } from "./workspace-layout";

export type WorkspacePresetId =
  | "reading" | "revision" | "practice" | "mock-review"
  | "ai-tutor" | "notes" | "research" | "focus"
  | (string & {});

export type WorkspacePreset = {
  id: WorkspacePresetId;
  label: string;
  description?: string;
  build(): WorkspaceLayout;
};

function base(preset: WorkspacePresetId): WorkspaceLayout {
  let l = emptyLayout(preset);
  l = addPanel(l, "outline", "left", 100);
  l = addPanel(l, "reader", "center", 100);
  return l;
}

export const BUILTIN_PRESETS: WorkspacePreset[] = [
  { id: "reading",     label: "Reading",     description: "Reader + Outline + AI",
    build: () => { let l = base("reading");     l = addPanel(l, "raman", "right", 100); return l; } },
  { id: "revision",    label: "Revision",    description: "Reader + Flashcards + Notes",
    build: () => { let l = base("revision");    l = addPanel(l, "notes", "right", 60); l = addPanel(l, "flashcards", "right", 40); return l; } },
  { id: "practice",    label: "Practice",    description: "Reader + Scratchpad + Calculator",
    build: () => { let l = base("practice");    l = addPanel(l, "scratchpad", "bottom", 40); l = addPanel(l, "calculator", "float", 100); return l; } },
  { id: "mock-review", label: "Mock Review", description: "Reader + Raman + Notes",
    build: () => { let l = base("mock-review"); l = addPanel(l, "raman", "right", 50); l = addPanel(l, "notes", "right", 50); return l; } },
  { id: "ai-tutor",    label: "AI Tutor",    description: "Reader + Raman full-height",
    build: () => { let l = base("ai-tutor");    l = addPanel(l, "raman", "right", 100); return l; } },
  { id: "notes",       label: "Notes",       description: "Reader + Notes editor",
    build: () => { let l = base("notes");       l = addPanel(l, "notes", "right", 100); return l; } },
  { id: "research",    label: "Research",    description: "Reader + Resources + Notes",
    build: () => { let l = base("research");    l = addPanel(l, "resources", "left", 100); l = addPanel(l, "notes", "right", 100); return l; } },
  { id: "focus",       label: "Focus",       description: "Reader only",
    build: () => emptyLayout("focus") },
];

export function getPreset(id: WorkspacePresetId): WorkspacePreset | undefined {
  return BUILTIN_PRESETS.find((p) => p.id === id);
}

export function loadPreset(id: WorkspacePresetId): WorkspaceLayout {
  const preset = getPreset(id);
  if (preset) return preset.build();
  let l = emptyLayout("reading");
  l = addPanel(l, "reader", "center", 100);
  return l;
}
