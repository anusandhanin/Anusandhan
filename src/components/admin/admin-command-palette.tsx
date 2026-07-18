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
  Flag,
  ScrollText,
  HelpCircle,
  Network,
  Layers,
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
  // Top-level destinations
  { group: "Go to", label: "Dashboard", to: "/admin", icon: LayoutDashboard, shortcut: "G D" },
  { group: "Go to", label: "Users", to: "/admin/users/roles", icon: Users, shortcut: "G U" },
  { group: "Go to", label: "Content", to: "/admin/content/draft", icon: FileText, shortcut: "G C" },
  { group: "Go to", label: "Exams", to: "/admin/exams/pyqs", icon: GraduationCap, shortcut: "G E" },
  { group: "Go to", label: "AI Operations", to: "/admin/ai/health", icon: Brain, shortcut: "G A" },
  { group: "Go to", label: "Platform", to: "/admin/platform/health", icon: Cpu, shortcut: "G P" },
  { group: "Go to", label: "Analytics", to: "/admin/analytics/product", icon: BarChart3 },
  { group: "Go to", label: "Community", to: "/admin/community/referrals", icon: Heart },
  { group: "Go to", label: "Settings", to: "/admin/settings/mfa", icon: Settings, shortcut: "G S" },

  // Users
  { group: "Users", label: "Roles & admins", to: "/admin/users/roles", icon: Users, keywords: "permissions grant revoke" },
  { group: "Users", label: "Active sessions", to: "/admin/users/sessions", icon: ShieldCheck, keywords: "device revoke sign out" },
  { group: "Users", label: "Audit log", to: "/admin/users/audit", icon: ScrollText, keywords: "auth security audit trail" },

  // Content
  { group: "Content", label: "Draft (Studio)", to: "/admin/content/draft", icon: Sparkles, keywords: "editor create" },
  { group: "Content", label: "Review pipeline", to: "/admin/content/review", icon: Boxes, keywords: "approve moderation" },
  { group: "Content", label: "OCR queue", to: "/admin/content/ocr", icon: FileText, keywords: "pdf scan extract jobs" },
  { group: "Content", label: "Learning assets", to: "/admin/content/assets", icon: Layers, keywords: "media files upload" },

  // Exams
  { group: "Exams", label: "PYQ operations", to: "/admin/exams/pyqs", icon: GraduationCap, keywords: "previous year questions" },
  { group: "Exams", label: "PYQ review queue", to: "/admin/exams/review", icon: HelpCircle, keywords: "questions moderation" },

  // AI Operations — questions, concepts, models
  { group: "AI Operations", label: "Provider health", to: "/admin/ai/health", icon: Brain, keywords: "models providers gemini openai claude" },
  { group: "AI Operations", label: "Models", to: "/admin/ai/models", icon: Brain, keywords: "gemini gpt claude routing" },
  { group: "AI Operations", label: "Embeddings", to: "/admin/ai/embeddings", icon: Network, keywords: "vectors concepts" },
  { group: "AI Operations", label: "Retrieval (RAG)", to: "/admin/ai/retrieval", icon: Database, keywords: "search concepts vector" },
  { group: "AI Operations", label: "Costs", to: "/admin/ai/costs", icon: BarChart3, keywords: "spend budget tokens" },

  // Platform — jobs, logs, workers, storage, flags
  { group: "Platform", label: "System health", to: "/admin/platform/health", icon: Activity, keywords: "status uptime" },
  { group: "Platform", label: "Runtime", to: "/admin/platform/runtime", icon: Cpu, keywords: "cpu memory" },
  { group: "Platform", label: "Storage", to: "/admin/platform/storage", icon: Database, keywords: "buckets files disk" },
  { group: "Platform", label: "Workers & jobs", to: "/admin/platform/workers", icon: Boxes, keywords: "queue background jobs cron" },
  { group: "Platform", label: "Diagnostics", to: "/admin/platform/diagnostics", icon: Activity, keywords: "debug troubleshoot" },
  { group: "Platform", label: "Logs", to: "/admin/platform/logs", icon: ScrollText, keywords: "stdout errors trace" },
  { group: "Platform", label: "Feature flags", to: "/admin/platform/flags", icon: Flag, keywords: "toggles experiments rollout" },
  { group: "Platform", label: "OCR pipeline", to: "/admin/platform/ocr", icon: FileText, keywords: "jobs queue" },
  { group: "Platform", label: "Retrieval index", to: "/admin/platform/retrieval", icon: Database, keywords: "vectors search" },

  // Analytics
  { group: "Analytics", label: "Product overview", to: "/admin/analytics/product", icon: BarChart3, keywords: "kpi dau mau" },
  { group: "Analytics", label: "Feedback", to: "/admin/analytics/feedback", icon: FileText, keywords: "csat nps" },
  { group: "Analytics", label: "Notifications", to: "/admin/analytics/notifications", icon: Bell, keywords: "outbound push email" },

  // Community
  { group: "Community", label: "Referrals", to: "/admin/community/referrals", icon: Users },
  { group: "Community", label: "Beta cohorts", to: "/admin/community/beta", icon: Users, keywords: "beta invites waitlist" },

  // Settings
  { group: "Settings", label: "MFA enrollment", to: "/admin/settings/mfa", icon: ShieldCheck, keywords: "totp two factor" },
  { group: "Settings", label: "Feature flags", to: "/admin/platform/flags", icon: Flag },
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
