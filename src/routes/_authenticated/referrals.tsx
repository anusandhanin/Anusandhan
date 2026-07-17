import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  Award,
  Check,
  Copy,
  Crown,
  GraduationCap,
  Link as LinkIcon,
  Mail,
  Medal,
  MessageCircle,
  QrCode,
  Send,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import {
  AppButton,
  AppCard,
  AppEmptyState,
  AppPageHeader,
  AppPanel,
  AppSection,
  AppSkeleton,
} from "@/components/app/ui";
import {
  getReferralDashboard,
  getLeaderboard,
  getAmbassadorLevels,
  recordInviteSent,
  type ReferralDashboard,
} from "@/lib/referrals.functions";

export const Route = createFileRoute("/_authenticated/referrals")({
  head: () => ({
    meta: [
      { title: "Invite friends — Anusandhan" },
      {
        name: "description",
        content:
          "Invite friends to Anusandhan and earn Premium days, AI credits, exclusive themes, and Student Ambassador recognition.",
      },
    ],
  }),
  component: ReferralsPage,
});

const LEVEL_ICON: Record<string, typeof Sparkles> = {
  explorer: Sparkles,
  campus_ambassador: GraduationCap,
  senior_ambassador: Award,
  gold_ambassador: Medal,
  elite_ambassador: Crown,
  legend_ambassador: Star,
};

