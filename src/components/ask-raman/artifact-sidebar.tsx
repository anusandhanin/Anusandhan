// Ask Raman — Learning Artifacts sidebar.
// A right-rail panel that lists every artifact created in the active
// conversation. Groups by kind, exposes quick Open / Regenerate / Delete
// per row. Collapsible on lg / xl screens.
import { memo, useMemo } from "react";
import { Sparkle, Trash2, RefreshCcw, ChevronRight, PanelRightClose, PanelRightOpen } from "lucide-react";
import { type Artifact, KIND_META, deleteArtifact } from "@/lib/ask-raman/artifacts";

export type ArtifactSidebarProps = {
  artifacts: Artifact[];
  collapsed?: boolean;
  onToggle?: () => void;
  onOpen: (a: Artifact) => void;
  onRegenerate: (a: Artifact) => void;
  onDeleted: (id: string) => void;
};

function formatWhen(ts: number) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  return new Date(ts).toLocaleDateString();
}

function ArtifactSidebarImpl({ artifacts, collapsed, onToggle, onOpen, onRegenerate, onDeleted }: ArtifactSidebarProps) {
  const grouped = useMemo(() => {
    const map = new Map<Artifact["kind"], Artifact[]>();
    for (const a of artifacts) {
      const arr = map.get(a.kind) ?? [];
      arr.push(a);
      map.set(a.kind, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [artifacts]);

  if (collapsed) {
    return (
      <aside aria-label="Learning artifacts (collapsed)" className="hidden xl:flex flex-col items-center gap-2 py-3">
        <button
          type="button"
          onClick={onToggle}
          aria-label="Open learning artifacts"
          className="size-9 grid place-items-center rounded-xl bg-card border border-border hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
        >
          <PanelRightOpen className="size-4" />
        </button>
        {artifacts.length > 0 && (
          <span className="text-[10px] text-muted-foreground tabular-nums" aria-label={`${artifacts.length} artifacts`}>
            {artifacts.length}
          </span>
        )}
      </aside>
    );
  }

  return (
    <aside
      aria-label="Learning artifacts"
      className="hidden xl:block bg-card border border-border rounded-2xl p-3 h-full xl:max-h-[calc(100vh-7rem)] overflow-y-auto"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1.5">
          <Sparkle className="size-3.5 text-brand" strokeWidth={1.75} /> Learning Artifacts
        </div>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label="Collapse learning artifacts"
            className="size-7 grid place-items-center rounded-lg hover:bg-muted"
          >
            <PanelRightClose className="size-3.5" />
          </button>
        )}
      </div>

      {artifacts.length === 0 ? (
        <p className="text-[12px] text-muted-foreground py-6 text-center leading-relaxed">
          Notes, flashcards, mind maps and other resources you generate here will collect in this panel.
        </p>
      ) : (
        <div className="space-y-4">
          {grouped.map(([kind, list]) => {
            const meta = KIND_META[kind];
            return (
              <section key={kind}>
                <div className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground px-1 mb-1.5 flex items-center gap-1.5">
                  <span aria-hidden>{meta.icon}</span> {meta.label}
                  <span className="ml-auto tabular-nums opacity-70">{list.length}</span>
                </div>
                <ul className="space-y-1">
                  {list.map((a) => (
                    <li
                      key={a.id}
                      className={`group rounded-xl border border-transparent hover:border-border/70 ${meta.tone} p-2`}
                    >
                      <button
                        type="button"
                        onClick={() => onOpen(a)}
                        className="w-full text-left flex items-start gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 rounded"
                        aria-label={`Open ${a.title}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className={`text-[12.5px] font-semibold leading-tight truncate ${meta.ink}`}>{a.title.replace(new RegExp(`^${meta.label} — `), "")}</div>
                          <div className="text-[10.5px] text-muted-foreground mt-0.5">
                            {formatWhen(a.updatedAt)}{a.updatedAt !== a.createdAt ? " · edited" : ""}
                          </div>
                        </div>
                        <ChevronRight className="size-3.5 text-muted-foreground/70 shrink-0 group-hover:translate-x-0.5 transition" />
                      </button>
                      <div className="mt-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
                        <button
                          type="button"
                          onClick={() => onRegenerate(a)}
                          aria-label={`Regenerate ${meta.label}`}
                          className="size-6 grid place-items-center rounded hover:bg-white/70 dark:hover:bg-white/10 text-muted-foreground"
                        >
                          <RefreshCcw className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => { deleteArtifact(a.id); onDeleted(a.id); }}
                          aria-label={`Delete ${meta.label}`}
                          className="size-6 grid place-items-center rounded hover:bg-white/70 dark:hover:bg-white/10 text-muted-foreground"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </aside>
  );
}

export const ArtifactSidebar = memo(ArtifactSidebarImpl);
