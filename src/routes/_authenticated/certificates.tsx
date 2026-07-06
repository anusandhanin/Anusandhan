import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import {
  Trophy, Download, Sparkles, Search, Printer, Share2, Eye, QrCode, X,
  Award, Flame, Target, BookOpenCheck, Filter,
} from "lucide-react";
import { buildCertificatePDF } from "@/lib/pdf";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { loadGame, ACHIEVEMENTS } from "@/lib/gamification";

export const Route = createFileRoute("/_authenticated/certificates")({
  head: () => ({ meta: [{ title: "Certificates — Anusandhan" }] }),
  component: Certificates,
});

type Cert = {
  id: string;
  title: string;
  subtitle?: string | null;
  serial: string;
  issued_at: string;
  kind: "course" | "achievement" | "quiz" | "streak" | "xp" | "leaderboard";
  subject?: string;
  level?: string;
};

const KIND_META: Record<Cert["kind"], { label: string; icon: any; color: string }> = {
  course:      { label: "Course",      icon: BookOpenCheck, color: "from-blue-500 to-indigo-600" },
  achievement: { label: "Achievement", icon: Award,         color: "from-amber-500 to-orange-600" },
  quiz:        { label: "Quiz",        icon: Target,        color: "from-emerald-500 to-teal-600" },
  streak:      { label: "Streak",      icon: Flame,         color: "from-rose-500 to-pink-600" },
  xp:          { label: "XP Milestone",icon: Sparkles,      color: "from-violet-500 to-fuchsia-600" },
  leaderboard: { label: "Leaderboard", icon: Trophy,        color: "from-yellow-500 to-amber-600" },
};

