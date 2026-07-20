/**
 * Mind Maps V3 — canvas integration layer.
 *
 * Mounts the floating Copilot Dock, the Completion Overlay, and the
 * keyboard shortcuts. Owns the branch-only merge so the caller (the big
 * editor route) stays declarative. The full map is NEVER regenerated
 * from here — every copilot action grafts a subtree under the selected
 * node and animates the new nodes into place with the caller's own
 * layout engine.
 */
import * as React from "react";
import { toast } from "sonner";
import { CopilotDock } from "./copilot-dock";
import { CompletionOverlay } from "./completion-overlay";
import { generateBranch, type BranchChild } from "./branch-generator";
import type { CopilotRequest } from "@/lib/mind-maps/v3/copilot";
import type { CopilotIntent } from "@/lib/mind-maps/v3/types";
import { pathNarration, type GraphNode } from "@/lib/mind-maps/v3/graph";

/** Minimal tree contract the integration works against. The route's
 *  MindNode type satisfies this — no adapter needed. */
export interface AnyNode {
  id: string;
  title: string;
  children: AnyNode[];
  [key: string]: unknown;
}

export interface MindMapsIntegrationProps {
  /** Current root of the map. */
  root: AnyNode;
  /** Currently selected node id, if any. */
  selectedId: string | null;
  /** Whether the Copilot dock should be visible. */
  dockOpen: boolean;
  onCloseDock: () => void;
  /** Called with the merged root after a branch is grafted. The caller
   *  is responsible for pushing to its own undo history. */
  onMergeSubtree: (nextRoot: AnyNode, addedIds: string[]) => void;
  /** Factory the caller provides so new nodes carry the right defaults
   *  (color, type, etc.) for their layout. */
  makeChild: (title: string, parent: AnyNode) => AnyNode;
  /** Ordered node ids currently on the focus path — used by Story Mode. */
  focusPathIds?: string[];
}

export function MindMapsIntegration({
  root,
  selectedId,
  dockOpen,
  onCloseDock,
  onMergeSubtree,
  makeChild,
  focusPathIds,
}: MindMapsIntegrationProps) {
  const [busy, setBusy] = React.useState<CopilotIntent | null>(null);
  const [showComplete, setShowComplete] = React.useState(false);
  const [completeMsg, setCompleteMsg] = React.useState<{ title: string; subtitle: string } | null>(null);

  const selected = React.useMemo(
    () => (selectedId ? findNode(root, selectedId) : null),
    [root, selectedId],
  );

  const ancestors = React.useMemo(() => {
    if (!selected) return [];
    return ancestorTitles(root, selected.id);
  }, [root, selected]);

  const handleIntent = React.useCallback(
    async (req: CopilotRequest) => {
      if (!selected || busy) return;
      setBusy(req.intent);
      try {
        const branch = await generateBranch(req);
        if (req.intent === "prune") {
          // Prune keeps only the essential — for now just collapse extras.
          const next = updateNode(root, selected.id, (n) => ({
            ...n,
            children: (n.children ?? []).slice(0, 3),
          }));
          onMergeSubtree(next, []);
        } else if (branch.length === 0) {
          toast.info("Raman had nothing worth adding to this branch.");
        } else {
          const { root: next, addedIds } = graftSubtree(root, selected.id, branch, makeChild);
          onMergeSubtree(next, addedIds);
        }
        setCompleteMsg({
          title: "Branch updated",
          subtitle: "Only this branch changed. The rest of your map is intact.",
        });
        setShowComplete(true);
      } catch (err) {
        console.error("[mind-maps v3] copilot intent failed", err);
        toast.error("Raman couldn't complete that action. Try again.");
      } finally {
        setBusy(null);
      }
    },
    [selected, busy, root, onMergeSubtree, makeChild],
  );

  const dockNode = selected
    ? { id: selected.id, title: selected.title, ancestors, confidence: undefined }
    : null;

  return (
    <>
      <CopilotDock
        open={dockOpen && !!dockNode}
        onClose={onCloseDock}
        node={dockNode}
        busy={busy}
        onIntent={handleIntent}
      />
      <CompletionOverlay
        open={showComplete}
        onDone={() => setShowComplete(false)}
        title={completeMsg?.title ?? "Knowledge Map Complete"}
        subtitle={completeMsg?.subtitle ?? "Every branch, connected."}
        durationMs={1500}
      />
      {/* Story Mode side-effect: announce the narration order when a focus
          path is present. Reuses the existing pathNarration helper — no
          extra AI call. */}
      <StoryModeAnnouncer root={root} focusPathIds={focusPathIds} />
    </>
  );
}

