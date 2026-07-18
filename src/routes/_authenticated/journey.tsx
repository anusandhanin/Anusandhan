import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Trophy,
  Pin,
  Trash2,
  BookOpen,
  Flame,
  Target,
  MessageSquareHeart,
  Settings2,
  Calendar,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LoadingState, EmptyState } from "@/components/ui/state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import {
  addJournalEntry,
  checkMilestones,
  deleteEntry,
  readJournal,
  setPreferences,
  toggleCategory,
  togglePin,
  type JournalEntry,
  type JournalState,
  type LearningPreferences,
  type MemoryCategory,
} from "@/lib/raman-journal";
import { getTimeline, getWeeklyReport, buildStudyStory, type TimelineEvent } from "@/lib/intelligence.functions";

export const Route = createFileRoute("/_authenticated/journey")({
  head: () => ({
    meta: [
      { title: "Learning Journey — Anusandhan" },
      {
        name: "description",
        content:
          "Your academic biography — every milestone, reflection, and breakthrough Raman remembers about how you learn.",
      },
      { property: "og:title", content: "Learning Journey — Anusandhan" },
      {
        property: "og:description",
        content: "Milestones, reflections, weekly reviews — your long-term learning companion.",
      },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't load your journey</h2>
            <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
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
  component: JourneyPage,
});

type MergedItem =
  | { source: "server"; at: number; event: TimelineEvent }
  | { source: "journal"; at: number; entry: JournalEntry };

function JourneyPage() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const getTimelineFn = useServerFn(getTimeline);
  const getWeeklyFn = useServerFn(getWeeklyReport);

  const { data: timeline = [], isLoading: tlLoading } = useQuery({
    queryKey: ["journey-timeline"],
    queryFn: () => getTimelineFn({ data: { limit: 200, subject: null } }),
  });
  const { data: weekly } = useQuery({
    queryKey: ["journey-weekly"],
    queryFn: () => getWeeklyFn(),
  });

  const [journal, setJournal] = useState<JournalState>(() => readJournal(userId));
  const refresh = () => setJournal(readJournal(userId));
  useEffect(() => {
    setJournal(readJournal(userId));
  }, [userId]);

  // Auto-award milestones from server signals we can infer from weekly + timeline.
  useEffect(() => {
    if (!userId || !weekly) return;
    const questionsSolved = weekly.quiz?.total ?? 0;
    const mastered = weekly.concepts_mastered ?? 0;
    const notes = timeline.filter((t) => t.kind === "note_created").length;
    const created = checkMilestones(userId, {
      totalQuestionsSolved: questionsSolved,
      masteredConcepts: mastered,
      notesCreated: notes,
    });
    if (created.length) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, weekly, timeline.length]);

  const merged: MergedItem[] = useMemo(() => {
    const a: MergedItem[] = timeline.map((e) => ({ source: "server", at: new Date(e.at).getTime(), event: e }));
    const b: MergedItem[] = journal.entries.map((e) => ({ source: "journal", at: e.at, entry: e }));
    return [...a, ...b].sort((x, y) => y.at - x.at);
  }, [timeline, journal.entries]);

  const groups = useMemo(() => {
    const m = new Map<string, MergedItem[]>();
    for (const item of merged) {
      const day = new Date(item.at).toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
      if (!m.has(day)) m.set(day, []);
      m.get(day)!.push(item);
    }
    return [...m.entries()];
  }, [merged]);

  const pinned = journal.entries.filter((e) => e.pinned);
  const milestones = journal.entries.filter((e) => e.kind === "milestone");

  return (
    <AppShell>
      <PageCanvas>
      <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-8">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="size-3.5" /> Raman Memory
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold">Your Learning Journey</h1>
          <p className="text-muted-foreground max-w-2xl">
            Every meaningful step of how you learn — pinned by Raman so future lessons pick up exactly where you left off.
          </p>
        </header>

        {/* Weekly review card */}
        {weekly && (
          <Card className="p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <TrendingUp className="size-3.5" /> This Week
            </div>
            <p className="text-lg leading-relaxed">{buildStudyStory(weekly)}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <Stat label="Minutes" value={weekly.study_minutes ?? 0} />
              <Stat label="Questions" value={weekly.quiz?.total ?? 0} />
              <Stat label="Mastered" value={weekly.concepts_mastered ?? 0} />
              <Stat label="Cards" value={weekly.flashcards_reviewed ?? 0} />
            </div>
          </Card>
        )}

        {/* Milestones + Reflection */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MilestonesCard milestones={milestones} />
          <ReflectionCard userId={userId} onSaved={refresh} />
        </div>

        {/* Pinned */}
        {pinned.length > 0 && (
          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
              <Pin className="size-3.5" /> Pinned Moments
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {pinned.map((e) => (
                <div key={e.id} className="text-sm p-3 rounded-md border bg-muted/30">
                  <div className="font-medium">{e.title}</div>
                  {e.detail && <div className="text-xs text-muted-foreground mt-1">{e.detail}</div>}
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Timeline */}
        <section>
          <h2 className="font-heading text-xl font-semibold mb-4 flex items-center gap-2">
            <Calendar className="size-4" /> Timeline
          </h2>
          {tlLoading && merged.length === 0 ? (
            <LoadingState label="Loading your journey…" />
          ) : groups.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="size-8" />}
              title="Your story starts here"
              description="Complete a quiz, generate notes, or add a reflection — your journey will fill up."
            />
          ) : (
            <div className="space-y-8">
              {groups.map(([day, items]) => (
                <div key={day}>
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                    {day}
                  </div>
                  <div className="relative pl-6 border-l border-border space-y-3">
                    {items.map((it, i) =>
                      it.source === "server" ? (
                        <ServerRow key={`s-${i}`} event={it.event} />
                      ) : (
                        <JournalRow
                          key={it.entry.id}
                          entry={it.entry}
                          onPin={() => {
                            if (userId) {
                              togglePin(userId, it.entry.id);
                              refresh();
                            }
                          }}
                          onDelete={() => {
                            if (userId) {
                              deleteEntry(userId, it.entry.id);
                              refresh();
                            }
                          }}
                        />
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Preferences + Privacy */}
        <PreferencesCard
          userId={userId}
          preferences={journal.preferences}
          disabled={journal.disabled}
          onChange={refresh}
        />

        <div className="text-center">
          <Link to="/dashboard">
            <Button variant="outline">Back to dashboard</Button>
          </Link>
        </div>
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border bg-card p-3 text-center">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}

function MilestonesCard({ milestones }: { milestones: JournalEntry[] }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
        <Trophy className="size-3.5" /> Milestones
      </div>
      {milestones.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Keep studying — milestones unlock as you cross meaningful thresholds.
        </p>
      ) : (
        <ul className="space-y-2">
          {milestones.slice(0, 6).map((m) => (
            <li key={m.id} className="flex items-start gap-2 text-sm">
              <Flame className="size-4 text-brand shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">{m.title}</div>
                <div className="text-xs text-muted-foreground">
                  {new Date(m.at).toLocaleDateString()}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ReflectionCard({
  userId,
  onSaved,
}: {
  userId: string | null;
  onSaved: () => void;
}) {
  const [hardest, setHardest] = useState("");
  const [got, setGot] = useState("");
  const [tomorrow, setTomorrow] = useState("");
  const save = () => {
    if (!userId) return;
    const parts: string[] = [];
    if (hardest.trim()) parts.push(`Hardest: ${hardest.trim()}`);
    if (got.trim()) parts.push(`Finally understood: ${got.trim()}`);
    if (tomorrow.trim()) parts.push(`Revisit tomorrow: ${tomorrow.trim()}`);
    if (!parts.length) return;
    addJournalEntry(userId, {
      kind: "reflection",
      title: hardest || got || tomorrow.slice(0, 60) || "Reflection",
      detail: parts.join(" • "),
    });
    setHardest("");
    setGot("");
    setTomorrow("");
    onSaved();
  };
  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        <MessageSquareHeart className="size-3.5" /> Today's Reflection
      </div>
      <div className="space-y-2">
        <Input
          value={hardest}
          onChange={(e) => setHardest(e.target.value)}
          placeholder="What was the hardest concept today?"
        />
        <Input
          value={got}
          onChange={(e) => setGot(e.target.value)}
          placeholder="What did you finally understand?"
        />
        <Textarea
          value={tomorrow}
          onChange={(e) => setTomorrow(e.target.value)}
          rows={2}
          placeholder="What do you want to revisit tomorrow?"
        />
      </div>
      <Button onClick={save} disabled={!hardest && !got && !tomorrow} size="sm">
        Save to journal
      </Button>
    </Card>
  );
}

function ServerRow({ event }: { event: TimelineEvent }) {
  return (
    <div className="relative">
      <div className="absolute -left-[27px] top-1 size-4 rounded-full bg-background border-2 border-border flex items-center justify-center">
        <div className="size-1.5 rounded-full bg-muted-foreground" />
      </div>
      <Card className="p-3 sm:p-4">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <Badge variant="outline" className="text-[10px] capitalize">
            {event.kind.replace("_", " ")}
          </Badge>
          {event.subject && (
            <Badge variant="secondary" className="text-[10px]">
              {event.subject}
            </Badge>
          )}
          <span className="text-[11px] text-muted-foreground">
            {new Date(event.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        <div className="text-sm font-medium">{event.title}</div>
        {event.detail && <div className="text-xs text-muted-foreground mt-0.5">{event.detail}</div>}
      </Card>
    </div>
  );
}

function JournalRow({
  entry,
  onPin,
  onDelete,
}: {
  entry: JournalEntry;
  onPin: () => void;
  onDelete: () => void;
}) {
  const kindColor =
    entry.kind === "milestone"
      ? "border-brand"
      : entry.kind === "reflection"
        ? "border-primary"
        : "border-border";
  return (
    <div className="relative">
      <div
        className={`absolute -left-[27px] top-1 size-4 rounded-full bg-background border-2 flex items-center justify-center ${kindColor}`}
      >
        <div className="size-1.5 rounded-full bg-brand" />
      </div>
      <Card className="p-3 sm:p-4">
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge variant="outline" className="text-[10px] capitalize">
                {entry.kind}
              </Badge>
              {entry.pinned && <Pin className="size-3 text-brand" />}
              <span className="text-[11px] text-muted-foreground">
                {new Date(entry.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
            <div className="text-sm font-medium">{entry.title}</div>
            {entry.detail && <div className="text-xs text-muted-foreground mt-0.5">{entry.detail}</div>}
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <Button size="icon" variant="ghost" aria-label="Pin" onClick={onPin} title="Pin">
              <Pin className="size-3.5" />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Delete" onClick={onDelete} title="Delete">
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function PreferencesCard({
  userId,
  preferences,
  disabled,
  onChange,
}: {
  userId: string | null;
  preferences: LearningPreferences;
  disabled: MemoryCategory[];
  onChange: () => void;
}) {
  const set = <K extends keyof LearningPreferences>(k: K, v: LearningPreferences[K]) => {
    if (!userId) return;
    setPreferences(userId, { [k]: v } as Partial<LearningPreferences>);
    onChange();
  };
  const toggle = (c: MemoryCategory) => {
    if (!userId) return;
    toggleCategory(userId, c);
    onChange();
  };
  const cats: MemoryCategory[] = ["preferences", "reflections", "milestones", "achievements"];
  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        <Settings2 className="size-3.5" /> Raman Memory Preferences
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <PrefSelect
          label="Explanation style"
          value={preferences.explanationStyle ?? ""}
          options={[
            ["visual", "Visual"],
            ["worked-examples", "Worked examples"],
            ["concise", "Concise"],
            ["story", "Story-driven"],
          ]}
          onChange={(v) => set("explanationStyle", v as LearningPreferences["explanationStyle"])}
        />
        <PrefSelect
          label="Preferred format"
          value={preferences.preferredFormat ?? ""}
          options={[
            ["notes", "Notes"],
            ["flashcards", "Flashcards"],
            ["mind-maps", "Mind maps"],
            ["videos", "Videos"],
            ["quizzes", "Quizzes"],
          ]}
          onChange={(v) => set("preferredFormat", v as LearningPreferences["preferredFormat"])}
        />
        <PrefSelect
          label="Quiz difficulty"
          value={preferences.quizDifficulty ?? ""}
          options={[
            ["easy", "Easy"],
            ["balanced", "Balanced"],
            ["hard", "Hard"],
          ]}
          onChange={(v) => set("quizDifficulty", v as LearningPreferences["quizDifficulty"])}
        />
        <PrefSelect
          label="Best study time"
          value={preferences.preferredStudyTime ?? ""}
          options={[
            ["morning", "Morning"],
            ["afternoon", "Afternoon"],
            ["evening", "Evening"],
            ["late-night", "Late night"],
          ]}
          onChange={(v) => set("preferredStudyTime", v as LearningPreferences["preferredStudyTime"])}
        />
      </div>

      <div>
        <div className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1">
          <Target className="size-3.5" /> What Raman may remember
        </div>
        <div className="grid grid-cols-2 gap-2">
          {cats.map((c) => (
            <div key={c} className="flex items-center justify-between rounded-md border p-2">
              <Label htmlFor={`cat-${c}`} className="text-sm capitalize">
                {c}
              </Label>
              <Switch
                id={`cat-${c}`}
                checked={!disabled.includes(c)}
                onCheckedChange={() => toggle(c)}
              />
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground mt-2">
          Everything is stored locally on this device. Disable a category to stop Raman from using it in future
          responses.
        </p>
      </div>
    </Card>
  );
}

function PrefSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-1">
          <SelectValue placeholder="Not set" />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