function Certificates() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | Cert["kind"]>("all");
  const [preview, setPreview] = useState<Cert | null>(null);

  const { data: dbCerts = [] } = useQuery({
    queryKey: ["certificates", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("certificates").select("*").eq("user_id", user!.id)
        .order("issued_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Auto-generated certificates from gamification state (client-side overlay)
  const generated = useMemo<Cert[]>(() => {
    const g = loadGame();
    const out: Cert[] = [];
    g.unlocked.forEach((key) => {
      const a = ACHIEVEMENTS.find((x) => x.key === key);
      if (!a) return;
      out.push({
        id: `ach-${key}`, title: a.name, subtitle: a.desc,
        serial: `ANU-${key.toUpperCase().slice(0, 6)}-${Math.abs(hash(key)).toString(36).slice(0, 6).toUpperCase()}`,
        issued_at: new Date().toISOString(),
        kind: a.metric === "streak" ? "streak" : "achievement",
        level: a.tier,
      });
    });
    if (g.xp >= 1000) out.push({ id: "xp-1k", title: "1,000 XP Earned", subtitle: "First XP milestone", serial: "ANU-XP-001K", issued_at: new Date().toISOString(), kind: "xp", level: "silver" });
    if (g.xp >= 5000) out.push({ id: "xp-5k", title: "5,000 XP Earned", subtitle: "Knowledge collector", serial: "ANU-XP-005K", issued_at: new Date().toISOString(), kind: "xp", level: "gold" });
    if (g.streak >= 7) out.push({ id: "st-7", title: "7-Day Learning Streak", subtitle: "Consistency unlocked", serial: "ANU-STK-007D", issued_at: new Date().toISOString(), kind: "streak", level: "silver" });
    return out;
  }, []);

  const certs: Cert[] = useMemo(() => {
    const db = (dbCerts as any[]).map((c) => ({ ...c, kind: "course" as const }));
    return [...db, ...generated];
  }, [dbCerts, generated]);

  const filtered = useMemo(() => {
    return certs.filter((c) => {
      if (filter !== "all" && c.kind !== filter) return false;
      if (!q) return true;
      return c.title.toLowerCase().includes(q.toLowerCase()) || c.serial.toLowerCase().includes(q.toLowerCase());
    });
  }, [certs, q, filter]);

  const stats = useMemo(() => {
    const byKind: Record<string, number> = {};
    certs.forEach((c) => { byKind[c.kind] = (byKind[c.kind] || 0) + 1; });
    return { total: certs.length, byKind };
  }, [certs]);

  return (
    <AppShell>
      <header className="mb-6 flex items-center gap-3">
        <div className="size-14 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 text-white grid place-items-center shadow-lg">
          <Trophy className="size-7" />
        </div>
        <div className="flex-1">
          <h1 className="font-heading text-3xl font-bold">Certificate Center</h1>
          <p className="text-muted-foreground text-sm">Verifiable proof of everything you've mastered.</p>
        </div>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        <Stat label="Total" value={stats.total} icon={Trophy} />
        <Stat label="Achievements" value={stats.byKind.achievement || 0} icon={Award} />
        <Stat label="Quizzes" value={stats.byKind.quiz || 0} icon={Target} />
        <Stat label="Streaks" value={stats.byKind.streak || 0} icon={Flame} />
        <Stat label="Courses" value={stats.byKind.course || 0} icon={BookOpenCheck} />
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search certificates or serials…"
            className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {(["all", ...Object.keys(KIND_META)] as const).map((k) => (
            <button key={k} onClick={() => setFilter(k as any)}
              className={`shrink-0 px-3 py-2 text-xs font-semibold rounded-xl border transition ${filter === k ? "bg-brand text-brand-foreground border-brand" : "bg-card border-border text-muted-foreground hover:text-foreground"}`}>
              {k === "all" ? <><Filter className="size-3 inline mr-1" />All</> : KIND_META[k as Cert["kind"]].label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-3xl p-12 text-center">
          <Sparkles className="size-12 mx-auto text-brand mb-3" />
          <h3 className="font-heading text-xl font-bold mb-2">No certificates yet</h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Complete quizzes, unlock achievements, or maintain streaks to earn certificates.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {filtered.map((c) => <CertCard key={c.id} cert={c} onPreview={() => setPreview(c)} />)}
        </div>
      )}

      {/* Timeline */}
      {filtered.length > 0 && (
        <section className="mt-10">
          <h2 className="font-heading text-xl font-bold mb-3">Timeline</h2>
          <div className="bg-card border border-border rounded-3xl p-5 space-y-3">
            {filtered.slice(0, 8).map((c) => {
              const M = KIND_META[c.kind];
              return (
                <div key={c.id} className="flex items-center gap-3 text-sm">
                  <div className={`size-9 rounded-xl bg-gradient-to-br ${M.color} text-white grid place-items-center shrink-0`}>
                    <M.icon className="size-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{c.title}</div>
                    <div className="text-xs text-muted-foreground">{M.label} · {new Date(c.issued_at).toLocaleDateString()}</div>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">{c.serial}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {preview && <PreviewModal cert={preview} onClose={() => setPreview(null)} />}
    </AppShell>
  );
}

function Stat({ label, value, icon: Icon }: { label: string; value: number; icon: any }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <Icon className="size-5 text-brand mb-2" />
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function CertCard({ cert, onPreview }: { cert: Cert; onPreview: () => void }) {
  const M = KIND_META[cert.kind];
  return (
    <article className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${M.color} text-white p-8 shadow-xl`}>
      <div className="absolute -top-10 -right-10 size-40 rounded-full bg-white/10" />
      <div className="absolute -bottom-12 -left-12 size-44 rounded-full bg-white/5" />
      <div className="relative">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[10px] uppercase tracking-[0.3em] opacity-80 font-bold">Anusandhan · {M.label}</div>
          <M.icon className="size-5 opacity-80" />
        </div>
        <h2 className="font-heading text-2xl font-bold mt-3 leading-tight">{cert.title}</h2>
        {cert.subtitle && <p className="text-sm opacity-90 mt-1">{cert.subtitle}</p>}
        <div className="mt-6 flex items-end justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider opacity-70 font-semibold">Serial</div>
            <div className="font-mono text-sm font-bold">{cert.serial}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider opacity-70 font-semibold">Issued</div>
            <div className="text-sm font-bold">{new Date(cert.issued_at).toLocaleDateString()}</div>
          </div>
          <div className="size-12 bg-white/20 rounded-lg grid place-items-center" title="QR verification (soon)">
            <QrCode className="size-6" />
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button onClick={onPreview} className="py-2 bg-white/15 hover:bg-white/25 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition">
            <Eye className="size-3.5" /> Preview
          </button>
          <button onClick={() => downloadPdf(cert)} className="py-2 bg-white text-foreground rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
            <Download className="size-3.5" /> PDF
          </button>
          <button onClick={() => window.print()} className="py-2 bg-white/15 hover:bg-white/25 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
            <Printer className="size-3.5" /> Print
          </button>
          <button onClick={() => share(cert)} className="py-2 bg-white/15 hover:bg-white/25 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
            <Share2 className="size-3.5" /> Share
          </button>
        </div>
      </div>
    </article>
  );
}

function PreviewModal({ cert, onClose }: { cert: Cert; onClose: () => void }) {
  const M = KIND_META[cert.kind];
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl bg-card rounded-3xl overflow-hidden">
        <div className="flex justify-between items-center p-4 border-b border-border">
          <span className="font-semibold text-sm">{cert.title}</span>
          <button onClick={onClose} className="size-8 grid place-items-center rounded-full hover:bg-muted"><X className="size-4" /></button>
        </div>
        <div ref={ref} className={`bg-gradient-to-br ${M.color} text-white p-12 m-6 rounded-3xl relative`}>
          <div className="absolute inset-4 border-2 border-white/30 rounded-2xl pointer-events-none" />
          <div className="text-center relative">
            <div className="text-[10px] uppercase tracking-[0.4em] opacity-80 font-bold">Anusandhan</div>
            <div className="mt-1 text-xs uppercase tracking-widest opacity-70">Certificate of {M.label}</div>
            <h1 className="font-heading text-4xl font-bold mt-8 leading-tight">{cert.title}</h1>
            {cert.subtitle && <p className="mt-3 opacity-90">{cert.subtitle}</p>}
            <div className="mt-10 flex items-end justify-between text-xs">
              <div className="text-left">
                <div className="opacity-70 uppercase tracking-wider">Issued</div>
                <div className="font-bold">{new Date(cert.issued_at).toLocaleDateString()}</div>
              </div>
              <div className="font-mono opacity-90">{cert.serial}</div>
              <div className="text-right">
                <div className="opacity-70 uppercase tracking-wider">Signed</div>
                <div className="font-heading italic text-lg">Anusandhan</div>
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 border-t border-border flex gap-2 justify-end">
          <button onClick={() => downloadPdf(cert)} className="px-4 py-2 bg-brand text-brand-foreground rounded-xl text-sm font-semibold flex items-center gap-2">
            <Download className="size-4" /> Download PDF
          </button>
        </div>
      </div>
    </div>
  );
}

function downloadPdf(cert: Cert) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setFillColor(30, 64, 175); doc.rect(0, 0, w, h, "F");
  doc.setDrawColor(255, 255, 255); doc.setLineWidth(2);
  doc.rect(30, 30, w - 60, h - 60);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10); doc.text("ANUSANDHAN", w / 2, 90, { align: "center" });
  doc.setFontSize(14); doc.text(`Certificate of ${KIND_META[cert.kind].label}`, w / 2, 120, { align: "center" });
  doc.setFontSize(32); doc.text(cert.title, w / 2, 220, { align: "center" });
  if (cert.subtitle) { doc.setFontSize(12); doc.text(cert.subtitle, w / 2, 260, { align: "center" }); }
  doc.setFontSize(10);
  doc.text(`Serial: ${cert.serial}`, 60, h - 60);
  doc.text(`Issued: ${new Date(cert.issued_at).toLocaleDateString()}`, w - 60, h - 60, { align: "right" });
  doc.save(`${cert.serial}.pdf`);
}

async function share(cert: Cert) {
  const text = `I earned the "${cert.title}" certificate on Anusandhan! Serial: ${cert.serial}`;
  if (navigator.share) { try { await navigator.share({ title: cert.title, text }); } catch {} }
  else { await navigator.clipboard.writeText(text); alert("Copied to clipboard!"); }
}

function hash(s: string) { let h = 0; for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i); return h; }
