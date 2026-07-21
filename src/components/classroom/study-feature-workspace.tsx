import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  Calculator,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  GraduationCap,
  History,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Network,
  Pin,
  PinOff,
  PlayCircle,
  Search,
  Share2,
  Sparkles,
  Upload,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { StudySessionBar } from "./study-session-bar";

export type StudyFeatureSlug =
  | "notes"
  | "quiz"
  | "flashcards"
  | "mind-maps"
  | "infographics"
  | "ai-explain"
  | "pdf"
  | "doubt-solver"
  | "formula-sheet"
  | "concept-visualizer"
  | "pyqs"
  | "mock-tests";

type DataKind = "notes" | "quiz" | "flashcards" | "pdf" | "tutor" | "mindmaps" | "infographics" | "mocktests" | "static";

export type StudyFeatureConfig = {
  slug: StudyFeatureSlug;
  label: string;
  shortLabel: string;
  hero: string;
  description: string;
  icon: LucideIcon;
  primaryLabel: string;
  primaryTo: string;
  quickSummary: string;
  baselineProgress: number;
  dataKind: DataKind;
  sections: string[];
  quickActions: Array<{ label: string; to: string; icon: LucideIcon }>;
  analytics: string[];
  recommendations: Array<{ label: string; reason: string; to: string; icon: LucideIcon }>;
  intelligence: string[];
};

export const STUDY_FEATURE_ACTIVITY_KEY = "anusandhan.study_features.activity.v1";

export type StudyFeatureActivity = {
  pinned?: boolean;
  visits?: number;
  lastOpenedAt?: number;
};

export type StudyFeatureActivityMap = Partial<Record<StudyFeatureSlug, StudyFeatureActivity>>;

