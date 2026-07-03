import type { ReactNode } from "react";

type Props = {
  title: string;
  subject?: string;
  chapter?: string;
  updatedAt?: string | Date | null;
  pageNumber?: number;
  children: ReactNode;
};

function formatDate(d?: string | Date | null) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/**
 * NotebookPage — realistic notebook paper wrapper with ruled lines,
 * red margin, folded corner, stacked-paper shadow, and premium typography.
 * Content-agnostic: pass rendered markdown / children inside.
 */
export function NotebookPage({ title, subject, chapter, updatedAt, pageNumber = 1, children }: Props) {
  return (
    <div className="notebook-stack">
      <div className="notebook-page notebook-open">
        <header className="notebook-page__header">
          <div className="min-w-0">
            {(subject || chapter) && (
              <div className="notebook-page__eyebrow truncate">
                {subject}
                {subject && chapter ? " · " : ""}
                {chapter}
              </div>
            )}
            <h1 className="notebook-page__title truncate">{title}</h1>
          </div>
          <div className="notebook-page__meta shrink-0">
            {updatedAt && <div>Updated {formatDate(updatedAt)}</div>}
            <div className="opacity-70">Notebook · Raman AI</div>
          </div>
        </header>

        <div className="notebook-prose">{children}</div>

        <footer className="notebook-page__footer">
          <span className="opacity-70">Anusandhan · Study Notebook</span>
          <span className="notebook-page__page-num">— {pageNumber} —</span>
        </footer>
      </div>
    </div>
  );
}
