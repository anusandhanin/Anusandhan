/**
 * Context-Aware Suggestions.
 *
 * Suggestions depend on the learner's most recent behavior:
 *   · After a mock       → review mistakes
 *   · After an upload    → ask Raman questions
 *   · After revision     → generate quiz
 *   · After inactivity   → resume learning
 * Never random.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, MessageSquare, ClipboardCheck, HelpCircle, RefreshCw, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";

type Suggestion = { title: string; reason: string; href: string; icon: LucideIcon };

export function ContextSuggestions() {
  const { user } = useAuth();
  const { si } = useRamanContext();

  const lastQ = useQuery({
    queryKey: ["raman-context-last", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const [chat, upload] = await Promise.all([
        supabase.from("nova_sessions").select("id, updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("pdf_documents").select("id, title, file_name, updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      return {
        chat: chat.data ?? null,
        upload: (upload.data ?? null) as { id: string; title: string | null; file_name: string; updated_at: string } | null,
      };
    },
  });

  const suggestions = buildSuggestions({
    lastUpload: lastQ.data?.upload ?? null,
    lastChatAt: lastQ.data?.chat?.updated_at ?? null,
    hasWeak: (si?.mastery?.weak?.length ?? 0) > 0,
    hasRevision: (si?.revision?.queue_size ?? 0) > 0,
  });

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {suggestions.map((s, i) => {
        const Icon = s.icon;
        return (
          <li key={i}>
            <Link
              to={s.href}
              className="group flex items-start gap-3 rounded-xl border border-border/60 bg-background p-3 hover:border-primary/40 transition"
            >
              <div className="size-8 rounded-lg bg-primary/10 grid place-items-center shrink-0">
                <Icon className="size-4 text-primary" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">{s.title}</div>
                <div className="text-[11px] text-muted-foreground line-clamp-2">{s.reason}</div>
              </div>
              <ArrowRight className="size-4 text-muted-foreground mt-1.5 opacity-0 group-hover:opacity-100 transition" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function buildSuggestions(input: {
  lastUpload: { title: string | null; file_name: string } | null;
  lastChatAt: string | null;
  hasWeak: boolean;
  hasRevision: boolean;
}): Suggestion[] {
  const out: Suggestion[] = [];
  const inactiveMs = input.lastChatAt ? Date.now() - +new Date(input.lastChatAt) : Infinity;

  if (input.lastUpload) {
    out.push({
      title: `Ask Raman about ${input.lastUpload.title ?? input.lastUpload.file_name}`,
      reason: "You uploaded this recently — turn it into a Q&A session.",
      href: "/raman/tutor",
      icon: MessageSquare,
    });
  }
  if (input.hasRevision) {
    out.push({
      title: "Generate a quiz from today's revision",
      reason: "Convert what you just revised into recall practice.",
      href: "/quizzes",
      icon: HelpCircle,
    });
  }
  if (input.hasWeak) {
    out.push({
      title: "Review mistakes from your last mock",
      reason: "Recovery matters more than new topics right now.",
      href: "/quizzes",
      icon: ClipboardCheck,
    });
  }
  if (inactiveMs > 24 * 60 * 60 * 1000) {
    out.push({
      title: "Resume where you stopped",
      reason: "It's been more than a day — a short session resets momentum.",
      href: "/raman/tutor",
      icon: RefreshCw,
    });
  }
  if (!out.length) {
    out.push({
      title: "Ask Raman anything",
      reason: "Start a conversation — Raman will personalize suggestions from there.",
      href: "/raman/tutor",
      icon: MessageSquare,
    });
  }
  return out.slice(0, 4);
}
