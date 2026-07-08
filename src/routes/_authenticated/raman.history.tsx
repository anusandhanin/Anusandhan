import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import {
  History, Search, Pin, PinOff, Trash2, Pencil, MessageSquare, Check, X,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/raman/history")({
  head: () => ({ meta: [{ title: "Raman History — Anusandhan" }] }),
  component: HistoryPage,
});

type Session = { id: string; title: string; created_at: string; updated_at: string };

const PIN_KEY = "anusandhan.raman.pinnedSessions.v1";
function loadPins(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try { return new Set(JSON.parse(window.localStorage.getItem(PIN_KEY) ?? "[]")); }
  catch { return new Set(); }
}
function savePins(pins: Set<string>) {
  try { window.localStorage.setItem(PIN_KEY, JSON.stringify([...pins])); } catch { /* ignore */ }
}

function groupByDate(sessions: Session[]) {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const groups: Record<string, Session[]> = { Today: [], Yesterday: [], "This week": [], Earlier: [] };
  for (const s of sessions) {
    const age = now - new Date(s.updated_at).getTime();
    if (age < day) groups.Today.push(s);
    else if (age < 2 * day) groups.Yesterday.push(s);
    else if (age < 7 * day) groups["This week"].push(s);
    else groups.Earlier.push(s);
  }
  return groups;
}

function HistoryPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [pins, setPins] = useState<Set<string>>(loadPins);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const sessionsQ = useQuery({
    queryKey: ["raman-history", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nova_sessions")
        .select("id, title, created_at, updated_at")
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Session[];
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["raman-history", user?.id] });

  const renameM = useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      const { error } = await supabase.from("nova_sessions").update({ title }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success("Renamed"); },
    onError: (e: any) => toast.error(e.message ?? "Rename failed"),
  });
  const deleteM = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("nova_sessions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success("Conversation deleted"); },
    onError: (e: any) => toast.error(e.message ?? "Delete failed"),
  });

  const togglePin = (id: string) => {
    const next = new Set(pins);
    if (next.has(id)) next.delete(id); else next.add(id);
    setPins(next); savePins(next);
  };

  const filtered = useMemo(() => {
    const all = sessionsQ.data ?? [];
    const ql = q.trim().toLowerCase();
    return ql ? all.filter((s) => s.title.toLowerCase().includes(ql)) : all;
  }, [sessionsQ.data, q]);

  const pinned = filtered.filter((s) => pins.has(s.id));
  const unpinned = filtered.filter((s) => !pins.has(s.id));
  const groups = groupByDate(unpinned);

  const SessionRow = ({ s }: { s: Session }) => {
    const isEditing = editingId === s.id;
    const isPinned = pins.has(s.id);
    return (
      <li className="group flex items-center gap-2 rounded-xl border border-border/60 bg-card px-3 py-2 hover:border-primary/40 transition">
        <MessageSquare className="size-4 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="flex items-center gap-1">
              <input
                autoFocus
                value={editingTitle}
                onChange={(e) => setEditingTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { renameM.mutate({ id: s.id, title: editingTitle.trim() || s.title }); setEditingId(null); }
                  if (e.key === "Escape") setEditingId(null);
                }}
                className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm"
              />
              <button
                onClick={() => { renameM.mutate({ id: s.id, title: editingTitle.trim() || s.title }); setEditingId(null); }}
                className="p-1 rounded hover:bg-muted text-primary" title="Save"
              ><Check className="size-3.5" /></button>
              <button onClick={() => setEditingId(null)} className="p-1 rounded hover:bg-muted" title="Cancel">
                <X className="size-3.5" />
              </button>
            </div>
          ) : (
            <Link to="/raman/tutor" search={{ session: s.id } as any} className="block">
              <div className="text-sm font-medium truncate">{s.title}</div>
              <div className="text-[11px] text-muted-foreground">{new Date(s.updated_at).toLocaleString()}</div>
            </Link>
          )}
        </div>
        {!isEditing && (
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
            <button onClick={() => togglePin(s.id)} className="p-1.5 rounded hover:bg-muted" title={isPinned ? "Unpin" : "Pin"}>
              {isPinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
            </button>
            <button
              onClick={() => { setEditingId(s.id); setEditingTitle(s.title); }}
              className="p-1.5 rounded hover:bg-muted" title="Rename"
            ><Pencil className="size-3.5" /></button>
            <button
              onClick={() => { if (confirm("Delete this conversation?")) deleteM.mutate(s.id); }}
              className="p-1.5 rounded hover:bg-muted text-rose-500" title="Delete"
            ><Trash2 className="size-3.5" /></button>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center gap-2 mb-1">
          <History className="size-4 text-primary" />
          <h2 className="text-lg font-semibold">Conversation history</h2>
        </div>
        <p className="text-sm text-muted-foreground">Search, resume, pin, rename, or delete any past chat with Raman.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search conversations…"
          className="w-full rounded-xl border border-border bg-background pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      {sessionsQ.isLoading ? (
        <div className="text-sm text-muted-foreground">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 p-8 text-center">
          <p className="text-sm text-muted-foreground mb-3">
            {q ? "No conversations match." : "No conversations yet."}
          </p>
          <Link to="/raman/tutor" className="text-sm text-primary hover:underline">Start one →</Link>
        </div>
      ) : (
        <div className="space-y-6">
          {pinned.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-1">
                <Pin className="size-3" /> Pinned
              </h3>
              <ul className="space-y-1.5">{pinned.map((s) => <SessionRow key={s.id} s={s} />)}</ul>
            </section>
          )}
          {(Object.entries(groups) as [string, Session[]][]).map(([label, list]) =>
            list.length === 0 ? null : (
              <section key={label}>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">{label}</h3>
                <ul className="space-y-1.5">{list.map((s) => <SessionRow key={s.id} s={s} />)}</ul>
              </section>
            )
          )}
        </div>
      )}
    </div>
  );
}
