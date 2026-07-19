/**
 * Story Mode — narrative script for history / biology / economics topics.
 * Deterministic default; can be swapped with a model-backed narrator.
 */

import type { InteractiveNode } from "../types";

export interface StoryBeat {
  index: number;
  nodeId: string;
  paragraph: string;
  emphasis?: "hook" | "conflict" | "resolution" | "reflection";
}

export interface StoryScript {
  title: string;
  beats: StoryBeat[];
  wordCount: number;
}

export interface Narrator {
  narrate(nodes: InteractiveNode[], title: string): StoryScript;
}

const seedNarrator: Narrator = {
  narrate(nodes, title) {
    const sorted = [...nodes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const beats = sorted.map((n, i) => ({
      index: i,
      nodeId: n.id,
      paragraph: n.detail ?? `Then came ${n.label}, a turning point in the story.`,
      emphasis:
        (i === 0 ? "hook" :
          i === sorted.length - 1 ? "reflection" :
          i % 3 === 0 ? "conflict" : "resolution") as StoryBeat["emphasis"],
    }));
    return { title, beats, wordCount: beats.reduce((a, b) => a + b.paragraph.split(/\s+/).length, 0) };
  },
};

let narrator: Narrator = seedNarrator;
export function registerNarrator(n: Narrator): void { narrator = n; }

export function tellStory(nodes: InteractiveNode[], title: string): StoryScript {
  return narrator.narrate(nodes, title);
}
