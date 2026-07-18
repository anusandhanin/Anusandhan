import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShieldCheck, KeyRound, Loader2 } from "lucide-react";
import {
  requestPasswordStepUp,
  requestTotpStepUp,
  getStepUpStatus,
} from "@/lib/authz/step-up.functions";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called when a fresh step-up proof exists (either freshly minted or already valid). */
  onVerified: () => void;
  /** Human-readable description of the action requiring step-up. */
  actionLabel?: string;
}

/**
 * Step-up authentication dialog.
 *
 * Chooses between TOTP (if the user has a verified factor) and password
 * re-entry. On success, records a step-up proof server-side and calls
 * `onVerified`. Privileged mutations then run without needing to pass
 * a nonce — the server rechecks the same proof by user id.
 */
export function StepUpDialog({ open, onOpenChange, onVerified, actionLabel }: Props) {
  const passwordFn = useServerFn(requestPasswordStepUp);
  const totpFn = useServerFn(requestTotpStepUp);
  const statusFn = useServerFn(getStepUpStatus);

  const [mode, setMode] = useState<"loading" | "password" | "totp">("loading");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [factorId, setFactorId] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassword("");
    setCode("");
    setError(null);
    setMode("loading");

    (async () => {
      // If already fresh, resolve immediately.
      try {
        const s = await statusFn();
        if (s.fresh) {
          onVerified();
          onOpenChange(false);
          return;
        }
      } catch {
        /* fall through */
      }
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const totp = (factors?.totp ?? []).find((f) => f.status === "verified");
      if (totp) {
        setFactorId(totp.id);
        try {
          const { data: ch } = await supabase.auth.mfa.challenge({ factorId: totp.id });
          setChallengeId(ch?.id ?? null);
        } catch { /* handled below */ }
        setMode("totp");
      } else {
        setMode("password");
      }
    })();
  }, [open, statusFn, onOpenChange, onVerified]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === "totp" && factorId) {
        await totpFn({ data: { factorId, code, challengeId: challengeId ?? undefined } });
      } else {
        await passwordFn({ data: { password } });
      }
      onVerified();
      onOpenChange(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> Confirm it's you
          </DialogTitle>
          <DialogDescription>
            {actionLabel
              ? `Re-verify your identity to ${actionLabel}.`
              : "This action requires you to re-verify your identity."}{" "}
            The confirmation is valid for 5 minutes.
          </DialogDescription>
        </DialogHeader>

        {mode === "loading" ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {mode === "totp" ? (
              <div className="space-y-2">
                <Label htmlFor="stepup-code">Authenticator code</Label>
                <Input
                  id="stepup-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  autoFocus
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="stepup-pw">Password</Label>
                <Input
                  id="stepup-pw"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                />
                <p className="text-xs text-muted-foreground">
                  You don't have an authenticator app enrolled — verify with your password.
                </p>
              </div>
            )}

            {error ? (
              <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
            ) : null}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || (mode === "totp" ? code.length !== 6 : !password)}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                <span className="ml-2">Confirm</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