function ReferralsPage() {
  const qc = useQueryClient();
  const fetchDashboard = useServerFn(getReferralDashboard);
  const fetchLeaderboard = useServerFn(getLeaderboard);
  const fetchLevels = useServerFn(getAmbassadorLevels);
  const recordInvite = useServerFn(recordInviteSent);

  const origin = typeof window === "undefined" ? "https://anusandhan.app" : window.location.origin;

  const dashboardQ = useQuery({
    queryKey: ["referrals", "dashboard"],
    queryFn: () => fetchDashboard({ data: { origin } }),
  });
  const leaderboardQ = useQuery({
    queryKey: ["referrals", "leaderboard", "global", "all_time"],
    queryFn: () => fetchLeaderboard({ data: { scope: "global", period: "all_time", limit: 10 } }),
  });
  const levelsQ = useQuery({
    queryKey: ["referrals", "levels"],
    queryFn: () => fetchLevels(),
  });

  const record = useMutation({
    mutationFn: (channel: string) => recordInvite({ data: { channel } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["referrals", "dashboard"] }),
  });

  return (
    <AppShell>
      <PageCanvas>
      <div className="mx-auto max-w-6xl px-4 py-8 md:py-10">
        <AppPageHeader
          title="Invite friends"
          subtitle="Bring classmates to Anusandhan. Earn Premium days, AI credits, and Student Ambassador recognition when they start learning."
        />

        {dashboardQ.isLoading || !dashboardQ.data ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <AppSkeleton className="h-56 w-full" />
            <AppSkeleton className="h-56 w-full" />
          </div>
        ) : (
          <ReferralsBody
            data={dashboardQ.data}
            leaderboard={leaderboardQ.data?.rows ?? []}
            levels={levelsQ.data ?? []}
            onShare={(channel) => record.mutate(channel)}
          />
        )}
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function ReferralsBody({
  data,
  leaderboard,
  levels,
  onShare,
}: {
  data: ReferralDashboard;
  leaderboard: Array<{ user_id: string; name: string | null; qualified_referrals: number; rank: number; level: string }>;
  levels: Array<{ key: string; name: string; min_referrals: number; perks: string[] }>;
  onShare: (channel: string) => void;
}) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const share = useMemo(
    () => ({
      whatsapp: `https://wa.me/?text=${encodeURIComponent(
        `Join me on Anusandhan — India's calm, academic learning companion. Use my invite: ${data.inviteUrl}`,
      )}`,
      email: `mailto:?subject=${encodeURIComponent("Study with me on Anusandhan")}&body=${encodeURIComponent(
        `I've been using Anusandhan to prep. Join with my invite: ${data.inviteUrl}`,
      )}`,
      x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        `Studying on Anusandhan — join with my invite: ${data.inviteUrl}`,
      )}`,
    }),
    [data.inviteUrl],
  );

  const copy = async (text: string, kind: "code" | "link") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      toast.success(kind === "code" ? "Code copied" : "Invite link copied");
      setTimeout(() => setCopied(null), 1500);
    } catch {
      toast.error("Could not copy");
    }
  };

  const LevelIcon = LEVEL_ICON[data.level.key] ?? Sparkles;

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-3">
      {/* Invite card */}
      <AppCard className="md:col-span-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Your invite code</p>
            <div className="mt-2 flex items-center gap-3">
              <span className="rounded-lg bg-muted px-3 py-2 font-mono text-lg tracking-widest text-foreground">
                {data.code}
              </span>
              <AppButton size="sm" variant="outline" onClick={() => copy(data.code, "code")}>
                {copied === "code" ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
                Copy code
              </AppButton>
            </div>
            <p className="mt-4 text-xs uppercase tracking-wide text-muted-foreground">Invite link</p>
            <div className="mt-2 flex items-center gap-3">
              <code className="max-w-[24rem] truncate rounded-md bg-muted px-3 py-2 text-sm text-foreground">
                {data.inviteUrl}
              </code>
              <AppButton size="sm" variant="outline" onClick={() => copy(data.inviteUrl, "link")}>
                {copied === "link" ? <Check className="mr-2 h-4 w-4" /> : <LinkIcon className="mr-2 h-4 w-4" />}
                Copy
              </AppButton>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <a href={share.whatsapp} target="_blank" rel="noreferrer" onClick={() => onShare("whatsapp")}>
                <AppButton size="sm" variant="default">
                  <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
                </AppButton>
              </a>
              <a href={share.email} onClick={() => onShare("email")}>
                <AppButton size="sm" variant="outline">
                  <Mail className="mr-2 h-4 w-4" /> Email
                </AppButton>
              </a>
              <a href={share.x} target="_blank" rel="noreferrer" onClick={() => onShare("x")}>
                <AppButton size="sm" variant="outline">
                  <Send className="mr-2 h-4 w-4" /> Share on X
                </AppButton>
              </a>
            </div>
          </div>
          <div className="hidden shrink-0 rounded-2xl border border-border/60 bg-card p-3 md:block">
            <img
              src={data.qrUrl}
              alt="Referral QR code"
              width={168}
              height={168}
              loading="lazy"
              className="h-[168px] w-[168px] rounded-md"
            />
            <p className="mt-2 flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
              <QrCode className="h-3 w-3" /> Scan to join
            </p>
          </div>
        </div>
      </AppCard>

      {/* Level card */}
      <AppCard>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-muted p-2 text-foreground">
            <LevelIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Ambassador level</p>
            <p className="text-lg font-semibold text-foreground">{data.level.name}</p>
          </div>
        </div>
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{data.progress.qualified} qualified</span>
            <span>{data.nextLevel ? `Next: ${data.nextLevel.name}` : "Top level"}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-foreground" style={{ width: `${data.levelPercent}%` }} />
          </div>
          {data.nextLevel ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {Math.max(0, data.nextLevel.min_referrals - data.progress.qualified)} more to unlock {data.nextLevel.name}
            </p>
          ) : null}
        </div>
        <div className="mt-4 space-y-1 text-sm">
          {(data.level.perks ?? []).map((p) => (
            <p key={p} className="text-muted-foreground">
              • {p}
            </p>
          ))}
        </div>
      </AppCard>

      {/* Stats */}
      <AppSection title="Progress" className="md:col-span-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Invites" value={data.progress.sent} />
          <Stat label="Signed up" value={data.progress.signedUp} />
          <Stat label="Qualified" value={data.progress.qualified} tone="success" />
          <Stat label="Premium days" value={data.progress.premiumDaysEarned} />
          <Stat label="AI credits" value={data.progress.aiCreditsEarned} />
        </div>
      </AppSection>

      {/* Recent activity */}
      <AppSection title="Recent activity" className="md:col-span-2">
        {data.recent.length === 0 ? (
          <AppEmptyState title="No invites yet" description="Share your code to see activity here." />
        ) : (
          <div className="divide-y divide-border/60 rounded-2xl border border-border/60 bg-card">
            {data.recent.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="text-foreground">{formatStatus(r.status)}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(r.createdAt).toLocaleString()} {r.channel ? `• via ${r.channel}` : ""}
                  </p>
                </div>
                {r.status === "rewarded" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-600">
                    <Check className="h-3 w-3" /> Rewarded
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </AppSection>

      {/* Leaderboard */}
      <AppSection title="Top ambassadors">
        {leaderboard.length === 0 ? (
          <AppEmptyState title="Leaderboard forming" description="Come back after tonight's snapshot." />
        ) : (
          <ol className="space-y-2">
            {leaderboard.slice(0, 10).map((row) => (
              <li
                key={row.user_id}
                className="flex items-center justify-between rounded-xl border border-border/60 bg-card px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 text-right font-mono text-xs text-muted-foreground">#{row.rank}</span>
                  <span className="text-foreground">{row.name ?? "Anusandhan learner"}</span>
                </div>
                <span className="text-xs text-muted-foreground">{row.qualified_referrals} qualified</span>
              </li>
            ))}
          </ol>
        )}
      </AppSection>

      {/* How it works */}
      <AppSection title="How it works" className="md:col-span-3">
        <div className="grid gap-3 md:grid-cols-3">
          <AppPanel title="1. Share your invite">
            Send your code or link to classmates. WhatsApp, email, or scan the QR — pick what works.
          </AppPanel>
          <AppPanel title="2. They start learning">
            A referral counts when your friend verifies email, picks their exam, and studies for at least an hour.
          </AppPanel>
          <AppPanel title="3. You unlock rewards">
            Earn Premium days, AI credits, exclusive themes, and climb the Student Ambassador levels.
          </AppPanel>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Rewards are learning-focused. No cash payouts. Self-referrals, loops, and duplicate accounts are automatically blocked.
        </p>
      </AppSection>

      {/* Ambassador levels overview */}
      {levels.length > 0 ? (
        <AppSection title="Ambassador levels" className="md:col-span-3">
          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
            {levels.map((l) => (
              <AppCard key={l.key} className="min-h-[140px]">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm font-semibold text-foreground">{l.name}</p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{l.min_referrals}+ qualified</p>
                <ul className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                  {(l.perks ?? []).slice(0, 3).map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                </ul>
              </AppCard>
            ))}
          </div>
        </AppSection>
      ) : null}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "success" }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={`mt-1 text-2xl font-semibold ${tone === "success" ? "text-emerald-600" : "text-foreground"}`}
      >
        {value.toLocaleString()}
      </p>
    </div>
  );
}

function formatStatus(s: string): string {
  switch (s) {
    case "sent":
      return "Invite sent";
    case "clicked":
      return "Invite opened";
    case "signed_up":
      return "Friend signed up";
    case "qualified":
      return "Friend qualified";
    case "rewarded":
      return "Reward granted";
    case "under_review":
      return "Under review";
    case "rejected":
      return "Rejected";
    default:
      return s;
  }
}
