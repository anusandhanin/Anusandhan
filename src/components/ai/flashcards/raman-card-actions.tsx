import { useState } from "react";
import { toast } from "sonner";
import { Sparkles, Lightbulb, HelpCircle, Repeat, Languages, Brain, Wand2, Loader2, X } from "lucide-react";
import { ramanCardAction, type RamanCardAction } from "@/lib/ai.functions";
import { InteractiveMessage } from "@/components/ai/interactive-message";

type Card = { front: string; back: string; subject?: string | null };

const ACTIONS: { id: RamanCardAction; label: string; icon: any; hint: string }[] = [
  { id: "explain",   label: "Explain",    icon: Lightbulb, hint: "Teach the underlying idea" },
  { id: "why",       label: "Why correct",icon: HelpCircle, hint: "Justify the answer" },
  { id: "example",   label: "Example",    icon: Sparkles,  hint: "One fresh example" },
  { id: "simplify",  label: "Simplify",   icon: Repeat,    hint: "Beginner rewrite" },
  { id: "mnemonic",  label: "Mnemonic",   icon: Brain,     hint: "Memory trick" },
  { id: "translate", label: "Translate",  icon: Languages, hint: "Into your language" },
];

/** Contextual AI actions for a single flashcard. Renders inline below the answer. */
export function RamanCardActions({ card }: { card: Card }) {
  const [active, setActive] = useState<RamanCardAction | null>(null);
  const [answer, setAnswer] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [lang, setLang] = useState("Hindi");

  async function run(action: RamanCardAction, language?: string) {
    setActive(action);
    setLoading(true);
    setAnswer("");
    try {
      const res = (await ramanCardAction({
        data: {
          action,
          front: card.front,
          back: card.back,
          subject: card.subject ?? undefined,
          language,
        },
      })) as { content?: string };
      setAnswer(res?.content ?? "");
    } catch (err: any) {
      toast.error(err?.message ?? "Raman couldn't respond right now.");
      setActive(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-label="Ask Raman about this card" className="mt-4 rounded-2xl border border-border bg-card/60 p-3 sm:p-4">
      <div className="flex items-center gap-2 mb-2.5">
        <div className="size-6 rounded-lg bg-brand-soft text-brand grid place-items-center"><Wand2 className="size-3.5" /></div>
        <div className="text-[11px] font-bold uppercase tracking-wider text-brand">Ask Raman</div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Raman card actions">
        {ACTIONS.map((a) => {
          const Icon = a.icon;
          const isActive = active === a.id;
          if (a.id === "translate") {
            return (
              <div key={a.id} className="inline-flex items-stretch rounded-full border border-border bg-background overflow-hidden">
                <button
                  type="button"
                  onClick={() => run("translate", lang)}
                  aria-label={`${a.label} into ${lang}`}
                  className={`min-h-9 inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold ${isActive ? "bg-brand text-white" : "hover:bg-muted"}`}
                >
                  <Icon className="size-3.5" /> {a.label}
                </button>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  aria-label="Translation language"
                  className="min-h-9 px-2 text-xs bg-transparent border-l border-border focus:outline-none"
                >
                  {["Hindi","English","Marathi","Tamil","Telugu","Bengali","Gujarati","Kannada","Malayalam","Punjabi","Urdu"].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            );
          }
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => run(a.id)}
              aria-label={a.hint}
              className={`min-h-9 inline-flex items-center gap-1.5 px-3 rounded-full border text-xs font-semibold transition ${
                isActive ? "bg-brand text-white border-brand" : "bg-background border-border hover:bg-muted"
              }`}
            >
              <Icon className="size-3.5" /> {a.label}
            </button>
          );
        })}
      </div>

      {active && (
        <div className="mt-3 rounded-2xl border border-border bg-background p-4 sm:p-5 text-sm leading-relaxed motion-safe:animate-fade-in">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
              {ACTIONS.find((a) => a.id === active)?.label}
            </div>
            <button
              type="button"
              onClick={() => { setActive(null); setAnswer(""); }}
              aria-label="Dismiss Raman response"
              className="size-7 grid place-items-center rounded-md hover:bg-muted text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" />
            </button>
          </div>
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-xs py-1">
              <Loader2 className="size-3.5 animate-spin" /> Raman is thinking…
            </div>
          ) : answer ? (
            <div className="max-h-80 overflow-y-auto pr-1">
              <InteractiveMessage id={`raman-card-${active}`} text={answer} />
            </div>
          ) : (
            <div className="text-muted-foreground">—</div>
          )}
        </div>
      )}
    </section>
  );
}
