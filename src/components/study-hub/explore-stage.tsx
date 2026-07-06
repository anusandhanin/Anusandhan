import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Compass, Sparkles, Target, ListChecks, Route as RouteIcon, ShieldCheck,
  Heart, Rocket, Trophy, ArrowRight, RefreshCw, Clock, Gauge, BookOpen,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { StudyHub } from "@/lib/study-hubs";
import {
  generateExplore, readCachedExplore, placeholderExplore, type ExploreDoc,
} from "@/lib/study-hub-content";

export function ExploreStage({ hub, slug }: { hub: StudyHub; slug: string }) {
  const cached = readCachedExplore(hub.id);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, refetch } = useQuery<ExploreDoc>({
    queryKey: ["hub-explore", hub.id],
    queryFn: async () => cached ?? placeholderExplore(hub),
    initialData: cached ?? placeholderExplore(hub),
    staleTime: Infinity,
  });

  const doc = data;
  const isPlaceholder = doc.generatedAt === 0;

  async function handleGenerate() {
    setError(null);
    setGenerating(true);
    try {
      await generateExplore(hub);
      await refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't build your overview");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <StageHeader hub={hub} isPlaceholder={isPlaceholder} generating={generating} onGenerate={handleGenerate} />

      {error && (
        <Card className="p-4 border-destructive/40 bg-destructive/5 text-sm text-destructive">{error}</Card>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        <MetaChip icon={Clock} label="Estimated" value={doc.estimatedMinutes ? `${doc.estimatedMinutes} min` : "—"} />
        <MetaChip icon={Gauge} label="Difficulty" value={doc.difficulty ? capitalize(doc.difficulty) : "Adaptive"} />
        <MetaChip icon={BookOpen} label="Source" value={capitalize(hub.sourceType)} />
      </section>

      <ProseCard icon={Compass} eyebrow="Overview" title={hub.title}>
        <p className="text-[15px] leading-relaxed text-foreground/90">{doc.overview}</p>
      </ProseCard>

      <ProseCard icon={Sparkles} eyebrow="Big picture" title="The one-paragraph mental model">
        <p className="text-[15px] leading-relaxed text-foreground/90">{doc.bigPicture}</p>
      </ProseCard>

      <div className="grid gap-4 md:grid-cols-2">
        <BulletCard icon={Target} title="Learning objectives" items={doc.objectives} emptyHint="Objectives will appear here." />
        <BulletCard icon={ShieldCheck} title="Prerequisites" items={doc.prerequisites} emptyHint="No prerequisites detected — you can jump right in." />
      </div>

      <RoadmapCard steps={doc.roadmap} />

      <div className="grid gap-4 md:grid-cols-2">
        <ProseCard icon={Heart} eyebrow="Why it matters" title="The reason this earns its place">
          <p className="text-[15px] leading-relaxed text-foreground/90">{doc.whyItMatters}</p>
        </ProseCard>
        <BulletCard icon={Rocket} title="Real-world applications" items={doc.applications} emptyHint="Ask Raman for examples once you've read the notes." />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ProseCard icon={ListChecks} eyebrow="Exam importance" title="How much this weighs">
          <p className="text-[15px] leading-relaxed text-foreground/90">{doc.examImportance}</p>
        </ProseCard>
        <BulletCard icon={Trophy} title="Expected outcomes" items={doc.outcomes} emptyHint="You'll be able to explain and apply the ideas." />
      </div>

      <ReadyCTA slug={slug} />
    </div>
  );
}

// ─────────────────────────── pieces ───────────────────────────

function StageHeader({
  hub, isPlaceholder, generating, onGenerate,
}: {
  hub: StudyHub; isPlaceholder: boolean; generating: boolean; onGenerate: () => void;
}) {
  return (
    <Card className="relative overflow-hidden p-6 md:p-8">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent pointer-events-none" />
      <div className="relative flex flex-col md:flex-row md:items-center gap-4">
        <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shrink-0">
          <Compass className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[11px] uppercase tracking-widest font-bold text-primary">Explore</div>
          <h2 className="text-xl md:text-2xl font-semibold mt-1 truncate">Before you begin</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            A calm introduction to <span className="text-foreground font-medium">{hub.title}</span>. Read the map before you start walking.
          </p>
        </div>
        <Button variant={isPlaceholder ? "default" : "outline"} onClick={onGenerate} disabled={generating}>
          <RefreshCw className={`w-4 h-4 mr-2 ${generating ? "animate-spin" : ""}`} />
          {generating ? "Thinking…" : isPlaceholder ? "Generate overview" : "Regenerate"}
        </Button>
      </div>
    </Card>
  );
}

function MetaChip({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card/60 p-4">
      <div className="grid size-9 place-items-center rounded-xl bg-muted text-foreground"><Icon className="w-4 h-4" /></div>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="font-semibold truncate">{value}</div>
      </div>
    </div>
  );
}

function ProseCard({
  icon: Icon, eyebrow, title, children,
}: { icon: any; eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <Card className="p-6">
      <div className="flex items-start gap-3">
        <div className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary shrink-0"><Icon className="w-4 h-4" /></div>
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-widest font-bold text-primary">{eyebrow}</div>
          <h3 className="text-lg font-semibold mt-0.5">{title}</h3>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function BulletCard({ icon: Icon, title, items, emptyHint }: { icon: any; title: string; items: string[]; emptyHint: string }) {
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-4 h-4 text-primary" />
        <h3 className="font-semibold">{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyHint}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((it, i) => (
            <li key={i} className="flex items-start gap-2 text-[15px] leading-relaxed">
              <span className="mt-2 size-1.5 rounded-full bg-primary shrink-0" />
              <span>{it}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RoadmapCard({ steps }: { steps: { title: string; detail?: string }[] }) {
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 mb-4">
        <RouteIcon className="w-4 h-4 text-primary" />
        <h3 className="font-semibold">Learning roadmap</h3>
        <Badge variant="secondary" className="ml-2">{steps.length} steps</Badge>
      </div>
      <ol className="relative border-l border-border/60 ml-3 space-y-4">
        {steps.map((s, i) => (
          <li key={i} className="pl-6">
            <span className="absolute -left-3 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground text-[11px] font-semibold">{i + 1}</span>
            <div className="font-medium">{s.title}</div>
            {s.detail && <div className="text-sm text-muted-foreground mt-0.5">{s.detail}</div>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function ReadyCTA({ slug }: { slug: string }) {
  return (
    <Card className="relative overflow-hidden p-8 text-center">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-transparent pointer-events-none" />
      <div className="relative">
        <div className="text-[11px] uppercase tracking-widest font-bold text-primary">Ready to begin?</div>
        <h3 className="text-2xl font-semibold mt-2">Start learning</h3>
        <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
          Open the Learn stage — smart notes tuned to your level, editable and always in sync with Notes Studio.
        </p>
        <Link to="/study-hub/$topic" params={{ topic: slug }} search={{ stage: "learn" }}>
          <Button size="lg" className="mt-5">Start Learning<ArrowRight className="w-4 h-4 ml-2" /></Button>
        </Link>
      </div>
    </Card>
  );
}

function capitalize(s: string) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
