import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  LayoutDashboard,
  Users,
  FileText,
  GraduationCap,
  Brain,
  Cpu,
  BarChart3,
  Heart,
  Settings,
  ShieldCheck,
  Bell,
  Sparkles,
  Database,
  Activity,
  Boxes,
  ScrollText,
  HelpCircle,
  Layers,
  Upload,
  Wrench,
  UserPlus,
  ScanText,
  Rocket,
  BookOpenCheck,
} from "lucide-react";

type Entry = {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords?: string;
  group: string;
  shortcut?: string;
};

const ENTRIES: Entry[] = [
  // ── Actions (verb-first, the fastest way to do the common tasks) ──
  { group: "Actions", label: "Upload content", to: "/admin/content/draft", icon: Upload, keywords: "add new document create" },
  { group: "Actions", label: "Review AI queue", to: "/admin/content/review", icon: Sparkles, keywords: "moderate approve reject" },
  { group: "Actions", label: "Review PYQs", to: "/admin/exams/review", icon: BookOpenCheck, keywords: "questions moderation" },
  { group: "Actions", label: "Publish drafts", to: "/admin/content/draft", icon: Rocket, keywords: "release ship" },
  { group: "Actions", label: "Invite admin", to: "/admin/users/roles", icon: UserPlus, keywords: "grant role permission" },
  { group: "Actions", label: "Restart worker", to: "/admin/platform/runtime", icon: Wrench, keywords: "background job process" },
  { group: "Actions", label: "Run diagnostics", to: "/admin/platform/diagnostics", icon: Activity, keywords: "check health probe" },
  { group: "Actions", label: "View audit log", to: "/admin/users/audit", icon: ScrollText, keywords: "security trail" },
  { group: "Actions", label: "Open OCR queue", to: "/admin/content/ocr", icon: ScanText, keywords: "scan extract pdf" },

  // ── Top-level destinations ──
  { group: "Go to", label: "Dashboard", to: "/admin", icon: LayoutDashboard, shortcut: "G D" },
  { group: "Go to", label: "Users", to: "/admin/users/roles", icon: Users, shortcut: "G U" },
  { group: "Go to", label: "Content", to: "/admin/content/draft", icon: FileText, shortcut: "G C" },
  { group: "Go to", label: "Exams", to: "/admin/exams/pyqs", icon: GraduationCap, shortcut: "G E" },
  { group: "Go to", label: "AI Operations", to: "/admin/ai/health", icon: Brain, shortcut: "G A" },
  { group: "Go to", label: "Platform", to: "/admin/platform/health", icon: Cpu, shortcut: "G P" },
  { group: "Go to", label: "Analytics", to: "/admin/analytics/product", icon: BarChart3 },
  { group: "Go to", label: "Community", to: "/admin/community/referrals", icon: Heart },
  { group: "Go to", label: "Settings", to: "/admin/settings/mfa", icon: Settings, shortcut: "G S" },

  // ── Users ──
  { group: "Users", label: "Roles & admins", to: "/admin/users/roles", icon: Users, keywords: "permissions grant revoke" },
  { group: "Users", label: "Active sessions", to: "/admin/users/sessions", icon: ShieldCheck, keywords: "device revoke sign out" },
  { group: "Users", label: "Audit log", to: "/admin/users/audit", icon: ScrollText, keywords: "auth security audit trail" },

  // ── Content ──
  { group: "Content", label: "Draft (Studio)", to: "/admin/content/draft", icon: Sparkles, keywords: "editor create" },
  { group: "Content", label: "Review pipeline", to: "/admin/content/review", icon: Boxes, keywords: "approve moderation" },
  { group: "Content", label: "OCR queue", to: "/admin/content/ocr", icon: FileText, keywords: "pdf scan extract jobs vision" },
  { group: "Content", label: "Learning assets", to: "/admin/content/assets", icon: Layers, keywords: "media files upload" },

  // ── Exams ──
  { group: "Exams", label: "PYQ operations", to: "/admin/exams/pyqs", icon: GraduationCap, keywords: "previous year questions" },
  { group: "Exams", label: "PYQ review queue", to: "/admin/exams/review", icon: HelpCircle, keywords: "questions moderation" },

  // ── AI Operations ──
  { group: "AI Operations", label: "Provider health", to: "/admin/ai/health", icon: Brain, keywords: "models providers gemini openai claude cost tokens spend latency" },
  { group: "AI Operations", label: "Retrieval (RAG)", to: "/admin/ai/retrieval", icon: Database, keywords: "search concepts vector embeddings" },

  // ── Platform ──
  { group: "Platform", label: "System health", to: "/admin/platform/health", icon: Activity, keywords: "status uptime probes" },
  { group: "Platform", label: "Runtime", to: "/admin/platform/runtime", icon: Cpu, keywords: "cpu memory workers jobs queue" },
  { group: "Platform", label: "Storage", to: "/admin/platform/storage", icon: Database, keywords: "buckets files disk" },
  { group: "Platform", label: "Diagnostics", to: "/admin/platform/diagnostics", icon: Activity, keywords: "debug troubleshoot logs" },

  // ── Analytics ──
  { group: "Analytics", label: "Product overview", to: "/admin/analytics/product", icon: BarChart3, keywords: "kpi dau mau retention" },
  { group: "Analytics", label: "Feedback", to: "/admin/analytics/feedback", icon: FileText, keywords: "csat nps ratings" },
  { group: "Analytics", label: "Notifications", to: "/admin/analytics/notifications", icon: Bell, keywords: "outbound push email" },

  // ── Community ──
  { group: "Community", label: "Referrals", to: "/admin/community/referrals", icon: Users, keywords: "invites codes rewards" },
  { group: "Community", label: "Beta cohorts", to: "/admin/community/beta", icon: Users, keywords: "beta invites waitlist" },

  // ── Settings ──
  { group: "Settings", label: "MFA enrollment", to: "/admin/settings/mfa", icon: ShieldCheck, keywords: "totp two factor" },
];


