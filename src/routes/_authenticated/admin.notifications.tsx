// Phase 6.2 — Admin: publish and manage exam notifications.

import { useMemo, useState } from "react";
import {
  createFileRoute,
  Link,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bell,
  Plus,
  Star,
  Trash2,
  Pencil,
  ShieldCheck,
  X,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LoadingState } from "@/components/ui/state";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  listAllNotifications,
  listExamsForNotifications,
  upsertNotification,
  deleteNotification,
  NOTIFICATION_CATEGORIES,
  type ExamNotification,
} from "@/lib/career-intelligence.functions";

export const Route = createFileRoute("/_authenticated/admin/notifications")({
  head: () => ({
    meta: [
      { title: "Exam Updates — Admin Studio" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const userId = (context as { user?: { id: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't load notifications</h2>
            <p className="text-sm text-muted-foreground mt-2">
              {error.message}
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                reset();
                router.invalidate();
              }}
            >
              Try again
            </Button>
          </Card>
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell>
      <div className="p-8">Not found.</div>
    </AppShell>
  ),
  component: AdminNotificationsPage,
});

type FormState = {
  id?: string;
  exam_id: string;
  category: string;
  title: string;
  summary: string;
  body: string;
  official_url: string;
  vacancies_total: string;
  eligibility: string;
  event_date: string;
  status: "draft" | "published" | "archived";
  featured: boolean;
  ai_summary: string;
};

const empty: FormState = {
  exam_id: "",
  category: "notification",
  title: "",
  summary: "",
  body: "",
  official_url: "",
  vacancies_total: "",
  eligibility: "",
  event_date: "",
  status: "draft",
  featured: false,
  ai_summary: "",
};

function AdminNotificationsPage() {
  const listFn = useServerFn(listAllNotifications);
  const examsFn = useServerFn(listExamsForNotifications);
  const upsertFn = useServerFn(upsertNotification);
  const deleteFn = useServerFn(deleteNotification);
  const qc = useQueryClient();

  const [editing, setEditing] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: () => listFn(),
  });
  const { data: exams = [] } = useQuery({
    queryKey: ["admin-notifications-exams"],
    queryFn: () => examsFn(),
  });

  const grouped = useMemo(() => {
    return {
      published: items.filter((i) => i.status === "published"),
      draft: items.filter((i) => i.status === "draft"),
      archived: items.filter((i) => i.status === "archived"),
    };
  }, [items]);

  const openEdit = (n?: ExamNotification) => {
    setEditing(
      n
        ? {
            id: n.id,
            exam_id: n.exam_id ?? "",
            category: n.category,
            title: n.title,
            summary: n.summary ?? "",
            body: n.body ?? "",
            official_url: n.official_url ?? "",
            vacancies_total: n.vacancies_total?.toString() ?? "",
            eligibility: n.eligibility ?? "",
            event_date: n.event_date ? n.event_date.slice(0, 10) : "",
            status: n.status as FormState["status"],
            featured: n.featured,
            ai_summary: n.ai_summary ?? "",
          }
        : { ...empty },
    );
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.title.trim()) {
      toast.error("Title is required");
      return;
    }
    setSaving(true);
    try {
      await upsertFn({
        data: {
          id: editing.id,
          exam_id: editing.exam_id || null,
          category: editing.category,
          title: editing.title.trim(),
          summary: editing.summary || null,
          body: editing.body || null,
          official_url: editing.official_url || "",
          vacancies_total: editing.vacancies_total
            ? Number(editing.vacancies_total)
            : null,
          eligibility: editing.eligibility || null,
          event_date: editing.event_date || null,
          status: editing.status,
          featured: editing.featured,
          ai_summary: editing.ai_summary || null,
          important_dates: [],
        },
      });
      toast.success("Saved");
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["admin-notifications"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this notification?")) return;
    try {
      await deleteFn({ data: { id } });
      qc.invalidateQueries({ queryKey: ["admin-notifications"] });
      toast.success("Deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    }
  };

  return (
    <AppShell>
      <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <ShieldCheck className="size-3.5" /> Admin · Exam Updates
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold mt-1">
              Notification Publisher
            </h1>
            <p className="text-muted-foreground max-w-2xl mt-1">
              Publish exam notifications, vacancies, and results that appear on
              every student's Career feed.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/admin/studio">
              <Button variant="outline" size="sm">
                Admin Studio
              </Button>
            </Link>
            <Button size="sm" onClick={() => openEdit()}>
              <Plus className="size-3.5 mr-1.5" /> New Update
            </Button>
          </div>
        </header>

        {isLoading ? (
          <LoadingState label="Loading notifications…" />
        ) : (
          <>
            <StatusSection
              label="Published"
              items={grouped.published}
              onEdit={openEdit}
              onDelete={remove}
            />
            <StatusSection
              label="Drafts"
              items={grouped.draft}
              onEdit={openEdit}
              onDelete={remove}
            />
            <StatusSection
              label="Archived"
              items={grouped.archived}
              onEdit={openEdit}
              onDelete={remove}
            />
          </>
        )}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end"
          onClick={() => setEditing(null)}
        >
          <aside
            className="w-full max-w-lg h-full bg-background border-l shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b flex items-start justify-between sticky top-0 bg-background z-10">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {editing.id ? "Edit" : "New"} Notification
                </div>
                <h2 className="font-heading text-xl font-bold mt-1">
                  {editing.title || "Untitled"}
                </h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setEditing(null)}
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="p-5 space-y-4">
              <Field label="Title">
                <Input
                  value={editing.title}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                  placeholder="SSC CGL 2027 Notification Released"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Exam">
                  <select
                    className="w-full h-9 rounded-md border bg-background px-2 text-sm"
                    value={editing.exam_id}
                    onChange={(e) =>
                      setEditing({ ...editing, exam_id: e.target.value })
                    }
                  >
                    <option value="">Global (all exams)</option>
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.short_name ?? ex.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Category">
                  <select
                    className="w-full h-9 rounded-md border bg-background px-2 text-sm"
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value })
                    }
                  >
                    {NOTIFICATION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field label="AI Summary (2-3 lines shown on feed)">
                <Textarea
                  rows={3}
                  value={editing.ai_summary}
                  onChange={(e) =>
                    setEditing({ ...editing, ai_summary: e.target.value })
                  }
                  placeholder="Short summary of what this update means for students…"
                />
              </Field>

              <Field label="Details">
                <Textarea
                  rows={5}
                  value={editing.body}
                  onChange={(e) =>
                    setEditing({ ...editing, body: e.target.value })
                  }
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Vacancies">
                  <Input
                    type="number"
                    value={editing.vacancies_total}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        vacancies_total: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Event Date">
                  <Input
                    type="date"
                    value={editing.event_date}
                    onChange={(e) =>
                      setEditing({ ...editing, event_date: e.target.value })
                    }
                  />
                </Field>
              </div>

              <Field label="Eligibility">
                <Input
                  value={editing.eligibility}
                  onChange={(e) =>
                    setEditing({ ...editing, eligibility: e.target.value })
                  }
                  placeholder="Graduate, age 21-32…"
                />
              </Field>

              <Field label="Official URL">
                <Input
                  value={editing.official_url}
                  onChange={(e) =>
                    setEditing({ ...editing, official_url: e.target.value })
                  }
                  placeholder="https://…"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Status">
                  <select
                    className="w-full h-9 rounded-md border bg-background px-2 text-sm"
                    value={editing.status}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        status: e.target.value as FormState["status"],
                      })
                    }
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </Field>
                <Field label="Featured">
                  <label className="inline-flex items-center gap-2 h-9 text-sm">
                    <input
                      type="checkbox"
                      checked={editing.featured}
                      onChange={(e) =>
                        setEditing({ ...editing, featured: e.target.checked })
                      }
                    />
                    Highlight on feed
                  </label>
                </Field>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button onClick={save} disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}

function StatusSection({
  label,
  items,
  onEdit,
  onDelete,
}: {
  label: string;
  items: ExamNotification[];
  onEdit: (n: ExamNotification) => void;
  onDelete: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        <Bell className="size-3.5" /> {label} ({items.length})
      </div>
      <Card className="divide-y">
        {items.map((n) => (
          <div key={n.id} className="p-4 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="text-[10px]">
                  {n.category.replace(/_/g, " ")}
                </Badge>
                {n.exam_name && (
                  <Badge variant="secondary" className="text-[10px]">
                    {n.exam_name}
                  </Badge>
                )}
                {n.featured && (
                  <Badge className="text-[10px] bg-brand text-brand-foreground">
                    <Star className="size-3 mr-0.5" />
                    Featured
                  </Badge>
                )}
              </div>
              <div className="text-sm font-medium mt-1 truncate">
                {n.title}
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Updated {new Date(n.updated_at).toLocaleString()}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => onEdit(n)}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => onDelete(n.id)}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
        {label}
      </div>
      {children}
    </div>
  );
}
