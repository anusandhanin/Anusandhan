// Notebook-flavored markdown renderer.
// Features:
//   • Callout stickers via GFM blockquote syntax: `> [!type] Optional title`
//   • Legacy syntax normalization: `:::type ... :::` and bare `[!type]` lines
//     get converted into blockquote callouts so raw AI syntax never leaks.
//   • Handwritten teacher annotations: `> [!note] Very Important`
//   • Sticky notes: `> [!sticky] Shortcut` (also sticky-yellow/blue/green/pink/red)
//   • Highlighter marker: `==text==` (yellow), `==green:text==`, blue/pink/orange
//   • Hand-drawn diagrams: ```svg fenced blocks are rendered inline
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
  | "warning" | "mnemonic"
  | "note" | "annotate"
  | "sticky" | "sticky-yellow" | "sticky-blue" | "sticky-green" | "sticky-pink" | "sticky-red";

const CALLOUTS: Record<string, { icon: string; label: string; className: string }> = {
  definition: { icon: "📘", label: "Definition", className: "notebook-callout--definition" },
  important:  { icon: "💡", label: "Important",  className: "notebook-callout--important" },
  remember:   { icon: "⚠️", label: "Remember",   className: "notebook-callout--remember" },
  concept:    { icon: "🧠", label: "Concept",    className: "notebook-callout--concept" },
  exam:       { icon: "📌", label: "Exam Tip",   className: "notebook-callout--exam" },
  mostasked:  { icon: "⭐", label: "Most Asked", className: "notebook-callout--mostasked" },
  example:    { icon: "🧪", label: "Example",    className: "notebook-callout--example" },
  formula:    { icon: "📊", label: "Formula",    className: "notebook-callout--formula" },
  summary:    { icon: "📖", label: "Summary",    className: "notebook-callout--summary" },
  tip:        { icon: "💡", label: "Tip",        className: "notebook-callout--tip" },
  warning:    { icon: "⚠️", label: "Warning",    className: "notebook-callout--warning" },
  mnemonic:   { icon: "🎯", label: "Mnemonic",   className: "notebook-callout--mnemonic" },
};

const STICKY_KINDS = new Set(["sticky", "sticky-yellow", "sticky-blue", "sticky-green", "sticky-pink", "sticky-red"]);
const NOTE_KINDS = new Set(["note", "annotate"]);
const CALLOUT_RE = /^\s*\[!([\w-]+)\]\s*(.*)$/i;

// ---------- Preprocessing ----------

const HL_COLORS = new Set(["yellow", "green", "blue", "pink", "orange"]);

