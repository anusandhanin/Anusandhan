import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, ShieldCheck, ShieldAlert } from "lucide-react";

interface Search { from?: string; reason?: "enroll" | "verify" }

/**
 * `/admin/enroll-mfa`
 *
 * MFA is required for every admin. Two branches:
 *   - No verified factor → enroll a TOTP secret, show QR, verify a code.
 *   - Factor exists but current session is aal1 → challenge + verify to lift
 *     the session to aal2.
 *
 * Once compliant, redirect back to the URL the user came from.
 */
export const Route = createFileRoute("/_authenticated/admin/settings/mfa")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    from: typeof s.from === "string" ? s.from : undefined,
    reason: s.reason === "verify" ? "verify" : "enroll",
  }),
  head: () => ({ meta: [{ title: "Enable MFA — Anusandhan Admin" }, { name: "robots", content: "noindex" }] }),
  component: EnrollMfaPage,
});

function EnrollMfaPage() {
  const nav = useNavigate();
  const search = useSearch({ from: "/_authenticated/admin/settings/mfa" });

  const [phase, setPhase] = useState<"loading" | "enroll" | "verify" | "existing">("loading");
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const verified = (factors?.totp ?? []).find((f) => f.status === "verified");
      if (verified) {
        // aal1 → challenge to lift
        setFactorId(verified.id);
        const { data: ch, error } = await supabase.auth.mfa.challenge({ factorId: verified.id });
        if (error) { setError(error.message); return; }
        setChallengeId(ch?.id ?? null);
        setPhase("existing");
      } else {
        // start enrollment
        const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
        if (error) { setError(error.message); return; }
        setFactorId(data.id);
        setQrCode(data.totp.qr_code);
        setSecret(data.totp.secret);
        setPhase("enroll");
      }
    })();
  }, []);

  async function verifyEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setBusy(true); setError(null);
    try {
      const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId });
      if (chErr || !ch) throw new Error(chErr?.message ?? "Could not start challenge");
      const { error } = await supabase.auth.mfa.verify({ factorId, challengeId: ch.id, code });
      if (error) throw error;
      done();
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  }

  async function verifyExisting(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId || !challengeId) return;
    setBusy(true); setError(null);
    try {
      const { error } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
      if (error) throw error;
      done();
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  }

  function done() {
    const from = search.from && search.from.startsWith("/") ? search.from : "/admin";
    nav({ to: from as never, replace: true });
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> Two-factor authentication required
          </CardTitle>
          <CardDescription>
            Admin and Super Admin accounts must use an authenticator app.{" "}
            {search.reason === "verify"
              ? "Enter a code from your authenticator to continue."
              : "Scan the QR code with your authenticator app, then enter the 6-digit code to enable MFA."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {phase === "loading" ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : null}

          {phase === "enroll" && qrCode ? (
            <form onSubmit={verifyEnroll} className="space-y-4">
              <div className="flex flex-col items-center gap-3 rounded-lg border bg-muted/40 p-4">
                <img src={qrCode} alt="TOTP QR code" className="h-44 w-44 rounded bg-white p-2" />
                <div className="text-xs text-muted-foreground">
                  Can't scan? Enter this secret manually:
                </div>
                <code className="rounded bg-background px-2 py-1 text-xs">{secret}</code>
              </div>
              <div className="space-y-2">
                <Label htmlFor="enroll-code">Verification code</Label>
                <Input
                  id="enroll-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>
              {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
              <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
                {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Enable MFA
              </Button>
            </form>
          ) : null}

          {phase === "existing" ? (
            <form onSubmit={verifyExisting} className="space-y-4">
              <Alert>
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Verify your identity</AlertTitle>
                <AlertDescription>
                  Enter the 6-digit code from your authenticator app.
                </AlertDescription>
              </Alert>
              <div className="space-y-2">
                <Label htmlFor="existing-code">Authenticator code</Label>
                <Input
                  id="existing-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  autoFocus
                />
              </div>
              {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
              <Button type="submit" disabled={busy || code.length !== 6} className="w-full">
                {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Continue
              </Button>
            </form>
          ) : null}

          <div className="border-t pt-4 text-xs text-muted-foreground">
            <strong className="text-foreground">Security tip:</strong> keep a secondary
            authenticator (e.g. on a spare device) or store the recovery secret in a
            password manager. Losing access to your authenticator means a Super Admin
            has to reset your MFA.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
