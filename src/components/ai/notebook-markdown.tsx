// Notebook-flavored markdown renderer.
// Phase 13.2 hardening:
//   • Sanitizes LLM output — strips "[object Object]", stray "undefined" /
//     "null" tokens, orphaned ```json fences, and empty callout bodies.
//   • Extended callout kinds: recap, quiz, memory, didyouknow, mistake,
//     insight, takeaway — all render with premium sticker styling.
//   • Sticky notes get deterministic-but-varied rotation so they feel
//     naturally placed without re-randomizing on every render.
//   • Callout renderer skips output entirely when both title and body are
//     empty (prevents ghost stickers from broken JSON).
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Children, isValidElement, lazy, Suspense, useMemo } from "react";

// Lazy-load the interactive SVG viewer so notes without diagrams stay light.
const SvgDiagram = lazy(() =>
  import("@/components/ai/svg-diagram").then((m) => ({ default: m.SvgDiagram })),
);
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import DOMPurify from "dompurify";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";
import { slugify, nodeText } from "@/lib/notebook-toc";

function sanitizeSvg(raw: string): string {
  const trimmed = raw.trim();
  const wrapped = /^<svg\b/i.test(trimmed) ? trimmed : `<svg xmlns="http://www.w3.org/2000/svg">${trimmed}</svg>`;
  return DOMPurify.sanitize(wrapped, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject"],
    FORBID_ATTR: ["onload", "onclick", "onerror", "onmouseover", "onmouseenter"],
  });
}

// Allowlist schema for rehype-sanitize: only permit <mark class="hl-*">
// on top of the safe defaults. This blocks <script>, <svg onload=...>, etc.
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "mark"],
  attributes: {
    ...defaultSchema.attributes,
    mark: [["className", /^hl-[a-z]+$/]],
  },
};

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
  // Phase 13.2 learning-flow additions
  recap:      { icon: "🔁", label: "Quick Recap",    className: "notebook-callout--summary" },
  quiz:       { icon: "❓", label: "Mini Quiz",      className: "notebook-callout--concept" },
  memory:     { icon: "🎯", label: "Memory Trick",   className: "notebook-callout--mnemonic" },
  didyouknow: { icon: "✨", label: "Did You Know?",  className: "notebook-callout--tip" },
  mistake:    { icon: "🚫", label: "Common Mistake", className: "notebook-callout--warning" },
  insight:    { icon: "🔍", label: "Exam Insight",   className: "notebook-callout--exam" },
  takeaway:   { icon: "🔑", label: "Key Takeaway",   className: "notebook-callout--important" },
};

const STICKY_KINDS = new Set(["sticky", "sticky-yellow", "sticky-blue", "sticky-green", "sticky-pink", "sticky-red"]);
const NOTE_KINDS = new Set(["note", "annotate"]);
const CALLOUT_RE = /^\s*\[!([\w-]+)\]\s*(.*)$/i;

// ---------- Preprocessing ----------

const HL_COLORS = new Set(["yellow", "green", "blue", "pink", "orange"]);

/**
 * Strip raw LLM garbage that occasionally leaks into notebook markdown:
 *   • literal "[object Object]" tokens
 *   • orphan `undefined` / `null` words on their own line
 *   • unbalanced ```json fences with no body
 *   • trailing "```" left after truncation
 */
function sanitizeRaw(md: string): string {
  let s = md ?? "";
  if (typeof s !== "string") s = String(s ?? "");
  s = s
    .replace(/\[object Object\]/g, "")
    .replace(/^\s*(undefined|null)\s*$/gim, "")
    .replace(/:\s*(undefined|null)\b/g, ":")
    // Drop empty ```json ... ``` blocks (nothing between the fences).
    .replace(/```json\s*```/gi, "")
    // Strip a single dangling ``` at end-of-document (truncated stream).
    .replace(/\n```\s*$/g, "\n");
  return s;
}

/**
 * Normalize raw AI syntax into blockquote callouts + inline HTML marks.
 */
function normalize(md: string): string {
  const src = sanitizeRaw(md)
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `$$\n${eq.trim()}\n$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, eq) => `$${eq.trim()}$`);

  const lines = src.split("\n");
  const out: string[] = [];
  let inCode = false;
  let inFence: string | null = null;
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

    if (/^\s*\[!/.test(line)) { out.push(`> ${line.trim()}`); continue; }

    out.push(line);
  }

  let joined = out.join("\n");

  joined = joined.replace(/==([a-z]+):([^\n=]+?)==/gi, (_, color: string, text: string) => {
    const c = HL_COLORS.has(color.toLowerCase()) ? color.toLowerCase() : "yellow";
    return `<mark class="hl-${c}">${text}</mark>`;
  });
  joined = joined.replace(/==([^\n=][^\n=]*?)==/g, (_, text: string) =>
    `<mark class="hl-yellow">${text}</mark>`);

  return joined;
}

