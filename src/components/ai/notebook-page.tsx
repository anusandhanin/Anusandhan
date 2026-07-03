import type { ReactNode } from "react";
import { useMemo } from "react";

type Cover = {
  author?: string;
  readingTime?: number;   // minutes
  difficulty?: "Easy" | "Medium" | "Hard" | string;
  pageCount?: number;
};

type Revision = {
  keyTakeaways?: string[];
  formula?: string;
  memoryTrick?: string;
  checklist?: string[];
  estimatedRevisionMin?: number;
};

type Props = {
  title: string;
  subject?: string;
  chapter?: string;
  updatedAt?: string | Date | null;
  pageNumber?: number;
  cover?: Cover;
  revision?: Revision;
  annotations?: string[];      // 0-3 handwritten margin notes
  children: ReactNode;
};

function formatDate(d?: string | Date | null) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

// Deterministic tilt so annotations feel handwritten but stable across renders.
function seedTilt(seed: string, i: number) {
  let h = 0;
  for (let k = 0; k < seed.length; k++) h = (h * 31 + seed.charCodeAt(k)) | 0;
  const rot = (((h >>> (i * 3)) & 7) - 3) * 0.9; // -2.7deg..+2.7deg
  const top = 12 + (((h >>> (i * 5)) & 31) * 2); // spread vertically
  return { rot, top };
}

/**
 * NotebookPage — realistic notebook paper wrapper with ruled lines,
 * red margin, folded corner, stacked-paper shadow, and premium typography.
 * Cover strip and revision block are optional and render only when data is passed.
 */
export function NotebookPage({
  title, subject, chapter, updatedAt, pageNumber = 1,
  cover, revision, annotations, children,
}: Props) {
  const seed = `${title}|${subject ?? ""}|${chapter ?? ""}`;
  const marginNotes = useMemo(() => (annotations ?? []).slice(0, 3), [annotations]);

  return (
    <div className="notebook-stack">
      <div className="notebook-page notebook-open">
        {cover && (
          <div className="notebook-cover" aria-label="Notebook cover">
            <div className="notebook-cover__ribbon">Raman AI · Anusandhan</div>
            <div className="notebook-cover__grid">
              {subject && (
                <div><span className="notebook-cover__k">Subject</span><span className="notebook-cover__v">{subject}</span></div>
              )}
              {chapter && (
                <div><span className="notebook-cover__k">Chapter</span><span className="notebook-cover__v">{chapter}</span></div>
              )}
              {cover.author && (
                <div><span className="notebook-cover__k">Student</span><span className="notebook-cover__v">{cover.author}</span></div>
              )}
              {updatedAt && (
                <div><span className="notebook-cover__k">Date</span><span className="notebook-cover__v">{formatDate(updatedAt)}</span></div>
              )}
              {cover.readingTime && (
                <div><span className="notebook-cover__k">Read</span><span className="notebook-cover__v">{cover.readingTime} min</span></div>
              )}
              {cover.difficulty && (
                <div><span className="notebook-cover__k">Level</span><span className="notebook-cover__v">{cover.difficulty}</span></div>
              )}
              {cover.pageCount && (
                <div><span className="notebook-cover__k">Pages</span><span className="notebook-cover__v">{cover.pageCount}</span></div>
              )}
            </div>
          </div>
        )}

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

        {/* Handwritten teacher annotations pinned inside the right margin */}
        {marginNotes.length > 0 && (
          <div className="notebook-annotations" aria-hidden>
            {marginNotes.map((label, i) => {
              const { rot, top } = seedTilt(seed, i);
              return (
                <span
                  key={i}
                  className="notebook-annotation"
                  style={{ top: `${top}%`, transform: `rotate(${rot}deg)` }}
                >
                  {label}
                </span>
              );
            })}
          </div>
        )}

        <div className="notebook-prose">{children}</div>

        {revision && (
          <section className="notebook-revision" aria-label="Revision summary">
            <header className="notebook-revision__title">
              <span className="notebook-revision__icon">📖</span>
              Revision Box
            </header>
            {revision.keyTakeaways && revision.keyTakeaways.length > 0 && (
              <div className="notebook-revision__block">
                <span className="notebook-revision__k">Key Takeaways</span>
                <ul>
                  {revision.keyTakeaways.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </div>
            )}
            {revision.formula && (
              <div className="notebook-revision__block">
                <span className="notebook-revision__k">Most Important Formula</span>
                <code className="notebook-revision__formula">{revision.formula}</code>
              </div>
            )}
            {revision.memoryTrick && (
              <div className="notebook-revision__block">
                <span className="notebook-revision__k">Memory Trick</span>
                <p>{revision.memoryTrick}</p>
              </div>
            )}
            {revision.checklist && revision.checklist.length > 0 && (
              <div className="notebook-revision__block">
                <span className="notebook-revision__k">Revision Checklist</span>
                <ul className="notebook-revision__checklist">
                  {revision.checklist.map((t, i) => (
                    <li key={i}><span aria-hidden>☐</span> {t}</li>
                  ))}
                </ul>
              </div>
            )}
            {revision.estimatedRevisionMin && (
              <div className="notebook-revision__meta">
                Est. revision time · <strong>{revision.estimatedRevisionMin} min</strong>
              </div>
            )}
          </section>
        )}

        <footer className="notebook-page__footer">
          <span className="opacity-70">Anusandhan · Study Notebook</span>
          <span className="notebook-page__page-num">— {pageNumber} —</span>
        </footer>
      </div>
    </div>
  );
}
