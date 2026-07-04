import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { GitCompare, Lightbulb, BookOpen, Zap } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { compareConcepts, type ConceptComparison } from "@/lib/intelligence.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/comparator")({
  head: () => ({
    meta: [
      { title: "AI Concept Comparator — Anusandhan" },
      { name: "description", content: "Beautiful side-by-side comparisons of any two concepts. Definitions, differences, memory tricks, and exam questions." },
      { property: "og:title", content: "AI Concept Comparator — Anusandhan" },
      { property: "og:description", content: "Compare any two concepts with Raman-generated tables, examples, and memory tricks." },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8"><Card className="p-6">
          <h2 className="text-lg font-semibold">Comparator error</h2>
          <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
          <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
        </Card></div>
      </AppShell>
    );
  },
  notFoundComponent: () => (<AppShell><div className="p-8">Not found.</div></AppShell>),
  component: ComparatorPage,
});

const SUGGESTIONS: [string, string][] = [
  ["Heat", "Temperature"],
  ["Acid", "Base"],
  ["DNA", "RNA"],
  ["Mitosis", "Meiosis"],
  ["Stack", "Queue"],
  ["Arrays", "Linked Lists"],
];

function ComparatorPage() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [exam, setExam] = useState<string>("none");
  const [result, setResult] = useState<ConceptComparison | null>(null);
  const call = useServerFn(compareConcepts);
  const mut = useMutation({
    mutationFn: (v: { a: string; b: string; exam?: string }) => call({ data: v }),
    onSuccess: (r) => setResult(r),
    onError: (e: any) => toast.error(e?.message ?? "Comparison failed"),
  });

  function submit() {
    const A = a.trim(); const B = b.trim();
    if (!A || !B) { toast.error("Enter both concepts"); return; }
    mut.mutate({ a: A, b: B, exam: exam === "none" ? undefined : exam });
  }

  return (
    <AppShell>
      <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-6">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="size-3.5" /> Intelligence Suite
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold">AI Concept Comparator</h1>
          <p className="text-muted-foreground max-w-2xl">Ask Raman to compare any two concepts. Get definitions, key differences, similarities, memory tricks, and exam-style questions in one clean view.</p>
        </header>

        <Card className="p-4 sm:p-5">
          <div className="grid sm:grid-cols-[1fr_auto_1fr_auto_auto] gap-3 items-end">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Concept A</label>
              <Input value={a} onChange={(e) => setA(e.target.value)} placeholder="e.g. Heat" onKeyDown={(e) => e.key === "Enter" && submit()} />
            </div>
            <div className="hidden sm:flex items-center justify-center pb-2 text-muted-foreground"><GitCompare className="size-5" /></div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Concept B</label>
              <Input value={b} onChange={(e) => setB(e.target.value)} placeholder="e.g. Temperature" onKeyDown={(e) => e.key === "Enter" && submit()} />
            </div>
            <Select value={exam} onValueChange={setExam}>
              <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Exam" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Any</SelectItem>
                <SelectItem value="JEE">JEE</SelectItem>
                <SelectItem value="NEET">NEET</SelectItem>
                <SelectItem value="Boards">Boards</SelectItem>
                <SelectItem value="UPSC">UPSC</SelectItem>
                <SelectItem value="GATE">GATE</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={submit} disabled={mut.isPending}>
              {mut.isPending ? "Comparing…" : "Compare"}
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="text-xs text-muted-foreground self-center">Try:</span>
            {SUGGESTIONS.map(([x, y]) => (
              <button key={x + y} onClick={() => { setA(x); setB(y); }}
                className="text-xs px-2.5 py-1 rounded-full border border-border hover:bg-muted transition">
                {x} vs {y}
              </button>
            ))}
          </div>
        </Card>

        {mut.isPending && <LoadingState label="Raman is thinking…" />}

        {!mut.isPending && !result && (
          <EmptyState
            icon={<GitCompare className="size-8" />}
            title="No comparison yet"
            description="Pick any pair of related concepts. Raman will build a clean, exam-ready side-by-side view."
          />
        )}

        {result && <ComparisonView r={result} />}
      </div>
    </AppShell>
  );
}

function ComparisonView({ r }: { r: ConceptComparison }) {
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Panel title={r.a} tone="a">{r.definitions.a}</Panel>
          <Panel title={r.b} tone="b">{r.definitions.b}</Panel>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="font-heading text-lg font-semibold mb-3 flex items-center gap-2"><Zap className="size-4" /> Key differences</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                <th className="text-left font-semibold py-2 pr-3">Aspect</th>
                <th className="text-left font-semibold py-2 pr-3">{r.a}</th>
                <th className="text-left font-semibold py-2">{r.b}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {r.key_differences.map((d, i) => (
                <tr key={i}>
                  <td className="py-2.5 pr-3 font-semibold align-top">{d.aspect}</td>
                  <td className="py-2.5 pr-3 text-muted-foreground align-top">{d.a}</td>
                  <td className="py-2.5 text-muted-foreground align-top">{d.b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <ListCard title="Similarities" icon={<GitCompare className="size-4" />} items={r.similarities} />
        <ListCard title="Common confusions" icon={<Lightbulb className="size-4" />} items={r.common_confusions} />
        <ListCard title="Memory tricks" icon={<Sparkles className="size-4" />} items={r.memory_tricks} />
        <ListCard title="Exam-style questions" icon={<BookOpen className="size-4" />} items={r.exam_questions} />
      </div>

      <Card className="p-5">
        <h3 className="font-heading text-lg font-semibold mb-3">Concrete examples</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <Panel title={r.a} tone="a">{r.examples.a}</Panel>
          <Panel title={r.b} tone="b">{r.examples.b}</Panel>
        </div>
        {r.real_life?.length > 0 && (
          <>
            <h4 className="mt-4 text-sm font-semibold text-muted-foreground uppercase tracking-wider">Real-life</h4>
            <ul className="mt-2 space-y-1.5 text-sm list-disc pl-5">
              {r.real_life.map((x, i) => <li key={i}>{x}</li>)}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

function Panel({ title, tone, children }: { title: string; tone: "a" | "b"; children: React.ReactNode }) {
  const color = tone === "a" ? "border-brand/40 bg-brand/5" : "border-emerald-500/40 bg-emerald-500/5";
  return (
    <div className={`rounded-xl border p-4 ${color}`}>
      <div className="flex items-center gap-2 mb-2"><Badge variant="secondary" className="text-xs">{tone === "a" ? "A" : "B"}</Badge><span className="font-semibold">{title}</span></div>
      <p className="text-sm leading-relaxed">{children}</p>
    </div>
  );
}

function ListCard({ title, icon, items }: { title: string; icon: React.ReactNode; items: string[] }) {
  if (!items?.length) return null;
  return (
    <Card className="p-5">
      <h3 className="font-heading text-base font-semibold mb-3 flex items-center gap-2">{icon} {title}</h3>
      <ul className="space-y-1.5 text-sm list-disc pl-5">
        {items.map((x, i) => <li key={i}>{x}</li>)}
      </ul>
    </Card>
  );
}