export const STUDY_FEATURES: StudyFeatureConfig[] = [
  {
    slug: "notes",
    label: "Notes Workspace",
    shortLabel: "Notes",
    hero: "Generate beautiful, structured notes from any topic.",
    description: "A dedicated reading, generation, collection, export, and conversion workspace for your best study material.",
    icon: FileText,
    primaryLabel: "Generate Notes",
    primaryTo: "/notes/workspace",
    quickSummary: "Generate • Recent",
    baselineProgress: 42,
    dataKind: "notes",
    sections: ["Generate Notes", "Recent Notes", "Saved Notes", "Collections", "Continue Reading", "Search", "Recently Viewed", "Recommendations", "Chapter Notes", "Subject Notes", "Export", "Share"],
    quickActions: [
      { label: "Generate", to: "/notes/workspace", icon: Sparkles },
      { label: "Upload PDF", to: "/ai/pdf", icon: Upload },
      { label: "Convert to Flashcards", to: "/ai/flashcards-studio", icon: Layers },
      { label: "Convert to Quiz", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Convert to Mind Map", to: "/mind-maps", icon: Network },
    ],
    analytics: ["Notes Created", "Reading Time", "Subjects Covered", "Recent Activity", "Collections"],
    recommendations: [
      { label: "Create flashcards from notes", reason: "Turn long-form notes into daily review", to: "/ai/flashcards-studio", icon: Layers },
      { label: "Practice as a quiz", reason: "Check recall after reading", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Ask Raman to explain", reason: "Clarify weak paragraphs instantly", to: "/ai/nova", icon: Bot },
    ],
    intelligence: ["Learning Memory", "Mastery Score", "Raman Memory", "Revision Engine"],
  },
  {
    slug: "quiz",
    label: "Quiz Workspace",
    shortLabel: "Quiz",
    hero: "Challenge yourself with adaptive quizzes.",
    description: "Start quick practice, generate Quizzes, review mistakes, and connect every score back to mastery.",
    icon: Wand2,
    primaryLabel: "Start Quiz",
    primaryTo: "/ai/quiz-studio",
    quickSummary: "Quick Quiz • History",
    baselineProgress: 50,
    dataKind: "quiz",
    sections: ["Quick Quiz", "Topic Quiz", "Adaptive Quiz", "Quiz", "Previous Attempts", "Saved Quizzes", "Recommended Quiz", "Weak Areas", "Mistakes Review"],
    quickActions: [
      { label: "Quick Quiz", to: "/ai/quiz-studio", icon: PlayCircle },
      { label: "Generate Quiz", to: "/ai/quiz-generator", icon: Sparkles },
      { label: "Retry Last Quiz", to: "/ai/quiz-studio", icon: History },
    ],
    analytics: ["Accuracy", "Average Score", "Completion Rate", "Weak Topics", "Strong Topics", "Time Spent"],
    recommendations: [
      { label: "Review mistakes", reason: "Fix errors before the next attempt", to: "/mistake-book", icon: CheckCircle2 },
      { label: "Read related notes", reason: "Rebuild concepts behind weak answers", to: "/classroom/features/notes", icon: FileText },
      { label: "Generate flashcards", reason: "Lock missed facts into spaced repetition", to: "/ai/flashcards-studio", icon: Layers },
    ],
    intelligence: ["Mastery Score", "Classroom Analytics", "Daily Mission", "Recommendations"],
  },
  {
    slug: "flashcards",
    label: "Flashcards Workspace",
    shortLabel: "Flashcards",
    hero: "Revise smarter using spaced repetition.",
    description: "Review due cards, generate new decks, import notes, and let retention data guide what comes next.",
    icon: Layers,
    primaryLabel: "Generate Flashcards",
    primaryTo: "/ai/flashcards-studio",
    quickSummary: "Review • Generate",
    baselineProgress: 58,
    dataKind: "flashcards",
    sections: ["Today's Review", "Due Today", "Generated Decks", "My Decks", "Subject Decks", "Recent Decks", "Weak Concepts", "Difficult Cards", "Favorites"],
    quickActions: [
      { label: "Review", to: "/ai/flashcards-studio", icon: PlayCircle },
      { label: "Generate Deck", to: "/ai/flashcards-studio", icon: Sparkles },
      { label: "Import Notes", to: "/notes/workspace", icon: FileText },
    ],
    analytics: ["Retention", "Daily Streak", "Cards Learned", "Review Progress"],
    recommendations: [
      { label: "Retry quiz", reason: "Test retention immediately", to: "/ai/quiz-studio", icon: Wand2 },
      { label: "Open notes", reason: "Revisit source explanations", to: "/classroom/features/notes", icon: FileText },
      { label: "Ask Raman", reason: "Explain difficult cards conversationally", to: "/ai/nova", icon: Bot },
    ],
    intelligence: ["Revision Engine", "Learning Memory", "Daily Mission", "Study Planner"],
  },
  {
    slug: "mind-maps",
    label: "Mind Maps Workspace",
    shortLabel: "Mind Maps",
    hero: "Visualize every concept.",
    description: "Build interactive concept maps, connect ideas, zoom into relationships, and convert visual structure into practice.",
    icon: Network,
    primaryLabel: "Generate Mind Map",
    primaryTo: "/mind-maps",
    quickSummary: "Visualize • Convert",
    baselineProgress: 34,
    dataKind: "mindmaps",
    sections: ["Generate Mind Map", "Saved Maps", "Interactive Maps", "Zoom View", "Convert Notes", "Convert Flashcards", "Recommendations", "Analytics"],
    quickActions: [
      { label: "Generate Map", to: "/mind-maps", icon: Sparkles },
      { label: "Convert Notes", to: "/notes/workspace", icon: FileText },
      { label: "Practice Quiz", to: "/ai/quiz-generator", icon: Wand2 },
    ],
    analytics: ["Maps Created", "Usage", "Concept Links", "Recent Edits"],
    recommendations: [
      { label: "Generate notes", reason: "Turn the map into structured reading", to: "/notes/workspace", icon: FileText },
      { label: "Practice quiz", reason: "Check connected understanding", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Create infographic", reason: "Convert structure into a visual summary", to: "/infographics", icon: ImageIcon },
    ],
    intelligence: ["Knowledge Graph", "Mastery Score", "Raman Memory", "Recommendations"],
  },
  {
    slug: "infographics",
    label: "Infographics Workspace",
    shortLabel: "Infographics",
    hero: "Understand visually.",
    description: "Create, save, export, and revisit polished visual explanations for complex academic topics.",
    icon: ImageIcon,
    primaryLabel: "Generate Infographic",
    primaryTo: "/infographics",
    quickSummary: "Generate • Gallery",
    baselineProgress: 30,
    dataKind: "infographics",
    sections: ["Generate", "Gallery", "Saved Visuals", "Subject Gallery", "Export", "Recent"],
    quickActions: [
      { label: "Generate", to: "/infographics", icon: Sparkles },
      { label: "Open Gallery", to: "/infographics", icon: ImageIcon },
      { label: "Make Mind Map", to: "/mind-maps", icon: Network },
    ],
    analytics: ["Visuals Created", "Exports", "Subjects Covered", "Recent Views"],
    recommendations: [
      { label: "Explain with Raman", reason: "Discuss the visual step by step", to: "/ai/nova", icon: Bot },
      { label: "Practice related quiz", reason: "Convert visual memory into recall", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Save as notes", reason: "Keep a written revision copy", to: "/notes/workspace", icon: FileText },
    ],
    intelligence: ["Learning Memory", "Classroom Analytics", "Study Planner", "Revision Engine"],
  },
  {
    slug: "ai-explain",
    label: "Explain Workspace",
    shortLabel: "Explain",
    hero: "Ask Raman anything.",
    description: "Explain topics, PDFs, images, formulas, and PYQs with follow-up questions and saved conversations.",
    icon: Bot,
    primaryLabel: "Ask Raman",
    primaryTo: "/ai/nova",
    quickSummary: "Explain • Follow up",
    baselineProgress: 64,
    dataKind: "tutor",
    sections: ["Explain Topic", "Explain PDF", "Explain Image", "Explain Formula", "Explain PYQ", "Voice Conversation", "Follow-up Questions", "Recent Conversations", "Bookmarks"],
    quickActions: [
      { label: "Explain Topic", to: "/ai/nova", icon: Bot },
      { label: "Explain PDF", to: "/ai/pdf", icon: BookOpen },
      { label: "Explain PYQ", to: "/pyqs", icon: GraduationCap },
    ],
    analytics: ["Conversations", "Follow-ups", "Bookmarks", "Resolved Doubts"],
    recommendations: [
      { label: "Generate notes", reason: "Save the explanation for later", to: "/notes/workspace", icon: FileText },
      { label: "Create flashcards", reason: "Revise the answer over time", to: "/ai/flashcards-studio", icon: Layers },
      { label: "Practice quiz", reason: "Verify the concept after explanation", to: "/ai/quiz-generator", icon: Wand2 },
    ],
    intelligence: ["Raman Memory", "Learning Memory", "Recommendations", "Daily Mission"],
  },
  {
    slug: "pdf",
    label: "PDF Workspace",
    shortLabel: "PDF",
    hero: "Learn from your documents.",
    description: "Upload PDFs, summarize chapters, highlight ideas, ask questions, and generate notes or practice from documents.",
    icon: BookOpen,
    primaryLabel: "Upload PDF",
    primaryTo: "/ai/pdf",
    quickSummary: "Upload • Summarize",
    baselineProgress: 40,
    dataKind: "pdf",
    sections: ["Upload PDF", "Recent PDFs", "Summaries", "Highlights", "Ask Questions", "Generate Notes", "Generate Flashcards", "Generate Quiz"],
    quickActions: [
      { label: "Upload PDF", to: "/ai/pdf", icon: Upload },
      { label: "Generate Notes", to: "/notes/workspace", icon: FileText },
      { label: "Generate Quiz", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Generate Flashcards", to: "/ai/flashcards-studio", icon: Layers },
    ],
    analytics: ["PDFs Uploaded", "Pages Indexed", "Summaries", "Questions Asked"],
    recommendations: [
      { label: "Summarize into notes", reason: "Convert reading into structured study", to: "/notes/workspace", icon: FileText },
      { label: "Ask document questions", reason: "Resolve doubts from the source", to: "/ai/nova", icon: Bot },
      { label: "Build a quiz", reason: "Practice directly from the PDF", to: "/ai/quiz-generator", icon: Wand2 },
    ],
    intelligence: ["Learning Memory", "Raman Memory", "Study Planner", "Classroom Analytics"],
  },
  {
    slug: "doubt-solver",
    label: "Ask Raman Workspace",
    shortLabel: "Ask Raman",
    hero: "Ask Raman anything.",
    description: "Ask questions by text, image, or voice and keep every answered question connected to your study plan.",
    icon: Sparkles,
    primaryLabel: "Ask Raman",
    primaryTo: "/ask-raman",
    quickSummary: "Ask • Save",
    baselineProgress: 46,
    dataKind: "tutor",
    sections: ["Ask a Question", "Image Questions", "Voice Questions", "Recent Questions", "Saved Answers", "Recommended Resources"],
    quickActions: [
      { label: "Ask Raman", to: "/ask-raman", icon: Sparkles },
      { label: "Open Raman Workspace", to: "/raman", icon: Bot },
      { label: "Find Resources", to: "/library", icon: BookOpen },
    ],
    analytics: ["Questions Answered", "Saved Answers", "Weak Concepts", "Response Time"],
    recommendations: [
      { label: "Read supporting notes", reason: "Strengthen the weak concept", to: "/classroom/features/notes", icon: FileText },
      { label: "Practice a quiz", reason: "Confirm the concept is resolved", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Save flashcards", reason: "Prevent the question from returning", to: "/ai/flashcards-studio", icon: Layers },
    ],
    intelligence: ["Raman Memory", "Mistake Book", "Mastery Score", "Daily Mission"],
  },
  {
    slug: "formula-sheet",
    label: "Formula Sheet Workspace",
    shortLabel: "Formula Sheet",
    hero: "Quick formula revision.",
    description: "Keep important formulae, favorites, visual cards, and formula quizzes ready for fast revision.",
    icon: Calculator,
    primaryLabel: "Open Formula Cards",
    primaryTo: "/ai/smart-flashcards",
    quickSummary: "Revise • Practice",
    baselineProgress: 36,
    dataKind: "flashcards",
    sections: ["Subjects", "Important Formulae", "Favorites", "Recent", "Practice Formula Quiz", "Visual Formula Cards"],
    quickActions: [
      { label: "Revise Cards", to: "/ai/smart-flashcards", icon: Calculator },
      { label: "Practice Formula Quiz", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Ask Formula", to: "/ai/nova", icon: Bot },
    ],
    analytics: ["Formulae Reviewed", "Favorites", "Quiz Accuracy", "Revision Streak"],
    recommendations: [
      { label: "Practice formula quiz", reason: "Turn recognition into speed", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Visualize derivation", reason: "Understand the formula, not just memorize it", to: "/ai/tutor", icon: Compass },
      { label: "Add to flashcards", reason: "Schedule spaced revision", to: "/ai/flashcards-studio", icon: Layers },
    ],
    intelligence: ["Revision Engine", "Daily Mission", "Mastery Score", "Study Planner"],
  },
  {
    slug: "concept-visualizer",
    label: "Concept Visualizer Workspace",
    shortLabel: "Concept Visualizer",
    hero: "Understand visually and interactively.",
    description: "Generate visual explanations, diagrams, animations, flowcharts, and concept trees for difficult ideas.",
    icon: Compass,
    primaryLabel: "Generate Visual",
    primaryTo: "/ai/tutor",
    quickSummary: "Visualize • Explore",
    baselineProgress: 32,
    dataKind: "tutor",
    sections: ["Generate Visual", "Animations", "Diagrams", "Flowcharts", "Concept Trees", "Saved Visuals"],
    quickActions: [
      { label: "Generate Visual", to: "/ai/tutor", icon: Compass },
      { label: "Create Mind Map", to: "/mind-maps", icon: Network },
      { label: "Make Infographic", to: "/infographics", icon: ImageIcon },
    ],
    analytics: ["Visuals Generated", "Concept Trees", "Saved Diagrams", "Weak Links"],
    recommendations: [
      { label: "Generate notes", reason: "Turn the visual into a study script", to: "/notes/workspace", icon: FileText },
      { label: "Practice quiz", reason: "Test visual understanding", to: "/ai/quiz-generator", icon: Wand2 },
      { label: "Ask Raman", reason: "Explore the next why", to: "/ai/nova", icon: Bot },
    ],
    intelligence: ["Knowledge Graph", "Raman Memory", "Mastery Score", "Recommendations"],
  },
  {
    slug: "pyqs",
    label: "PYQs Workspace",
    shortLabel: "PYQs",
    hero: "Master previous year questions.",
    description: "Study PYQs topic-wise, year-wise, by difficulty, with AI explanations, bookmarks, and weak chapter recovery.",
    icon: Brain,
    primaryLabel: "Practice PYQs",
    primaryTo: "/pyqs",
    quickSummary: "Continue • Explore",
    baselineProgress: 44,
    dataKind: "static",
    sections: ["Topic-wise", "Year-wise", "Difficulty", "Frequently Asked", "Explanation", "Bookmarks", "Weak Chapters"],
    quickActions: [
      { label: "Practice", to: "/pyqs", icon: PlayCircle },
      { label: "Set Exam", to: "/exam-studio", icon: GraduationCap },
      { label: "Review Weak Chapters", to: "/mistake-book", icon: Brain },
    ],
    analytics: ["Sessions", "Accuracy", "Bookmarks", "Weak Chapters"],
    recommendations: [
      { label: "Explain PYQ with Raman", reason: "Understand why the answer works", to: "/ai/nova", icon: Bot },
      { label: "Create revision notes", reason: "Save patterns from previous papers", to: "/notes/workspace", icon: FileText },
      { label: "Run mock test", reason: "Move from questions to exam simulation", to: "/ai/mock-tests", icon: GraduationCap },
    ],
    intelligence: ["Exam Memory", "Mastery Score", "Classroom Analytics", "Daily Mission"],
  },
  {
    slug: "mock-tests",
    label: "Mock Tests Workspace",
    shortLabel: "Mock Tests",
    hero: "Practice exactly like the real exam.",
    description: "Run full, subject, chapter, adaptive, and PYQ-based mocks with attempts, AI analysis, leaderboard context, and recovery paths.",
    icon: GraduationCap,
    primaryLabel: "Start Mock Test",
    primaryTo: "/ai/mock-tests",
    quickSummary: "Resume • New Mock",
    baselineProgress: 52,
    dataKind: "mocktests",
    sections: ["Full Mock", "Subject Mock", "Chapter Mock", "Adaptive Mock", "Previous Attempts", "Analysis", "Leaderboard", "Weak Topics", "Recommendations"],
    quickActions: [
      { label: "Resume", to: "/ai/mock-tests", icon: PlayCircle },
      { label: "New Mock", to: "/ai/mock-tests", icon: Sparkles },
      { label: "Review Weak Topics", to: "/mistake-book", icon: Brain },
    ],
    analytics: ["Attempts", "Average Score", "Accuracy", "Time Spent", "Weak Topics"],
    recommendations: [
      { label: "Review weak topics", reason: "Repair the highest-impact gaps", to: "/mistake-book", icon: Brain },
      { label: "Generate revision notes", reason: "Convert analysis into a plan", to: "/notes/workspace", icon: FileText },
      { label: "Build flashcards", reason: "Revise mistakes before the next mock", to: "/ai/flashcards-studio", icon: Layers },
    ],
    intelligence: ["Exam Analytics", "Mastery Score", "Study Planner", "Daily Mission"],
  },
];

export function getStudyFeature(slug: string): StudyFeatureConfig | undefined {
  return STUDY_FEATURES.find((feature) => feature.slug === slug);
}

export function readStudyFeatureActivity(): StudyFeatureActivityMap {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(STUDY_FEATURE_ACTIVITY_KEY) || "{}") as StudyFeatureActivityMap;
  } catch {
    return {};
  }
}

export function writeStudyFeatureActivity(next: StudyFeatureActivityMap) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STUDY_FEATURE_ACTIVITY_KEY, JSON.stringify(next));
}

export function recordStudyFeatureVisit(slug: StudyFeatureSlug) {
  const activity = readStudyFeatureActivity();
  const previous = activity[slug] ?? {};
  writeStudyFeatureActivity({
    ...activity,
    [slug]: {
      ...previous,
      visits: (previous.visits ?? 0) + 1,
      lastOpenedAt: Date.now(),
    },
  });
}

type WorkspaceItem = {
  id: string;
  title: string;
  sub: string;
  to: string;
  updatedAt?: string | number | null;
};

type WorkspaceSummary = {
  items: WorkspaceItem[];
  stats: Array<{ label: string; value: string; sub?: string }>;
};

export function StudyFeatureWorkspace({ feature }: { feature: StudyFeatureConfig }) {
  const [query, setQuery] = useState("");
  const [localSummary, setLocalSummary] = useState<WorkspaceSummary>(() => emptySummary(feature));
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    recordStudyFeatureVisit(feature.slug);
    setLocalSummary(readLocalSummary(feature));
    setPinned(Boolean(readStudyFeatureActivity()[feature.slug]?.pinned));
  }, [feature]);

  const togglePin = () => {
    const map = readStudyFeatureActivity();
    const prev = map[feature.slug] ?? {};
    const next = !prev.pinned;
    writeStudyFeatureActivity({ ...map, [feature.slug]: { ...prev, pinned: next } });
    setPinned(next);
  };

  const relatedFeatures = useMemo(
    () => STUDY_FEATURES.filter((entry) => entry.slug !== feature.slug).slice(0, 4),
    [feature.slug],
  );

  const remoteSummary = useRemoteSummary(feature);
  const summary = remoteSummary.data ?? localSummary;
  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return feature.sections;
    return feature.sections.filter((section) => section.toLowerCase().includes(q));
  }, [feature.sections, query]);
  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return summary.items;
    return summary.items.filter((item) => `${item.title} ${item.sub}`.toLowerCase().includes(q));
  }, [summary.items, query]);
  const continueItem = summary.items[0] ?? null;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-12">
      <div className="py-4 text-xs text-muted-foreground">
        <Link to="/classroom" className="font-semibold text-foreground hover:text-brand">Classroom</Link>
        <span aria-hidden="true"> / </span>
        <span>Study Features</span>
      </div>

      <section className="grid gap-6 border-b border-border/70 pb-8 pt-2 lg:grid-cols-[1.35fr_0.65fr]" aria-labelledby="feature-title">
        <div className="min-w-0">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
            <feature.icon className="size-3.5 text-brand" aria-hidden /> Learning Intelligence workspace
          </div>
          <h1 id="feature-title" className="font-heading text-3xl font-black leading-tight sm:text-4xl">
            {feature.shortLabel}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground sm:text-lg">{feature.hero}</p>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{feature.description}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              to={feature.primaryTo as any}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-bold text-brand-foreground shadow-brand transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {feature.primaryLabel} <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              to="/classroom"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-bold transition hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              All Study Features
            </Link>
            <button
              type="button"
              onClick={togglePin}
              aria-pressed={pinned}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold transition hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {pinned ? <PinOff className="size-4" aria-hidden /> : <Pin className="size-4" aria-hidden />}
              {pinned ? "Unpin" : "Pin"}
            </button>
          </div>
          <StudySessionBar feature={feature} />
        </div>

        <aside className="rounded-3xl border border-border bg-card p-4" aria-label="Workspace analytics snapshot">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-muted-foreground">Workspace analytics</p>
              <h2 className="font-heading text-lg font-black">Live snapshot</h2>
            </div>
            <BarChart3 className="size-5 text-brand" aria-hidden />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {summary.stats.slice(0, 4).map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-muted/60 p-3">
                <div className="text-lg font-black">{stat.value}</div>
                <div className="text-[11px] font-semibold text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        </aside>
      </section>

      <section className="grid gap-4 py-6 md:grid-cols-[1fr_1fr] lg:grid-cols-[1fr_1fr_1fr]" aria-label="Workspace essentials">
        <WorkspacePanel icon={PlayCircle} title="Continue where you left off">
          {continueItem ? (
            <Link to={continueItem.to as any} className="group block rounded-2xl border border-border bg-background p-4 transition hover:border-brand/50">
              <div className="font-heading text-sm font-black group-hover:text-brand">{continueItem.title}</div>
              <div className="mt-1 text-xs text-muted-foreground">{continueItem.sub}</div>
              <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand">
                Resume <ArrowRight className="size-3" aria-hidden />
              </div>
            </Link>
          ) : (
            <EmptyInline title="Nothing to resume yet" copy={`Start with ${feature.primaryLabel.toLowerCase()} and it will appear here.`} />
          )}
        </WorkspacePanel>

        <WorkspacePanel icon={Sparkles} title="Quick actions">
          <div className="grid gap-2">
            {feature.quickActions.slice(0, 4).map((action) => (
              <Link key={action.label} to={action.to as any} className="flex items-center gap-3 rounded-2xl border border-border bg-background px-3 py-2.5 text-sm font-semibold transition hover:border-brand/50 hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <action.icon className="size-4 text-brand" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{action.label}</span>
                <ArrowRight className="size-3 text-muted-foreground" aria-hidden />
              </Link>
            ))}
          </div>
        </WorkspacePanel>

        <WorkspacePanel icon={Lightbulb} title="AI recommendations">
          <div className="space-y-2">
            {feature.recommendations.map((rec) => (
              <Link key={rec.label} to={rec.to as any} className="block rounded-2xl bg-muted/60 p-3 transition hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <div className="flex items-center gap-2 text-sm font-black">
                  <rec.icon className="size-4 text-brand" aria-hidden /> {rec.label}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{rec.reason}</p>
              </Link>
            ))}
          </div>
        </WorkspacePanel>
      </section>

      <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]" aria-label="Saved content and workspace sections">
        <div className="space-y-4">
          <WorkspacePanel icon={Search} title="Search">
            <label className="sr-only" htmlFor="feature-search">Search this workspace</label>
            <div className="flex h-11 items-center gap-2 rounded-2xl border border-border bg-background px-3">
              <Search className="size-4 text-muted-foreground" aria-hidden />
              <input
                id="feature-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Search ${feature.shortLabel}…`}
                className="min-w-0 flex-1 bg-transparent text-sm capitalize outline-none placeholder:normal-case placeholder:text-muted-foreground"
              />
            </div>
          </WorkspacePanel>

          <WorkspacePanel icon={BookOpen} title="Saved content">
            <ContentList items={filteredItems} loading={remoteSummary.isFetching} feature={feature} />
          </WorkspacePanel>

          <WorkspacePanel icon={History} title="Recent activity">
            <div className="space-y-2">
              {(summary.items.length ? summary.items.slice(0, 4) : fallbackActivity(feature)).map((item) => (
                <div key={`${item.id}-activity`} className="flex items-start gap-3 rounded-2xl bg-muted/50 p-3">
                  <Clock className="mt-0.5 size-4 text-brand" aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </WorkspacePanel>
        </div>

        <div className="space-y-4">
          <WorkspacePanel icon={Compass} title="Workspace sections">
            <div className="grid gap-2 sm:grid-cols-2">
              {filteredSections.map((section) => (
                <div key={section} className="flex items-center gap-2 rounded-2xl border border-border bg-background px-3 py-3 text-sm font-semibold">
                  <CheckCircle2 className="size-4 text-brand" aria-hidden />
                  <span>{section}</span>
                </div>
              ))}
            </div>
          </WorkspacePanel>

          <div className="grid gap-4 md:grid-cols-2">
            <WorkspacePanel icon={BarChart3} title="Analytics">
              <div className="space-y-2">
                {feature.analytics.map((label, index) => (
                  <div key={label} className="flex items-center justify-between rounded-2xl bg-muted/50 px-3 py-2">
                    <span className="text-sm font-semibold">{label}</span>
                    <span className="text-xs font-bold text-brand">{summary.stats[index % summary.stats.length]?.value ?? "—"}</span>
                  </div>
                ))}
              </div>
            </WorkspacePanel>

            <WorkspacePanel icon={Brain} title="Context awareness">
              <div className="space-y-2">
                {feature.intelligence.map((item) => (
                  <div key={item} className="flex items-center gap-2 rounded-2xl bg-muted/50 px-3 py-2 text-sm font-semibold">
                    <span className="size-2 rounded-full bg-brand" aria-hidden />
                    {item}
                  </div>
                ))}
              </div>
            </WorkspacePanel>
          </div>

          <WorkspacePanel icon={Share2} title="Learning loop">
            <div className="grid gap-2 sm:grid-cols-3">
              {feature.recommendations.map((rec, index) => (
                <Link key={`${rec.label}-loop`} to={rec.to as any} className="rounded-2xl border border-border bg-background p-3 transition hover:border-brand/50 hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <div className="mb-2 text-xs font-black text-muted-foreground">Step {index + 1}</div>
                  <div className="text-sm font-black">{rec.label}</div>
                </Link>
              ))}
            </div>
          </WorkspacePanel>
        </div>
      </section>

      <section className="mt-8 rounded-3xl border border-border bg-card p-4" aria-label="Explore related workspaces">
        <div className="mb-3 flex items-center gap-2">
          <Compass className="size-4 text-brand" aria-hidden />
          <h2 className="font-heading text-base font-black">Continue in another workspace</h2>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {relatedFeatures.map((entry) => (
            <Link
              key={entry.slug}
              to={"/classroom/features/$feature" as any}
              params={{ feature: entry.slug } as any}
              className="group flex items-start gap-3 rounded-2xl border border-border bg-background p-3 transition hover:border-brand/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <entry.icon className="mt-0.5 size-4 text-brand" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-black group-hover:text-brand">{entry.shortLabel}</span>
                <span className="block truncate text-xs text-muted-foreground">{entry.quickSummary}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}

function useRemoteSummary(feature: StudyFeatureConfig) {
  const { user } = useAuth();
  const userId = user?.id;
  return useQuery({
    queryKey: ["study-feature-workspace-summary", feature.slug, userId],
    enabled: !!userId && ["notes", "quiz", "flashcards", "pdf", "tutor"].includes(feature.dataKind),
    staleTime: 45_000,
    queryFn: async (): Promise<WorkspaceSummary> => {
      if (!userId) return emptySummary(feature);
      try {
        if (feature.dataKind === "notes") return await loadNotesSummary(userId);
        if (feature.dataKind === "quiz") return await loadQuizSummary(userId);
        if (feature.dataKind === "flashcards") return await loadFlashcardsSummary(userId, feature);
        if (feature.dataKind === "pdf") return await loadPdfSummary(userId);
        if (feature.dataKind === "tutor") return await loadTutorSummary(userId, feature);
      } catch {
        return emptySummary(feature);
      }
      return emptySummary(feature);
    },
  });
}

async function loadNotesSummary(userId: string): Promise<WorkspaceSummary> {
  const client = supabase as any;
  const [{ data }, { count }] = await Promise.all([
    client.from("ai_notes").select("id,title,subject,updated_at,last_opened_at,reading_time_minutes,pinned,favorited").eq("user_id", userId).order("updated_at", { ascending: false }).limit(8),
    client.from("ai_notes").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  const rows = (data ?? []) as any[];
  const readingTime = rows.reduce((sum, row) => sum + Number(row.reading_time_minutes ?? 0), 0);
  const subjects = new Set(rows.map((row) => row.subject).filter(Boolean)).size;
  return {
    items: rows.map((row) => ({ id: row.id, title: row.title, sub: row.subject || "note", to: `/notes/workspace?id=${row.id}`, updatedAt: row.last_opened_at ?? row.updated_at })),
    stats: [
      { label: "Created", value: String(count ?? rows.length) },
      { label: "Reading", value: `${readingTime || rows.length * 4}m` },
      { label: "Subjects", value: String(subjects || "—") },
      { label: "Saved", value: String(rows.filter((row) => row.favorited || row.pinned).length) },
    ],
  };
}

async function loadQuizSummary(userId: string): Promise<WorkspaceSummary> {
  const client = supabase as any;
  const [{ data: quizzes }, { data: attempts }, { count }] = await Promise.all([
    client.from("ai_generated_quizzes").select("id,title,updated_at,pinned,status").eq("user_id", userId).order("updated_at", { ascending: false }).limit(8),
    client.from("ai_quiz_attempts").select("accuracy,score,status,time_taken_seconds,updated_at").eq("user_id", userId).order("updated_at", { ascending: false }).limit(20),
    client.from("ai_generated_quizzes").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  const quizRows = (quizzes ?? []) as any[];
  const attemptRows = (attempts ?? []) as any[];
  const completed = attemptRows.filter((row) => row.status === "completed");
  const avgAccuracy = completed.length ? Math.round(completed.reduce((sum, row) => sum + Number(row.accuracy ?? row.score ?? 0), 0) / completed.length) : 0;
  const time = Math.round(attemptRows.reduce((sum, row) => sum + Number(row.time_taken_seconds ?? 0), 0) / 60);
  return {
    items: quizRows.map((row) => ({ id: row.id, title: row.title, sub: row.status || "Quiz", to: `/ai/quiz-studio?id=${row.id}`, updatedAt: row.updated_at })),
    stats: [
      { label: "Quizzes", value: String(count ?? quizRows.length) },
      { label: "Accuracy", value: avgAccuracy ? `${avgAccuracy}%` : "—" },
      { label: "Attempts", value: String(attemptRows.length) },
      { label: "Time", value: time ? `${time}m` : "—" },
    ],
  };
}

async function loadFlashcardsSummary(userId: string, feature: StudyFeatureConfig): Promise<WorkspaceSummary> {
  const client = supabase as any;
  const [{ data }, { count }] = await Promise.all([
    client.from("ai_flashcard_decks").select("id,title,subject,updated_at,review_count,pinned,favorite").eq("user_id", userId).order("updated_at", { ascending: false }).limit(8),
    client.from("ai_flashcard_decks").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  const rows = (data ?? []) as any[];
  const reviews = rows.reduce((sum, row) => sum + Number(row.review_count ?? 0), 0);
  return {
    items: rows.map((row) => ({ id: row.id, title: row.title, sub: row.subject || feature.shortLabel, to: `/ai/flashcards-studio?deck=${row.id}`, updatedAt: row.updated_at })),
    stats: [
      { label: "Decks", value: String(count ?? rows.length) },
      { label: "Reviews", value: String(reviews) },
      { label: "Pinned", value: String(rows.filter((row) => row.pinned).length) },
      { label: "Favorites", value: String(rows.filter((row) => row.favorite).length) },
    ],
  };
}

async function loadPdfSummary(userId: string): Promise<WorkspaceSummary> {
  const client = supabase as any;
  const [{ data }, { count }] = await Promise.all([
    client.from("pdf_documents").select("id,title,file_name,subject,updated_at,page_count,extraction_status").eq("user_id", userId).order("updated_at", { ascending: false }).limit(8),
    client.from("pdf_documents").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  const rows = (data ?? []) as any[];
  const pages = rows.reduce((sum, row) => sum + Number(row.page_count ?? 0), 0);
  return {
    items: rows.map((row) => ({ id: row.id, title: row.title || row.file_name, sub: row.subject || row.extraction_status || "PDF", to: `/ai/pdf?id=${row.id}`, updatedAt: row.updated_at })),
    stats: [
      { label: "PDFs", value: String(count ?? rows.length) },
      { label: "Pages", value: pages ? String(pages) : "—" },
      { label: "Indexed", value: String(rows.filter((row) => row.extraction_status === "completed").length) },
      { label: "Recent", value: String(rows.length) },
    ],
  };
}

async function loadTutorSummary(userId: string, feature: StudyFeatureConfig): Promise<WorkspaceSummary> {
  const client = supabase as any;
  const [{ data }, { count }] = await Promise.all([
    client.from("ai_tutor_sessions").select("id,title,updated_at").eq("user_id", userId).order("updated_at", { ascending: false }).limit(8),
    client.from("ai_tutor_sessions").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  const rows = (data ?? []) as any[];
  return {
    items: rows.map((row) => ({ id: row.id, title: row.title || "Raman conversation", sub: feature.shortLabel, to: `/ai/nova?session=${row.id}`, updatedAt: row.updated_at })),
    stats: [
      { label: "Sessions", value: String(count ?? rows.length) },
      { label: "Recent", value: String(rows.length) },
      { label: "Bookmarks", value: "—" },
      { label: "Resolved", value: "—" },
    ],
  };
}

function readLocalSummary(feature: StudyFeatureConfig): WorkspaceSummary {
  if (typeof window === "undefined") return emptySummary(feature);
  if (feature.dataKind === "mindmaps") {
    const rows = readLocalArray("anusandhan.mindmaps.v1");
    return localRowsToSummary(feature, rows, "/mind-maps", "Maps");
  }
  if (feature.dataKind === "infographics") {
    const rows = readLocalArray("anusandhan.infographics.v1");
    return localRowsToSummary(feature, rows, "/infographics", "Visuals");
  }
  if (feature.dataKind === "mocktests") {
    const tests = readLocalArray("anusandhan.mocktests.v1");
    const attempts = readLocalArray("anusandhan.mocktests.attempts.v1");
    return {
      items: tests.slice(0, 8).map((row: any, index: number) => ({ id: row.id ?? `mock-${index}`, title: row.title ?? "Mock test", sub: row.examType ?? "Mock test", to: "/ai/mock-tests", updatedAt: row.updatedAt ?? row.createdAt })),
      stats: [
        { label: "Mocks", value: String(tests.length) },
        { label: "Attempts", value: String(attempts.length) },
        { label: "Completed", value: String(attempts.filter((row: any) => row.status === "completed").length) },
        { label: "Recent", value: String(tests.slice(0, 8).length) },
      ],
    };
  }
  return emptySummary(feature);
}

function readLocalArray(key: string): any[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function localRowsToSummary(feature: StudyFeatureConfig, rows: any[], to: string, noun: string): WorkspaceSummary {
  return {
    items: rows.slice(0, 8).map((row, index) => ({ id: row.id ?? `${feature.slug}-${index}`, title: row.title ?? row.topic ?? feature.shortLabel, sub: row.subject ?? row.theme ?? noun, to, updatedAt: row.updatedAt ?? row.createdAt })),
    stats: [
      { label: noun, value: String(rows.length) },
      { label: "Saved", value: String(rows.filter((row) => row.favorite || row.pinned).length) },
      { label: "Recent", value: String(rows.slice(0, 8).length) },
      { label: "Exports", value: String(rows.reduce((sum, row) => sum + Number(row.downloads ?? row.exportCount ?? 0), 0) || "—") },
    ],
  };
}

function emptySummary(feature: StudyFeatureConfig): WorkspaceSummary {
  return {
    items: [],
    stats: [
      { label: feature.analytics[0] ?? "Created", value: "0" },
      { label: feature.analytics[1] ?? "Progress", value: "—" },
      { label: feature.analytics[2] ?? "Saved", value: "0" },
      { label: feature.analytics[3] ?? "Recent", value: "0" },
    ],
  };
}

function fallbackActivity(feature: StudyFeatureConfig): WorkspaceItem[] {
  return [
    { id: "start", title: feature.primaryLabel, sub: "Ready to begin", to: feature.primaryTo },
    { id: "recommend", title: feature.recommendations[0]?.label ?? "Next best action", sub: feature.recommendations[0]?.reason ?? "Recommended by your learning intelligence", to: feature.recommendations[0]?.to ?? feature.primaryTo },
  ];
}

function ContentList({ items, loading, feature }: { items: WorkspaceItem[]; loading: boolean; feature: StudyFeatureConfig }) {
  if (loading && items.length === 0) {
    return (
      <div className="space-y-2" aria-live="polite">
        {[0, 1, 2].map((item) => <div key={item} className="h-14 rounded-2xl bg-muted" />)}
      </div>
    );
  }
  if (items.length === 0) {
    return <EmptyInline title="No saved content yet" copy={`Your ${feature.shortLabel.toLowerCase()} work will be organized here automatically.`} />;
  }
  return (
    <div className="space-y-2">
      {items.slice(0, 6).map((item) => (
        <Link key={item.id} to={item.to as any} className="flex items-center gap-3 rounded-2xl border border-border bg-background p-3 transition hover:border-brand/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BookOpen className="size-4 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{item.title}</span>
            <span className="block truncate text-xs text-muted-foreground">{item.sub}</span>
          </span>
          <ArrowRight className="size-3 text-muted-foreground" aria-hidden />
        </Link>
      ))}
    </div>
  );
}

function WorkspacePanel({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-4" aria-labelledby={`${title.replace(/\s+/g, "-").toLowerCase()}-title`}>
      <div className="mb-3 flex items-center gap-2">
        <div className="grid size-8 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Icon className="size-4" aria-hidden />
        </div>
        <h2 id={`${title.replace(/\s+/g, "-").toLowerCase()}-title`} className="font-heading text-base font-black">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function EmptyInline({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-4 text-sm">
      <p className="font-bold">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{copy}</p>
    </div>
  );
}

export function StudyFeaturePinButton({ slug, pinned, onToggle }: { slug: StudyFeatureSlug; pinned: boolean; onToggle: (slug: StudyFeatureSlug) => void }) {
  const Icon = pinned ? PinOff : Pin;
  return (
    <button
      type="button"
      onClick={() => onToggle(slug)}
      className="grid size-8 place-items-center rounded-full border border-border bg-card text-muted-foreground transition hover:text-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={pinned ? "Unpin study feature" : "Pin study feature"}
      title={pinned ? "Unpin" : "Pin"}
    >
      <Icon className="size-3.5" aria-hidden />
    </button>
  );
}