/**
 * Public referral landing page (P23.1).
 *
 * Route: /join/$referralCode
 * - SSR head with inviter-personalized title/description.
 * - Loader fetches inviter via public SECURITY DEFINER helper.
 * - Persists attribution to localStorage on view for delayed signup.
 */

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { GraduationCap, Sparkles, Trophy } from "lucide-react";
import { AppButton, AppCard } from "@/components/app/ui";
import {
  getInviterByCode,
  recordLandingEvent,
} from "@/lib/attribution.functions";
import {
  ATTRIBUTION_STORAGE_KEY,
  DEFAULT_ATTRIBUTION_TTL_DAYS,
  encodeAttribution,
} from "@/integrations/referrals";

const SITE = "https://academy-nova-glow.lovable.app";

export const Route = createFileRoute("/join/$referralCode")({
  loader: async ({ params }) => {
    const inviter = await getInviterByCode({ data: { code: params.referralCode } });
    return { inviter, code: params.referralCode };
  },
  head: ({ params, loaderData }) => {
    const inviterName = loaderData?.inviter?.displayName ?? "A student";
    const title = `${inviterName} invited you to Anusandhan`;
    const description = loaderData?.inviter?.institutionName
      ? `Join ${inviterName} from ${loaderData.inviter.institutionName} on Anusandhan — earn Premium days, AI credits, and academic recognition.`
      : `Join ${inviterName} on Anusandhan — earn Premium days, AI credits, and academic recognition.`;
    const url = `${SITE}/join/${params.referralCode}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: JoinPage,
  errorComponent: JoinError,
  notFoundComponent: JoinError,
});

function JoinError() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold text-foreground">Invite link unavailable</h1>
      <p className="text-sm text-muted-foreground">
        This referral link is invalid or has expired. You can still join Anusandhan.
      </p>
      <Link to="/auth">
        <AppButton>Continue to signup</AppButton>
      </Link>
    </main>
  );
}

function JoinPage() {
  const { inviter, code } = Route.useLoaderData();

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Persist attribution locally for delayed signup (first-write-wins).
    try {
      const existing = window.localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
      if (!existing) {
        const now = new Date();
        const expires = new Date(
          now.getTime() + DEFAULT_ATTRIBUTION_TTL_DAYS * 24 * 60 * 60 * 1000,
        );
        const encoded = encodeAttribution({
          code,
          source: "landing",
          first_seen_at: now.toISOString(),
          expires_at: expires.toISOString(),
        });
        window.localStorage.setItem(ATTRIBUTION_STORAGE_KEY, encoded);
      }
    } catch {
      // storage unavailable — attribution best-effort
    }
    // Fire-and-forget landing view telemetry.
    const visitorSeed = [
      window.navigator.userAgent,
      window.navigator.language,
    ].join("|");
    recordLandingEvent({
      data: { code, event: "view", visitorSeed },
    }).catch(() => {});
  }, [code]);

  const inviterName = inviter?.displayName ?? "A student";
  const level = (inviter?.ambassadorLevel ?? "newcomer").replace(/_/g, " ");

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
        <header className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <GraduationCap className="h-7 w-7" aria-hidden />
          </div>
          <h1 className="text-3xl font-semibold text-foreground">
            {inviterName} invited you to Anusandhan
          </h1>
          <p className="max-w-lg text-sm text-muted-foreground">
            A calm, academic learning environment built for serious exam preparation —
            with AI tutoring, personalised planning, and real progress you can measure.
          </p>
        </header>

        {inviter && (
          <AppCard className="flex items-center gap-4 p-5">
            {inviter.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={inviter.avatarUrl}
                alt=""
                className="h-14 w-14 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-foreground">
                {(inviter.displayName ?? "A").slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="flex-1">
              <p className="text-base font-medium text-foreground">
                {inviter.displayName ?? "A student"}
              </p>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {level} · {inviter.qualifiedReferrals} qualified referral
                {inviter.qualifiedReferrals === 1 ? "" : "s"}
              </p>
              {inviter.institutionName && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {inviter.institutionName}
                </p>
              )}
            </div>
            <Trophy className="h-5 w-5 text-muted-foreground" aria-hidden />
          </AppCard>
        )}

        <section className="grid gap-3 sm:grid-cols-3">
          <AppCard className="p-5">
            <Sparkles className="mb-2 h-5 w-5 text-primary" aria-hidden />
            <p className="text-sm font-medium text-foreground">Premium days</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Free Premium access when you complete onboarding and study consistently.
            </p>
          </AppCard>
          <AppCard className="p-5">
            <Sparkles className="mb-2 h-5 w-5 text-primary" aria-hidden />
            <p className="text-sm font-medium text-foreground">AI credits</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Bonus AI tutoring credits for you and the friend who invited you.
            </p>
          </AppCard>
          <AppCard className="p-5">
            <Sparkles className="mb-2 h-5 w-5 text-primary" aria-hidden />
            <p className="text-sm font-medium text-foreground">Ambassador path</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Unlock badges, certificates, and Student Ambassador recognition.
            </p>
          </AppCard>
        </section>

        <div className="flex flex-col items-center gap-3">
          <Link to="/auth" className="w-full max-w-xs">
            <AppButton className="w-full" size="lg">
              Join with referral
            </AppButton>
          </Link>
          <Link to="/auth" className="text-xs text-muted-foreground hover:text-foreground">
            Continue to signup without referral
          </Link>
          <Link to="/auth" className="text-xs text-muted-foreground hover:text-foreground">
            Continue to signup without referral
          </Link>
        </div>

        <footer className="pt-4 text-center text-xs text-muted-foreground">
          By continuing you agree to Anusandhan's academic community standards.
        </footer>
      </div>
    </main>
  );
}
