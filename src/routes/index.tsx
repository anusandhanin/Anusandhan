import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Sparkles, Brain, Target, Trophy, Flame, BookOpen, Zap, Award,
  GraduationCap, MessageSquare, Wand2, Users, Star, Check, ArrowRight,
  ShieldCheck, BarChart3, Globe, Rocket, Heart, ChevronDown, Quote,
  Twitter, Github, Linkedin, Instagram,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Anusandhan — The AI Learning Platform for Ambitious Students" },
      { name: "description", content: "Learn 2x faster with AI tutoring, smart flashcards, personalized study plans, daily challenges and global leaderboards. Built for school, college, and competitive exams." },
      { property: "og:title", content: "Anusandhan — AI Learning Platform" },
      { property: "og:description", content: "AI Tutor, Smart Flashcards, Personalized Study Plans, Challenges and Leaderboards — for every learner." },
    ],
  }),
  component: LandingPage,
});

/* ---------- Inline header (light, glassy) ---------- */
function Header() {
  const [open, setOpen] = useState(false);
  return (
    <nav className="sticky top-0 z-50 backdrop-blur-xl bg-white/70 border-b border-white/60">
      <div className="max-w-7xl mx-auto flex items-center justify-between px-5 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-blue-500 grid place-items-center text-white shadow-lg shadow-indigo-500/30">
            <GraduationCap className="size-5" />
          </div>
          <span className="font-heading text-xl font-bold tracking-tight bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">Anusandhan</span>
        </Link>
        <div className="hidden lg:flex items-center gap-8 text-sm font-medium text-slate-600">
          <a href="#features" className="hover:text-slate-900 transition">Features</a>
          <a href="#ai-tools" className="hover:text-slate-900 transition">AI Tools</a>
          <a href="#pricing" className="hover:text-slate-900 transition">Pricing</a>
          <a href="#stories" className="hover:text-slate-900 transition">Stories</a>
          <a href="#faq" className="hover:text-slate-900 transition">FAQ</a>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/auth" className="hidden sm:inline-flex px-4 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900">Sign in</Link>
          <Link to="/auth" className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:scale-[1.02] transition">
            Get started <ArrowRight className="size-3.5" />
          </Link>
          <button onClick={() => setOpen(o => !o)} className="lg:hidden size-9 grid place-items-center rounded-full hover:bg-slate-100" aria-label="menu">
            <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>
      {open && (
        <div className="lg:hidden border-t border-slate-200/60 px-5 py-3 flex flex-col gap-3 bg-white/90 text-sm font-medium text-slate-700">
          <a href="#features" onClick={() => setOpen(false)}>Features</a>
          <a href="#ai-tools" onClick={() => setOpen(false)}>AI Tools</a>
          <a href="#pricing" onClick={() => setOpen(false)}>Pricing</a>
          <a href="#stories" onClick={() => setOpen(false)}>Stories</a>
          <a href="#faq" onClick={() => setOpen(false)}>FAQ</a>
        </div>
      )}
    </nav>
  );
}

/* ---------- Animated counter ---------- */
function Counter({ to, suffix = "", duration = 1600 }: { to: number; suffix?: string; duration?: number }) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const started = useRef(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && !started.current) {
          started.current = true;
          const start = performance.now();
          const tick = (now: number) => {
            const p = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            setVal(Math.round(to * eased));
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      });
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [to, duration]);
  return <span ref={ref}>{val.toLocaleString()}{suffix}</span>;
}

/* ---------- FAQ item ---------- */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      onClick={() => setOpen(o => !o)}
      className="w-full text-left p-6 rounded-2xl bg-white/70 backdrop-blur border border-slate-200/70 hover:border-indigo-300 transition"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="font-semibold text-slate-900">{q}</span>
        <ChevronDown className={`size-5 text-slate-500 shrink-0 transition ${open ? "rotate-180" : ""}`} />
      </div>
      {open && <p className="mt-3 text-sm text-slate-600 leading-relaxed">{a}</p>}
    </button>
  );
}

