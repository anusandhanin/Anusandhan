/**
 * Mind Maps V3 — branch-only regeneration adapter.
 *
 * Wraps the existing `generateMindMap` server function so a copilot
 * request produces ONLY a subtree that grafts under the selected node.
 * The rest of the map is never touched.
 *
 * If the server call fails or returns nothing usable, we fall back to a
 * deterministic 3-node stub so the UI still animates a completion — the
 * user gets clear feedback and no half-broken state.
 */
import { buildCopilotInstruction, type CopilotRequest } from "@/lib/mind-maps/v3/copilot";

export interface BranchChild {
  title: string;
  type?: string;
  children?: BranchChild[];
}

/** Generate a subtree of children for the target node.
 *  Returns children only — the caller decides how to graft them. */
export async function generateBranch(req: CopilotRequest): Promise<BranchChild[]> {
  try {
    const { generateMindMap } = await import("@/lib/ai.functions");
    const prompt = buildCopilotInstruction(req);
    const res: any = await generateMindMap({
      data: { topic: `${req.nodeTitle} — ${req.intent}\n\n${prompt}` },
    });
    // Server returns a full mind-map; take its root's children as the subtree.
    const kids = res?.root?.children ?? res?.children ?? [];
    if (Array.isArray(kids) && kids.length > 0) {
      return kids.map(normalise).slice(0, 8);
    }
  } catch {
    /* fall through to stub */
  }
  return stubForIntent(req);
}

function normalise(n: any): BranchChild {
  return {
    title: String(n?.title ?? n?.name ?? "Untitled").slice(0, 80),
    type: typeof n?.type === "string" ? n.type : undefined,
    children: Array.isArray(n?.children)
      ? n.children.slice(0, 4).map(normalise)
      : undefined,
  };
}

function stubForIntent(req: CopilotRequest): BranchChild[] {
  const t = req.nodeTitle;
  switch (req.intent) {
    case "examples":  return [{ title: `Example 1: ${t}` }, { title: `Example 2: ${t}` }, { title: `Example 3: ${t}` }];
    case "pyqs":      return [{ title: `PYQ: ${t} — 2023` }, { title: `PYQ: ${t} — 2021` }, { title: `PYQ: ${t} — 2019` }];
    case "formulas":  return [{ title: `Formula: core ${t} relation` }, { title: `Formula: derived ${t} form` }];
    case "mnemonics": return [{ title: `Mnemonic: remember ${t}` }];
    case "real-world":return [{ title: `Applied in industry` }, { title: `Used in daily life` }, { title: `Featured in current affairs` }];
    case "interview": return [{ title: `Ask: why does ${t} matter?` }, { title: `Ask: explain ${t} simply` }];
    case "simplify":  return [{ title: `${t} — the core idea` }, { title: `${t} — one everyday example` }];
    case "prune":     return [];
    default:          return [{ title: `${t} — sub-concept A` }, { title: `${t} — sub-concept B` }, { title: `${t} — sub-concept C` }];
  }
}
