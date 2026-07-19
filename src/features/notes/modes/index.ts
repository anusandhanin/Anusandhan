/**
 * Study modes. Each mode adjusts chrome density, keyboard bindings,
 * and Raman prominence without changing note content.
 */

import type { StudyMode } from "../types";

export interface ModeDefinition {
  id: StudyMode;
  label: string;
  description: string;
  showsSidebars: boolean;
  showsRaman: boolean;
  readOnly: boolean;
}

export const MODES: Record<StudyMode, ModeDefinition> = {
  writing:            { id: "writing",            label: "Writing",            description: "Full editor, all panels available.",         showsSidebars: true,  showsRaman: true,  readOnly: false },
  reading:            { id: "reading",            label: "Reading",            description: "Optimized typography, no editing chrome.",   showsSidebars: false, showsRaman: true,  readOnly: true  },
  focus:              { id: "focus",              label: "Focus",              description: "Center-lock the current block, dim rest.",   showsSidebars: false, showsRaman: false, readOnly: false },
  revision:           { id: "revision",           label: "Revision",           description: "Mastery overlay + spaced highlights.",       showsSidebars: true,  showsRaman: true,  readOnly: true  },
  presentation:       { id: "presentation",       label: "Presentation",       description: "Full-screen slide-style rendering.",         showsSidebars: false, showsRaman: false, readOnly: true  },
  print:              { id: "print",              label: "Print",              description: "Ink-saver, high-contrast, paginated.",       showsSidebars: false, showsRaman: false, readOnly: true  },
  "distraction-free": { id: "distraction-free",   label: "Distraction-free",   description: "Hide everything except the current paragraph.", showsSidebars: false, showsRaman: false, readOnly: false },
};

export function listModes(): ModeDefinition[] {
  return Object.values(MODES);
}
