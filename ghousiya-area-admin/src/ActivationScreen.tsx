import { FormEvent, useEffect, useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { httpsCallable } from "firebase/functions";
import { CheckCircle2, KeyRound, MailCheck, ShieldAlert } from "lucide-react";
import { auth, functions } from "./firebase";

function isFunctionUnavailableError(err: unknown): boolean {
  const code = (err as { code?: string })?.code?.toLowerCase() || "";
  const msg = (err instanceof Error ? err.message : String(err || "")).toLowerCase();
  return (
    code.includes("not-found") ||
    code.includes("unavailable") ||
    code.includes("internal") ||
    msg.includes("cors") ||
    msg.includes("failed to fetch") ||
    msg.includes("not deployed")
  );
}

interface PreviewData {
  displayName: string;
  email: string;
  country: string;
  city: string;
  areaName: string;
  grantedPermissions: string[];
  expiresAt: string;
}

interface Props {
  inviteId: string;
  rawToken: string;
  onActivated: (email: string) => void;
}

export function ActivationScreen({ inviteId, rawToken, onActivated }: Props) {
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [functionsUnavailable, setFunctionsUnavailable] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (!functions) {
      setFunctionsUnavailable(true);
      setError("Backend Cloud Functions are not enabled on this project.");
      setLoading(false);
      return;
    }
    const fn = httpsCallable<{ inviteId: string; token: string }, PreviewData>(functions, "getInvitationPreview");
    fn({ inviteId, token: rawToken })
      .then((res) => setPreview(res.data))
      .catch((err: unknown) => {
        if (isFunctionUnavailableError(err)) {
          setFunctionsUnavailable(true);
          setError("Online invitation activation requires Cloud Functions (Blaze plan).");
        } else {
          setError(err instanceof Error ? err.message : "Invalid or expired invitation link.");
        }
      })
      .finally(() => setLoading(false));
  }, [inviteId, rawToken]);

  const handleSendResetFallback = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setResetMsg({ text: "Firebase Auth is not configured.", isError: true });
      return;
    }
    const targetEmail = resetEmail.trim();
    if (!targetEmail || !targetEmail.includes("@")) {
      setResetMsg({ text: "Please enter a valid Area Admin email address.", isError: true });
      return;
    }
    setResetBusy(true);
    setResetMsg(null);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setResetMsg({
        text: `Password setup/reset email sent to ${targetEmail}. Check your inbox, set your password, then sign in.`,
      });
    } catch (err: unknown) {
      setResetMsg({
        text: err instanceof Error ? err.message : "Could not send password reset email.",
        isError: true,
      });
    } finally {
      setResetBusy(false);
    }
  };

  const handleActivate = async (e: FormEvent) => {
    e.preventDefault();
    if (!functions || !preview) return;
    setError(null);
    if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Password must be at least 10 characters and include uppercase, lowercase, and a number.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const fn = httpsCallable<
        { inviteId: string; token: string; password: string },
        { ok: boolean; email: string; awaitingApproval?: boolean }
      >(functions, "activateAreaAdminAccount");
      const res = await fn({ inviteId, token: rawToken, password });
      setPassword("");
      setConfirm("");
      setAwaitingApproval(Boolean(res.data.awaitingApproval));
      setDone(true);
      // Clear sensitive token parameters from browser address bar immediately
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Activation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <h1>Verifying Invitation...</h1>
        </div>
      </div>
    );
  }

  if (done && preview) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <div className="auth-crest" style={{ background: "var(--ok-bg)", color: "var(--ok)" }}>
            <CheckCircle2 size={28} />
          </div>
          <h1>{awaitingApproval ? "Password Set — Pending Approval" : "Account Activated"}</h1>
          <p style={{ color: "var(--muted)", fontSize: "0.92rem", margin: "12px 0 22px" }}>
            {awaitingApproval ? (
              <>
                Your permanent password is set for <strong>{preview.email}</strong>. Your account is now awaiting
                final approval from the Super Admin before you can sign in to the <strong>{preview.areaName}</strong>{" "}
                dashboard.
              </>
            ) : (
              <>
                Your permanent password is set for <strong>{preview.email}</strong>. Sign in to access your authorized{" "}
                <strong>{preview.areaName}</strong> dashboard.
              </>
            )}
          </p>
          <button className="btn btn-primary btn-full" onClick={() => onActivated(preview.email)}>
            Continue to Login
          </button>
        </div>
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <div className="auth-crest" style={{ background: "var(--danger-bg)", color: "var(--danger)" }}>
            <ShieldAlert size={28} />
          </div>
          <h1>{functionsUnavailable ? "Manual Account Setup" : "Invitation Unavailable"}</h1>
          <p style={{ color: "var(--muted)", fontSize: "0.92rem", margin: "12px 0 18px" }}>
            {error || "This activation link is invalid, expired, or has already been used."}
          </p>

          {functionsUnavailable && (
            <form onSubmit={handleSendResetFallback} style={{ textAlign: "left", marginBottom: 18 }}>
              <div className="alert alert-ok" style={{ fontSize: "0.83rem", marginBottom: 12 }}>
                If Super Admin already created your account in Firebase Auth, enter your email below to receive a password setup link.
              </div>
              {resetMsg && (
                <div className={`alert ${resetMsg.isError ? "alert-error" : "alert-ok"}`} style={{ fontSize: "0.83rem", marginBottom: 12 }}>
                  {resetMsg.text}
                </div>
              )}
              <div className="field">
                <label htmlFor="fallback-reset-email">Area Admin Email</label>
                <input
                  id="fallback-reset-email"
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="admin@example.com"
                  required
                />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={resetBusy}>
                <MailCheck size={16} /> {resetBusy ? "Sending..." : "Send Password Setup Email"}
              </button>
            </form>
          )}

          <button
            className="btn btn-outline btn-full"
            onClick={() => {
              window.history.replaceState({}, document.title, window.location.pathname);
              onActivated(resetEmail.trim());
            }}
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-head">
          <div className="auth-crest"><KeyRound size={26} /></div>
          <h1>Activate Account</h1>
          <span className="auth-badge">Single-Use Setup Link</span>
        </div>

        <div className="alert alert-ok" style={{ fontSize: "0.84rem" }}>
          <strong>{preview.displayName}</strong> ({preview.email})
          <div>
            Assigned Area: {preview.areaName}, {preview.city}, {preview.country}
          </div>
          <div style={{ marginTop: 6 }}>
            Permissions:{" "}
            {preview.grantedPermissions.length > 0 ? preview.grantedPermissions.join(", ") : "Pending Super Admin grant"}
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleActivate}>
          <div className="field">
            <label htmlFor="new-pw">Create Permanent Password</label>
            <input
              id="new-pw"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={10}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="confirm-pw">Confirm Password</label>
            <input
              id="confirm-pw"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={10}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            <KeyRound size={16} /> {submitting ? "Activating..." : "Set Password & Activate Account"}
          </button>
        </form>

        <div className="auth-note">
          Minimum 10 characters with uppercase, lowercase, and a number. Link expires{" "}
          {new Date(preview.expiresAt).toLocaleString()}.
        </div>
      </div>
    </div>
  );
}
