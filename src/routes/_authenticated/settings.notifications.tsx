import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PageCanvas, PageHero, Section, Surface, PrimaryButton } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/settings/notifications")({
  head: () => ({
    meta: [
      { title: "Notification Preferences · Anusandhan" },
      { name: "description", content: "Choose which study reminders and updates you want to receive." },
    ],
  }),
  component: NotificationSettings,
});

type Prefs = {
  daily_mission: boolean;
  revision_reminders: boolean;
  exam_deadlines: boolean;
  weekly_review: boolean;
  streak_reminders: boolean;
  channel_email: boolean;
  channel_push: boolean;
  quiet_hours_start: number;
  quiet_hours_end: number;
};

const DEFAULTS: Prefs = {
  daily_mission: true,
  revision_reminders: true,
  exam_deadlines: true,
  weekly_review: true,
  streak_reminders: true,
  channel_email: true,
  channel_push: true,
  quiet_hours_start: 22,
  quiet_hours_end: 7,
};

const REMINDER_ROWS: { key: keyof Prefs; label: string; hint: string }[] = [
  { key: "daily_mission", label: "Daily mission", hint: "A gentle nudge when your next mission is ready." },
  { key: "revision_reminders", label: "Revision reminders", hint: "Spaced-repetition prompts for weak topics." },
  { key: "exam_deadlines", label: "Exam deadlines", hint: "Vacancies, admit cards, and cutoffs for your exams." },
  { key: "weekly_review", label: "Weekly review", hint: "Sunday recap of what you learned and what's next." },
  { key: "streak_reminders", label: "Streak reminders", hint: "A quiet ping if you're about to lose your streak." },
];

export function NotificationSettings() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);

  const { data, isLoading } = useQuery({
    queryKey: ["notification-preferences", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (data) setPrefs({ ...DEFAULTS, ...data });
  }, [data]);

  const save = useMutation({
    mutationFn: async (next: Prefs) => {
      const { error } = await supabase
        .from("notification_preferences")
        .upsert({ user_id: user!.id, ...next });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Preferences saved");
      qc.invalidateQueries({ queryKey: ["notification-preferences", user?.id] });
    },
    onError: (e: Error) => toast.error("Couldn't save", { description: e.message }),
  });

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand">
            <Bell className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Notifications</h1>
            <p className="text-sm text-muted-foreground">Choose what you want to hear from Anusandhan.</p>
          </div>
        </header>

        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <>
            <section className="rounded-2xl border border-border bg-card divide-y divide-border">
              {REMINDER_ROWS.map((row) => (
                <div key={row.key} className="flex items-start justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <Label htmlFor={row.key} className="font-medium">{row.label}</Label>
                    <p className="text-xs text-muted-foreground">{row.hint}</p>
                  </div>
                  <Switch
                    id={row.key}
                    checked={prefs[row.key] as boolean}
                    onCheckedChange={(v) => setPrefs((p) => ({ ...p, [row.key]: v }))}
                  />
                </div>
              ))}
            </section>

            <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Channels</h2>
              <div className="flex items-center justify-between">
                <Label htmlFor="ch-email">Email</Label>
                <Switch id="ch-email" checked={prefs.channel_email} onCheckedChange={(v) => setPrefs((p) => ({ ...p, channel_email: v }))} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="ch-push">In-app / push</Label>
                <Switch id="ch-push" checked={prefs.channel_push} onCheckedChange={(v) => setPrefs((p) => ({ ...p, channel_push: v }))} />
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Quiet hours</h2>
              <p className="text-xs text-muted-foreground">Nothing between these hours in your local time.</p>
              <div className="grid grid-cols-2 gap-4">
                <label className="text-sm">
                  From
                  <select
                    className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                    value={prefs.quiet_hours_start}
                    onChange={(e) => setPrefs((p) => ({ ...p, quiet_hours_start: Number(e.target.value) }))}
                  >
                    {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{String(i).padStart(2, "0")}:00</option>)}
                  </select>
                </label>
                <label className="text-sm">
                  To
                  <select
                    className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                    value={prefs.quiet_hours_end}
                    onChange={(e) => setPrefs((p) => ({ ...p, quiet_hours_end: Number(e.target.value) }))}
                  >
                    {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{String(i).padStart(2, "0")}:00</option>)}
                  </select>
                </label>
              </div>
            </section>

            <div className="flex justify-end">
              <Button onClick={() => save.mutate(prefs)} disabled={save.isPending}>
                {save.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save preferences"}
              </Button>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
