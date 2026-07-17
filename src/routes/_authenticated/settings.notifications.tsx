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
      <PageCanvas>
        <PageHero
          eyebrow="Settings"
          title="Notifications"
          description="Choose what you want to hear from Anusandhan — nothing more."
        />

        <div className="mt-8 space-y-10">
          {isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="size-5 animate-spin text-canvas-ink/50" /></div>
          ) : (
            <>
              <Section eyebrow="Reminders">
                <Surface tone="tinted" className="divide-y divide-canvas-hairline/40">
                  {REMINDER_ROWS.map((row) => (
                    <div key={row.key} className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <Label htmlFor={row.key} className="font-medium text-canvas-ink">{row.label}</Label>
                        <p className="text-xs text-canvas-ink/60 mt-0.5">{row.hint}</p>
                      </div>
                      <Switch
                        id={row.key}
                        checked={prefs[row.key] as boolean}
                        onCheckedChange={(v) => setPrefs((p) => ({ ...p, [row.key]: v }))}
                      />
                    </div>
                  ))}
                </Surface>
              </Section>

              <Section eyebrow="Channels">
                <Surface tone="tinted" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="ch-email" className="text-canvas-ink">Email</Label>
                    <Switch id="ch-email" checked={prefs.channel_email} onCheckedChange={(v) => setPrefs((p) => ({ ...p, channel_email: v }))} />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="ch-push" className="text-canvas-ink">In-app / push</Label>
                    <Switch id="ch-push" checked={prefs.channel_push} onCheckedChange={(v) => setPrefs((p) => ({ ...p, channel_push: v }))} />
                  </div>
                </Surface>
              </Section>

              <Section eyebrow="Quiet hours">
                <Surface tone="tinted" className="space-y-3">
                  <p className="text-xs text-canvas-ink/60">Nothing between these hours in your local time.</p>
                  <div className="grid grid-cols-2 gap-4">
                    <label className="text-sm text-canvas-ink">
                      From
                      <select
                        className="mt-1 w-full rounded-lg bg-canvas-bg px-3 py-2 text-sm text-canvas-ink"
                        value={prefs.quiet_hours_start}
                        onChange={(e) => setPrefs((p) => ({ ...p, quiet_hours_start: Number(e.target.value) }))}
                      >
                        {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{String(i).padStart(2, "0")}:00</option>)}
                      </select>
                    </label>
                    <label className="text-sm text-canvas-ink">
                      To
                      <select
                        className="mt-1 w-full rounded-lg bg-canvas-bg px-3 py-2 text-sm text-canvas-ink"
                        value={prefs.quiet_hours_end}
                        onChange={(e) => setPrefs((p) => ({ ...p, quiet_hours_end: Number(e.target.value) }))}
                      >
                        {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{String(i).padStart(2, "0")}:00</option>)}
                      </select>
                    </label>
                  </div>
                </Surface>
              </Section>

              <div className="flex justify-end pt-2">
                <PrimaryButton onClick={() => save.mutate(prefs)} disabled={save.isPending}>
                  {save.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save preferences"}
                </PrimaryButton>
              </div>
            </>
          )}
        </div>
      </PageCanvas>
    </AppShell>
  );
}
