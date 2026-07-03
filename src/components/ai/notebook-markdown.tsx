// Notebook-flavored markdown renderer.
// Extends the shared MarkdownView with:
//   • notebook typography (paper-friendly font sizes, ruled-line spacing)
//   • callout stickers via GFM blockquote syntax: `> [!type] Optional title`
//     Supported types: definition, important, remember, concept, exam,
//     mostasked, example, formula, summary, tip, warning, mnemonic.
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Children, isValidElement } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

type CalloutKind =
  | "definition" | "important" | "remember" | "concept" | "exam"
  | "mostasked" | "example" | "formula" | "summary" | "tip"
  | "warning" | "mnemonic";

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
};

const CALLOUT_RE = /^\s*\[!(\w+)\]\s*(.*)$/i;

// Extract plain leading text from the first paragraph child of a blockquote,
// so we can detect the `[!type] Title` marker.
function extractLeadText(children: ReactNode): { marker: string | null; rest: ReactNode[] } {
  const nodes = Children.toArray(children);
  const firstPara = nodes.find((n) => isValidElement(n) && (n.type === "p" || (n as any).props?.node?.tagName === "p"));
  if (!firstPara || !isValidElement(firstPara)) return { marker: null, rest: nodes };
  const paraChildren = Children.toArray((firstPara.props as any).children);
  const firstText = paraChildren[0];
  if (typeof firstText !== "string") return { marker: null, rest: nodes };
  const m = firstText.match(CALLOUT_RE);
  if (!m) return { marker: null, rest: nodes };
  // Strip the marker line; keep the remainder of that paragraph and later blocks.
  const remainderFirstLine = m[2] ?? "";
  const restOfPara = paraChildren.slice(1);
  const rebuiltPara =
    remainderFirstLine || restOfPara.length
      ? [
          <p key="__cohead">
            {remainderFirstLine}
            {restOfPara}
          </p>,
        ]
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
  const normalized = text
    // Support LaTeX bracket delimiters that remark-math doesn't parse natively.
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `$$\n${eq.trim()}\n$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, eq) => `$${eq.trim()}$`);

  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
        components={{ blockquote: NotebookBlockquote }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
