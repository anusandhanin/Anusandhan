import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Sparkles, ArrowRight, ArrowLeft, Check, Loader2, GraduationCap,
  BookOpen, Rocket, ChevronRight, PartyPopper,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  COUNTRIES, EXAMS, LANGUAGES, LEARNING_STYLES, ONBOARDING_TOTAL_STEPS,
  PERSONALIZATION_UNLOCKS, PREFERRED_TIMES, PRIMARY_GOALS,
  type LearnerProfile, type LearnerLevel,
} from "@/lib/onboarding";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Welcome to Anusandhan — Let's personalize Raman" }] }),
  component: OnboardingPage,
});

/* ────────────────────────────── shell ────────────────────────────── */

function OnboardingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile-onboarding-full", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, learner_profile, onboarding_step, onboarding_completed_at, onboarding_skipped_at")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const initialProfile = (profile?.learner_profile as LearnerProfile | null) ?? {};
  const [step, setStep] = useState<number>(0);
  const [lp, setLp] = useState<LearnerProfile>({});
  const seededRef = useRef(false);

  // Seed local state once when the profile row arrives.
  useEffect(() => {
    if (seededRef.current || isLoading) return;
    seededRef.current = true;
    setLp(initialProfile ?? {});
    setStep(profile?.onboarding_step ?? 0);
    if (profile?.onboarding_completed_at) {
      navigate({ to: "/dashboard", replace: true });
    }
  }, [isLoading, profile, initialProfile, navigate]);

  // Debounced auto-save whenever the wizard state changes.
  const saveTimer = useRef<number | null>(null);
  useEffect(() => {
    if (!user || isLoading) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const merged = {
        ...lp,
        meta: { version: 1, updated_at: new Date().toISOString() },
      };
      supabase
        .from("profiles")
        .update({ learner_profile: merged, onboarding_step: step })
        .eq("id", user.id)
        .then(({ error }) => {
          if (error) console.warn("onboarding autosave failed", error.message);
        });
    }, 500);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [lp, step, user, isLoading]);

  const [saving, setSaving] = useState(false);

  async function commit(patch: Partial<{ completed: boolean; skipped: boolean }>) {
    if (!user) return;
    setSaving(true);
    const now = new Date().toISOString();
    const merged = { ...lp, meta: { version: 1, updated_at: now } };
    const { error } = await supabase
      .from("profiles")
      .update({
        learner_profile: merged,
        onboarding_step: step,
        onboarding_completed_at: patch.completed ? now : null,
        onboarding_skipped_at: patch.skipped ? now : null,
      })
      .eq("id", user.id);
    setSaving(false);
    if (error) {
      toast.error("Couldn't save your preferences. Please try again.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["profile-onboarding", user.id] });
    navigate({ to: "/dashboard", replace: true });
  }

  const firstName =
    (profile?.full_name as string | null)?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "there";

  const pct = Math.round(((step + 1) / (ONBOARDING_TOTAL_STEPS + 1)) * 100);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-violet-50 dark:from-slate-950 dark:via-indigo-950/40 dark:to-violet-950/30">
      {/* Decorative background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 size-96 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 size-96 rounded-full bg-violet-400/20 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-6 sm:py-10">
        {/* Header */}
        <header className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center shadow-md">
              <Sparkles className="size-4" />
            </div>
            <span className="font-heading text-base font-bold tracking-tight bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent truncate">
              Anusandhan
            </span>
          </div>
          {step > 0 && step < ONBOARDING_TOTAL_STEPS && (
            <button
              type="button"
              onClick={() => commit({ skipped: true })}
              disabled={saving}
              className="text-xs sm:text-sm font-semibold text-muted-foreground hover:text-foreground transition disabled:opacity-50"
            >
              Skip for now
            </button>
          )}
        </header>

        {/* Progress */}
        <div className="mb-6">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
            <span>Step {Math.min(step + 1, ONBOARDING_TOTAL_STEPS + 1)} of {ONBOARDING_TOTAL_STEPS + 1}</span>
            <span>{pct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-600 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Body */}
        <main className="flex-1">
          <div className="rounded-3xl border border-border/70 bg-card/80 backdrop-blur-xl shadow-xl shadow-indigo-500/5 p-5 sm:p-8">
            {isLoading ? (
              <div className="flex items-center justify-center py-24 text-muted-foreground">
                <Loader2 className="size-5 animate-spin" />
              </div>
            ) : (
              <>
                {step === 0 && <StepWelcome firstName={firstName} onNext={() => setStep(1)} />}
                {step === 1 && (
                  <StepAcademic value={lp} onChange={setLp} onNext={() => setStep(2)} onBack={() => setStep(0)} />
                )}
                {step === 2 && (
                  <StepPreferences value={lp} onChange={setLp} onNext={() => setStep(3)} onBack={() => setStep(1)} />
                )}
                {step === 3 && (
                  <StepPersonalizationPreview
                    onBack={() => setStep(2)}
                    onFinish={() => commit({ completed: true })}
                    saving={saving}
                  />
                )}
              </>
            )}
          </div>

          <p className="mt-4 text-center text-[11px] text-muted-foreground">
            Your answers auto-save. You can come back and edit them anytime from Profile.
          </p>
        </main>
      </div>
    </div>
  );
}

