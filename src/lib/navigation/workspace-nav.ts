/**
 * Workspace navigation — single source of truth for every workspace's
 * secondary sidebar. Every authenticated route belongs to exactly one
 * workspace. See docs/v4/ia-inventory.md.
 *
 * The top-level primary nav (Home, Classroom, Exam Hub, Ask Raman,
 * Profile) is defined in `src/components/site/desktop-sidebar.tsx` and
 * `src/components/site/mobile-bottom-nav.tsx`. This file only owns the
 * *sub-navigation* rendered inside each workspace.
 */

import {
  Home, CalendarClock, Sparkles, Trophy, Bell, Bookmark, Flame,
  Compass, BarChart3, LineChart, Clock, Award, Star, Map as MapIcon,
  BookOpen, NotebookPen, Layers, FileText, FileQuestion, Network,
  Image as ImageIcon, Wand2, GraduationCap, CalendarRange, Library,
  AlertTriangle, GitCompare, PenSquare, Upload, Brain, Route as RouteIcon,
  MessageSquare, History, Pin, Rocket, User as UserIcon, Medal,
  Settings, CreditCard, Users, Shield, Gift, Bug, Target, Swords,
  Briefcase, LayoutDashboard, FlaskConical,
} from "lucide-react";
import type { ComponentType } from "react";

export type WorkspaceId = "home" | "classroom" | "exam-hub" | "raman" | "profile";

export type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** Extra path prefixes that light up this item as active. */
  match?: string[];
  /** Optional badge shown in the sidebar. */
  badge?: string;
  /** Hide unless user has this role. */
  role?: "admin";
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export type WorkspaceConfig = {
  id: WorkspaceId;
  label: string;
  root: string;
  /** URL prefixes that resolve to this workspace. */
  match: string[];
  groups: NavGroup[];
};

