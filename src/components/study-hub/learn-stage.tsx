import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  GraduationCap, Sparkles, Eye, Pencil, ArrowRight, RefreshCw, Maximize2,
  Minimize2, FileText, ExternalLink,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/state";
import { MarkdownView } from "@/components/ai/markdown-view";
import { toast } from "sonner";
import type { StudyHub } from "@/lib/study-hubs";
import {
  generateHubNote, loadHubNote, saveHubNote, type HubNote,
} from "@/lib/study-hub-content";

type Mode = "read" | "edit";

export function LearnStage({ hub, slug, userId }: { hub: StudyHub; slug: string; userId: string }) {
  const qc = useQueryClient();
  const { data: note, isLoading, refetch } = useQuery({
    queryKey: ["hub-note", userId, hub.id],
    queryFn: () => loadHubNote(userId, hub),
  });

  const [generating, setGenerating] = useState(false);
  const [mode, setMode] = useState<Mode>("read");
  const [focus, setFocus] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [progress, setProgress] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const savedRef = useRef<{ title: string; content: string } | null>(null);

  // Hydrate local editor state whenever the note changes.
  useEffect(() => {
    if (!note) return;
    setTitle(note.title);
    setContent(note.content);
    savedRef.current = { title: note.title, content: note.content };
  }, [note?.id, note?.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounced auto-save (matches ai.notes.tsx behavior — one source of truth).
  useEffect(() => {
    if (!note) return;
    const last = savedRef.current;
    if (last && last.title === title && last.content === content) return;
    const h = setTimeout(async () => {
      try {
        await saveHubNote(note.id, { title, content });
        savedRef.current = { title, content };
        qc.invalidateQueries({ queryKey: ["ai-notes"] });
        qc.invalidateQueries({ queryKey: ["hub-note", userId, hub.id] });
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save");
      }
    }, 900);
    return () => clearTimeout(h);
  }, [title, content, note, qc, userId, hub.id]);

  // Reading progress from scroll.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const max = el.scrollHeight - el.clientHeight;
      setProgress(max > 0 ? Math.min(1, el.scrollTop / max) : 1);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener("scroll", onScroll);
  }, [content, mode, focus]);

  async function handleGenerate() {
    setGenerating(true);
    try {
      const created = await generateHubNote(userId, hub);
      qc.setQueryData(["hub-note", userId, hub.id], created);
      await refetch();
      toast.success("Smart notes ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't generate notes");
    } finally {
      setGenerating(false);
    }
  }

  const wordCount = useMemo(() => content.trim().split(/\s+/).filter(Boolean).length, [content]);
  const readingMin = Math.max(1, Math.round(wordCount / 200));

  if (isLoading) {
    return <LoadingState label="Opening your notes…" />;
  }

  if (!note) {
    return (
      <div className="space-y-6">
        <Header hub={hub} />
        <Card className="p-10 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="mt-4 text-xl font-semibold">Generate your first read</h3>
          <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
            Anusandhan will write smart notes for <span className="text-foreground font-medium">{hub.title}</span> —
            editable here and always in sync with Notes Studio.
          </p>
          <Button size="lg" className="mt-5" onClick={handleGenerate} disabled={generating}>
            <Sparkles className="w-4 h-4 mr-2" />
            {generating ? "Writing…" : "Generate smart notes"}
          </Button>
        </Card>
      </div>
    );
  }

  const containerCls = focus
    ? "fixed inset-0 z-50 bg-background overflow-hidden flex flex-col"
    : "space-y-6";

  return (
    <div className={containerCls}>
      {/* Reading progress bar */}
      <div className={`h-0.5 bg-muted ${focus ? "" : "rounded-full overflow-hidden"}`}>
        <div className="h-full bg-primary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>

      <div className={focus ? "px-4 md:px-8 pt-4" : ""}>
        <Header
          hub={hub}
          right={
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleGenerate} disabled={generating}>
                <RefreshCw className={`w-4 h-4 mr-2 ${generating ? "animate-spin" : ""}`} />
                {generating ? "Writing…" : "Regenerate"}
              </Button>
              <Button
                variant={mode === "edit" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode(mode === "edit" ? "read" : "edit")}
              >
                {mode === "edit" ? <Eye className="w-4 h-4 mr-2" /> : <Pencil className="w-4 h-4 mr-2" />}
                {mode === "edit" ? "Read" : "Edit"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setFocus((f) => !f)}>
                {focus ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </Button>
            </div>
          }
        />
        <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
          <span>{wordCount.toLocaleString()} words</span>
          <span>~{readingMin} min read</span>
          <Link to="/ai/notes" className="inline-flex items-center gap-1 hover:text-foreground">
            <FileText className="w-3.5 h-3.5" />Open in Notes Studio<ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>

      <div
        ref={scrollRef}
        className={
          focus
            ? "flex-1 overflow-y-auto scroll-smooth"
            : "max-h-none"
        }
      >
        <div className={focus ? "mx-auto max-w-3xl px-4 md:px-8 py-8" : "mx-auto max-w-3xl"}>
          {mode === "edit" ? (
            <Card className="p-5 space-y-3">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} className="text-lg font-semibold" placeholder="Title" />
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write in markdown — headings, bullets, tables, formulas ($$…$$)…"
                className="min-h-[60vh] font-mono text-sm leading-relaxed"
              />
              <div className="text-xs text-muted-foreground">Saves automatically. Also visible in Notes Studio.</div>
            </Card>
          ) : (
            <article className="pb-6">
              <h1 className="font-heading text-3xl md:text-4xl font-semibold tracking-tight text-foreground mb-6">
                {title || hub.title}
              </h1>
              <MarkdownView text={content || "_Empty note — switch to Edit to start writing._"} />
            </article>
          )}

          {!focus && <NextCTA slug={slug} />}
        </div>
      </div>
    </div>
  );
}

function Header({ hub, right }: { hub: StudyHub; right?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4">
      <div className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shrink-0">
        <GraduationCap className="w-6 h-6" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[11px] uppercase tracking-widest font-bold text-primary">Learn</div>
        <h2 className="text-xl md:text-2xl font-semibold mt-1 truncate">{hub.title}</h2>
        <p className="text-sm text-muted-foreground mt-1">A calm reading room — every edit stays in sync with Notes Studio.</p>
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

function NextCTA({ slug }: { slug: string }) {
  return (
    <Card className="relative overflow-hidden p-8 text-center mt-10">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-transparent pointer-events-none" />
      <div className="relative">
        <div className="text-[11px] uppercase tracking-widest font-bold text-primary">Ready to test your understanding?</div>
        <h3 className="text-2xl font-semibold mt-2">Continue to Apply</h3>
        <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
          Turn what you just read into practice — quiz questions calibrated to how you learn.
        </p>
        <Link to="/study-hub/$topic" params={{ topic: slug }} search={{ stage: "apply" }}>
          <Button size="lg" className="mt-5">Continue to Apply<ArrowRight className="w-4 h-4 ml-2" /></Button>
        </Link>
      </div>
    </Card>
  );
}
