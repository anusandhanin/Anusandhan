import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, BookOpen, StickyNote, Type, Wand2, GraduationCap, Layers } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { EXAM_PRESETS, type ExamPreset, type SourceKind, type SourceRef } from "@/lib/quiz-types";

type Props = {
  value: SourceRef;
  onChange: (s: SourceRef) => void;
  onExamPreset?: (p: ExamPreset) => void;
};

const TABS: { id: SourceKind; label: string; icon: any }[] = [
  { id: "topic", label: "Topic", icon: Type },
  { id: "text", label: "Selected text", icon: Wand2 },
  { id: "notes", label: "Notes", icon: StickyNote },
  { id: "pdf", label: "PDF", icon: FileText },
  { id: "chapter", label: "Chapter", icon: BookOpen },
  { id: "exam", label: "Exam", icon: GraduationCap },
];

export function SourcePicker({ value, onChange, onExamPreset }: Props) {
  const { user } = useAuth();
  const [tab, setTab] = useState<SourceKind>(value.kind);
  useEffect(() => setTab(value.kind), [value.kind]);

  const { data: notes = [] } = useQuery({
    queryKey: ["quiz-src-notes", user?.id],
    enabled: !!user && tab === "notes",
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_notes").select("id,title,topic,subject")
        .order("updated_at", { ascending: false }).limit(50);
      return data || [];
    },
  });

  const { data: pdfs = [] } = useQuery({
    queryKey: ["quiz-src-pdfs", user?.id],
    enabled: !!user && (tab === "pdf" || tab === "chapter"),
    queryFn: async () => {
      const { data } = await supabase
        .from("pdf_documents").select("id,title,storage_path,page_count")
        .order("updated_at", { ascending: false }).limit(30);
      return data || [];
    },
  });

  const { data: sections = [] } = useQuery({
    queryKey: ["quiz-src-sections", value.pdfId],
    enabled: !!value.pdfId && tab === "chapter",
    queryFn: async () => {
      const { data } = await supabase
        .from("pdf_sections").select("id,title,page_start,page_end,level")
        .eq("document_id", value.pdfId!).lte("level", 2)
        .order("sort_order", { ascending: true }).limit(120);
      return data || [];
    },
  });

  const set = (patch: Partial<SourceRef>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Quiz source">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              onClick={() => { setTab(t.id); onChange({ kind: t.id, label: value.label || t.label }); }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold border transition min-h-11 ${
                active ? "bg-brand text-brand-foreground border-brand shadow-brand" : "border-border hover:border-brand/50 hover:bg-brand-soft/40"
              }`}
            >
              <Icon className="size-4" /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="bg-surface border border-border rounded-2xl p-4">
        {tab === "topic" && (
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Topic">
              <input value={value.topic || ""} onChange={(e) => set({ topic: e.target.value, label: e.target.value })}
                placeholder="e.g. Newton's Laws"
                className="w-full px-3.5 py-3 bg-card border border-border rounded-xl text-sm focus:outline-none focus:border-brand min-h-11" />
            </Field>
            <Field label="Subject (optional)">
              <input value={value.subject || ""} onChange={(e) => set({ subject: e.target.value })}
                placeholder="Physics" className="w-full px-3.5 py-3 bg-card border border-border rounded-xl text-sm focus:outline-none focus:border-brand min-h-11" />
            </Field>
          </div>
        )}

        {tab === "text" && (
          <Field label="Paste or edit source text">
            <textarea rows={7} value={value.text || ""} onChange={(e) => set({ text: e.target.value, label: (e.target.value.slice(0, 60) || "Selected text").trim() })}
              placeholder="Paste any passage — Raman will build a quiz strictly from this."
              className="w-full px-3.5 py-3 bg-card border border-border rounded-xl text-sm focus:outline-none focus:border-brand" />
          </Field>
        )}

        {tab === "notes" && (
          <ScrollList empty="No notes yet — create one in Notebook first.">
            {notes.map((n) => (
              <PickItem key={n.id} active={value.noteId === n.id}
                onClick={() => set({ noteId: n.id, noteTitle: n.title, label: n.title })}
                title={n.title} subtitle={[n.topic, n.subject].filter(Boolean).join(" · ")} />
            ))}
          </ScrollList>
        )}

        {tab === "pdf" && (
          <ScrollList empty="No PDFs uploaded yet.">
            {pdfs.map((p) => (
              <PickItem key={p.id} active={value.pdfId === p.id}
                onClick={() => set({ pdfId: p.id, pdfTitle: p.title ?? undefined, label: p.title ?? "Untitled PDF" })}
                title={p.title ?? "Untitled PDF"} subtitle={`${p.page_count ?? "?"} pages`} />
            ))}
          </ScrollList>
        )}

        {tab === "chapter" && (
          <div className="space-y-3">
            <Field label="PDF">
              <select value={value.pdfId || ""} onChange={(e) => {
                const p = pdfs.find((x) => x.id === e.target.value);
                set({ pdfId: p?.id, pdfTitle: p?.title ?? undefined, chapterTitle: undefined, pageStart: undefined, pageEnd: undefined });
              }} className="w-full px-3.5 py-3 bg-card border border-border rounded-xl text-sm min-h-11">
                <option value="">Choose a PDF…</option>
                {pdfs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </Field>
            {value.pdfId && (
              <ScrollList empty="This PDF has no detected sections. Try picking the whole PDF instead.">
                {sections.map((s) => (
                  <PickItem key={s.id} active={value.chapterTitle === s.title && value.pageStart === s.page_start}
                    onClick={() => set({ chapterTitle: s.title, pageStart: s.page_start ?? undefined, pageEnd: s.page_end ?? undefined, label: s.title })}
                    title={s.title}
                    subtitle={s.page_start ? `pp. ${s.page_start}${s.page_end && s.page_end !== s.page_start ? `–${s.page_end}` : ""}` : `L${s.level}`} />
                ))}
              </ScrollList>
            )}
          </div>
        )}

        {tab === "exam" && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(Object.keys(EXAM_PRESETS) as ExamPreset[]).filter((k) => k !== "custom").map((k) => (
              <button key={k}
                onClick={() => { set({ exam: k, label: EXAM_PRESETS[k].label }); onExamPreset?.(k); }}
                className={`p-3 rounded-xl border text-left transition min-h-14 ${
                  value.exam === k ? "border-brand bg-brand-soft" : "border-border hover:border-brand/50 hover:bg-brand-soft/30"
                }`}>
                <div className="font-bold text-sm flex items-center gap-2"><Layers className="size-4 text-brand" /> {EXAM_PRESETS[k].label}</div>
                <div className="text-[11px] text-muted-foreground mt-1">{describePreset(k)}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function ScrollList({ children, empty }: { children: React.ReactNode; empty: string }) {
  const list = useMemo(() => (Array.isArray(children) ? children : [children]).filter(Boolean), [children]);
  return (
    <div className="max-h-72 overflow-y-auto pr-1 space-y-1.5" role="listbox">
      {list.length ? list : <div className="text-sm text-muted-foreground py-6 text-center">{empty}</div>}
    </div>
  );
}

function PickItem({ active, onClick, title, subtitle }: { active: boolean; onClick: () => void; title: string; subtitle?: string }) {
  return (
    <button role="option" aria-selected={active} onClick={onClick}
      className={`w-full text-left p-3 rounded-xl border transition min-h-11 ${
        active ? "border-brand bg-brand-soft" : "border-border hover:border-brand/50 hover:bg-surface"
      }`}>
      <div className="font-semibold text-sm truncate">{title}</div>
      {subtitle && <div className="text-[11px] text-muted-foreground truncate mt-0.5">{subtitle}</div>}
    </button>
  );
}

function describePreset(k: ExamPreset): string {
  switch (k) {
    case "neet": return "Bio/Chem/Phys · 4-option MCQ · negative marking";
    case "jee_main": return "PCM · MCQ + Numerical · negative marking";
    case "jee_advanced": return "PCM · multi-format · high difficulty";
    case "upsc_prelims": return "GS · MCQ + Assertion-Reason · 1/3 negative";
    case "gate": return "MCQ + Numerical · engineering";
    case "cbse": return "Board style · MCQ + Short + Case";
    case "ielts": return "Reading style · MCQ + T/F + FIB";
    default: return "";
  }
}