// ---------- Callout rendering ----------

function nodesAreEmpty(nodes: ReactNode[]): boolean {
  const stripped = nodes
    .map((n) => (typeof n === "string" ? n : ""))
    .join("")
    .trim();
  if (stripped) return false;
  // Also treat "only empty <p>" as empty.
  return !nodes.some((n) => isValidElement(n) && Children.count((n.props as any).children) > 0);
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

function StandardCallout({ kind, title, children }: { kind: string; title?: string; children: ReactNode }) {
  const meta = CALLOUTS[kind] ?? CALLOUTS.important;
  const nodes = Children.toArray(children);
  if (!title?.trim() && nodesAreEmpty(nodes)) return null;
  return (
    <aside className={`notebook-callout ${meta.className}`} role="note" aria-label={meta.label}>
      <span className="notebook-callout__icon" aria-hidden>{meta.icon}</span>
      <span className="notebook-callout__title">{title?.trim() || meta.label}</span>
      {children}
    </aside>
  );
}

// Deterministic pseudo-random from a string — same title → same rotation.
function seededRotation(seed: string, range = 2.4): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const norm = ((h % 1000) / 1000 + 1) % 1; // 0..1
  return (norm - 0.5) * 2 * range; // -range..+range
}

function Sticky({ kind, title, children }: { kind: string; title?: string; children: ReactNode }) {
  const color = kind === "sticky" ? "yellow" : kind.replace("sticky-", "");
  const nodes = Children.toArray(children);
  if (!title?.trim() && nodesAreEmpty(nodes)) return null;
  const rot = useMemo(
    () => seededRotation(`${kind}:${title ?? ""}:${nodes.length}`, 2.2),
    [kind, title, nodes.length],
  );
  return (
    <aside
      className={`notebook-sticky notebook-sticky--${color}`}
      role="note"
      style={{ transform: `rotate(${rot.toFixed(2)}deg)` }}
    >
      {title?.trim() ? <span className="notebook-sticky__title">{title}</span> : null}
      <div className="notebook-sticky__body">{children}</div>
    </aside>
  );
}

function Annotation({ title, children }: { title?: string; children: ReactNode }) {
  const nodes = Children.toArray(children);
  if (!title?.trim() && nodesAreEmpty(nodes)) return null;
  return (
    <aside className="notebook-annotate" role="note" aria-label="Teacher annotation">
      <span className="notebook-annotate__mark" aria-hidden>✍</span>
      <span className="notebook-annotate__text">{title?.trim() || "Note"}</span>
      {nodes.length ? <div className="notebook-annotate__body">{children}</div> : null}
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
    const svg = String(children ?? "").trim();
    if (!svg || !/^<svg[\s>]/i.test(svg)) return null;
    const clean = sanitizeSvg(svg);
    return (
      <figure className="notebook-diagram not-prose my-6" aria-label="Diagram">
        <Suspense
          fallback={
            <div
              className="w-full aspect-video rounded-xl border border-border/60 bg-muted/40 animate-pulse"
              aria-hidden
            />
          }
        >
          <SvgDiagram svg={clean} />
        </Suspense>
      </figure>
    );
  }
  return <code className={className} {...rest}>{children}</code>;
}

function makeHeading(Tag: "h1" | "h2" | "h3" | "h4") {
  return function Heading(props: ComponentPropsWithoutRef<typeof Tag>) {
    const seen = (props as any)["data-slug-map"];
    const text = nodeText(props.children);
    const id = slugify(text);
    return (
      <Tag id={id} tabIndex={-1} className="notebook-heading scroll-mt-24" {...props}>
        {props.children}
      </Tag>
    );
    void seen;
  };
}

export function NotebookMarkdown({ text, className }: { text: string; className?: string }) {
  const normalized = useMemo(() => normalize(text ?? ""), [text]);
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, sanitizeSchema], rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
        components={{
          h1: makeHeading("h1"),
          h2: makeHeading("h2"),
          h3: makeHeading("h3"),
          h4: makeHeading("h4"),
          blockquote: NotebookBlockquote,
          code: CodeBlock as any,
          img: (props) => <img loading="lazy" decoding="async" {...props} />,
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
