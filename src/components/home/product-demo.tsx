import { FileText, Network, Image as ImageIcon, MessageSquare, Brain, GraduationCap, Layers, BarChart3, Trophy } from "lucide-react";

const STEPS = [
  { icon: FileText, label: "Upload PDF" },
  { icon: FileText, label: "Notes generated" },
  { icon: Network, label: "Mind Map" },
  { icon: ImageIcon, label: "Infographic" },
  { icon: MessageSquare, label: "Ask Raman" },
  { icon: Brain, label: "Quiz created" },
  { icon: GraduationCap, label: "Mock Test" },
  { icon: Layers, label: "Flashcards" },
  { icon: BarChart3, label: "Analytics" },
  { icon: Trophy, label: "Exam Ready" },
];

export function ProductDemo() {
  return (
    <section id="product-demo" className="scroll-mt-24 max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-block text-xs font-bold uppercase tracking-widest text-muted-foreground">See it in motion</div>
        <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight text-foreground">
          One chapter. One journey.
        </h2>
        <p className="mt-4 text-muted-foreground">
          Drop in a PDF. Watch it become notes, mind maps, quizzes and mock tests — everything you need to actually understand it.
        </p>
      </div>

      <div className="mt-12 rounded-[2rem] bg-white shadow-soft border border-border overflow-hidden">
        {/* Video slot — drop /demo.mp4 into public/ to swap in a real demo */}
        <div className="relative aspect-[16/9] bg-gradient-to-br from-[oklch(0.97_0.02_240)] via-[oklch(0.98_0.02_260)] to-[oklch(0.96_0.04_300)] overflow-hidden">
          <video
            className="absolute inset-0 w-full h-full object-cover"
            autoPlay
            muted
            loop
            playsInline
            poster="/demo-poster.svg"
          >
            <source src="/demo.mp4" type="video/mp4" />
          </video>
          <div className="absolute inset-0 grid place-items-center pointer-events-none">
            <div className="grid grid-cols-5 gap-3 max-w-3xl px-6">
              {STEPS.map((s, i) => (
                <div
                  key={s.label}
                  className="rounded-2xl bg-white/85 backdrop-blur border border-white/60 px-3 py-3 flex flex-col items-center gap-1.5 shadow-soft animate-fade-up"
                  style={{ animationDelay: `${i * 90}ms` }}
                >
                  <s.icon className="size-4 text-[oklch(0.48_0.20_268)]" />
                  <span className="text-[10px] font-semibold text-foreground text-center leading-tight">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