export function AdminCommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const go = (to: string) => {
    onOpenChange(false);
    navigate({ to });
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search users, exams, audit, feature flags…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {Array.from(new Set(ENTRIES.map((e) => e.group))).map((group, i, arr) => (
          <div key={group}>
            <CommandGroup heading={group}>
              {ENTRIES.filter((e) => e.group === group).map((e) => (
                <CommandItem
                  key={e.label + e.to}
                  value={`${e.label} ${e.keywords ?? ""} ${e.group}`}
                  onSelect={() => go(e.to)}
                >
                  <e.icon className="mr-2 size-4 text-muted-foreground" />
                  <span>{e.label}</span>
                  {e.shortcut && <CommandShortcut>{e.shortcut}</CommandShortcut>}
                </CommandItem>
              ))}
            </CommandGroup>
            {i < arr.length - 1 && <CommandSeparator />}
          </div>
        ))}
      </CommandList>
    </CommandDialog>
  );
}

/** Global keyboard shortcuts for the admin console. */
export function useAdminHotkeys() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let lastG = 0;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }

      if (inField) return;

      // "G <letter>" chords
      if (e.key.toLowerCase() === "g" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        lastG = Date.now();
        return;
      }
      if (Date.now() - lastG < 1200) {
        const map: Record<string, string> = {
          d: "/admin",
          u: "/admin/users/roles",
          c: "/admin/content/draft",
          e: "/admin/exams/pyqs",
          a: "/admin/ai/health",
          p: "/admin/platform/health",
          s: "/admin/settings/mfa",
        };
        const to = map[e.key.toLowerCase()];
        if (to) {
          e.preventDefault();
          lastG = 0;
          navigate({ to });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return { open, setOpen };
}