/* ────────────────────────────── steps ────────────────────────────── */

function StepWelcome({ firstName, onNext }: { firstName: string; onNext: () => void }) {
  return (
    <div className="text-center py-6 sm:py-10">
      <div className="mx-auto size-16 rounded-3xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center shadow-xl shadow-indigo-500/30 mb-5">
        <Sparkles className="size-8" />
      </div>
      <h1 className="font-heading text-3xl sm:text-4xl font-extrabold leading-tight">
        Namaste, {firstName} 👋
      </h1>
      <p className="mt-3 text-base sm:text-lg text-muted-foreground max-w-lg mx-auto">
        I'm <span className="font-semibold text-foreground">Raman</span>, your AI study companion. In
        under 3 minutes, I'll learn a little about how you study so I can personalize everything for you.
      </p>

      <div className="mt-8 grid sm:grid-cols-3 gap-3 max-w-xl mx-auto text-left">
        <MiniBenefit icon={<GraduationCap className="size-4" />} title="Academic context" desc="Class, board, exam, goals" />
        <MiniBenefit icon={<BookOpen className="size-4" />} title="Study preferences" desc="Time, hours, style" />
        <MiniBenefit icon={<Rocket className="size-4" />} title="Then Raman activates" desc="Missions, mentor, coach" />
      </div>

      <p className="mt-6 text-xs text-muted-foreground max-w-md mx-auto">
        I won't ask you which subjects are weak or strong — I'll figure that out from how you learn.
      </p>

      <button
        type="button"
        onClick={onNext}
        className="mt-8 inline-flex items-center gap-2 px-6 h-12 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white font-bold shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5 transition"
      >
        Let's begin <ArrowRight className="size-4" />
      </button>
    </div>
  );
}

