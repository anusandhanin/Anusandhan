/**
 * Collections — user-defined groupings of learning assets.
 *
 * Storage: localStorage (client only). Extensible to a server-side
 * `collections` table later without touching the UI.
 *
 * Drag-and-drop is native HTML5 — no new deps.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Plus,
  Trash2,
  FolderOpen,
  GripVertical,
  X,
  Star,
  BookOpen,
  Flame,
  Pin,
  Sparkles,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  searchLearningAssets,
  type UnifiedAsset,
} from "@/lib/learning-assets.functions";

interface Collection {
  id: string;
  name: string;
  color: string;
  items: string[]; // asset keys `${asset_type}:${id}`
  created_at: number;
}

const KEY = "learning-hub:collections";
const DEFAULTS: Omit<Collection, "id" | "created_at">[] = [
  { name: "Favorite Notes", color: "bg-amber-500/15 text-amber-600", items: [] },
  { name: "Formula Book", color: "bg-blue-500/15 text-blue-600", items: [] },
  { name: "Weak Concepts", color: "bg-rose-500/15 text-rose-600", items: [] },
  { name: "Exam Night", color: "bg-purple-500/15 text-purple-600", items: [] },
];

function assetKey(a: UnifiedAsset) {
  return `${a.asset_type}:${a.id}`;
}
function loadCollections(): Collection[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Collection[];
  } catch {
    /* noop */
  }
  const seeded = DEFAULTS.map((d, i) => ({
    ...d,
    id: `c-${Date.now()}-${i}`,
    created_at: Date.now(),
  }));
  localStorage.setItem(KEY, JSON.stringify(seeded));
  return seeded;
}
function saveCollections(cs: Collection[]) {
  localStorage.setItem(KEY, JSON.stringify(cs));
}

export function CollectionsSection() {
  const [cols, setCols] = useState<Collection[]>([]);
  const [newName, setNewName] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const search = useServerFn(searchLearningAssets);
  const { data: assetsData } = useQuery({
    queryKey: ["collections-assets"],
    queryFn: () => search({ data: { q: "", limit: 40 } }),
    staleTime: 60_000,
  });
  const assets = (assetsData?.items ?? []) as UnifiedAsset[];
  const assetByKey = useMemo(() => {
    const m = new Map<string, UnifiedAsset>();
    for (const a of assets) m.set(assetKey(a), a);
    return m;
  }, [assets]);

  useEffect(() => {
    setCols(loadCollections());
  }, []);

  const update = (fn: (prev: Collection[]) => Collection[]) => {
    setCols((prev) => {
      const next = fn(prev);
      saveCollections(next);
      return next;
    });
  };

  const addCollection = () => {
    const name = newName.trim();
    if (!name) return;
    const palette = [
      "bg-emerald-500/15 text-emerald-600",
      "bg-sky-500/15 text-sky-600",
      "bg-fuchsia-500/15 text-fuchsia-600",
      "bg-orange-500/15 text-orange-600",
      "bg-indigo-500/15 text-indigo-600",
    ];
    update((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        name,
        color: palette[prev.length % palette.length]!,
        items: [],
        created_at: Date.now(),
      },
    ]);
    setNewName("");
  };

  const removeCollection = (id: string) =>
    update((prev) => prev.filter((c) => c.id !== id));

  const dropOnCollection = (colId: string, key: string) =>
    update((prev) =>
      prev.map((c) =>
        c.id === colId && !c.items.includes(key)
          ? { ...c, items: [key, ...c.items].slice(0, 40) }
          : c,
      ),
    );

  const removeFromCollection = (colId: string, key: string) =>
    update((prev) =>
      prev.map((c) =>
        c.id === colId ? { ...c, items: c.items.filter((k) => k !== key) } : c,
      ),
    );

  const openCol = openId ? cols.find((c) => c.id === openId) : null;

  return (
    <section aria-labelledby="col-title" className="space-y-3">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2
            id="col-title"
            className="text-xl sm:text-2xl font-semibold tracking-tight"
          >
            Collections
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Group anything — notes, flashcards, mind maps — into a shelf you own.
            Drag assets from below onto a collection.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCollection()}
            placeholder="New collection…"
            aria-label="New collection name"
            className="h-9 w-40 sm:w-56"
          />
          <Button
            size="sm"
            onClick={addCollection}
            disabled={!newName.trim()}
            aria-label="Add collection"
          >
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {cols.map((c) => (
          <CollectionCard
            key={c.id}
            col={c}
            assetByKey={assetByKey}
            onOpen={() => setOpenId(c.id)}
            onDelete={() => removeCollection(c.id)}
            onDrop={(k) => dropOnCollection(c.id, k)}
          />
        ))}
      </div>

      {assets.length > 0 && (
        <div className="rounded-2xl border border-dashed border-border/60 bg-muted/20 p-4 space-y-2">
          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Drag any asset into a collection
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {assets.slice(0, 12).map((a) => (
              <DraggableAssetPill key={assetKey(a)} asset={a} />
            ))}
          </div>
        </div>
      )}

      {openCol && (
        <CollectionDrawer
          col={openCol}
          assetByKey={assetByKey}
          onClose={() => setOpenId(null)}
          onRemove={(k) => removeFromCollection(openCol.id, k)}
        />
      )}
    </section>
  );
}

