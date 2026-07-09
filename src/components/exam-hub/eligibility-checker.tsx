// Interactive eligibility checker. Runs the pure rule engine against a
// lightweight profile the student fills in inline. No DB writes.

import { useState, useMemo } from "react";
import { CheckCircle2, XCircle, HelpCircle, ShieldCheck } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";
import { evaluateEligibility, type StudentProfile } from "@/lib/exam-hub/eligibility";

const STATUS_ICON = { pass: CheckCircle2, fail: XCircle, unknown: HelpCircle };
const STATUS_TONE = {
  pass: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500/30",
  fail: "text-rose-600 bg-rose-50 dark:bg-rose-500/10 border-rose-500/30",
  unknown: "text-amber-600 bg-amber-50 dark:bg-amber-500/10 border-amber-500/30",
};

export function EligibilityChecker({ exam }: { exam: ExamInfo }) {
  const [profile, setProfile] = useState<StudentProfile>({});
  const result = useMemo(() => evaluateEligibility(exam, profile), [exam, profile]);

  const overallTone =
    result.overall === "eligible" ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
    : result.overall === "not-eligible" ? "bg-rose-500/10 text-rose-600 border-rose-500/30"
    : "bg-amber-500/10 text-amber-600 border-amber-500/30";

  return (
    <div className="rounded-3xl border border-border/70 bg-card p-5 space-y-4">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <ShieldCheck className="size-3.5 text-primary" /> Eligibility checker
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Field label="Age">
          <input type="number" min={10} max={70} inputMode="numeric"
            value={profile.age ?? ""}
            onChange={(e) => setProfile((p) => ({ ...p, age: e.target.value ? Number(e.target.value) : undefined }))}
            className="w-full h-10 rounded-xl bg-background border border-border px-3 text-sm"
            aria-label="Age" placeholder="e.g. 22" />
        </Field>
        <Field label="Qualification">
          <Select value={profile.qualification ?? ""} onChange={(v) => setProfile((p) => ({ ...p, qualification: (v || undefined) as StudentProfile["qualification"] }))}
            options={[["", "—"], ["class-10", "Class 10"], ["class-12", "Class 12"], ["graduate", "Graduate"], ["postgrad", "Postgraduate"]]} />
        </Field>
        <Field label="Stream">
          <Select value={profile.stream ?? ""} onChange={(v) => setProfile((p) => ({ ...p, stream: (v || undefined) as StudentProfile["stream"] }))}
            options={[["", "—"], ["science-pcm", "Science (PCM)"], ["science-pcb", "Science (PCB)"], ["commerce", "Commerce"], ["arts", "Arts"], ["engineering", "Engineering"], ["other", "Other"]]} />
        </Field>
        <Field label="Category">
          <Select value={profile.category ?? ""} onChange={(v) => setProfile((p) => ({ ...p, category: (v || undefined) as StudentProfile["category"] }))}
            options={[["", "—"], ["general", "General"], ["obc", "OBC"], ["sc", "SC"], ["st", "ST"], ["ews", "EWS"], ["pwd", "PwBD"]]} />
        </Field>
      </div>

      <div className={`rounded-2xl border px-4 py-3 text-sm font-medium ${overallTone}`}>
        {result.summary}
      </div>

      {result.rules.length > 0 && (
        <ul className="space-y-2">
          {result.rules.map((r) => {
            const Icon = STATUS_ICON[r.status];
            return (
              <li key={r.id} className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 text-sm ${STATUS_TONE[r.status]}`}>
                <Icon className="size-4 mt-0.5 shrink-0" aria-hidden />
                <div className="min-w-0">
                  <div className="font-semibold text-foreground">{r.label}</div>
                  <div className="text-muted-foreground">{r.detail}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}
      className="w-full h-10 rounded-xl bg-background border border-border px-3 text-sm">
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