/** Escape HTML-hostile chars but keep it minimal. */
function escapeAttr(s: string) {
  return s.replace(/"/g, "&quot;");
}

/**
 * Normalize raw AI syntax into blockquote callouts + inline HTML marks:
 *   :::type Title      ->  > [!type] Title
 *   body                    > body
 *   :::                     (removed)
 *
 *   bare `[!type] title` line (missing `>`)  ->  `> [!type] title`
 *   ==text==                                 ->  <mark class="hl-yellow">text</mark>
 *   ==color:text==                           ->  <mark class="hl-color">text</mark>
 */
function normalize(md: string): string {
  const src = md
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `$$\n${eq.trim()}\n$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, eq) => `$${eq.trim()}$`);

  // Convert ::: fences to blockquotes. Skip fenced code blocks (```...```).
  const lines = src.split("\n");
  const out: string[] = [];
  let inCode = false;
  let inFence: string | null = null; // callout kind for current ::: block
  for (const raw of lines) {
    const line = raw;
    const fenceCode = /^```/.test(line.trim());
    if (fenceCode) {
      inCode = !inCode;
      out.push(line);
      continue;
    }
    if (inCode) { out.push(line); continue; }

    const openFence = line.match(/^\s*:::\s*([\w-]+)\s*(.*)$/);
    const closeFence = /^\s*:::\s*$/.test(line);
    if (openFence && !inFence) {
      inFence = openFence[1].toLowerCase();
      const title = (openFence[2] ?? "").trim();
      out.push(`> [!${inFence}]${title ? " " + title : ""}`);
      continue;
    }
    if (closeFence && inFence) { inFence = null; out.push(""); continue; }
    if (inFence) { out.push(`> ${line}`); continue; }

    // Bare `[!type]` line without the `>` prefix.
    if (/^\s*\[!/.test(line)) { out.push(`> ${line.trim()}`); continue; }

    out.push(line);
  }

  let joined = out.join("\n");

  // Highlighter marks (skip inside code fences — remark parses code first anyway,
  // but this avoids touching indented code too).
  joined = joined.replace(/==([a-z]+):([^\n=]+?)==/gi, (_, color: string, text: string) => {
    const c = HL_COLORS.has(color.toLowerCase()) ? color.toLowerCase() : "yellow";
    return `<mark class="hl-${c}">${text}</mark>`;
  });
  joined = joined.replace(/==([^\n=][^\n=]*?)==/g, (_, text: string) =>
    `<mark class="hl-yellow">${text}</mark>`);

  return joined;
}

// ---------- Callout rendering ----------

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

function StandardCallout({ kind, title, children }: { kind: string; title?: string; children: ReactNode }) {
  const meta = CALLOUTS[kind] ?? CALLOUTS.important;
  return (
    <aside className={`notebook-callout ${meta.className}`}>
      <span className="notebook-callout__icon" aria-hidden>{meta.icon}</span>
      <span className="notebook-callout__title">{title?.trim() || meta.label}</span>
      {children}
    </aside>
  );
}

function Sticky({ kind, title, children }: { kind: string; title?: string; children: ReactNode }) {
  const color = kind === "sticky" ? "yellow" : kind.replace("sticky-", "");
  return (
    <aside className={`notebook-sticky notebook-sticky--${color}`} role="note">
      {title?.trim() ? <span className="notebook-sticky__title">{title}</span> : null}
      <div className="notebook-sticky__body">{children}</div>
    </aside>
  );
}

function Annotation({ title, children }: { title?: string; children: ReactNode }) {
  // Handwritten teacher annotation. Title becomes the loud text; body is optional.
  return (
    <aside className="notebook-annotate" role="note" aria-label="Teacher annotation">
      <span className="notebook-annotate__mark" aria-hidden>✍</span>
      <span className="notebook-annotate__text">{title?.trim() || "Note"}</span>
      {children ? <div className="notebook-annotate__body">{children}</div> : null}
    </aside>
  );
}

function NotebookBlockquote(props: ComponentPropsWithoutRef<"blockquote">) {
  const { marker, rest } = extractLeadText(props.children);
  if (marker) {
    const m = marker.match(CALLOUT_RE)!;
    const kind = m[1].toLowerCase();
    const title = m[2];
    if (NOTE_KINDS.has(kind)) return <Annotation title={title}>{rest}</Annotation>;
    if (STICKY_KINDS.has(kind)) return <Sticky kind={kind} title={title}>{rest}</Sticky>;
    if (CALLOUTS[kind]) return <StandardCallout kind={kind} title={title}>{rest}</StandardCallout>;
  }
  return <blockquote>{props.children}</blockquote>;
}

// Inline SVG diagrams via ```svg fences.
function CodeBlock(props: ComponentPropsWithoutRef<"code"> & { inline?: boolean }) {
  const { inline, className, children, ...rest } = props;
  if (!inline && typeof className === "string" && /language-svg/.test(className)) {
    const svg = String(children).trim();
    return (
      <figure
        className="notebook-diagram"
        aria-label="Diagram"
        // Trusted: this content originates from Raman's response through our own gateway.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    );
  }
  return <code className={className} {...rest}>{children}</code>;
}

export function NotebookMarkdown({ text, className }: { text: string; className?: string }) {
  const normalized = normalize(text);
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeRaw, rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
        components={{
          blockquote: NotebookBlockquote,
          code: CodeBlock as any,
          // Ensure sanitized <mark class="hl-*"> renders our styled highlighter.
          mark: ({ className: cls, children }) => (
            <mark className={cls ?? "hl-yellow"}>{children}</mark>
          ),
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
