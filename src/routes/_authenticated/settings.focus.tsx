import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PageCanvas, PageHero, Section, Surface, GhostButton } from "@/components/canvas";
import {
  focusPreferences, hydrateFocusPreferences,
  listFocusProfiles, type FocusModule,
  DeepFocusStatsCard, FocusSessionTimeline,
} from "@/lib/focus-mode";

export const Route = createFileRoute("/_authenticated/settings/focus")({
  head: () => ({
    meta: [
      { title: "Focus Mode Preferences · Anusandhan" },
      { name: "description", content: "Tune Focus Mode auto-entry, notification handling, reading defaults, and see your Deep Focus history." },
    ],
  }),
  component: FocusSettings,
});

const AUTO_ENTER_MODULES: { id: FocusModule; label: string }[] = [
  { id: "notes", label: "Notes" },
  { id: "quiz", label: "Quiz" },
  { id: "mock", label: "Mock Tests" },
  { id: "pdf", label: "PDF Reader" },
  { id: "flashcards", label: "Flashcards" },
  { id: "mindmap", label: "Mind Maps" },
  { id: "revision", label: "Revision" },
  { id: "tutor", label: "AI Tutor" },
];

function FocusSettings() {
  const [prefs, setPrefs] = useState(() => focusPreferences.get());
  useEffect(() => { void hydrateFocusPreferences().then(setPrefs); }, []);

  const patch = (p: Parameters<typeof focusPreferences.set>[0]) => {
    setPrefs(focusPreferences.set(p));
  };

  return (
    <AppShell>
      <main className="mx-auto max-w-3xl px-4 py-8 space-y-8">
        <header className="flex items-center gap-3">
          <Focus className="h-6 w-6 text-primary" aria-hidden />
          <div>
            <h1 className="text-2xl font-semibold">Focus Mode</h1>
            <p className="text-sm text-muted-foreground">
              A calm, distraction-free surface for every learning module.
            </p>
          </div>
        </header>

        <section aria-labelledby="auto-enter" className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 id="auto-enter" className="text-sm font-semibold">Always enter Focus Mode</h2>
          <p className="text-xs text-muted-foreground">
            Selected modules will start in Focus Mode automatically. You can still exit with Esc.
          </p>
          <ul className="divide-y">
            {AUTO_ENTER_MODULES.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <Label htmlFor={`ae-${m.id}`} className="text-sm">{m.label}</Label>
                <Switch
                  id={`ae-${m.id}`}
                  checked={!!prefs.autoEnter[m.id]}
                  onCheckedChange={(v) => {
                    focusPreferences.setAutoEnter(m.id, v);
                    setPrefs(focusPreferences.get());
                  }}
                />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="engine" className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 id="engine" className="text-sm font-semibold">Engine</h2>
          <Row label="Show 3…2…1 countdown before auto-entry"
               checked={prefs.autoEntryCountdown}
               onChange={(v) => patch({ autoEntryCountdown: v })} />
          <Row label="Remember panel layout per module"
               checked={prefs.rememberLayout}
               onChange={(v) => patch({ rememberLayout: v })} />
          <Row label="Show completion summary after each session"
               checked={prefs.showCompletionSummary}
               onChange={(v) => patch({ showCompletionSummary: v })} />
          <Row label="Show session goals prompt"
               checked={prefs.showSessionGoals}
               onChange={(v) => patch({ showSessionGoals: v })} />
          <Row label="Queue notifications during Focus Mode"
               checked={prefs.queueNotifications}
               onChange={(v) => patch({ queueNotifications: v })} />
          <Row label="Enable ambient sounds (coming soon)"
               checked={prefs.ambientSounds}
               onChange={(v) => patch({ ambientSounds: v })} />
        </section>

        <section aria-labelledby="reading" className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 id="reading" className="text-sm font-semibold">Reading defaults</h2>
          <div className="grid grid-cols-2 gap-4">
            <label className="text-sm space-y-1">
              <span className="block text-xs text-muted-foreground">Theme</span>
              <select
                value={prefs.reading.theme}
                onChange={(e) => patch({ reading: { ...prefs.reading, theme: e.target.value as "paper" | "dark" | "sepia" } })}
                className="w-full rounded-md border bg-background px-2 py-1"
              >
                <option value="paper">Paper</option>
                <option value="dark">Dark</option>
                <option value="sepia">Sepia</option>
              </select>
            </label>
            <label className="text-sm space-y-1">
              <span className="block text-xs text-muted-foreground">Width</span>
              <select
                value={prefs.reading.width}
                onChange={(e) => patch({ reading: { ...prefs.reading, width: e.target.value as "narrow" | "comfortable" | "wide" } })}
                className="w-full rounded-md border bg-background px-2 py-1"
              >
                <option value="narrow">Narrow</option>
                <option value="comfortable">Comfortable</option>
                <option value="wide">Wide</option>
              </select>
            </label>
          </div>
          <Row label="Reading ruler"
               checked={prefs.reading.ruler}
               onChange={(v) => patch({ reading: { ...prefs.reading, ruler: v } })} />
          <Row label="Hide images"
               checked={prefs.reading.hideImages}
               onChange={(v) => patch({ reading: { ...prefs.reading, hideImages: v } })} />
          <Row label="Focus current paragraph"
               checked={prefs.reading.focusParagraph}
               onChange={(v) => patch({ reading: { ...prefs.reading, focusParagraph: v } })} />
        </section>

        <section aria-labelledby="profiles" className="rounded-2xl border bg-card p-4">
          <h2 id="profiles" className="text-sm font-semibold mb-2">Registered profiles</h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {listFocusProfiles().map((p) => (
              <li key={p.id} className="rounded-md border bg-background px-3 py-2">
                <p className="text-sm font-medium">{p.label}</p>
                <p className="text-[11px] text-muted-foreground">
                  notif: {p.notificationPolicy} · anim: {p.animations}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <DeepFocusStatsCard />
        <FocusSessionTimeline />

        <div className="flex justify-end">
          <Button variant="ghost" onClick={() => {
            setPrefs(focusPreferences.reset());
            toast.success("Focus preferences reset");
          }}>Reset to defaults</Button>
        </div>
      </main>
    </AppShell>
  );
}

function Row({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void; }) {
  const id = `sw-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="flex items-center justify-between py-1">
      <Label htmlFor={id} className="text-sm">{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
