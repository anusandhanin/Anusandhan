/**
 * Knowledge Workspace — navigation history.
 *
 * A bounded, browser-like back/forward stack for jumps between notes,
 * concepts, chapters, PYQs and mocks. Publishes `knowledge.navigation`
 * events so observability + workflow can react.
 */

import {
  publishKnowledgeEvent,
  KNOWLEDGE_EVENTS,
} from "./knowledge-events";
import type { NoteTargetKind } from "./note-relations";

export type NavTarget = {
  kind: NoteTargetKind;
  id: string;
  label?: string;
};

export type NavEntry = NavTarget & {
  visited_at: string;
  correlation_id?: string;
};

const MAX = 100;

export class NavigationHistory {
  private stack: NavEntry[] = [];
  private index = -1;

  push(target: NavTarget, opts: { user_id: string; correlation_id?: string; source?: string } ): NavEntry {
    // truncate any forward history when navigating from a middle point
    if (this.index < this.stack.length - 1) {
      this.stack = this.stack.slice(0, this.index + 1);
    }
    const entry: NavEntry = {
      ...target,
      visited_at: new Date().toISOString(),
      correlation_id: opts.correlation_id,
    };
    this.stack.push(entry);
    if (this.stack.length > MAX) this.stack.shift();
    this.index = this.stack.length - 1;
    publishKnowledgeEvent({
      user_id: opts.user_id,
      name: KNOWLEDGE_EVENTS.Navigation,
      correlation_id: opts.correlation_id,
      payload: {
        kind: target.kind,
        id: target.id,
        source: opts.source ?? "manual",
        direction: "forward",
      },
    });
    return entry;
  }

  back(): NavEntry | null {
    if (this.index <= 0) return null;
    this.index -= 1;
    return this.stack[this.index];
  }

  forward(): NavEntry | null {
    if (this.index >= this.stack.length - 1) return null;
    this.index += 1;
    return this.stack[this.index];
  }

  current(): NavEntry | null {
    return this.index >= 0 ? this.stack[this.index] : null;
  }

  canGoBack(): boolean { return this.index > 0; }
  canGoForward(): boolean { return this.index < this.stack.length - 1; }

  entries(): NavEntry[] { return this.stack.slice(); }
  reset(): void { this.stack = []; this.index = -1; }
}

export const navigationHistory = new NavigationHistory();