function StepAcademic({
  value, onChange, onNext, onBack,
}: {
  value: LearnerProfile;
  onChange: (v: LearnerProfile) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const a = value.academic ?? {};
  const set = (patch: Partial<typeof a>) =>
    onChange({ ...value, academic: { ...a, ...patch } });

  const level: LearnerLevel = (a.level ?? "school") as LearnerLevel;
  const canProceed = !!a.age && !!a.country && !!a.class_or_degree;

  return (
    <div>
      <StepHeader
        title="Tell me about your studies"
        subtitle="Just the essentials — Raman will build the rest from how you learn."
      />

      <div className="mt-6 space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Age">
            <input
              type="number"
              min={5}
              max={99}
              value={a.age ?? ""}
              onChange={(e) => set({ age: e.target.value ? Number(e.target.value) : undefined })}
              placeholder="e.g. 17"
              className={inputCls}
            />
          </Field>
          <Field label="Country">
            <select
              value={a.country ?? ""}
              onChange={(e) => set({ country: e.target.value || undefined })}
              className={inputCls}
            >
              <option value="">Select…</option>
              {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
        </div>

        <Field label="I'm currently in">
          <div className="grid grid-cols-3 gap-2">
            {(["school", "college", "other"] as LearnerLevel[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => set({ level: l })}
                className={`h-10 rounded-xl text-sm font-semibold border transition ${
                  level === l
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-border bg-card hover:bg-muted"
                }`}
              >
                {l === "school" ? "School" : l === "college" ? "College" : "Other"}
              </button>
            ))}
          </div>
        </Field>

        <Field label={level === "college" ? "College / University" : "School / Institution"}>
          <input
            type="text"
            value={a.institution ?? ""}
            onChange={(e) => set({ institution: e.target.value || undefined })}
            placeholder={level === "college" ? "e.g. IIT Delhi" : "e.g. DPS RK Puram"}
            className={inputCls}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={level === "college" ? "Degree" : "Class"}>
            <input
              type="text"
              value={a.class_or_degree ?? ""}
              onChange={(e) => set({ class_or_degree: e.target.value || undefined })}
              placeholder={level === "college" ? "B.Tech / M.Sc / …" : "10 / 11 / 12"}
              className={inputCls}
            />
          </Field>
          {level === "college" ? (
            <Field label="Course / Branch">
              <input
                type="text"
                value={a.course ?? ""}
                onChange={(e) => set({ course: e.target.value || undefined })}
                placeholder="e.g. Computer Science"
                className={inputCls}
              />
            </Field>
          ) : (
            <Field label="Board (optional)">
              <input
                type="text"
                value={a.board_or_university ?? ""}
                onChange={(e) => set({ board_or_university: e.target.value || undefined })}
                placeholder="CBSE / ICSE / State"
                className={inputCls}
              />
            </Field>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Competitive exam (optional)">
            <select
              value={a.exam ?? ""}
              onChange={(e) => set({ exam: e.target.value || undefined })}
              className={inputCls}
            >
              <option value="">Not preparing for one</option>
              {EXAMS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </Field>
          <Field label="Target year (optional)">
            <input
              type="number"
              min={new Date().getFullYear()}
              max={new Date().getFullYear() + 10}
              value={a.target_year ?? ""}
              onChange={(e) => set({ target_year: e.target.value ? Number(e.target.value) : undefined })}
              placeholder={`e.g. ${new Date().getFullYear() + 1}`}
              className={inputCls}
            />
          </Field>
        </div>
      </div>

      <StepNav onBack={onBack} onNext={onNext} disabled={!canProceed} />
    </div>
  );
}

function StepPreferences({
  value, onChange, onNext, onBack,
}: {
  value: LearnerProfile;
  onChange: (v: LearnerProfile) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const p = value.preferences ?? {};
  const set = (patch: Partial<typeof p>) =>
    onChange({ ...value, preferences: { ...p, ...patch } });

  const canProceed = !!p.language && !!p.daily_study_hours && !!p.learning_style && !!p.primary_goal;

  return (
    <div>
      <StepHeader
        title="How do you like to study?"
        subtitle="These help Raman shape daily missions, revisions, and quiz difficulty."
      />

      <div className="mt-6 space-y-6">
        <Field label="Preferred language">
          <select
            value={p.language ?? ""}
            onChange={(e) => set({ language: e.target.value || undefined })}
            className={inputCls}
          >
            <option value="">Select…</option>
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </Field>

        <Field label={`Daily study hours: ${p.daily_study_hours ?? 2}h`}>
          <input
            type="range"
            min={1}
            max={12}
            step={1}
            value={p.daily_study_hours ?? 2}
            onChange={(e) => set({ daily_study_hours: Number(e.target.value) })}
            className="w-full accent-[var(--brand)]"
          />
          <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
            <span>1h</span><span>6h</span><span>12h</span>
          </div>
        </Field>

        <Field label="Preferred study time">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PREFERRED_TIMES.map((t) => {
              const active = p.preferred_time === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => set({ preferred_time: t.id })}
                  className={`h-14 rounded-xl border text-xs font-semibold transition flex flex-col items-center justify-center gap-0.5 ${
                    active
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-border bg-card hover:bg-muted"
                  }`}
                >
                  <span className="text-lg leading-none">{t.emoji}</span>
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Learning style">
          <div className="grid grid-cols-2 gap-2">
            {LEARNING_STYLES.map((s) => {
              const active = p.learning_style === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => set({ learning_style: s.id })}
                  className={`text-left p-3 rounded-xl border transition ${
                    active
                      ? "border-brand bg-brand-soft"
                      : "border-border bg-card hover:bg-muted"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{s.emoji}</span>
                    <span className={`text-sm font-bold ${active ? "text-brand" : ""}`}>{s.label}</span>
                    {active && <Check className="size-4 text-brand ml-auto" />}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{s.desc}</p>
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Primary study goal">
          <div className="space-y-2">
            {PRIMARY_GOALS.map((g) => {
              const active = p.primary_goal === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => set({ primary_goal: g.id })}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border transition text-left ${
                    active
                      ? "border-brand bg-brand-soft"
                      : "border-border bg-card hover:bg-muted"
                  }`}
                >
                  <span className="text-xl">{g.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-bold ${active ? "text-brand" : ""}`}>{g.label}</div>
                    <div className="text-[11px] text-muted-foreground leading-snug">{g.desc}</div>
                  </div>
                  {active && <Check className="size-4 text-brand" />}
                </button>
              );
            })}
          </div>
        </Field>
      </div>

      <StepNav onBack={onBack} onNext={onNext} disabled={!canProceed} />
    </div>
  );
}

function StepPersonalizationPreview({
  onBack, onFinish, saving,
}: {
  onBack: () => void;
  onFinish: () => void;
  saving: boolean;
}) {
  return (
    <div>
      <div className="text-center">
        <div className="mx-auto size-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white grid place-items-center shadow-lg shadow-emerald-500/30 mb-4">
          <PartyPopper className="size-7" />
        </div>
        <h2 className="font-heading text-2xl sm:text-3xl font-extrabold">You're all set</h2>
        <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-lg mx-auto">
          As you study, Raman will keep learning your patterns and personalize each of these for you.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {PERSONALIZATION_UNLOCKS.map((u) => (
          <div
            key={u.label}
            className="flex items-center gap-2 p-3 rounded-xl border border-border bg-card"
          >
            <span className="text-xl">{u.emoji}</span>
            <span className="text-xs sm:text-sm font-semibold truncate">{u.label}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-dashed border-brand/40 bg-brand-soft/40 p-4">
        <p className="text-xs sm:text-sm text-foreground/80">
          <span className="font-bold">Raman continuously learns from</span> your quizzes, flashcard
          reviews, tutor conversations, notes, missions, and revisions — no need to tell me your weak
          topics; I'll find them.
        </p>
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl text-sm font-semibold text-muted-foreground hover:bg-muted transition disabled:opacity-50"
        >
          <ArrowLeft className="size-4" /> Back
        </button>
        <button
          type="button"
          onClick={onFinish}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 h-12 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white font-bold shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5 transition disabled:opacity-60 disabled:hover:translate-y-0"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          Enter Anusandhan
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

/* ────────────────────────────── bits ────────────────────────────── */

const inputCls =
  "w-full h-10 px-3 rounded-xl border border-border bg-background text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">
        {label}
      </div>
      {children}
    </label>
  );
}

function StepHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h2 className="font-heading text-2xl sm:text-3xl font-extrabold leading-tight">{title}</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function StepNav({
  onBack, onNext, disabled,
}: {
  onBack: () => void;
  onNext: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-8 flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl text-sm font-semibold text-muted-foreground hover:bg-muted transition"
      >
        <ArrowLeft className="size-4" /> Back
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={disabled}
        className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 transition disabled:opacity-50 disabled:hover:translate-y-0 disabled:shadow-md"
      >
        Continue <ArrowRight className="size-4" />
      </button>
    </div>
  );
}

function MiniBenefit({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card/80 p-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-brand">
        {icon} {title}
      </div>
      <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{desc}</p>
    </div>
  );
}

/* Bypass AppShell chrome — onboarding renders in a full-bleed layout. */