function CollectionCard({
  col,
  assetByKey,
  onOpen,
  onDelete,
  onDrop,
}: {
  col: Collection;
  assetByKey: Map<string, UnifiedAsset>;
  onOpen: () => void;
  onDelete: () => void;
  onDrop: (key: string) => void;
}) {
  const [hover, setHover] = useState(false);
  const count = col.items.length;
  const preview = col.items
    .map((k) => assetByKey.get(k))
    .filter(Boolean)
    .slice(0, 3) as UnifiedAsset[];

  const Icon =
    col.name.toLowerCase().includes("favorite")
      ? Star
      : col.name.toLowerCase().includes("formula")
        ? Sparkles
        : col.name.toLowerCase().includes("weak")
          ? Flame
          : col.name.toLowerCase().includes("pin")
            ? Pin
            : BookOpen;

  return (
    <Card
      onDragOver={(e) => {
        e.preventDefault();
        setHover(true);
      }}
      onDragLeave={() => setHover(false)}
      onDrop={(e) => {
        e.preventDefault();
        setHover(false);
        const k = e.dataTransfer.getData("text/asset-key");
        if (k) onDrop(k);
      }}
      className={`group border transition-all ${
        hover
          ? "border-primary ring-2 ring-primary/30"
          : "border-border/60 hover:border-primary/40"
      }`}
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <button
            onClick={onOpen}
            className="flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
          >
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${col.color}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="font-semibold leading-tight">{col.name}</div>
              <div className="text-xs text-muted-foreground">
                {count} {count === 1 ? "item" : "items"}
              </div>
            </div>
          </button>
          <button
            onClick={onDelete}
            aria-label={`Delete ${col.name}`}
            className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive p-1"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {preview.length ? (
          <ul className="space-y-1">
            {preview.map((p) => (
              <li
                key={assetKey(p)}
                className="text-xs text-muted-foreground truncate"
              >
                • {p.title}
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-xs text-muted-foreground/70 italic">
            Drop assets here to build the shelf.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DraggableAssetPill({ asset }: { asset: UnifiedAsset }) {
  return (
    <button
      draggable
      onDragStart={(e) =>
        e.dataTransfer.setData("text/asset-key", assetKey(asset))
      }
      className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-3 py-1.5 text-xs hover:border-primary/40 hover:shadow-sm transition-all cursor-grab active:cursor-grabbing"
      title={`Drag ${asset.title}`}
    >
      <GripVertical className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
      <span className="max-w-[10rem] truncate">{asset.title}</span>
    </button>
  );
}

function CollectionDrawer({
  col,
  assetByKey,
  onClose,
  onRemove,
}: {
  col: Collection;
  assetByKey: Map<string, UnifiedAsset>;
  onClose: () => void;
  onRemove: (key: string) => void;
}) {
  const items = col.items
    .map((k) => ({ k, a: assetByKey.get(k) }))
    .filter((x) => x.a);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={col.name}
      className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-border/60 bg-card shadow-2xl p-5 space-y-4 animate-scale-in"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-primary" aria-hidden="true" />
            <h3 className="font-semibold text-lg">{col.name}</h3>
            <Badge variant="secondary" className="ml-1">
              {items.length}
            </Badge>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {items.length ? (
          <ul className="max-h-[60vh] overflow-auto space-y-1.5">
            {items.map(({ k, a }) => (
              <li
                key={k}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/50 px-3 py-2 hover:border-primary/40"
              >
                <Link
                  to={a!.route_to}
                  className="text-sm truncate hover:text-primary"
                >
                  {a!.title}
                </Link>
                <button
                  onClick={() => onRemove(k)}
                  aria-label={`Remove ${a!.title}`}
                  className="text-muted-foreground hover:text-destructive p-1"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-sm text-muted-foreground italic text-center py-8">
            Nothing here yet — drag assets from your library.
          </div>
        )}
      </div>
    </div>
  );
}
