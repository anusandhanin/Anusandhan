import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Bookmark as BookmarkIcon, Search, Plus, FolderPlus, Folder, Pin, Star,
  LayoutGrid, List, Trash2, Tag, X, Clock, Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  loadBookmarks, saveBookmarks, loadFolders, saveFolders,
  type Bookmark, type BookmarkFolder, type BookmarkKind, KIND_META,
} from "@/lib/bookmarks";

export const Route = createFileRoute("/_authenticated/bookmarks")({
  head: () => ({ meta: [{ title: "Bookmarks — Anusandhan" }] }),
  component: Bookmarks,
});

function Bookmarks() {
  const { user } = useAuth();
  const [bms, setBms] = useState<Bookmark[]>(() => loadBookmarks());
  const [folders, setFolders] = useState<BookmarkFolder[]>(() => loadFolders());
  const [activeFolder, setActiveFolder] = useState<string | null | "all" | "recent" | "favorites">("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [kindFilter, setKindFilter] = useState<BookmarkKind | "all">("all");
  const [sort, setSort] = useState<"recent" | "title" | "type">("recent");
  const [dragId, setDragId] = useState<string | null>(null);

  // Legacy DB-backed bookmarks (preserved)
  const { data: legacy = [] } = useQuery({
    queryKey: ["legacy-bookmarks", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookmarks")
        .select("id, questions(question, explanation)")
        .eq("user_id", user!.id);
      if (error) return [];
      return data;
    },
  });

  const persist = (next: Bookmark[]) => { setBms(next); saveBookmarks(next); };
  const persistF = (next: BookmarkFolder[]) => { setFolders(next); saveFolders(next); };

  const addFolder = () => {
    const name = prompt("Folder name?")?.trim();
    if (!name) return;
    persistF([...folders, { id: crypto.randomUUID(), name, createdAt: Date.now() }]);
  };

  const filtered = useMemo(() => {
    let list = bms;
    if (activeFolder === "favorites") {
      const favIds = new Set(folders.filter((f) => f.favorite).map((f) => f.id));
      list = list.filter((b) => b.folderId && favIds.has(b.folderId));
    } else if (activeFolder === "recent") {
      list = [...list].sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
    } else if (activeFolder !== "all" && activeFolder !== null) {
      list = list.filter((b) => b.folderId === activeFolder);
    }
    if (kindFilter !== "all") list = list.filter((b) => b.kind === kindFilter);
    if (q) {
      const t = q.toLowerCase();
      list = list.filter((b) => b.title.toLowerCase().includes(t) || b.tags.some((x) => x.toLowerCase().includes(t)));
    }
    if (sort === "title") list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === "type") list = [...list].sort((a, b) => a.kind.localeCompare(b.kind));
    else list = [...list].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.createdAt - a.createdAt);
    return list;
  }, [bms, folders, activeFolder, kindFilter, q, sort]);

  const addSample = () => {
    const samples: Omit<Bookmark, "id" | "createdAt">[] = [
      { kind: "note", title: "Photosynthesis crash notes", tags: ["biology"], folderId: null },
      { kind: "quiz", title: "Algebra mock test #3", tags: ["math"], folderId: null },
      { kind: "chat", title: "Doubt: Newton's third law", tags: ["physics"], folderId: null },
    ];
    const items: Bookmark[] = samples.map((s) => ({ ...s, id: crypto.randomUUID(), createdAt: Date.now() }));
    persist([...items, ...bms]);
  };

  const onDrop = (folderId: string | null) => {
    if (!dragId) return;
    persist(bms.map((b) => b.id === dragId ? { ...b, folderId } : b));
    setDragId(null);
  };

  return (
    <AppShell>
      <PageCanvas>
      <header className="mb-6 flex items-center gap-3">
        <div className="size-12 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-white grid place-items-center shadow-lg">
          <BookmarkIcon className="size-6" />
        </div>
        <div className="flex-1">
          <h1 className="font-heading text-3xl font-bold">Bookmarks</h1>
          <p className="text-muted-foreground text-sm">Save anything — chats, notes, quizzes, mind maps & more.</p>
        </div>
        <button onClick={addSample} className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 bg-card border border-border rounded-xl text-xs font-semibold hover:bg-muted">
          <Plus className="size-3.5" /> Add sample
        </button>
      </header>

      <div className="grid lg:grid-cols-[240px_1fr] gap-4">
        {/* Sidebar */}
        <aside className="bg-card border border-border rounded-2xl p-3 lg:sticky lg:top-20 lg:self-start">
          <SmartItem icon={Sparkles} label="All" active={activeFolder === "all"} onClick={() => setActiveFolder("all")} count={bms.length}
            onDrop={() => onDrop(null)} />
          <SmartItem icon={Clock} label="Recent" active={activeFolder === "recent"} onClick={() => setActiveFolder("recent")} />
          <SmartItem icon={Star} label="Favorites" active={activeFolder === "favorites"} onClick={() => setActiveFolder("favorites")} />

          <div className="mt-4 flex items-center justify-between px-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Folders</span>
            <button aria-label="Create folder" onClick={addFolder} className="size-6 grid place-items-center rounded hover:bg-muted"><FolderPlus className="size-3.5" /></button>
          </div>
          {[...folders].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)).map((f) => (
            <div key={f.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDrop(f.id)}
              className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm cursor-pointer ${activeFolder === f.id ? "bg-brand-soft text-brand" : "hover:bg-muted"}`}
              onClick={() => setActiveFolder(f.id)}>
              <Folder className="size-3.5" />
              <span className="flex-1 truncate">{f.name}</span>
              {f.pinned && <Pin className="size-3 fill-current" />}
              {f.favorite && <Star className="size-3 fill-current text-amber-500" />}
              <div className="opacity-0 group-hover:opacity-100 flex gap-1">
                <button onClick={(e) => { e.stopPropagation(); persistF(folders.map((x) => x.id === f.id ? { ...x, favorite: !x.favorite } : x)); }} className="size-5 grid place-items-center hover:bg-background rounded"><Star className="size-3" /></button>
                <button onClick={(e) => { e.stopPropagation(); persistF(folders.map((x) => x.id === f.id ? { ...x, pinned: !x.pinned } : x)); }} className="size-5 grid place-items-center hover:bg-background rounded"><Pin className="size-3" /></button>
                <button onClick={(e) => { e.stopPropagation(); const n = prompt("Rename:", f.name); if (n) persistF(folders.map((x) => x.id === f.id ? { ...x, name: n } : x)); }} className="size-5 grid place-items-center hover:bg-background rounded text-[10px] font-bold">⋯</button>
                <button onClick={(e) => { e.stopPropagation(); persistF(folders.filter((x) => x.id !== f.id)); }} className="size-5 grid place-items-center hover:bg-background rounded"><Trash2 className="size-3" /></button>
              </div>
            </div>
          ))}
        </aside>

        {/* Main */}
        <section className="min-w-0">
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bookmarks & tags…"
                className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value as any)} className="px-3 py-2.5 bg-card border border-border rounded-2xl text-sm">
              <option value="recent">Recent</option>
              <option value="title">Title</option>
              <option value="type">Type</option>
            </select>
            <div className="flex bg-card border border-border rounded-2xl p-1">
              <button aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => setView("grid")} className={`size-9 grid place-items-center rounded-xl ${view === "grid" ? "bg-muted" : ""}`}><LayoutGrid className="size-4" /></button>
              <button aria-label="List view" aria-pressed={view === "list"} onClick={() => setView("list")} className={`size-9 grid place-items-center rounded-xl ${view === "list" ? "bg-muted" : ""}`}><List className="size-4" /></button>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3">
            <button onClick={() => setKindFilter("all")} className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold rounded-full ${kindFilter === "all" ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground"}`}>All types</button>
            {Object.entries(KIND_META).map(([k, m]) => (
              <button key={k} onClick={() => setKindFilter(k as BookmarkKind)}
                className={`shrink-0 px-2.5 py-1 text-[11px] font-semibold rounded-full ${kindFilter === k ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
                {m.icon} {m.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 && legacy.length === 0 ? (
            <div className="bg-card border border-dashed border-border rounded-3xl p-12 text-center">
              <BookmarkIcon className="size-12 mx-auto text-brand mb-3" />
              <h3 className="font-heading text-xl font-bold mb-2">No bookmarks yet</h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-4">Save chats, notes, quizzes, mind maps & more from anywhere on Anusandhan.</p>
              <button onClick={addSample} className="px-4 py-2 bg-brand text-brand-foreground rounded-xl text-sm font-semibold">Add sample bookmarks</button>
            </div>
          ) : view === "grid" ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filtered.map((b) => <Card key={b.id} b={b} onDragStart={() => setDragId(b.id)}
                onPin={() => persist(bms.map((x) => x.id === b.id ? { ...x, pinned: !x.pinned } : x))}
                onDelete={() => persist(bms.filter((x) => x.id !== b.id))}
                onTag={() => { const t = prompt("Add tag:"); if (t) persist(bms.map((x) => x.id === b.id ? { ...x, tags: [...x.tags, t] } : x)); }}
              />)}
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((b) => <Row key={b.id} b={b} onDelete={() => persist(bms.filter((x) => x.id !== b.id))} />)}
            </div>
          )}

          {legacy.length > 0 && (
            <div className="mt-8">
              <h3 className="font-heading text-sm font-bold mb-2 text-muted-foreground uppercase tracking-widest">Saved Questions</h3>
              <div className="space-y-2">
                {legacy.map((b: any) => (
                  <div key={b.id} className="p-4 bg-card border border-border rounded-2xl">
                    <p className="font-medium text-sm mb-1">{b.questions?.question}</p>
                    {b.questions?.explanation && <p className="text-xs text-muted-foreground">{b.questions.explanation}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function SmartItem({ icon: Icon, label, active, onClick, count, onDrop }: any) {
  return (
    <div onDragOver={onDrop ? (e: any) => e.preventDefault() : undefined} onDrop={onDrop}
      onClick={onClick}
      className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm cursor-pointer ${active ? "bg-brand-soft text-brand" : "hover:bg-muted"}`}>
      <Icon className="size-3.5" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-[10px] text-muted-foreground">{count}</span>}
    </div>
  );
}

function Card({ b, onDragStart, onPin, onDelete, onTag }: { b: Bookmark; onDragStart: () => void; onPin: () => void; onDelete: () => void; onTag: () => void }) {
  const m = KIND_META[b.kind];
  return (
    <article draggable onDragStart={onDragStart}
      className="group p-4 bg-card border border-border rounded-2xl hover:shadow-md transition cursor-grab active:cursor-grabbing">
      <div className="flex items-center justify-between mb-2">
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${m.color}`}>{m.icon} {m.label}</span>
        <div className="opacity-0 group-hover:opacity-100 flex gap-1">
          <button aria-label={b.pinned ? "Unpin bookmark" : "Pin bookmark"} onClick={onPin} className="size-7 grid place-items-center rounded hover:bg-muted"><Pin className={`size-3.5 ${b.pinned ? "fill-current text-brand" : ""}`} /></button>
          <button aria-label="Edit tags" onClick={onTag} className="size-7 grid place-items-center rounded hover:bg-muted"><Tag className="size-3.5" /></button>
          <button aria-label="Delete bookmark" onClick={onDelete} className="size-7 grid place-items-center rounded hover:bg-muted"><Trash2 className="size-3.5" /></button>
        </div>
      </div>
      <h3 className="font-semibold text-sm leading-snug line-clamp-2">{b.title}</h3>
      {b.preview && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{b.preview}</p>}
      {b.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {b.tags.map((t) => <span key={t} className="text-[10px] px-1.5 py-0.5 bg-muted rounded">#{t}</span>)}
        </div>
      )}
      <div className="mt-2 text-[10px] text-muted-foreground">{new Date(b.createdAt).toLocaleDateString()}</div>
    </article>
  );
}

function Row({ b, onDelete }: { b: Bookmark; onDelete: () => void }) {
  const m = KIND_META[b.kind];
  return (
    <div className="flex items-center gap-3 p-3 bg-card border border-border rounded-xl hover:bg-muted/40">
      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${m.color}`}>{m.icon}</span>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{b.title}</div>
        <div className="text-[10px] text-muted-foreground">{m.label} · {new Date(b.createdAt).toLocaleDateString()}</div>
      </div>
      <button onClick={onDelete} className="size-8 grid place-items-center rounded hover:bg-background"><X className="size-4" /></button>
    </div>
  );
}
