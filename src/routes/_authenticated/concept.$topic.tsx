// Phase 4.0c — Concept Page.
//
// The intelligent hub for a single topic. Reuses:
//   • Knowledge Graph API (RelatedAssetsPanel → buckets + learning path)
//   • Student Intelligence Layer (mastery, progress, recommendations)
//   • Raman AI (context handoff via localStorage → /ai/nova)
//
// No new tables, no new server functions. Pure composition.

import { useMemo } from "react";
import {
  createFileRoute, Link, useNavigate, useRouter,
} from "@tanstack/react-router";
import {
  ArrowLeft, Bot, Compass, Sparkles, TrendingUp, TrendingDown,
  Target, Clock, Layers,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { RelatedAssetsPanel } from "@/components/knowledge/related-assets-panel";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import { unslugifyTopic } from "@/lib/study-hub";
import type { TopicRow } from "@/lib/performance.functions";

type Search = { subject?: string };

export const Route = createFileRoute("/_authenticated/concept/$topic")({
  validateSearch: (raw: Record<string, unknown>): Search => ({
    subject: typeof raw.subject === "string" ? raw.subject : undefined,
  }),
  head: ({ params }) => {
    const t = unslugifyTopic(params.topic);
    return {
      meta: [
        { title: `${t} — Concept Page` },
        { name: "description", content: `Notes, flashcards, quizzes, PYQs, mind maps and Raman — everything for ${t} in one place.` },
        { property: "og:title", content: `${t} — Concept Page` },
      ],
    };
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <PageShell>
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't open this concept</h2>
            <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
            <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
          </Card>
        </PageShell>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell>
      <PageShell><Card className="p-6">Concept not found.</Card></PageShell>
    </AppShell>
  ),
  component: ConceptPage,
});

const pct = (n: number | null | undefined) => Math.round(((n ?? 0) as number) * 100);

function ConceptPage() {
  const { topic: slug } = Route.useParams();
  const { subject } = Route.useSearch();
  const topic = unslugifyTopic(slug);
  const navigate = useNavigate();
  const si = useStudentIntelligence();

  // Find this concept in the SIL snapshot (weak/strong/improved/declined pools).
  const conceptRow: TopicRow | undefined = useMemo(() => {
    if (!si.data) return undefined;
    const pools = [
      si.data.mastery.weak,
      si.data.mastery.strong,
      si.data.mastery.recently_improved,
      si.data.mastery.recently_declined,
    ];
    const norm = (s: string) => s.trim().toLowerCase();
    for (const pool of pools) {
      const hit = pool.find(
        (r) => norm(r.title) === norm(topic) || (r.slug && norm(r.slug) === norm(slug)),
      );
      if (hit) return hit;
    }
    return undefined;
  }, [si.data, topic, slug]);

  const effectiveSubject = subject ?? conceptRow?.subject ?? null;
  const mastery = pct(conceptRow?.mastery ?? null);
  const masteryLabel =
    mastery >= 80 ? "Mastered" : mastery >= 50 ? "Progressing" : mastery > 0 ? "Weak" : "Not started";
  const masteryTone =
    mastery >= 80 ? "default" : mastery >= 50 ? "secondary" : "outline";

  // Related concepts in same subject
  const related = useMemo(() => {
    if (!si.data || !effectiveSubject) return [] as TopicRow[];
    const sameSubject = [
      ...si.data.mastery.weak,
      ...si.data.mastery.strong,
      ...si.data.mastery.recently_improved,
    ].filter((r) => r.subject === effectiveSubject && r.title.toLowerCase() !== topic.toLowerCase());
    const seen = new Set<string>();
    return sameSubject.filter((r) => (seen.has(r.concept_id) ? false : (seen.add(r.concept_id), true))).slice(0, 8);
  }, [si.data, effectiveSubject, topic]);

  // Recommendations that mention this topic
  const recs = useMemo(() => {
    const t = topic.toLowerCase();
    return (si.data?.recommendations ?? []).filter(
      (r) => (r.topic?.title ?? "").toLowerCase() === t || (r.title ?? "").toLowerCase().includes(t),
    ).slice(0, 4);
  }, [si.data, topic]);

  const askRaman = () => {
    const prompt = [
      `I'm studying "${topic}"${effectiveSubject ? ` in ${effectiveSubject}` : ""}.`,
      conceptRow ? `My current mastery is ~${mastery}% (${masteryLabel.toLowerCase()}).` : "",
      "Give me: (1) a short definition, (2) core concepts, (3) common mistakes, (4) a memory trick, (5) exam importance and expected question types. Keep it exam-focused.",
    ].filter(Boolean).join(" ");
    try { localStorage.setItem("raman.pending-question", prompt); } catch { /* noop */ }
    navigate({ to: "/ai/nova" });
  };

  return (
    <AppShell>
      <PageCanvas>
      <PageShell>
        <div className="flex items-center justify-between">
          <Button asChild variant="ghost" size="sm">
            <Link to="/library"><ArrowLeft className="mr-1.5 h-4 w-4" />Library</Link>
          </Button>
          <Button size="sm" onClick={askRaman}>
            <Bot className="mr-1.5 h-4 w-4" />
            Ask Raman about this topic
          </Button>
        </div>

        <PageHeader
          eyebrow={effectiveSubject ?? "Concept"}
          title={topic}
          subtitle="Your learning hub for this topic — notes, flashcards, quizzes, PYQs and revision, all connected."
          actions={
            <Badge variant={masteryTone as "default" | "secondary" | "outline"} className="text-xs">
              {masteryLabel}{mastery ? ` · ${mastery}%` : ""}
            </Badge>
          }
        />

        {/* Progress strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat icon={Target} label="Mastery" value={mastery ? `${mastery}%` : "—"} />
          <Stat icon={Layers} label="Attempts" value={conceptRow?.attempts != null ? String(conceptRow.attempts) : "—"} />
          <Stat icon={Clock} label="Last practice" value={conceptRow?.last_practiced_at ? relTime(conceptRow.last_practiced_at) : "—"} />
          <Stat icon={Sparkles} label="Status" value={conceptRow?.status ?? masteryLabel} />
        </div>

        {/* Learning Path + Related Assets — reuses the Knowledge Graph panel */}
        <Section title="Everything on this topic">
          <RelatedAssetsPanel
            subject={effectiveSubject}
            topic={topic}
            title={`All resources for ${topic}`}
          />
        </Section>

        {/* Smart Recommendations */}
        {recs.length > 0 && (
          <Section title="Recommended next">
            <div className="grid gap-2 sm:grid-cols-2">
              {recs.map((r) => (
                <Card key={r.id} className="p-3">
                  <div className="text-sm font-medium">{r.title}</div>
                  {r.reason && (
                    <div className="mt-1 text-xs text-muted-foreground line-clamp-2">{r.reason}</div>
                  )}
                  {r.cta?.to && (
                    <Button asChild size="sm" variant="ghost" className="mt-2 px-0 text-primary">
                      <Link to={r.cta.to}>{r.cta.label || "Open"} →</Link>
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          </Section>
        )}

        {/* Topic Connections */}
        {related.length > 0 && (
          <Section title="Related topics in this subject">
            <div className="flex flex-wrap gap-2">
              {related.map((r) => {
                const isWeak = (r.mastery ?? 0) < 0.5;
                const Icon = isWeak ? TrendingDown : TrendingUp;
                return (
                  <Link
                    key={r.concept_id}
                    to="/concept/$topic"
                    params={{ topic: r.slug ?? encodeURIComponent(r.title.toLowerCase()) }}
                    search={{ subject: r.subject ?? undefined }}
                    className="group inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-3 py-1.5 text-sm hover:bg-muted"
                  >
                    <Icon className={`h-3.5 w-3.5 ${isWeak ? "text-orange-500" : "text-emerald-500"}`} />
                    <span>{r.title}</span>
                    <span className="text-xs text-muted-foreground">{pct(r.mastery)}%</span>
                  </Link>
                );
              })}
            </div>
          </Section>
        )}

        {/* Deeper study */}
        <Section>
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Compass className="mt-0.5 h-5 w-5 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium">Want a full guided journey?</div>
                <div className="text-xs text-muted-foreground">Open the Study Hub for stage-by-stage learning on this topic.</div>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/study-hub/$topic" params={{ topic: slug }}>Open Study Hub</Link>
            </Button>
          </Card>
        </Section>
      </PageShell>
          </PageCanvas>
    </AppShell>
  );
}

function Stat({
  icon: Icon, label, value,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold tracking-tight">{value}</div>
    </Card>
  );
}

function relTime(iso: string): string {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (d <= 0) return "today";
  if (d === 1) return "1d ago";
  if (d < 30) return `${d}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}
