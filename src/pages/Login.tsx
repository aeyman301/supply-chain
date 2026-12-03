import { useState, type FormEvent } from "react";
import { Card, Field } from "../components/ui";
import { useAuth } from "../lib/auth";
import { BOOTSTRAP_ADMIN_EMAIL } from "../lib/roles";

const MESSAGES: Record<string, string> = {
  "auth/invalid-email": "That email address is not valid.",
  "auth/missing-password": "Enter your password.",
  "auth/user-not-found": "Email or password is incorrect.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/user-disabled": "This account is disabled in Firebase.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Network error — check your connection and try again.",
  "auth/operation-not-allowed":
    "Email/password sign-in is switched off in Firebase. Enable it under Authentication → Sign-in method.",
};

function describe(e: unknown): string {
  const code = (e as { code?: string }).code ?? "";
  if (MESSAGES[code]) return MESSAGES[code];
  const msg = (e as Error).message || String(e);
  return code ? `${msg} (${code})` : msg;
}

export default function Login() {
  const { signIn, resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    setError(null);
    setNote(null);
    if (!email.trim()) {
      setError("Enter your email address first, then choose “Forgot password”.");
      return;
    }
    try {
      await resetPassword(email);
      setNote(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      setError(describe(err));
    }
  };

  return (
    <div className="min-h-screen glass-page relative flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4">
        <div className="flex items-center gap-3 justify-center">
          <img src="https://pnatech.com.my/pna%20logo.png" alt="PNA logo" className="h-10 w-auto" />
          <div>
            <div className="font-bold text-sky-400 leading-tight">Integrated Plant Suite</div>
            <div className="text-xs text-slate-500">Sign in to continue</div>
          </div>
        </div>

        <Card>
          <form className="space-y-3" onSubmit={submit}>
            <Field label="Email">
              <input
                className="glass-input"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <Field label="Password">
              <input
                className="glass-input"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>

            {error && (
              <div className="text-sm text-rose-400" role="alert">
                {error}
              </div>
            )}
            {note && <div className="text-sm text-emerald-400">{note}</div>}

            <button className="glass-btn-primary w-full" type="submit" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
            <button
              className="text-xs text-sky-400 w-full text-center"
              type="button"
              onClick={forgot}
            >
              Forgot password
            </button>
          </form>
        </Card>

        <p className="text-xs text-slate-500 text-center">
          Access is granted by an administrator. The first sign-in with{" "}
          <span className="text-slate-300">{BOOTSTRAP_ADMIN_EMAIL}</span> creates the
          administrator profile.
        </p>
      </div>
    </div>
  );
}
