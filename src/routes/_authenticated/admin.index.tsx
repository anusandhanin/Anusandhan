import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Trash2, Users, BookOpenCheck, FolderTree, NotebookPen, BarChart3, UserCog } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";

/**
 * `/admin` (exact) — the admin panel landing.
 *
 * The role gate lives on the parent layout in `admin.tsx`; this leaf
 * assumes the caller is already an admin.
 */
export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Admin — Anusandhan" }] }),
  component: AdminPanel,
});

type Tab = "subjects" | "quizzes" | "notes" | "users" | "analytics";

function AdminPanel() {
  const [tab, setTab] = useState<Tab>("subjects");
  return (
    <AppShell>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold">Admin panel</h1>
          <p className="text-muted-foreground">Manage subjects, quizzes, notes, and view analytics.</p>
        </div>
        <Link
          to="/admin/roles"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted"
        >
          <UserCog className="size-4" /> Manage roles
        </Link>
      </header>
      <div className="flex flex-wrap gap-2 mb-6">
        {([
          ["subjects", FolderTree, "Subjects"],
          ["quizzes", BookOpenCheck, "Quizzes"],
          ["notes", NotebookPen, "Notes"],
          ["users", Users, "Users"],
          ["analytics", BarChart3, "Analytics"],
        ] as const).map(([k, Icon, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition ${tab === k ? "bg-brand text-brand-foreground" : "bg-card border border-border text-muted-foreground hover:text-foreground"}`}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>
      {tab === "subjects" && <SubjectsAdmin />}
      {tab === "quizzes" && <QuizzesAdmin />}
      {tab === "notes" && <NotesAdmin />}
      {tab === "users" && <UsersAdmin />}
      {tab === "analytics" && <AnalyticsAdmin />}
    </AppShell>
  );
}

function SubjectsAdmin() {
  const qc = useQueryClient();
  const { data: categories = [] } = useQuery({ queryKey: ["admin-cats"], queryFn: async () => (await supabase.from("categories").select("*").order("sort_order")).data ?? [] });
  const { data: subjects = [] } = useQuery({ queryKey: ["admin-subjects"], queryFn: async () => (await supabase.from("subjects").select("*, categories(name)").order("created_at", { ascending: false })).data ?? [] });
  const [form, setForm] = useState({ category_id: "", name: "", slug: "", description: "", icon: "📘" });

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("subjects").insert(form);
    if (error) return toast.error(error.message);
    toast.success("Subject created");
    setForm({ category_id: form.category_id, name: "", slug: "", description: "", icon: "📘" });
    qc.invalidateQueries({ queryKey: ["admin-subjects"] });
  };

  const removeSubject = async (id: string) => {
    const { error } = await supabase.from("subjects").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["admin-subjects"] });
  };

  return (
    <div className="grid lg:grid-cols-[1fr_1.5fr] gap-6">
      <form onSubmit={addSubject} className="bg-card border border-border rounded-3xl p-6 space-y-3 h-fit">
        <h2 className="font-heading text-lg font-bold mb-2">New subject</h2>
        <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="w-full px-4 py-3 bg-background border border-input rounded-xl">
          <option value="">Choose category…</option>
          {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-4 py-3 bg-background border border-input rounded-xl" />
        <input required placeholder="slug-here" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full px-4 py-3 bg-background border border-input rounded-xl" />
        <input placeholder="Icon (emoji)" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} className="w-full px-4 py-3 bg-background border border-input rounded-xl" />
        <textarea placeholder="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-4 py-3 bg-background border border-input rounded-xl resize-none" />
        <button className="w-full py-3 bg-brand text-brand-foreground font-semibold rounded-xl flex items-center justify-center gap-2"><Plus className="size-4" /> Create</button>
      </form>
      <div className="bg-card border border-border rounded-3xl p-6">
        <h2 className="font-heading text-lg font-bold mb-4">Existing subjects</h2>
        <ul className="divide-y divide-border">
          {subjects.map((s: any) => (
            <li key={s.id} className="py-3 flex items-center justify-between">
              <div>
                <div className="font-semibold">{s.icon} {s.name}</div>
                <div className="text-xs text-muted-foreground">{s.categories?.name} · /{s.slug}</div>
              </div>
              <button onClick={() => removeSubject(s.id)} className="text-destructive hover:bg-destructive/10 size-9 rounded-full grid place-items-center"><Trash2 className="size-4" /></button>
            </li>
          ))}
          {subjects.length === 0 && <li className="text-sm text-muted-foreground py-3">No subjects yet.</li>}
        </ul>
      </div>
    </div>
  );
}

function QuizzesAdmin() {
  const qc = useQueryClient();
  const { data: quizzes = [] } = useQuery({ queryKey: ["admin-quizzes"], queryFn: async () => (await supabase.from("quizzes").select("*").order("created_at", { ascending: false })).data ?? [] });
  const [form, setForm] = useState({ title: "", description: "", duration_seconds: 600, marks_per_question: 1, negative_marking: 0.25, is_daily: false });

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("quizzes").insert(form);
    if (error) return toast.error(error.message);
    toast.success("Quiz created. Add questions next.");
    qc.invalidateQueries({ queryKey: ["admin-quizzes"] });
  };

  const [adding, setAdding] = useState<string | null>(null);
  const [qForm, setQForm] = useState({ question: "", options: ["", "", "", ""], correct_index: 0, explanation: "" });
  const addQuestion = async (quiz_id: string) => {
    const { error } = await supabase.from("questions").insert({ ...qForm, quiz_id, options: qForm.options.filter(Boolean) });
    if (error) return toast.error(error.message);
    toast.success("Question added");
    setQForm({ question: "", options: ["", "", "", ""], correct_index: 0, explanation: "" });
  };

  return (
    <div className="space-y-6">
      <form onSubmit={create} className="bg-card border border-border rounded-3xl p-6 grid sm:grid-cols-2 gap-3">
        <input required placeholder="Quiz title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-4 py-3 bg-background border border-input rounded-xl sm:col-span-2" />
        <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="px-4 py-3 bg-background border border-input rounded-xl sm:col-span-2" />
        <input type="number" placeholder="Duration (seconds)" value={form.duration_seconds} onChange={(e) => setForm({ ...form, duration_seconds: +e.target.value })} className="px-4 py-3 bg-background border border-input rounded-xl" />
        <input type="number" step="0.25" placeholder="Marks/question" value={form.marks_per_question} onChange={(e) => setForm({ ...form, marks_per_question: +e.target.value })} className="px-4 py-3 bg-background border border-input rounded-xl" />
        <input type="number" step="0.25" placeholder="Negative marking" value={form.negative_marking} onChange={(e) => setForm({ ...form, negative_marking: +e.target.value })} className="px-4 py-3 bg-background border border-input rounded-xl" />
        <label className="flex items-center gap-2 px-4 py-3 bg-background border border-input rounded-xl"><input type="checkbox" checked={form.is_daily} onChange={(e) => setForm({ ...form, is_daily: e.target.checked })} /> Daily challenge</label>
        <button className="sm:col-span-2 py-3 bg-brand text-brand-foreground font-semibold rounded-xl">Create quiz</button>
      </form>

      <div className="space-y-3">
        {quizzes.map((q: any) => (
          <div key={q.id} className="bg-card border border-border rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="font-bold">{q.title}</div>
                <div className="text-xs text-muted-foreground">{Math.round(q.duration_seconds / 60)} min · +{q.marks_per_question} / -{q.negative_marking}</div>
              </div>
              <button onClick={() => setAdding(adding === q.id ? null : q.id)} className="text-sm font-semibold text-brand">{adding === q.id ? "Close" : "Add question"}</button>
            </div>
            {adding === q.id && (
              <div className="space-y-2 pt-3 border-t border-border">
                <input placeholder="Question" value={qForm.question} onChange={(e) => setQForm({ ...qForm, question: e.target.value })} className="w-full px-4 py-2 bg-background border border-input rounded-xl" />
                {qForm.options.map((o, i) => (
                  <div key={i} className="flex gap-2">
                    <input type="radio" name="correct" checked={qForm.correct_index === i} onChange={() => setQForm({ ...qForm, correct_index: i })} />
                    <input placeholder={`Option ${i + 1}`} value={o} onChange={(e) => setQForm({ ...qForm, options: qForm.options.map((x, j) => j === i ? e.target.value : x) })} className="flex-1 px-4 py-2 bg-background border border-input rounded-xl" />
                  </div>
                ))}
                <textarea placeholder="Explanation (optional)" value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} className="w-full px-4 py-2 bg-background border border-input rounded-xl resize-none" rows={2} />
                <button onClick={() => addQuestion(q.id)} className="px-4 py-2 bg-brand text-brand-foreground rounded-xl font-semibold">Save question</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function NotesAdmin() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin-notes"], queryFn: async () => (await supabase.from("study_notes").select("*").order("created_at", { ascending: false })).data ?? [] });
  const [form, setForm] = useState({ title: "", content: "" });
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("study_notes").insert(form);
    if (error) return toast.error(error.message);
    setForm({ title: "", content: "" });
    qc.invalidateQueries({ queryKey: ["admin-notes"] });
    toast.success("Note uploaded");
  };
  return (
    <div className="grid lg:grid-cols-[1fr_1.5fr] gap-6">
      <form onSubmit={create} className="bg-card border border-border rounded-3xl p-6 space-y-3 h-fit">
        <h2 className="font-heading text-lg font-bold">Upload note</h2>
        <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-4 py-3 bg-background border border-input rounded-xl" />
        <textarea required placeholder="Content (markdown OK)" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="w-full px-4 py-3 bg-background border border-input rounded-xl resize-none" rows={10} />
        <button className="w-full py-3 bg-brand text-brand-foreground font-semibold rounded-xl">Publish</button>
      </form>
      <div className="bg-card border border-border rounded-3xl p-6">
        <h2 className="font-heading text-lg font-bold mb-4">Existing notes</h2>
        <ul className="divide-y divide-border">
          {data.map((n: any) => (<li key={n.id} className="py-3"><div className="font-semibold">{n.title}</div><div className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleDateString()}</div></li>))}
          {data.length === 0 && <li className="text-sm text-muted-foreground py-3">No notes yet.</li>}
        </ul>
      </div>
    </div>
  );
}

function UsersAdmin() {
  const { data = [] } = useQuery({ queryKey: ["admin-users"], queryFn: async () => (await supabase.from("profiles").select("id, full_name, created_at").order("created_at", { ascending: false }).limit(100)).data ?? [] });
  return (
    <div className="bg-card border border-border rounded-3xl p-6">
      <h2 className="font-heading text-lg font-bold mb-4">Users</h2>
      <ul className="divide-y divide-border">
        {data.map((u: any) => (
          <li key={u.id} className="py-3 flex items-center justify-between">
            <div>
              <div className="font-semibold">{u.full_name ?? "Unnamed"}</div>
              <div className="text-xs text-muted-foreground font-mono">{u.id.slice(0, 8)}…</div>
            </div>
            <div className="text-xs text-muted-foreground">{new Date(u.created_at).toLocaleDateString()}</div>
          </li>
        ))}
        {data.length === 0 && <li className="text-sm text-muted-foreground py-3">No users yet.</li>}
      </ul>
    </div>
  );
}

function AnalyticsAdmin() {
  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const [users, attempts, quizzes] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("quiz_attempts").select("id", { count: "exact", head: true }),
        supabase.from("quizzes").select("id", { count: "exact", head: true }),
      ]);
      return { users: users.count ?? 0, attempts: attempts.count ?? 0, quizzes: quizzes.count ?? 0 };
    },
  });
  return (
    <div className="grid sm:grid-cols-3 gap-4">
      <Stat label="Total users" value={stats?.users ?? 0} />
      <Stat label="Quizzes" value={stats?.quizzes ?? 0} />
      <Stat label="Attempts" value={stats?.attempts ?? 0} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-card border border-border rounded-3xl p-6">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-heading text-4xl font-bold mt-2">{value}</div>
    </div>
  );
}
