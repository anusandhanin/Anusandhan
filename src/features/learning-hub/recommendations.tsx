import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Compass,
  BookOpen,
  Repeat,
  FileText,
  Sparkles,
  Target,
  ArrowRight,
  StickyNote,
  Brain,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";

type Rec = {
  title: string;
  body: string;
  to: string;
  icon: LucideIcon;
};

export function SmartRecommendations({ data }: { data: LearningHubData }) {
  const recs: Rec[] = [];

  if (data.weak_topics[0]) {
    const w = data.weak_topics[0];
    recs.push({
      title: `Revise ${w.topic ?? w.subject ?? "your weak topic"}`,
      body: `${w.mistakes} mistake${w.mistakes === 1 ? "" : "s"} here — highest impact right now.`,
      to: "/ai/revision-studio",
      icon: Repeat,
    });
  }
  if (data.overview.wrong > 0) {
    recs.push({
      title: "Review your mistake book",
      body: `${data.overview.wrong} unresolved mistake${data.overview.wrong === 1 ? "" : "s"} waiting.`,
      to: "/mistake-book",
      icon: Target,
    });
  }
  recs.push({
    title: "Take a mock test",
    body: "Simulate exam pressure and let Raman diagnose gaps.",
    to: "/ai/mock-tests",
    icon: Sparkles,
  });
  recs.push({
    title: "Generate flashcards",
    body: "Turn today's learning into spaced-repetition cards.",
    to: "/ai/smart-flashcards",
    icon: StickyNote,
  });
  recs.push({
    title: "Continue reading",
    body: "Pick up your last chapter and keep momentum.",
    to: "/classroom",
    icon: BookOpen,
  });
  recs.push({
    title: "Ask Raman a doubt",
    body: "Upload a page, paste a question — get an answer with sources.",
    to: "/ask-raman",
    icon: Brain,
  });

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Compass className="h-4 w-4 text-primary" /> Recommended next
        </CardTitle>
      </CardHeader>
      <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {recs.slice(0, 6).map((r) => (
          <Link
            key={r.title}
            to={r.to}
            className="group rounded-xl border border-border/60 bg-card/60 p-4 hover:border-primary/50 hover:shadow-sm transition-all"
          >
            <div className="flex items-center gap-2 text-primary">
              <r.icon className="h-4 w-4" />
              <span className="text-sm font-semibold">{r.title}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">{r.body}</p>
            <div className="mt-3 inline-flex items-center gap-1 text-xs text-primary opacity-0 group-hover:opacity-100 transition-opacity">
              Open <ArrowRight className="h-3 w-3" />
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

export function WeakAreas({ data }: { data: LearningHubData }) {
  if (data.weak_topics.length === 0) return null;
  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="h-4 w-4 text-destructive" /> Weak areas
        </CardTitle>
      </CardHeader>
      <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {data.weak_topics.slice(0, 6).map((w, i) => {
          const total = data.weak_topics.reduce(
            (s, x) => s + x.mistakes,
            0,
          ) || 1;
          const pct = Math.max(20, 100 - Math.round((w.mistakes / total) * 100));
          return (
            <div
              key={i}
              className="rounded-xl border border-border/60 bg-card/60 p-4"
            >
              <div className="text-sm font-semibold truncate">
                {w.topic ?? w.subject ?? "Unspecified"}
              </div>
              {w.topic && w.subject && (
                <div className="text-xs text-muted-foreground truncate">
                  {w.subject}
                </div>
              )}
              <div className="mt-3 flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-destructive/70"
                    style={{ width: `${100 - pct}%` }}
                  />
                </div>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {w.mistakes} miss
                </span>
              </div>
              <Link
                to="/ai/revision-studio"
                className="inline-block mt-3"
              >
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs">
                  Revise <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </Link>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function RecentCreations() {
  const items: Array<{ label: string; to: string; icon: LucideIcon; tone: string }> = [
    { label: "Notes", to: "/notes/workspace", icon: FileText, tone: "text-blue-500" },
    { label: "Flashcards", to: "/ai/smart-flashcards", icon: StickyNote, tone: "text-amber-500" },
    { label: "Mind Maps", to: "/mind-maps", icon: Brain, tone: "text-purple-500" },
    { label: "Infographics", to: "/infographics", icon: Sparkles, tone: "text-emerald-500" },
    { label: "Quizzes", to: "/ai/quiz-studio", icon: Target, tone: "text-primary" },
    { label: "Bookmarks", to: "/bookmarks", icon: BookOpen, tone: "text-orange-500" },
    { label: "Mock tests", to: "/ai/mock-tests", icon: Target, tone: "text-rose-500" },
    { label: "Revision", to: "/ai/revision-studio", icon: Repeat, tone: "text-teal-500" },
  ];
  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Your workspaces</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {items.map((it) => (
          <Link
            key={it.label}
            to={it.to}
            className="group flex items-center gap-2 rounded-lg border border-border/60 bg-card/60 p-3 hover:border-primary/50 hover:bg-accent/30 transition"
          >
            <it.icon className={`h-4 w-4 ${it.tone}`} />
            <span className="text-sm font-medium truncate">{it.label}</span>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