export const WORKSPACES: WorkspaceConfig[] = [
  {
    id: "home",
    label: "Home",
    root: "/dashboard",
    match: [
      "/dashboard", "/journey", "/timeline", "/weekly-report", "/progress",
      "/analytics", "/quest", "/challenges", "/leaderboard", "/bookmarks",
      "/changelog", "/onboarding",
    ],
    groups: [
      {
        label: "Today",
        items: [
          { to: "/dashboard", label: "Today's Mission", icon: Home },
          { to: "/journey", label: "Continue Learning", icon: RouteIcon },
          { to: "/quest", label: "Daily Quest", icon: Sparkles },
          { to: "/challenges", label: "Daily Challenge", icon: Flame },
        ],
      },
      {
        label: "Momentum",
        items: [
          { to: "/progress", label: "Progress", icon: LineChart },
          { to: "/analytics", label: "Analytics", icon: BarChart3 },
          { to: "/weekly-report", label: "Weekly Report", icon: CalendarClock },
          { to: "/timeline", label: "Timeline", icon: Clock },
        ],
      },
      {
        label: "Community",
        items: [
          { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
          { to: "/bookmarks", label: "Bookmarks", icon: Bookmark },
          { to: "/changelog", label: "Announcements", icon: Bell },
        ],
      },
    ],
  },

  {
    id: "classroom",
    label: "Classroom",
    root: "/classroom",
    match: [
      "/classroom", "/study-hub", "/read", "/notes", "/flashcards",
      "/quizzes", "/quiz", "/library", "/workspace", "/studio",
      "/learning-map", "/knowledge-graph", "/mistake-book",
      "/concept", "/concepts", "/revision-pack", "/planner",
      "/notes/workspace", "/ai/pdf", "/mind-maps", "/infographics",
      "/ai/flashcards-studio", "/ai/smart-flashcards",
      "/ai/quiz-studio", "/ai/quiz-generator",
      "/ai/revision-studio", "/ai/study-planner",
      "/ai/tutor", "/learning", "/ai/learning", "/ai/doubt-solver",
    ],
    groups: [
      {
        label: "Study",
        items: [
          { to: "/classroom", label: "Dashboard", icon: LayoutDashboard },
          { to: "/study-hub", label: "Subjects", icon: Compass },
          { to: "/read", label: "Reader", icon: BookOpen },
          { to: "/notes", label: "Notes", icon: NotebookPen, match: ["/notes/workspace"] },
          { to: "/flashcards", label: "Flashcards", icon: Layers, match: ["/ai/flashcards-studio", "/ai/smart-flashcards"] },
          { to: "/quizzes", label: "Quizzes", icon: FileQuestion, match: ["/quiz", "/ai/quiz-studio", "/ai/quiz-generator"] },
          { to: "/mind-maps", label: "Mind Maps", icon: Network },
        ],
      },
      {
        label: "Plan & Revise",
        items: [
          { to: "/planner", label: "Study Planner", icon: CalendarRange, match: ["/ai/study-planner"] },
          { to: "/ai/revision-studio", label: "Revision", icon: Wand2, match: ["/revision-pack"] },
          { to: "/mistake-book", label: "Mistake Book", icon: AlertTriangle },
          { to: "/learning-map", label: "Learning Memory", icon: Brain, match: ["/knowledge-graph"] },
        ],
      },
      {
        label: "Resources",
        items: [
          { to: "/library", label: "Library", icon: Library },
          { to: "/infographics", label: "Infographics", icon: ImageIcon },
          { to: "/ai/pdf", label: "PDF Workspace", icon: FileText },
          { to: "/workspace", label: "Whiteboard", icon: PenSquare },
          { to: "/studio", label: "Uploads", icon: Upload },
        ],
      },
      {
        label: "Ask",
        items: [
          { to: "/ask-raman", label: "Ask Raman", icon: MessageSquare },
        ],
      },
    ],
  },

  {
    id: "exam-hub",
    label: "Exam Hub",
    root: "/exam-hub",
    match: [
      "/exam-hub", "/exam-studio", "/pyqs", "/ai/mock-tests",
      "/study/test-studio", "/performance", "/comparator",
      "/compete", "/career",
    ],
    groups: [
      {
        label: "Prepare",
        items: [
          { to: "/exam-hub", label: "Overview", icon: Target },
          { to: "/exam-studio", label: "Exam Studio", icon: GraduationCap },
          { to: "/pyqs", label: "PYQs", icon: FileQuestion },
          { to: "/ai/mock-tests", label: "Mock Tests", icon: FlaskConical, match: ["/study/test-studio"] },
        ],
      },
      {
        label: "Perform",
        items: [
          { to: "/performance", label: "Performance", icon: BarChart3 },
          { to: "/comparator", label: "Concept Comparator", icon: GitCompare },
        ],
      },
      {
        label: "Compete",
        items: [
          { to: "/compete", label: "Competitive Hub", icon: Swords },
          { to: "/career", label: "Career", icon: Briefcase },
        ],
      },
    ],
  },

  {
    id: "raman",
    label: "Ask Raman",
    root: "/raman",
    match: ["/raman", "/ask-raman", "/mentor", "/ai/nova", "/ai/doubt-solver"],
    groups: [
      {
        label: "Conversations",
        items: [
          { to: "/ask-raman", label: "New Conversation", icon: MessageSquare },
          { to: "/raman/history", label: "History", icon: History },
          { to: "/raman/memory", label: "Learning Memory", icon: Brain },
          { to: "/raman/uploads", label: "Uploads & OCR", icon: Upload },
        ],
      },
      {
        label: "Coaching",
        items: [
          { to: "/raman/insights", label: "Insights", icon: LineChart },
          { to: "/raman/planner", label: "Planner", icon: CalendarRange },
          { to: "/raman/mentor", label: "Mentor", icon: Star, badge: "Premium" },
          { to: "/raman/command-center", label: "Command Center", icon: Rocket },
        ],
      },
    ],
  },

  {
    id: "profile",
    label: "Profile",
    root: "/profile",
    match: [
      "/profile", "/achievements", "/badges", "/certificates",
      "/gamification", "/referrals", "/billing", "/settings",
      "/developer", "/admin", "/community",
    ],
    groups: [
      {
        label: "You",
        items: [
          { to: "/profile", label: "Overview", icon: UserIcon },
          { to: "/gamification", label: "XP & Level", icon: Sparkles },
          { to: "/achievements", label: "Achievements", icon: Medal },
          { to: "/badges", label: "Badges", icon: Award },
          { to: "/certificates", label: "Certificates", icon: Trophy },
        ],
      },
      {
        label: "Account",
        items: [
          { to: "/settings/notifications", label: "Notifications", icon: Bell },
          { to: "/settings/focus", label: "Focus", icon: Compass },
          { to: "/billing", label: "Billing", icon: CreditCard },
          { to: "/referrals", label: "Referrals", icon: Gift },
        ],
      },
      {
        label: "Community",
        items: [
          { to: "/community", label: "Community", icon: Users },
          { to: "/community/ambassadors", label: "Ambassadors", icon: Star },
          { to: "/community/leaderboards", label: "Leaderboards", icon: Trophy },
        ],
      },
      {
        label: "Support",
        items: [
          { to: "/changelog", label: "What's New", icon: Bell },
          { to: "/developer", label: "Developer", icon: Bug },
        ],
      },
      {
        label: "Admin",
        items: [
          { to: "/admin", label: "Admin Panel", icon: Shield, role: "admin" },
        ],
      },
    ],
  },
];

export function getWorkspaceForPath(pathname: string): WorkspaceConfig {
  // Longest-match wins so `/raman/history` picks Raman even though
  // `/raman` also starts with `/r`.
  let best: { ws: WorkspaceConfig; len: number } | null = null;
  for (const ws of WORKSPACES) {
    for (const p of ws.match) {
      if (pathname === p || pathname.startsWith(p + "/")) {
        if (!best || p.length > best.len) best = { ws, len: p.length };
      }
    }
  }
  return best?.ws ?? WORKSPACES[0];
}

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  const targets = [item.to, ...(item.match ?? [])];
  return targets.some((t) => pathname === t || pathname.startsWith(t + "/"));
}