const aiTools = [
  { icon: MessageSquare, title: "AI Tutor", desc: "A 24/7 personal tutor that explains anything step-by-step in your language.", color: "from-indigo-500 to-violet-500" },
  { icon: Wand2, title: "AI Quiz Generator", desc: "Turn any topic or note into a quiz in seconds — with instant explanations.", color: "from-blue-500 to-cyan-500" },
  { icon: Brain, title: "Smart Flashcards", desc: "Spaced repetition tuned by AI so you remember more, in less time.", color: "from-violet-500 to-fuchsia-500" },
  { icon: Target, title: "Study Planner", desc: "Personalized daily plans that adapt to your exam date and pace.", color: "from-emerald-500 to-teal-500" },
  { icon: Flame, title: "Daily Challenges", desc: "Tiny daily missions that compound into massive learning gains.", color: "from-orange-500 to-rose-500" },
  { icon: Trophy, title: "Leaderboards", desc: "Climb global ranks, earn XP and unlock prestigious badges.", color: "from-amber-500 to-yellow-500" },
];

const features = [
  { icon: BookOpen, title: "Notes & Chapters", desc: "Crisp notes mapped to every chapter, every board, every exam." },
  { icon: BarChart3, title: "Progress Analytics", desc: "Beautiful charts that show exactly where to focus next." },
  { icon: Award, title: "Certificates", desc: "Earn verifiable certificates as you master each subject." },
  { icon: ShieldCheck, title: "Safe & Private", desc: "Enterprise-grade security. Your learning data is yours." },
  { icon: Globe, title: "Works Everywhere", desc: "Lightning fast on mobile, tablet and desktop." },
  { icon: Heart, title: "Designed for Joy", desc: "Friendly micro-interactions that make studying fun." },
];

const stories = [
  { name: "Aanya Sharma", role: "NEET Aspirant", quote: "Anusandhan's AI tutor explained Organic Chemistry like no teacher ever did. My mocks jumped 40 marks in 8 weeks.", avatar: "AS", gradient: "from-pink-400 to-rose-400" },
  { name: "Rohan Mehta", role: "JEE 2026", quote: "The smart flashcards literally feel like they read my mind — they always show me what I'm about to forget.", avatar: "RM", gradient: "from-indigo-400 to-blue-400" },
  { name: "Priya Kapoor", role: "Class 12 CBSE", quote: "I went from dreading Physics to topping my class. Daily challenges + streaks changed everything.", avatar: "PK", gradient: "from-violet-400 to-fuchsia-400" },
  { name: "Arjun Patel", role: "UPSC Aspirant", quote: "The AI study planner adjusted my schedule every week. Felt like having a personal coach for ₹0.", avatar: "AP", gradient: "from-emerald-400 to-teal-400" },
];

const plans = [
  {
    name: "Free", price: "₹0", period: "forever",
    tagline: "Start learning today",
    features: ["10 AI tutor questions / day", "Unlimited notes & quizzes", "Daily challenges & streaks", "Public leaderboard"],
    cta: "Start free", highlight: false,
  },
  {
    name: "Pro", price: "₹299", period: "/ month",
    tagline: "For serious learners",
    features: ["Unlimited AI tutor", "AI Quiz Generator", "Smart flashcards (SRS)", "Personalized study planner", "Advanced analytics", "Certificates"],
    cta: "Go Pro", highlight: true,
  },
  {
    name: "Teams", price: "Custom", period: "schools & colleges",
    tagline: "For classrooms & cohorts",
    features: ["Everything in Pro", "Teacher dashboard", "Bulk seats & invoicing", "Custom content uploads", "Priority support"],
    cta: "Talk to us", highlight: false,
  },
];

const faqs = [
  { q: "Is Anusandhan really free to start?", a: "Yes. The Free plan gives you full access to quizzes, notes, flashcards, daily challenges and the leaderboard — forever. Pro unlocks unlimited AI tutoring and advanced tools." },
  { q: "Which exams and classes do you cover?", a: "School (CBSE/ICSE/State), College subjects, Government exams, JEE, NEET, UPSC, languages and professional skills. We're adding more every month." },
  { q: "How does the AI tutor work?", a: "Ask any question — in text — and our AI explains step-by-step, generates examples, and even creates practice questions on the spot." },
  { q: "Do I need to install an app?", a: "No. Anusandhan works beautifully in any modern browser on mobile, tablet and desktop. A native app is on our roadmap." },
  { q: "Is my data safe?", a: "Yes. We use industry-standard encryption and never sell your data. You own your progress, notes and history." },
];

function Bubble({ role, children }: { role: "user" | "assistant"; children: ReactNode }) {
  return (
    <div className={`flex ${role === "user" ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${role === "user" ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-br-md" : "bg-white border border-slate-200 text-slate-800 rounded-bl-md"}`}>
        {children}
      </div>
    </div>
  );
}

