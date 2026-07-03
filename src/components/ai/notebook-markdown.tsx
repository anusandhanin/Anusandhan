// Notebook-flavored markdown renderer.
// Extras beyond standard markdown:
//   • Callouts via GFM blockquote `> [!kind] Title`
//   • Callouts via `:::kind Title` ... `:::` fence syntax
//   • Real highlighter marker via `==text==` (default yellow) or
//     `=={color}text==` where color ∈ y/g/b/p/o
//     (yellow=concept, green=formula, blue=definition, pink=date, orange=exam)
//   • Any stray `[!kind]` tokens left in prose are stripped so raw AI syntax
//     never leaks to users.
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Children, isValidElement } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

type CalloutKind =
  | "definition" | "important" | "remember" | "concept" | "exam"
  | "mostasked" | "example" | "formula" | "summary" | "tip"
  | "warning" | "mnemonic" | "sticky";

const CALLOUTS: Record<CalloutKind, { icon: string; label: string }> = {
  definition: { icon: "📘", label: "Definition" },
  important:  { icon: "💡", label: "Important" },
  remember:   { icon: "⚠️", label: "Remember" },
  concept:    { icon: "🧠", label: "Concept" },
  exam:       { icon: "📌", label: "Exam Tip" },
  mostasked:  { icon: "⭐", label: "Most Asked" },
  example:    { icon: "🧪", label: "Example" },
  formula:    { icon: "📊", label: "Formula" },
  summary:    { icon: "📖", label: "Summary" },
  tip:        { icon: "💡", label: "Tip" },
  warning:    { icon: "⚠️", label: "Warning" },
  mnemonic:   { icon: "🎯", label: "Mnemonic" },
  sticky:     { icon: "🟨", label: "Sticky Note" },
};

const CALLOUT_RE = /^\s*\[!(\w+)\]\s*(.*)$/i;

const HIGHLIGHT_COLORS: Record<string, string> = {
  y: "yellow", g: "green", b: "blue", p: "pink", o: "orange",
};

/** Pre-normalize markdown:
 *  • Convert `:::kind Title\n...\n:::` fenced callouts to blockquote form.
 *  • Convert `==text==` marker syntax to `<mark class="hl hl--yellow">text</mark>`.
 *  • Strip any leftover bare `[!kind]` tokens that slipped outside a blockquote.
 *  • Rewrite LaTeX bracket delimiters that remark-math doesn't handle.
 */
function normalizeText(text: string): string {
  let out = text;

  // Fenced ::: callouts → blockquote with [!kind]
  out = out.replace(
    /^:::[ \t]*([a-zA-Z]+)([^\n]*)\n([\s\S]*?)\n:::[ \t]*$/gm,
    (_m, kind: string, title: string, body: string) => {
      const cleanTitle = title.trim();
      const head = `> [!${kind.toLowerCase()}]${cleanTitle ? " " + cleanTitle : ""}`;
      const quoted = body
        .split("\n")
        .map((l) => (l.length ? "> " + l : ">"))
        .join("\n");
      return `${head}\n${quoted}`;
    },
  );

  // Highlighter marker: ==text==  or  ==y:text==
  out = out.replace(
    /==([ygbpo]):([^=\n][^=\n]*?)==/g,
    (_m, c: string, inner: string) =>
      `<mark class="hl hl--${HIGHLIGHT_COLORS[c] ?? "yellow"}">${inner}</mark>`,
  );
  out = out.replace(
    /==([^=\n][^=\n]*?)==/g,
    (_m, inner: string) => `<mark class="hl hl--yellow">${inner}</mark>`,
  );

  // Strip stray [!kind] tokens outside blockquotes so raw syntax never shows.
  out = out.replace(/^(?!>)\s*\[![a-zA-Z]+\][^\n]*\n?/gm, "");

  // LaTeX \[...\] → $$...$$ and \(...\) → $...$
  out = out
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `$$\n${eq.trim()}\n$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, eq) => `$${eq.trim()}$`);

  return out;
}

function extractLeadText(children: ReactNode): { marker: string | null; rest: ReactNode[] } {
  const nodes = Children.toArray(children);
  const firstPara = nodes.find((n) => isValidElement(n) && (n.type === "p" || (n as any).props?.node?.tagName === "p"));
  if (!firstPara || !isValidElement(firstPara)) return { marker: null, rest: nodes };
  const paraChildren = Children.toArray((firstPara.props as any).children);
  const firstText = paraChildren[0];
  if (typeof firstText !== "string") return { marker: null, rest: nodes };
  const m = firstText.match(CALLOUT_RE);
  if (!m) return { marker: null, rest: nodes };
  const remainderFirstLine = m[2] ?? "";
  const restOfPara = paraChildren.slice(1);
  const rebuiltPara =
    remainderFirstLine || restOfPara.length
      ? [<p key="__cohead">{remainderFirstLine}{restOfPara}</p>]
      : [];
  const remaining = nodes.filter((n) => n !== firstPara);
  return { marker: `[!${m[1]}] ${m[2] ?? ""}`.trim(), rest: [...rebuiltPara, ...remaining] };
}

function Callout({ kind, title, children }: { kind: CalloutKind; title?: string; children: ReactNode }) {
  const meta = CALLOUTS[kind] ?? CALLOUTS.important;
  return (
    <aside className={`notebook-callout notebook-callout--${kind}`}>
      <span className="notebook-callout__icon" aria-hidden>{meta.icon}</span>
      <span className="notebook-callout__title">{title?.trim() || meta.label}</span>
      {children}
    </aside>
  );
}

function NotebookBlockquote(props: ComponentPropsWithoutRef<"blockquote">) {
  const { marker, rest } = extractLeadText(props.children);
  if (marker) {
    const m = marker.match(CALLOUT_RE)!;
    const kind = m[1].toLowerCase() as CalloutKind;
    if (CALLOUTS[kind]) return <Callout kind={kind} title={m[2]}>{rest}</Callout>;
  }
  return <blockquote>{props.children}</blockquote>;
}

export function NotebookMarkdown({ text, className }: { text: string; className?: string }) {
  const normalized = normalizeText(text);
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeRaw, rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
        components={{ blockquote: NotebookBlockquote }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
