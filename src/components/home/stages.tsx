import { FileText, Network, Image as ImageIcon, MessageSquare, Wand2, Sparkles, GraduationCap, BarChart3, Layers, Repeat, Library, Bookmark, Download } from "lucide-react";
import { StageSection } from "./stage-section";

function Mockup({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[280px]">{children}</div>;
}

export function StagesGroup() {
  return (
    <div>
      <StageSection
        eyebrow="Learn"
        title="Turn any chapter into beautiful learning material."
        description="Upload a PDF and get organised notes, mind maps and infographics — instantly."
        bullets={[
          { icon: FileText, label: "AI Notes: clean, structured, exam-ready" },
          { icon: Network, label: "Mind Maps that show how ideas connect" },
          { icon: ImageIcon, label: "Infographics for visual memory" },
        ]}
        cta={{ to: "/classroom", label: "Explore Classroom" }}
        accent="oklch(0.55 0.19 240)"
        mockup={
          <Mockup>
            <div className="grid grid-cols-3 gap-3">
              {["Chapter 3", "Key Idea", "Summary"].map((t, i) => (
                <div key={t} className="rounded-2xl border border-border bg-[oklch(0.98_0.005_240)] p-3">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Page {i + 1}</div>
                  <div className="mt-2 font-heading font-bold text-foreground">{t}</div>
                  <div className="mt-2 h-1 rounded-full bg-muted"><div className="h-full w-3/4 rounded-full bg-[oklch(0.55_0.19_240)]" /></div>
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 w-full bg-muted rounded-full" />
                    <div className="h-1.5 w-5/6 bg-muted rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </Mockup>
        }
      />

      <StageSection
        reverse
        eyebrow="Understand"
        title="Meet Raman. Your personal study companion."
        description="Ask anything. Get clear explanations, worked examples and step-by-step guidance — in your language."
        bullets={[
          { icon: MessageSquare, label: "Explains difficult topics simply" },
          { icon: Sparkles, label: "Gives examples until it clicks" },
          { icon: Wand2, label: "Never judges, always encourages" },
        ]}
        cta={{ to: "/raman", label: "Meet Raman" }}
        accent="oklch(0.48 0.20 268)"
        mockup={
          <Mockup>
            <div className="space-y-3">
              <div className="max-w-[70%] rounded-2xl rounded-tl-sm bg-[oklch(0.96_0.03_270)] p-3 text-sm text-foreground">
                Why does entropy always increase?
              </div>
              <div className="max-w-[80%] ml-auto rounded-2xl rounded-tr-sm bg-[oklch(0.48_0.20_268)] p-3 text-sm text-white">
                Because more microstates are compatible with disorder than with order. Let me show you with 6 coins…
              </div>
              <div className="max-w-[50%] rounded-2xl rounded-tl-sm bg-[oklch(0.96_0.03_270)] p-3 text-xs text-muted-foreground">
                Raman is typing…
              </div>
            </div>
          </Mockup>
        }
      />

      <StageSection
        eyebrow="Practice"
        title="Practice until the concepts feel obvious."
        description="Unlimited AI-generated questions. Instant explanations for every wrong answer."
        bullets={[
          { icon: Wand2, label: "Quiz Studio: tailored to your chapter" },
          { icon: MessageSquare, label: "Doubt Solver for stuck moments" },
          { icon: Sparkles, label: "Adaptive difficulty as you improve" },
        ]}
        cta={{ to: "/classroom", label: "Start practising" }}
        accent="oklch(0.55 0.20 275)"
        mockup={
          <Mockup>
            <div className="space-y-3">
              <div className="rounded-2xl border border-border p-4">
                <div className="text-xs text-muted-foreground">Question 4 of 10</div>
                <div className="mt-1 font-medium text-foreground">Which structure controls osmoregulation in the nephron?</div>
                <div className="mt-3 grid gap-2">
                  {["Loop of Henle", "Bowman's capsule", "PCT", "DCT"].map((o, i) => (
                    <div key={o} className={`rounded-xl border px-3 py-2 text-sm ${i === 0 ? "border-[oklch(0.55_0.20_275)] bg-[oklch(0.97_0.04_270)] font-semibold" : "border-border"}`}>{o}</div>
                  ))}
                </div>
              </div>
            </div>
          </Mockup>
        }
      />

      <StageSection
        reverse
        eyebrow="Master"
        title="Simulate the real exam. See exactly where you stand."
        description="Mock tests, performance analytics and readiness scores that update as you learn."
        bullets={[
          { icon: GraduationCap, label: "Full mock tests in real exam pattern" },
          { icon: BarChart3, label: "Weak-topic analysis + recommendations" },
          { icon: Sparkles, label: "AI exam-readiness score" },
        ]}
        cta={{ to: "/exam-hub", label: "Explore Exam Hub" }}
        accent="oklch(0.55 0.22 290)"
        mockup={
          <Mockup>
            <div className="rounded-2xl border border-border p-4">
              <div className="text-xs text-muted-foreground">Exam readiness</div>
              <div className="mt-1 font-heading text-4xl font-bold text-foreground">82<span className="text-lg text-muted-foreground">/100</span></div>
              <div className="mt-4 space-y-2">
                {[["Organic Chemistry", 92], ["Mechanics", 78], ["Modern Physics", 61]].map(([topic, v]) => (
                  <div key={topic as string}>
                    <div className="flex justify-between text-xs"><span className="font-medium text-foreground">{topic}</span><span className="text-muted-foreground">{v}%</span></div>
                    <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden"><div className="h-full bg-gradient-to-r from-[oklch(0.65_0.14_240)] to-[oklch(0.55_0.22_300)]" style={{ width: `${v}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </Mockup>
        }
      />

      <StageSection
        eyebrow="Revise"
        title="Remember what you learned. Forever."
        description="Spaced-repetition flashcards keep every chapter fresh with tiny daily reviews."
        bullets={[
          { icon: Layers, label: "AI-generated flashcards from your material" },
          { icon: Repeat, label: "Spaced repetition on autopilot" },
          { icon: Sparkles, label: "Streaks, memory strength, mastery" },
        ]}
        cta={{ to: "/classroom", label: "Start revising" }}
        accent="oklch(0.55 0.22 300)"
        mockup={
          <Mockup>
            <div className="grid grid-cols-2 gap-3">
              {[["What is Ohm's Law?", "V = IR"], ["Powerhouse of the cell?", "Mitochondria"], ["Newton's 2nd Law?", "F = ma"], ["Photosynthesis site?", "Chloroplast"]].map(([q, a]) => (
                <div key={q as string} className="rounded-2xl border border-border p-4 min-h-[100px] flex flex-col justify-between">
                  <div className="text-xs text-muted-foreground">Front</div>
                  <div className="font-semibold text-foreground">{q}</div>
                  <div className="text-xs text-[oklch(0.48_0.20_268)] mt-1">Flip → {a}</div>
                </div>
              ))}
            </div>
          </Mockup>
        }
      />

      <StageSection
        reverse
        eyebrow="Resources"
        title="Your entire library. One quiet place."
        description="Every note, bookmark, download and saved chapter — organised the way you actually think."
        bullets={[
          { icon: Library, label: "Library of everything you've studied" },
          { icon: Bookmark, label: "Bookmarks that surface exactly when you need them" },
          { icon: Download, label: "Offline downloads for exam week" },
        ]}
        cta={{ to: "/classroom", label: "Open your library" }}
        accent="oklch(0.60 0.22 320)"
        mockup={
          <Mockup>
            <div className="space-y-2">
              {["Biology · Genetics", "Physics · Modern Physics", "History · Modern India", "Economy · Fiscal Policy"].map((t) => (
                <div key={t} className="flex items-center justify-between rounded-xl border border-border p-3">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-[oklch(0.96_0.03_320)] grid place-items-center"><Library className="size-4 text-[oklch(0.60_0.22_320)]" /></div>
                    <div className="text-sm font-medium text-foreground">{t}</div>
                  </div>
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Saved</span>
                </div>
              ))}
            </div>
          </Mockup>
        }
      />
    </div>
  );
}