function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased scroll-smooth selection:bg-indigo-200">
      {/* Ambient gradient backdrop */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -left-40 size-[600px] rounded-full bg-gradient-to-br from-indigo-300/40 via-violet-300/30 to-transparent blur-3xl" />
        <div className="absolute top-[30%] -right-40 size-[600px] rounded-full bg-gradient-to-br from-blue-300/40 via-cyan-200/30 to-transparent blur-3xl" />
        <div className="absolute bottom-0 left-1/3 size-[500px] rounded-full bg-gradient-to-br from-fuchsia-200/40 to-transparent blur-3xl" />
      </div>

      <Header />

      {/* HERO */}
      <section className="relative px-5 pt-16 md:pt-24 pb-24">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/70 backdrop-blur border border-indigo-200 text-indigo-700 text-xs font-bold uppercase tracking-wider shadow-sm animate-fade-up">
            <Sparkles className="size-3.5" /> Powered by AI · New in 2026
          </div>
          <h1 className="font-heading mt-6 text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.02] animate-fade-up">
            Learn anything,{" "}
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-blue-600 bg-clip-text text-transparent">
              2x faster
            </span>
            <br className="hidden md:block" />
            with your personal AI tutor.
          </h1>
          <p className="mt-6 max-w-2xl mx-auto text-lg md:text-xl text-slate-600 leading-relaxed animate-fade-up">
            Anusandhan is the AI learning platform built for ambitious students — from school and college to JEE, NEET, UPSC and beyond.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3 animate-fade-up">
            <Link to="/auth" className="px-7 py-3.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-semibold shadow-xl shadow-indigo-500/30 hover:shadow-indigo-500/50 hover:scale-[1.02] transition inline-flex items-center gap-2">
              Start learning free <ArrowRight className="size-4" />
            </Link>
            <Link to="/categories" className="px-7 py-3.5 rounded-full bg-white/80 backdrop-blur border border-slate-200 font-semibold hover:border-indigo-300 hover:bg-white transition">
              Explore subjects
            </Link>
          </div>
          <div className="mt-8 flex items-center justify-center gap-3 text-sm text-slate-500">
            <div className="flex -space-x-2">
              {["from-pink-400 to-rose-400", "from-indigo-400 to-blue-400", "from-violet-400 to-fuchsia-400", "from-emerald-400 to-teal-400"].map((g, i) => (
                <div key={i} className={`size-8 rounded-full bg-gradient-to-br ${g} border-2 border-white`} />
              ))}
            </div>
            <span>Loved by <span className="font-semibold text-slate-700">50,000+ students</span> worldwide</span>
          </div>

          {/* Floating dashboard preview */}
          <div className="relative mt-16 max-w-5xl mx-auto">
            <div className="relative rounded-3xl border border-white/80 bg-white/60 backdrop-blur-xl p-3 shadow-2xl shadow-indigo-500/20">
              <div className="rounded-2xl bg-gradient-to-br from-slate-50 to-white p-6 md:p-10 overflow-hidden">
                <div className="grid md:grid-cols-3 gap-5">
                  {[
                    { icon: MessageSquare, label: "AI Tutor", value: "Ask anything", color: "from-indigo-500 to-violet-500" },
                    { icon: Flame, label: "Streak", value: "12 days 🔥", color: "from-orange-500 to-rose-500" },
                    { icon: Trophy, label: "Global Rank", value: "#412", color: "from-amber-500 to-yellow-500" },
                  ].map((c) => (
                    <div key={c.label} className="rounded-2xl bg-white border border-slate-100 p-5 text-left shadow-sm hover:shadow-md hover:-translate-y-0.5 transition">
                      <div className={`size-10 rounded-xl bg-gradient-to-br ${c.color} text-white grid place-items-center mb-3 shadow-lg`}>
                        <c.icon className="size-5" />
                      </div>
                      <p className="text-xs text-slate-500 font-medium">{c.label}</p>
                      <p className="font-heading text-lg font-bold">{c.value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-2xl bg-gradient-to-br from-indigo-50 via-violet-50 to-blue-50 border border-indigo-100 p-5 text-left">
                  <div className="flex items-start gap-3">
                    <div className="size-9 rounded-full bg-white grid place-items-center shadow-sm shrink-0">
                      <Sparkles className="size-4 text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider">AI Tutor</p>
                      <p className="mt-1 text-slate-700 text-sm md:text-base">Sure! Let's break down photosynthesis into three easy steps. First, light hits the chloroplast…</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Floating chips */}
            <div className="hidden md:flex absolute -left-10 top-24 items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 shadow-xl animate-bounce-subtle">
              <Zap className="size-4 text-amber-500" />
              <span className="text-sm font-semibold">+120 XP earned</span>
            </div>
            <div className="hidden md:flex absolute -right-10 bottom-16 items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 shadow-xl animate-bounce-subtle" style={{ animationDelay: "1s" }}>
              <Award className="size-4 text-violet-500" />
              <span className="text-sm font-semibold">Badge unlocked!</span>
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="px-5 py-16">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { value: 50000, suffix: "+", label: "Active students" },
            { value: 1200, suffix: "+", label: "Quizzes & lessons" },
            { value: 98, suffix: "%", label: "Would recommend" },
            { value: 24, suffix: "/7", label: "AI tutor uptime" },
          ].map((s) => (
            <div key={s.label} className="rounded-3xl bg-white/70 backdrop-blur-xl border border-white/80 p-6 text-center shadow-lg shadow-indigo-500/5">
              <div className="font-heading text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                <Counter to={s.value} suffix={s.suffix} />
              </div>
              <p className="mt-1 text-sm text-slate-500 font-medium">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* AI TOOLS */}
      <section id="ai-tools" className="px-5 py-24">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold uppercase tracking-wider mb-4">
              <Sparkles className="size-3" /> AI-Powered Tools
            </div>
            <h2 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">A complete AI study toolkit.</h2>
            <p className="mt-4 text-lg text-slate-600">Everything you need to study smarter — beautifully crafted, blazingly fast.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {aiTools.map((t) => (
              <div key={t.title} className="group relative p-7 rounded-3xl bg-white/70 backdrop-blur-xl border border-white/80 shadow-lg shadow-indigo-500/5 hover:shadow-xl hover:shadow-indigo-500/15 hover:-translate-y-1 transition">
                <div className={`size-12 rounded-2xl bg-gradient-to-br ${t.color} text-white grid place-items-center mb-4 shadow-lg group-hover:scale-110 transition`}>
                  <t.icon className="size-6" />
                </div>
                <h3 className="font-heading text-xl font-bold">{t.title}</h3>
                <p className="mt-2 text-slate-600 leading-relaxed text-sm">{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MEET NOVA */}
      <section id="nova" className="px-5 py-24 bg-gradient-to-b from-white to-indigo-50/60">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 text-violet-700 text-xs font-bold uppercase tracking-wider mb-4">
              <Sparkles className="size-3" /> Meet Nova
            </div>
            <h2 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">Your always-on AI study companion.</h2>
            <p className="mt-4 text-lg text-slate-600 leading-relaxed">
              Nova greets you by name, tracks your streak, sets daily goals, suggests the next quiz, and gently nudges you on weak topics — right from a floating button on every page.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {[
                "Personalized greeting and motivational nudges",
                "Today's study goal with live progress",
                "Smart recommendations: next lesson, next quiz",
                "Weak topics flagged from your quiz history",
                "Chat-style interface, ready for AI tutoring",
              ].map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="size-4 mt-0.5 text-emerald-500 shrink-0" /> {f}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex gap-3">
              <Link to="/auth" className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 shadow-lg shadow-indigo-500/30 hover:scale-[1.02] transition">
                Try Nova <ArrowRight className="size-3.5" />
              </Link>
              <a href="#features" className="inline-flex items-center px-5 py-2.5 text-sm font-semibold text-slate-700 rounded-full border border-slate-200 bg-white hover:bg-slate-50">See features</a>
            </div>
          </div>

          {/* Mock chat preview */}
          <div className="relative">
            <div aria-hidden className="absolute -inset-6 bg-gradient-to-br from-indigo-300/30 via-violet-300/30 to-blue-300/30 blur-3xl rounded-[3rem]" />
            <div className="relative rounded-3xl border border-white shadow-2xl shadow-indigo-900/15 bg-white overflow-hidden">
              <div className="px-5 py-4 bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 text-white flex items-center gap-3">
                <div className="size-10 rounded-2xl bg-white/15 grid place-items-center"><Sparkles className="size-5" /></div>
                <div>
                  <div className="font-heading font-bold">Nova</div>
                  <div className="text-[11px] opacity-80 flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-emerald-300 animate-pulse" /> Online · Your study companion
                  </div>
                </div>
              </div>
              <div className="p-5 space-y-3 bg-gradient-to-b from-indigo-50/40 to-white">
                <Bubble role="assistant">Hey Aanya! 👋 You're on a 12-day streak — incredible. Want to start today with a 10-question Physics warm-up?</Bubble>
                <Bubble role="user">Yes, but I'm weak in Optics.</Bubble>
                <Bubble role="assistant">Got it. I'll queue 6 Optics questions + 4 mixed review. Aim for 80%+ to lock in a badge. 🏅</Bubble>
                <div className="flex flex-wrap gap-2 pt-1">
                  {["Plan my week", "Recommend a quiz", "Explain a concept"].map((q) => (
                    <span key={q} className="text-[11px] font-medium px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700">{q}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>


      {/* FEATURES */}
      <section id="features" className="px-5 py-24">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 text-violet-700 text-xs font-bold uppercase tracking-wider mb-4">
                <Rocket className="size-3" /> Built for learners
              </div>
              <h2 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">Premium tools.<br/>Zero learning curve.</h2>
              <p className="mt-5 text-lg text-slate-600 leading-relaxed">Every detail crafted with intent — from the typography you read to the animations that celebrate your wins.</p>
              <Link to="/auth" className="inline-flex items-center gap-2 mt-7 px-6 py-3 rounded-full bg-slate-900 text-white font-semibold hover:bg-slate-800 transition">
                Try it free <ArrowRight className="size-4" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {features.map((f) => (
                <div key={f.title} className="p-5 rounded-2xl bg-white border border-slate-200/70 hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-500/10 transition">
                  <div className="size-10 rounded-xl bg-gradient-to-br from-indigo-100 to-violet-100 text-indigo-600 grid place-items-center mb-3">
                    <f.icon className="size-5" />
                  </div>
                  <h3 className="font-heading font-bold">{f.title}</h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* STORIES */}
      <section id="stories" className="px-5 py-24">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold uppercase tracking-wider mb-4">
              <Heart className="size-3" /> Student success
            </div>
            <h2 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">Loved by students. Trusted by parents.</h2>
            <p className="mt-4 text-lg text-slate-600">Real stories from learners crushing their goals with Anusandhan.</p>
          </div>
          <div className="grid md:grid-cols-2 gap-5">
            {stories.map((s) => (
              <div key={s.name} className="relative p-7 rounded-3xl bg-white/70 backdrop-blur-xl border border-white/80 shadow-lg shadow-indigo-500/5 hover:shadow-xl transition">
                <Quote className="absolute top-6 right-6 size-8 text-indigo-100" />
                <div className="flex gap-1 text-amber-400 mb-4">
                  {[...Array(5)].map((_, i) => <Star key={i} className="size-4 fill-current" />)}
                </div>
                <p className="text-slate-700 leading-relaxed">"{s.quote}"</p>
                <div className="flex items-center gap-3 mt-5">
                  <div className={`size-11 rounded-full bg-gradient-to-br ${s.gradient} text-white grid place-items-center font-bold shadow-md`}>
                    {s.avatar}
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="px-5 py-24">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-4">
              <Zap className="size-3" /> Simple pricing
            </div>
            <h2 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">Plans for every learner.</h2>
            <p className="mt-4 text-lg text-slate-600">Start free. Upgrade when you're ready. Cancel anytime.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {plans.map((p) => (
              <div
                key={p.name}
                className={`relative p-7 rounded-3xl border transition ${
                  p.highlight
                    ? "bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 text-white border-transparent shadow-2xl shadow-indigo-500/40 scale-[1.02]"
                    : "bg-white/70 backdrop-blur-xl border-white/80 shadow-lg shadow-indigo-500/5"
                }`}
              >
                {p.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-white text-indigo-700 text-[10px] font-bold uppercase tracking-wider shadow">
                    Most popular
                  </div>
                )}
                <p className={`text-sm font-semibold ${p.highlight ? "text-indigo-100" : "text-slate-500"}`}>{p.name}</p>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-heading text-4xl font-extrabold">{p.price}</span>
                  <span className={`text-sm ${p.highlight ? "text-indigo-100" : "text-slate-500"}`}>{p.period}</span>
                </div>
                <p className={`mt-2 text-sm ${p.highlight ? "text-indigo-100" : "text-slate-600"}`}>{p.tagline}</p>
                <ul className="mt-6 space-y-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <div className={`size-5 rounded-full grid place-items-center shrink-0 mt-0.5 ${p.highlight ? "bg-white/20" : "bg-emerald-100"}`}>
                        <Check className={`size-3 ${p.highlight ? "text-white" : "text-emerald-600"}`} />
                      </div>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/auth"
                  className={`mt-7 inline-flex w-full items-center justify-center gap-2 px-5 py-3 rounded-full font-semibold transition ${
                    p.highlight
                      ? "bg-white text-indigo-700 hover:scale-[1.02]"
                      : "bg-slate-900 text-white hover:bg-slate-800"
                  }`}
                >
                  {p.cta} <ArrowRight className="size-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="px-5 py-24">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">Frequently asked</h2>
            <p className="mt-4 text-lg text-slate-600">Answers to the questions students ask us the most.</p>
          </div>
          <div className="space-y-3">
            {faqs.map((f) => <FaqItem key={f.q} {...f} />)}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 py-20">
        <div className="relative max-w-5xl mx-auto rounded-[2rem] overflow-hidden p-12 md:p-16 text-center bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 shadow-2xl shadow-indigo-500/40">
          <div className="absolute inset-0 opacity-30 pointer-events-none">
            <div className="absolute -top-20 -left-20 size-80 rounded-full bg-white/30 blur-3xl" />
            <div className="absolute -bottom-20 -right-20 size-80 rounded-full bg-fuchsia-300/40 blur-3xl" />
          </div>
          <div className="relative text-white">
            <h2 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">Ready to learn smarter?</h2>
            <p className="mt-4 text-lg text-indigo-100 max-w-xl mx-auto">Join 50,000+ students using Anusandhan to ace their exams — start in 30 seconds.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/auth" className="px-7 py-3.5 rounded-full bg-white text-indigo-700 font-bold hover:scale-[1.03] transition inline-flex items-center gap-2">
                Start free <ArrowRight className="size-4" />
              </Link>
              <Link to="/categories" className="px-7 py-3.5 rounded-full bg-white/10 backdrop-blur border border-white/30 font-semibold hover:bg-white/20 transition">
                Browse subjects
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="px-5 pt-20 pb-10">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-5 gap-10 pb-12 border-b border-slate-200">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-blue-500 grid place-items-center text-white shadow-lg shadow-indigo-500/30">
                  <GraduationCap className="size-5" />
                </div>
                <span className="font-heading text-xl font-bold">Anusandhan</span>
              </div>
              <p className="mt-4 text-sm text-slate-600 max-w-sm leading-relaxed">
                The AI learning platform for school, college, and competitive exam students. Built with love in 2026.
              </p>
              <div className="mt-5 flex gap-2">
                {[Twitter, Instagram, Linkedin, Github].map((Icon, i) => (
                  <a key={i} href="#" className="size-9 rounded-full bg-white border border-slate-200 grid place-items-center text-slate-600 hover:text-indigo-600 hover:border-indigo-300 transition">
                    <Icon className="size-4" />
                  </a>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Product</p>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li><Link to="/categories" className="hover:text-indigo-600">Categories</Link></li>
                <li><Link to="/leaderboard" className="hover:text-indigo-600">Leaderboard</Link></li>
                <li><Link to="/dashboard" className="hover:text-indigo-600">Dashboard</Link></li>
                <li><a href="#pricing" className="hover:text-indigo-600">Pricing</a></li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Company</p>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li><Link to="/about" className="hover:text-indigo-600">About</Link></li>
                <li><Link to="/contact" className="hover:text-indigo-600">Contact</Link></li>
                <li><Link to="/privacy" className="hover:text-indigo-600">Privacy</Link></li>
                <li><Link to="/terms" className="hover:text-indigo-600">Terms</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Stay in the loop</p>
              <p className="text-sm text-slate-600 mb-3">Tips, new features, and study hacks — once a week.</p>
              <form onSubmit={(e) => e.preventDefault()} className="flex gap-2">
                <input type="email" required placeholder="you@email.com" className="flex-1 px-3 py-2 text-sm rounded-full bg-white border border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 outline-none" />
                <button className="px-4 py-2 text-sm font-semibold rounded-full bg-slate-900 text-white hover:bg-slate-800">Join</button>
              </form>
            </div>
          </div>
          <div className="pt-6 flex flex-col md:flex-row justify-between gap-4 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} Anusandhan. All rights reserved.</span>
            <span className="flex items-center gap-2"><Users className="size-3.5" /> Made for ambitious learners everywhere.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
