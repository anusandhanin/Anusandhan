import type { ReactNode } from "react";

type Difficulty = "Beginner" | "Intermediate" | "Advanced";

type Props = {
  title: string;
  subject?: string;
  chapter?: string;
  updatedAt?: string | Date | null;
  /** When the note was first generated. Defaults to updatedAt when omitted. */
  createdAt?: string | Date | null;
  pageNumber?: number;
  totalPages?: number;
  studentName?: string;
  readingMinutes?: number;
  /** Estimated revision (skim) time in minutes. */
  revisionMinutes?: number;
  /** Total word count of the note. */
  wordCount?: number;
  difficulty?: Difficulty;
  /** Short AI-generated summary shown on the cover. */
  summary?: string;
  /** Number of key concepts covered — shown on the cover. */
  conceptCount?: number;
  /** When true, render the notebook cover above the first page. */
  showCover?: boolean;
  children: ReactNode;
};

function formatDate(d?: string | Date | null) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function NotebookCover({
  title, subject, chapter, studentName, updatedAt, createdAt,
  readingMinutes, revisionMinutes, wordCount, difficulty, totalPages,
  summary, conceptCount,
}: Omit<Props, "children" | "showCover" | "pageNumber">) {
  return (
    <section className="notebook-cover" aria-label={`Cover for ${title}`}>
      <div className="notebook-cover__spine" aria-hidden />
      <div className="notebook-cover__inner">
        <div className="notebook-cover__eyebrow">Anusandhan · Study Notebook</div>
        <h2 className="notebook-cover__subject">{subject || "General"}</h2>
        <h1 className="notebook-cover__title">{title}</h1>
        {chapter && <div className="notebook-cover__chapter">{chapter}</div>}
        {summary && summary.trim() ? (
          <p className="notebook-cover__summary">{summary.trim()}</p>
        ) : null}
        <dl className="notebook-cover__meta">
          {subject && (<><dt>Subject</dt><dd>{subject}</dd></>)}
          {difficulty && (<><dt>Difficulty</dt><dd>{difficulty}</dd></>)}
          {typeof readingMinutes === "number" && (<><dt>Reading</dt><dd>~{readingMinutes} min</dd></>)}
          {typeof revisionMinutes === "number" && (<><dt>Revision</dt><dd>~{revisionMinutes} min</dd></>)}
          {typeof wordCount === "number" && (<><dt>Words</dt><dd>{wordCount.toLocaleString()}</dd></>)}
          {createdAt && (<><dt>Generated</dt><dd>{formatDate(createdAt)}</dd></>)}
          {updatedAt && (<><dt>Updated</dt><dd>{formatDate(updatedAt)}</dd></>)}
          {studentName && (<><dt>Student</dt><dd>{studentName}</dd></>)}
          {typeof conceptCount === "number" && (<><dt>Concepts</dt><dd>{conceptCount}</dd></>)}
          {typeof totalPages === "number" && (<><dt>Pages</dt><dd>{totalPages}</dd></>)}
        </dl>
      </div>
    </section>
  );
}

/**
 * NotebookPage — realistic notebook paper wrapper with ruled lines,
 * red margin, folded corner, stacked-paper shadow, and premium typography.
 * Content-agnostic: pass rendered markdown / children inside.
 */
export function NotebookPage({
  title, subject, chapter, updatedAt, createdAt,
  pageNumber = 1, totalPages,
  studentName, readingMinutes, revisionMinutes, wordCount, difficulty,
  summary, conceptCount,
  showCover = true,
  children,
}: Props) {
  return (
    <div className="notebook-stack">
      {showCover && (
        <NotebookCover
          title={title} subject={subject} chapter={chapter}
          studentName={studentName} updatedAt={updatedAt} createdAt={createdAt}
          readingMinutes={readingMinutes} revisionMinutes={revisionMinutes}
          wordCount={wordCount} difficulty={difficulty}
          totalPages={totalPages}
          summary={summary} conceptCount={conceptCount}
        />
      )}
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
          <div className="notebook-page__meta shrink-0 text-right">
            {typeof readingMinutes === "number" && <div>~{readingMinutes} min read</div>}
            {updatedAt && <div className="opacity-70">Updated {formatDate(updatedAt)}</div>}
          </div>
        </header>

        <div className="notebook-prose">{children}</div>

        <footer className="notebook-page__footer">
          <span className="opacity-70">Anusandhan · Study Notebook</span>
          <span className="notebook-page__page-num">
            — {pageNumber}{typeof totalPages === "number" ? ` / ${totalPages}` : ""} —
          </span>
        </footer>
      </div>
    </div>
  );
}
