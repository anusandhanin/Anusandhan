// PreparationCard — appears on the exam detail page when the current exam
// is the learner's selected exam. Lets them set target date, daily study
// hours, current phase, preparation level, preferred language, and
// learning style. Every field feeds into the rich Exam Profile that AI
// generators automatically use.

import { useEffect, useState } from "react";
import { Loader2, Save, Sparkles } from "lucide-react";
import { useExamProfile, useUpdateExamPrefs } from "@/lib/exam-context";

const PHASES = ["Foundation", "Building", "Advanced", "Revision", "Mock Practice", "Final Sprint"];
const LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"];
const LANGS = ["English", "Hindi", "Hinglish", "Bilingual"];
const STYLES = ["Visual", "Reading", "Practice", "Discussion", "Mixed"];

export function PreparationCard() {
  const { data: profile, isLoading } = useExamProfile();
  const update = useUpdateExamPrefs();

  const [form, setForm] = useState({
    target_date: "", daily_hours: "", current_phase: "",
    preparation_level: "", preferred_language: "", learning_style: "",
  });

  useEffect(() => {
    if (!profile?.hasSelection) return;
    setForm({
      target_date: profile.prefs.target_date ?? "",
      daily_hours: profile.prefs.daily_hours != null ? String(profile.prefs.daily_hours) : "",
      current_phase: profile.prefs.current_phase ?? "",
      preparation_level: profile.prefs.preparation_level ?? "",
      preferred_language: profile.prefs.preferred_language ?? "",
      learning_style: profile.prefs.learning_style ?? "",
    });
  }, [profile]);

  if (isLoading || !profile?.hasSelection) return null;

  const days = profile.prefs.days_remaining;

  const save = () => {
    update.mutate({
      target_date: form.target_date || null,
      target_year: form.target_date ? new Date(form.target_date).getUTCFullYear() : null,
      daily_hours: form.daily_hours ? Number(form.daily_hours) : null,
      current_phase: form.current_phase || null,
      preparation_level: form.preparation_level || null,
      preferred_language: form.preferred_language || null,
      learning_style: form.learning_style || null,
    });
  };

  return (
    <section className="rounded-3xl border border-border/70 bg-card p-5 sm:p-6 space-y-4">
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-[11px] uppercase tracking-widest font-bold text-primary inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5" aria-hidden /> My preparation
          </div>
          <h2 className="mt-1 font-heading text-lg font-semibold">Tune the AI to your journey</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            These details flow into every AI generator so Raman never asks twice.
          </p>
        </div>
        {days != null && (
          <div className="rounded-full bg-primary/10 text-primary text-xs font-semibold px-3 py-1.5 tabular-nums">
            {days > 0 ? `${days} days to exam` : days === 0 ? "Exam today" : `${Math.abs(days)} days ago`}
          </div>
        )}
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Target exam date">
          <input
            type="date"
            value={form.target_date}
            onChange={(e) => setForm((f) => ({ ...f, target_date: e.target.value }))}
            className="w-full rounded-xl border border-border/60 bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </Field>
        <Field label="Daily study hours">
          <input
            type="number"
            step="0.5"
            min="0"
            max="16"
            value={form.daily_hours}
            onChange={(e) => setForm((f) => ({ ...f, daily_hours: e.target.value }))}
            placeholder="e.g. 4"
            className="w-full rounded-xl border border-border/60 bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </Field>
        <SelectField label="Current phase" value={form.current_phase} options={PHASES}
          onChange={(v) => setForm((f) => ({ ...f, current_phase: v }))} />
        <SelectField label="Preparation level" value={form.preparation_level} options={LEVELS}
          onChange={(v) => setForm((f) => ({ ...f, preparation_level: v }))} />
        <SelectField label="Preferred language" value={form.preferred_language} options={LANGS}
          onChange={(v) => setForm((f) => ({ ...f, preferred_language: v }))} />
        <SelectField label="Learning style" value={form.learning_style} options={STYLES}
          onChange={(v) => setForm((f) => ({ ...f, learning_style: v }))} />
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="text-xs text-muted-foreground">
          {update.isSuccess && !update.isPending ? "Saved. Raman is updated." : "Applies immediately to every AI generator."}
        </div>
        <button
          type="button"
          onClick={save}
          disabled={update.isPending}
          className="inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold px-4 py-2 hover:opacity-90 disabled:opacity-60 motion-safe:transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {update.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
          Save preferences
        </button>
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-[11px] uppercase tracking-wide font-semibold text-muted-foreground mb-1.5">{label}</div>
      {children}
    </label>
  );
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-border/60 bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">—</option>
        {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
      </select>
    </Field>
  );
}
