import { FormEvent, useMemo, useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Copy, Crown, KeyRound, ShieldCheck, ShieldOff, Trash2, UserCheck, UserPlus } from "lucide-react";
import { auth, db, functions, isFunctionUnavailableError, SUPER_ADMIN_EMAIL } from "../firebase";
import type { AreaAdminRecord, Language, SuperAdminRecord, UserProfileRecord } from "../types";

interface Props {
  superAdmins: SuperAdminRecord[];
  users: UserProfileRecord[];
  areaAdmins: AreaAdminRecord[];
  actorUid: string;
  actorEmail: string;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function SuperAdminsView({
  superAdmins,
  users,
  areaAdmins,
  actorUid,
  actorEmail,
  lang,
  onNotify,
}: Props) {
  const isUr = lang === "ur";
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [manualUid, setManualUid] = useState("");
  const [showSparkHelp, setShowSparkHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetResult, setResetResult] = useState<{ email: string; link: string } | null>(null);

  const existingCandidates = useMemo(() => {
    const existingUids = new Set(superAdmins.map((s) => s.userId));
    const pool: { uid: string; email: string; displayName: string; source: string }[] = [];
    users.forEach((u) => {
      if (u.email && !existingUids.has(u.userId)) {
        pool.push({ uid: u.userId, email: u.email, displayName: u.displayName, source: "User" });
      }
    });
    areaAdmins.forEach((a) => {
      if (a.email && !existingUids.has(a.userId) && !pool.some((p) => p.uid === a.userId)) {
        pool.push({ uid: a.userId, email: a.email, displayName: a.displayName, source: "Area Admin" });
      }
    });
    return pool;
  }, [superAdmins, users, areaAdmins]);

  const handlePickCandidate = (uid: string) => {
    setManualUid(uid);
    const match = existingCandidates.find((c) => c.uid === uid);
    if (match) {
      setEmail(match.email);
      setDisplayName(match.displayName);
    }
  };

  const resetForm = () => {
    setEmail("");
    setDisplayName("");
    setPassword("");
    setManualUid("");
    setShowSparkHelp(false);
  };

  const handleCreateOrPromote = async (e: FormEvent) => {
    e.preventDefault();
    const targetEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim();
    if (!targetEmail || !cleanName) {
      onNotify(isUr ? "نام اور ای میل لازمی درج کریں۔" : "Please enter display name and email address.", true);
      return;
    }
    if (targetEmail === SUPER_ADMIN_EMAIL) {
      onNotify(isUr ? "اصل مالک اکاؤنٹ پہلے ہی سپر ایڈمن ہے۔" : "Primary owner account is already bootstrapped as Super Admin.", true);
      return;
    }

    setBusy(true);
    setResetResult(null);
    try {
      let handled = false;
      if (functions && !manualUid.trim()) {
        try {
          const fn = httpsCallable<
            { email: string; displayName: string; password?: string },
            { ok: boolean; uid: string; emailSent: boolean; resetLink?: string | null }
          >(functions, "createOrPromoteSuperAdmin");
          const res = await fn({
            email: targetEmail,
            displayName: cleanName,
            ...(password.trim() ? { password: password.trim() } : {}),
          });
          if (res.data.resetLink) {
            setResetResult({ email: targetEmail, link: res.data.resetLink });
          }
          onNotify(
            res.data.emailSent
              ? `Super Admin created & invitation email sent to ${targetEmail}.`
              : `Super Admin access granted to ${targetEmail}.`
          );
          handled = true;
          resetForm();
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }

      if (!handled) {
        const cleanUid = manualUid.trim();
        if (!cleanUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
          setShowSparkHelp(true);
          onNotify(
            isUr
              ? "اسپارک پلان موڈ: فہرست سے موجودہ صارف منتخب کریں یا Firebase Auth UID درج کریں۔"
              : "Spark Plan Mode: Select an existing user from the dropdown or paste their Firebase Auth UID below.",
            true
          );
          return;
        }
        if (!db) throw new Error("Firestore client unavailable.");
        await setDoc(doc(db, "admins", cleanUid), {
          userId: cleanUid,
          email: targetEmail,
          displayName: cleanName,
          role: "super_admin",
          status: "active",
          isOwner: false,
          createdBy: actorEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "CREATE_SUPER_ADMIN",
          targetCollection: "admins",
          targetId: cleanUid,
          summary: `Added Super Admin record for ${targetEmail} (Spark fallback)`,
          newValues: { email: targetEmail, displayName: cleanName, status: "active" },
          createdAt: serverTimestamp(),
        });
        if (auth) {
          await sendPasswordResetEmail(auth, targetEmail).catch(() => {});
        }
        onNotify(
          isUr
            ? `${targetEmail} کے لیے سپر ایڈمن ریکارڈ محفوظ ہو گیا۔ صارف اپنا ای میل ویریفائی کر کے لاگ ان کر سکتا ہے۔`
            : `Super Admin access granted to ${targetEmail}. They can sign in once their email address is verified.`
        );
        resetForm();
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to create Super Admin.", true);
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (adminRec: SuperAdminRecord, nextStatus: "active" | "suspended" | "revoked") => {
    setBusy(true);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "updateSuperAdminStatus");
          await fn({ uid: adminRec.userId, status: nextStatus });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled) {
        if (!db) throw new Error("Firestore unavailable.");
        await updateDoc(doc(db, "admins", adminRec.userId), {
          status: nextStatus,
          updatedBy: actorEmail,
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "UPDATE_SUPER_ADMIN_STATUS",
          targetCollection: "admins",
          targetId: adminRec.userId,
          summary: `Updated Super Admin ${adminRec.email} status -> ${nextStatus}`,
          newValues: { status: nextStatus },
          createdAt: serverTimestamp(),
        });
      }
      onNotify(`Super Admin ${adminRec.email} is now ${nextStatus}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update Super Admin.", true);
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (adminRec: SuperAdminRecord) => {
    setBusy(true);
    setResetResult(null);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable<{ uid: string }, { emailSent: boolean; resetLink?: string | null }>(
            functions,
            "sendSuperAdminResetLink"
          );
          const res = await fn({ uid: adminRec.userId });
          if (res.data.resetLink) {
            setResetResult({ email: adminRec.email, link: res.data.resetLink });
          }
          onNotify(
            res.data.emailSent
              ? `Password reset email sent to ${adminRec.email}.`
              : `Password reset link generated for ${adminRec.email}.`
          );
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled && auth) {
        await sendPasswordResetEmail(auth, adminRec.email);
        onNotify(`Password reset email sent to ${adminRec.email}.`);
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Password reset failed.", true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (adminRec: SuperAdminRecord) => {
    if (!window.confirm(`Remove Super Admin privileges for "${adminRec.email}"?`)) return;
    setBusy(true);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "deleteSuperAdmin");
          await fn({ uid: adminRec.userId });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled) {
        if (!db) throw new Error("Firestore unavailable.");
        await deleteDoc(doc(db, "admins", adminRec.userId));
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "DELETE_SUPER_ADMIN",
          targetCollection: "admins",
          targetId: adminRec.userId,
          summary: `Removed Super Admin ${adminRec.email}`,
          createdAt: serverTimestamp(),
        });
      }
      onNotify(`Removed Super Admin ${adminRec.email}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to remove Super Admin.", true);
    } finally {
      setBusy(false);
    }
  };

  const sortedAdmins = useMemo(
    () =>
      [...superAdmins].sort((a, b) => {
        const aOwner = a.isOwner || a.email?.toLowerCase() === SUPER_ADMIN_EMAIL ? 1 : 0;
        const bOwner = b.isOwner || b.email?.toLowerCase() === SUPER_ADMIN_EMAIL ? 1 : 0;
        return bOwner - aOwner;
      }),
    [superAdmins]
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{isUr ? "سپر ایڈمن مینجمنٹ" : "Super Admin Team & Delegation"}</h2>
          <p>
            {isUr
              ? "نئے سپر ایڈمن شامل کریں، پاس ورڈ ری سیٹ بھیجیں، معطل یا ختم کریں۔ اصل مالک اکاؤنٹ ہمیشہ محفوظ رہتا ہے۔"
              : "Create or promote additional Super Admins with full panel authority, suspend/reactivate accounts, or revoke access."}
          </p>
        </div>
      </div>

      <div className="card">
        <h3>
          <UserPlus size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {isUr ? "نیا سپر ایڈمن بنائیں یا پروموٹ کریں" : "Create or Promote Super Admin"}
        </h3>
        <form onSubmit={handleCreateOrPromote}>
          <div className="form-grid">
            <div className="field">
              <label>{isUr ? "موجودہ صارف / ایڈمن منتخب کریں (اختیاری)" : "Promote Existing User / Admin (optional)"}</label>
              <select value={manualUid} onChange={(e) => handlePickCandidate(e.target.value)}>
                <option value="">{isUr ? "-- نیا ای میل نیچے درج کریں --" : "-- Or enter email manually below --"}</option>
                {existingCandidates.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    {c.displayName} ({c.email}) — {c.source}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>{isUr ? "مکمل نام" : "Full Name"}</label>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} required />
            </div>
            <div className="field">
              <label>{isUr ? "ای میل ایڈریس" : "Email Address"}</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={160} required />
            </div>
            <div className="field">
              <label>{isUr ? "عارضی/ابتدائی پاس ورڈ (اختیاری)" : "Initial Password (optional — leaves reset link if blank)"}</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 10 chars (Upper, Lower, Number)"
                autoComplete="new-password"
              />
            </div>
            {showSparkHelp && (
              <div className="field" style={{ gridColumn: "span 2" }}>
                <label>Firebase Auth UID (Spark Plan Fallback)</label>
                <input
                  value={manualUid}
                  onChange={(e) => setManualUid(e.target.value)}
                  placeholder="Paste user UID from Firebase Authentication"
                  required
                />
              </div>
            )}
          </div>

          {showSparkHelp && (
            <div className="alert alert-warn" style={{ marginTop: 12 }}>
              Cloud Functions are unavailable in this environment. Select an existing user from the dropdown (or paste
              their Firebase Auth UID) to save their Super Admin profile in Firestore. For Spark-only projects without
              Cloud Functions, also assign custom claim <code>role: &quot;super_admin&quot;</code>.
            </div>
          )}

          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <ShieldCheck size={16} />
              {busy
                ? isUr
                  ? "محفوظ کیا جا رہا ہے..."
                  : "Saving..."
                : isUr
                ? "سپر ایڈمن بنائیں / اختیار دیں"
                : "Grant Super Admin Access"}
            </button>
          </div>
        </form>

        {resetResult && (
          <div style={{ marginTop: 16 }}>
            <div className="alert alert-warn">
              Share this secure setup/reset link with <strong>{resetResult.email}</strong>:
            </div>
            <div className="link-box">{resetResult.link}</div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginTop: 8 }}
              onClick={async () => {
                await navigator.clipboard.writeText(resetResult.link);
                onNotify("Reset link copied to clipboard.");
              }}
            >
              <Copy size={14} /> Copy Link
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <h3>{isUr ? `سپر ایڈمن اکاؤنٹس (${sortedAdmins.length + 1})` : `Provisioned Super Admins`}</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{isUr ? "نام و ای میل" : "Admin"}</th>
                <th>{isUr ? "قسم" : "Role"}</th>
                <th>{isUr ? "حیثیت" : "Status"}</th>
                <th>{isUr ? "شامل کرنے والا" : "Provisioned By"}</th>
                <th>{isUr ? "ایکشنز" : "Actions"}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Primary Owner</strong>
                  <div style={{ color: "var(--muted)", fontSize: "0.82rem" }}>{SUPER_ADMIN_EMAIL}</div>
                </td>
                <td>
                  <span className="pill pill-ok">
                    <Crown size={12} style={{ marginRight: 4 }} /> Bootstrapped Owner
                  </span>
                </td>
                <td>
                  <span className="pill pill-ok">active</span>
                </td>
                <td style={{ color: "var(--muted)", fontSize: "0.82rem" }}>System Policy</td>
                <td style={{ color: "var(--muted)", fontSize: "0.8rem" }}>Protected</td>
              </tr>
              {sortedAdmins.map((sa) => {
                const isProtected =
                  sa.isOwner === true ||
                  sa.email?.toLowerCase() === SUPER_ADMIN_EMAIL ||
                  sa.userId === actorUid;
                const st = sa.status || "active";
                return (
                  <tr key={sa.id}>
                    <td>
                      <strong>{sa.displayName || "Super Admin"}</strong>
                      <div style={{ color: "var(--muted)", fontSize: "0.82rem" }}>{sa.email}</div>
                    </td>
                    <td>
                      <span className="pill pill-neutral">super_admin</span>
                    </td>
                    <td>
                      <span className={st === "active" ? "pill pill-ok" : "pill pill-danger"}>{st}</span>
                    </td>
                    <td style={{ color: "var(--muted)", fontSize: "0.82rem" }}>{sa.createdBy || "Super Admin"}</td>
                    <td>
                      {isProtected ? (
                        <span style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
                          {sa.userId === actorUid ? "Current Session" : "Protected"}
                        </span>
                      ) : (
                        <div className="actions-row">
                          <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => handleResetPassword(sa)}>
                            <KeyRound size={13} /> Reset Link
                          </button>
                          {st === "active" ? (
                            <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => handleStatusChange(sa, "suspended")}>
                              <ShieldOff size={13} /> Suspend
                            </button>
                          ) : (
                            <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => handleStatusChange(sa, "active")}>
                              <UserCheck size={13} /> Activate
                            </button>
                          )}
                          <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => handleDelete(sa)}>
                            <Trash2 size={13} /> Remove
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