/* --------------------------------- helpers -------------------------------- */

function findNode(root: AnyNode, id: string): AnyNode | null {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const hit = findNode(c, id);
    if (hit) return hit;
  }
  return null;
}

function ancestorTitles(root: AnyNode, id: string): string[] {
  const stack: AnyNode[] = [];
  const dfs = (n: AnyNode): boolean => {
    stack.push(n);
    if (n.id === id) return true;
    for (const c of n.children ?? []) if (dfs(c)) return true;
    stack.pop();
    return false;
  };
  return dfs(root) ? stack.slice(0, -1).map((n) => n.title) : [];
}

function updateNode(
  root: AnyNode,
  id: string,
  fn: (n: AnyNode) => AnyNode,
): AnyNode {
  if (root.id === id) return fn(root);
  return {
    ...root,
    children: (root.children ?? []).map((c) => updateNode(c, id, fn)),
  };
}

function graftSubtree(
  root: AnyNode,
  parentId: string,
  branch: BranchChild[],
  makeChild: (title: string, parent: AnyNode) => AnyNode,
): { root: AnyNode; addedIds: string[] } {
  const addedIds: string[] = [];
  const buildKids = (parent: AnyNode, kids: BranchChild[]): AnyNode[] => {
    return kids.map((k) => {
      const node = makeChild(k.title, parent);
      addedIds.push(node.id);
      if (k.children && k.children.length > 0) {
        node.children = buildKids(node, k.children);
      }
      return node;
    });
  };
  const next = updateNode(root, parentId, (n) => ({
    ...n,
    children: [...(n.children ?? []), ...buildKids(n, branch)],
  }));
  return { root: next, addedIds };
}

/** Renders nothing visible — announces path narration order via toast when
 *  the focus path changes. Keeps the story-mode wiring in one place. */
function StoryModeAnnouncer({
  root,
  focusPathIds,
}: {
  root: AnyNode;
  focusPathIds?: string[];
}) {
  const lastKey = React.useRef<string>("");
  React.useEffect(() => {
    if (!focusPathIds || focusPathIds.length < 2) return;
    const key = focusPathIds.join(">");
    if (key === lastKey.current) return;
    lastKey.current = key;
    const narration = pathNarration(root as GraphNode, focusPathIds);
    if (narration.length === 0) return;
    toast.message("Story Mode ready", {
      description: narration.map((n) => n.title).join(" → "),
    });
  }, [root, focusPathIds]);
  return null;
}

/** Public hook so the caller can register keyboard shortcuts against the
 *  currently-focused node. */
export function useMindMapShortcuts(opts: {
  hasSelection: boolean;
  onOpenCopilot: () => void;
  onExpand?: () => void;
  onCollapse?: () => void;
  onFocus?: () => void;
  onToggleHeatmap?: () => void;
  onToggleGraph?: () => void;
  onToggleStory?: () => void;
  onShowShortcuts?: () => void;
}) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key) {
        case " ":
          if (opts.hasSelection) { e.preventDefault(); opts.onOpenCopilot(); }
          break;
        case "Enter":
          if (opts.hasSelection && opts.onExpand) { e.preventDefault(); opts.onExpand(); }
          break;
        case "Delete":
        case "Backspace":
          if (opts.hasSelection && opts.onCollapse && e.key === "Delete") {
            e.preventDefault(); opts.onCollapse();
          }
          break;
        case "f": case "F":
          if (opts.onFocus) { opts.onFocus(); }
          break;
        case "h": case "H":
          if (opts.onToggleHeatmap) { opts.onToggleHeatmap(); }
          break;
        case "g": case "G":
          if (opts.onToggleGraph) { opts.onToggleGraph(); }
          break;
        case "s": case "S":
          if (opts.onToggleStory) { opts.onToggleStory(); }
          break;
        case "?":
          if (opts.onShowShortcuts) { opts.onShowShortcuts(); }
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [opts]);
}
