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
  UserCog,
  ShieldCheck,
  FileText,
  Brain,
  Activity,
  ScrollText,
  Database,
  Bell,
  GraduationCap,
  Sparkles,
  Cpu,
  Boxes,
  Users,
  Flag,
} from "lucide-react";

type Entry = {
  label: string;
  hint?: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords?: string;
  group: string;
  shortcut?: string;
};

const ENTRIES: Entry[] = [
  { group: "Navigate", label: "Overview", to: "/admin", icon: LayoutDashboard, shortcut: "G O" },
  { group: "Navigate", label: "System Health", to: "/admin/observability", icon: Activity, shortcut: "G H" },
  { group: "Navigate", label: "Runtime", to: "/admin/runtime", icon: Cpu },
  { group: "Navigate", label: "Diagnostics", to: "/admin/diagnostics", icon: Activity },

  { group: "People", label: "Roles & Admins", to: "/admin/roles", icon: UserCog, shortcut: "G R" },
  { group: "People", label: "Active Sessions", to: "/admin/sessions", icon: ShieldCheck },
  { group: "People", label: "Referrals", to: "/admin/referrals", icon: Users },
  { group: "People", label: "Beta users", to: "/admin/beta", icon: Users },

  { group: "Content", label: "Content library", to: "/admin/content", icon: FileText, shortcut: "G C" },
  { group: "Content", label: "Pipeline", to: "/admin/pipeline", icon: Boxes },
  { group: "Content", label: "PYQ operations", to: "/admin/pyq-ops", icon: GraduationCap },
  { group: "Content", label: "PYQ review queue", to: "/admin/pyq-review", icon: GraduationCap },
  { group: "Content", label: "Studio", to: "/admin/studio", icon: Sparkles },
  { group: "Content", label: "OCR queue", to: "/admin/ocr", icon: FileText },

  { group: "Intelligence", label: "AI Health", to: "/admin/ai-health", icon: Brain },
  { group: "Intelligence", label: "Retrieval", to: "/admin/retrieval", icon: Database },
  { group: "Intelligence", label: "Storage", to: "/admin/storage", icon: Database },
  { group: "Intelligence", label: "Feedback", to: "/admin/feedback", icon: FileText },

  { group: "Security", label: "Auth security", to: "/admin/auth", icon: ShieldCheck, shortcut: "G S" },
  { group: "Security", label: "Audit overview", to: "/admin/overview", icon: ScrollText },
  { group: "Security", label: "Notifications", to: "/admin/notifications", icon: Bell },
  { group: "Security", label: "MFA enrollment", to: "/admin/enroll-mfa", icon: ShieldCheck },
  { group: "Security", label: "Feature flags", to: "/admin/roles", icon: Flag, keywords: "flags features toggles" },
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
          o: "/admin",
          u: "/admin/roles",
          r: "/admin/roles",
          c: "/admin/content",
          h: "/admin/observability",
          s: "/admin/auth",
          a: "/admin/overview",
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
