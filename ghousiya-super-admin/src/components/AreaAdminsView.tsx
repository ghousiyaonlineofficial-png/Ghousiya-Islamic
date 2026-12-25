import { FormEvent, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { Copy, Edit3, History, KeyRound, Mail, ShieldCheck, Trash2, UserCheck, UserPlus, UserX } from "lucide-react";
import { functions } from "../firebase";
import {
  ADMIN_STATUS_LABELS,
  AdminStatus,
  AreaAdminPermissions,
  AreaAdminRecord,
  AreaItem,
  AuditLogEntry,
  DEFAULT_PERMISSIONS,
  PERMISSION_DEFINITIONS,
} from "../types";

interface Props {
  areaAdmins: AreaAdminRecord[];
  auditLogs: AuditLogEntry[];
  areas: AreaItem[];
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AreaAdminsView({ areaAdmins, auditLogs, areas, onNotify }: Props) {
  const [editing, setEditing] = useState<AreaAdminRecord | null>(null);
  const [historyAdmin, setHistoryAdmin] = useState<AreaAdminRecord | null>(null);

  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("Pakistan");
  const [city, setCity] = useState("");
  const [areaId, setAreaId] = useState("");
  const [areaName, setAreaName] = useState("");
  const [activationDate, setActivationDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<AdminStatus>("invitation_pending");
  const [preApprove, setPreApprove] = useState(false);
  // Strictly default ALL 7 permissions to FALSE unless explicitly enabled by Super Admin
  const [perms, setPerms] = useState<AreaAdminPermissions>({ ...DEFAULT_PERMISSIONS });

  const [busy, setBusy] = useState(false);
  const [inviteResult, setInviteResult] = useState<{
    email: string;
    emailSent: boolean;
    emailError?: string | null;
    activationLink: string;
    expiresAt: string;
  } | null>(null);

  const resetForm = () => {
    setEditing(null);
    setEmail("");
    setDisplayName("");
    setCity("");
    setAreaId("");
    setAreaName("");
    setActivationDate(new Date().toISOString().slice(0, 10));
    setStatus("invitation_pending");
    setPerms({ ...DEFAULT_PERMISSIONS });
  };

  const handleSelectArea = (selectedId: string) => {
    setAreaId(selectedId);
    const match = areas.find((a) => a.id === selectedId);
    if (match) {
      setAreaName(match.nameEn);
      setCity(match.city);
      setCountry(match.country);
    }
  };

  const startEdit = (admin: AreaAdminRecord) => {
    setEditing(admin);
    setEmail(admin.email);
    setDisplayName(admin.displayName);
    setCountry(admin.country);
    setCity(admin.city);
    setAreaId(admin.areaId);
    setAreaName(admin.areaName);
    setActivationDate(admin.activationDate || "");
    setStatus(admin.status);
    setPerms({
      canApproveNewMasjids: admin.canApproveNewMasjids === true,
      canApproveMasjidDetails: admin.canApproveMasjidDetails === true,
      canApprovePrayerTimings: admin.canApprovePrayerTimings === true,
      canManageRamadan: admin.canManageRamadan === true,
      canManageArea: admin.canManageArea === true,
      canViewReports: admin.canViewReports === true,
      canViewActivityHistory: admin.canViewActivityHistory === true,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!functions) {
      onNotify("Firebase Functions client is not configured.", true);
      return;
    }
    const cleanAreaId = areaId.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
    if (!displayName.trim() || !cleanAreaId || !areaName.trim() || !city.trim() || !country.trim()) {
      onNotify("Please complete all required fields.", true);
      return;
    }

    setBusy(true);
    setInviteResult(null);
    try {
      if (editing) {
        const updateFn = httpsCallable(functions, "updateAreaAdminAccess");
        await updateFn({
          uid: editing.userId,
          displayName: displayName.trim(),
          country: country.trim(),
          city: city.trim(),
          areaId: cleanAreaId,
          areaName: areaName.trim(),
          activationDate: activationDate || null,
          status,
          ...perms,
        });
        onNotify(`Updated Area Admin account for ${editing.email}.`);
        resetForm();
      } else {
        const createFn = httpsCallable<
          Record<string, unknown>,
          {
            uid: string;
            inviteId: string;
            status: AdminStatus;
            emailSent: boolean;
            emailError?: string | null;
            expiresAt: string;
            activationLink: string;
          }
        >(functions, "createAreaAdminAccount");

        const targetEmail = email.trim().toLowerCase();
        const res = await createFn({
          email: targetEmail,
          displayName: displayName.trim(),
          country: country.trim(),
          city: city.trim(),
          areaId: cleanAreaId,
          areaName: areaName.trim(),
          activationDate: activationDate || null,
          superAdminApproved: preApprove,
          ...perms,
        });

        setInviteResult({
          email: targetEmail,
          emailSent: res.data.emailSent,
          emailError: res.data.emailError,
          activationLink: res.data.activationLink,
          expiresAt: res.data.expiresAt,
        });
        onNotify(
          res.data.emailSent
            ? `Area Admin created and invitation email sent to ${targetEmail}.`
            : `Area Admin created. SMTP is not configured, so copy the single-use activation link below.`
        );
        resetForm();
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Operation failed.", true);
    } finally {
      setBusy(false);
    }
  };

  const quickUpdate = async (
    admin: AreaAdminRecord,
    patch: Partial<{ status: AdminStatus } & AreaAdminPermissions>
  ) => {
    if (!functions) return;
    setBusy(true);
    try {
      const updateFn = httpsCallable(functions, "updateAreaAdminAccess");
      await updateFn({
        uid: admin.userId,
        status: patch.status ?? admin.status,
        canApproveNewMasjids: patch.canApproveNewMasjids ?? admin.canApproveNewMasjids,
        canApproveMasjidDetails: patch.canApproveMasjidDetails ?? admin.canApproveMasjidDetails,
        canApprovePrayerTimings: patch.canApprovePrayerTimings ?? admin.canApprovePrayerTimings,
        canManageRamadan: patch.canManageRamadan ?? admin.canManageRamadan,
        canManageArea: patch.canManageArea ?? admin.canManageArea,
        canViewReports: patch.canViewReports ?? admin.canViewReports,
        canViewActivityHistory: patch.canViewActivityHistory ?? admin.canViewActivityHistory,
      });
      onNotify(`Updated access for ${admin.email}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Update failed.", true);
    } finally {
      setBusy(false);
    }
  };

  const handleResendInvite = async (admin: AreaAdminRecord) => {
    if (!functions) return;
    setBusy(true);
    setInviteResult(null);
    try {
      const fn = httpsCallable<
        { uid: string },
        { emailSent: boolean; emailError?: string | null; activationLink: string; expiresAt: string }
      >(functions, "resendAreaAdminInvitation");
      const res = await fn({ uid: admin.userId });
      setInviteResult({
        email: admin.email,
        emailSent: res.data.emailSent,
        emailError: res.data.emailError,
        activationLink: res.data.activationLink,
        expiresAt: res.data.expiresAt,
      });
      onNotify(res.data.emailSent ? `Fresh invitation emailed to ${admin.email}.` : "Fresh single-use activation link generated.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Resend failed.", true);
    } finally {
      setBusy(false);
    }
  };

  const handleApproveReject = async (admin: AreaAdminRecord, decision: "approved" | "rejected") => {
    if (!functions) return;
    setBusy(true);
    try {
      const fn = httpsCallable(functions, "approveOrRejectAreaAdmin");
      await fn({ uid: admin.userId, decision });
      onNotify(`Area Admin ${admin.email} ${decision}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Action failed.", true);
    } finally {
      setBusy(false);
    }
  };

  const handleRecovery = async (admin: AreaAdminRecord) => {
    if (!functions) return;
    setBusy(true);
    setInviteResult(null);
    try {
      const fn = httpsCallable<{ uid: string }, { emailSent: boolean; resetLink: string | null }>(
        functions,
        "sendAreaAdminRecoveryLink"
      );
      const res = await fn({ uid: admin.userId });
      if (res.data.resetLink) {
        setInviteResult({
          email: admin.email,
          emailSent: false,
          emailError: "SMTP not configured — share recovery link securely",
          activationLink: res.data.resetLink,
          expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
        });
      }
      onNotify(`Sessions revoked & recovery initiated for ${admin.email}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Recovery failed.", true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (admin: AreaAdminRecord) => {
    if (!functions) return;
    if (!window.confirm(`Permanently delete Area Admin account "${admin.email}" and revoke all sessions?`)) return;
    setBusy(true);
    try {
      const fn = httpsCallable(functions, "deleteAreaAdminAccount");
      await fn({ uid: admin.userId });
      onNotify(`Deleted Area Admin ${admin.email}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Delete failed.", true);
    } finally {
      setBusy(false);
    }
  };

  const statusPill = (s: AdminStatus) => {
    if (s === "active") return "pill pill-ok";
    if (s === "invitation_pending" || s === "awaiting_activation" || s === "pending_approval") return "pill pill-warn";
    return "pill pill-danger";
  };

  const selectedAdminLogs = historyAdmin
    ? auditLogs.filter((l) => l.targetId === historyAdmin.userId || l.actorUid === historyAdmin.userId)
    : [];

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Area Admin Accounts &amp; Permissions</h2>
          <p>
            Invite-only accounts with single-use expiring password setup links. All 7 permissions default to OFF until
            explicitly granted.
          </p>
        </div>
      </div>

      <div className="card">
        <h3>
          <UserPlus size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {editing ? `Edit Area Admin — ${editing.email}` : "Create Area Admin Account"}
        </h3>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label>Full Name</label>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} required />
            </div>
            <div className="field">
              <label>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={Boolean(editing)}
                maxLength={160}
                required
              />
            </div>
            <div className="field">
              <label>Pick Existing Area (optional)</label>
              <select value={areaId} onChange={(e) => handleSelectArea(e.target.value)}>
                <option value="">-- Choose or enter below --</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nameEn} ({a.city}, {a.country})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Area ID (slug)</label>
              <input value={areaId} onChange={(e) => setAreaId(e.target.value)} placeholder="lahore_model_town" required />
            </div>
            <div className="field">
              <label>Assigned Area Name</label>
              <input value={areaName} onChange={(e) => setAreaName(e.target.value)} required />
            </div>
            <div className="field">
              <label>Assigned City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} required />
            </div>
            <div className="field">
              <label>Assigned Country</label>
              <input value={country} onChange={(e) => setCountry(e.target.value)} required />
            </div>
            <div className="field">
              <label>Account Activation Date</label>
              <input type="date" value={activationDate} onChange={(e) => setActivationDate(e.target.value)} />
            </div>
            {editing && (
              <div className="field">
                <label>Account Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as AdminStatus)}>
                  {(Object.keys(ADMIN_STATUS_LABELS) as AdminStatus[]).map((k) => (
                    <option key={k} value={k}>
                      {ADMIN_STATUS_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <h4 style={{ margin: "18px 0 8px", fontSize: "0.95rem", color: "var(--emerald-900)" }}>
            Individual Permissions (all disabled by default)
          </h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10 }}>
            {PERMISSION_DEFINITIONS.map((p) => (
              <label
                key={p.key}
                className="check-label"
                style={{
                  padding: "10px 12px",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  background: perms[p.key] ? "var(--emerald-50)" : "#fff",
                  alignItems: "flex-start",
                }}
              >
                <input
                  type="checkbox"
                  checked={perms[p.key]}
                  onChange={(e) => setPerms((prev) => ({ ...prev, [p.key]: e.target.checked }))}
                  style={{ marginTop: 3 }}
                />
                <span>
                  <strong style={{ display: "block", fontSize: "0.86rem" }}>{p.label}</strong>
                  <span style={{ color: "var(--muted)", fontSize: "0.78rem" }}>{p.hint}</span>
                </span>
              </label>
            ))}
          </div>

          {!editing && (
            <label className="check-label" style={{ marginTop: 14 }}>
              <input type="checkbox" checked={preApprove} onChange={(e) => setPreApprove(e.target.checked)} />
              Approve account immediately (allows login right after admin sets password; otherwise requires explicit Super Admin approval first)
            </label>
          )}

          <div className="actions-row" style={{ marginTop: 18 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <ShieldCheck size={16} />
              {busy ? "Saving..." : editing ? "Save Account & Permissions" : "Create Account & Send Invitation"}
            </button>
            {editing && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {inviteResult && (
          <div style={{ marginTop: 18 }}>
            <div className={`alert ${inviteResult.emailSent ? "alert-ok" : "alert-warn"}`} style={{ marginBottom: 8 }}>
              {inviteResult.emailSent
                ? `Invitation email sent to ${inviteResult.email} with subject "GHOUSIYA ISLAMIC – Your Area Admin Account".`
                : `SMTP email not sent (${inviteResult.emailError || "not configured"}). Share this single-use activation link securely with ${inviteResult.email}.`}
              <div>Expires: {new Date(inviteResult.expiresAt).toLocaleString()}</div>
            </div>
            <div className="link-box">{inviteResult.activationLink}</div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ marginTop: 8 }}
              onClick={async () => {
                await navigator.clipboard.writeText(inviteResult.activationLink);
                onNotify("Single-use activation link copied.");
              }}
            >
              <Copy size={14} /> Copy One-Time Link
            </button>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Managed Area Admin Accounts ({areaAdmins.length})</h3>
        {areaAdmins.length === 0 ? (
          <div className="empty-state">No Area Admin accounts created yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Admin &amp; Login</th>
                  <th>Assigned Area</th>
                  <th>Lifecycle Status</th>
                  <th>7 Live Permissions</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {areaAdmins.map((admin) => (
                  <tr key={admin.id}>
                    <td>
                      <strong>{admin.displayName}</strong>
                      <div style={{ color: "var(--muted)", fontSize: "0.82rem" }}>{admin.email}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 4 }}>
                        Activated: <strong>{admin.activated ? "Yes" : "No"}</strong>
                        <br />
                        Last Login: {admin.lastLoginAt?.toDate ? admin.lastLoginAt.toDate().toLocaleString() : "Never"}
                      </div>
                    </td>
                    <td>
                      <strong>{admin.areaName}</strong>
                      <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
                        {admin.city}, {admin.country}
                        <br />
                        <code>{admin.areaId}</code>
                      </div>
                    </td>
                    <td>
                      <span className={statusPill(admin.status)}>{ADMIN_STATUS_LABELS[admin.status] || admin.status}</span>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 5 }}>
                        Approved: <strong>{admin.superAdminApproved ? "Yes" : "No"}</strong>
                        <br />
                        Invite: {admin.invitationStatus || "—"}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 12px" }}>
                        {PERMISSION_DEFINITIONS.map((p) => (
                          <label key={p.key} className="check-label" style={{ fontSize: "0.76rem" }}>
                            <input
                              type="checkbox"
                              disabled={busy}
                              checked={admin[p.key] === true}
                              onChange={(e) => quickUpdate(admin, { [p.key]: e.target.checked })}
                            />
                            {p.label.replace("Approve ", "").replace("Manage ", "")}
                          </label>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="actions-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
                        <button className="btn btn-outline btn-sm" onClick={() => startEdit(admin)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        {!admin.superAdminApproved && (
                          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => handleApproveReject(admin, "approved")}>
                            <UserCheck size={13} /> Approve Account
                          </button>
                        )}
                        {admin.status !== "rejected" && (
                          <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => handleApproveReject(admin, "rejected")}>
                            <UserX size={13} /> Reject
                          </button>
                        )}
                        {admin.status !== "suspended" && admin.status !== "revoked" && admin.status !== "rejected" && (
                          <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => handleResendInvite(admin)}>
                            <Mail size={13} /> Resend Invite
                          </button>
                        )}
                        <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => handleRecovery(admin)}>
                          <KeyRound size={13} /> Recovery Reset
                        </button>
                        <button className="btn btn-outline btn-sm" onClick={() => setHistoryAdmin(admin)}>
                          <History size={13} /> Activity
                        </button>
                        {admin.status !== "active" && admin.activated && admin.superAdminApproved && (
                          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => quickUpdate(admin, { status: "active" })}>
                            Activate
                          </button>
                        )}
                        {admin.status === "active" && (
                          <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => quickUpdate(admin, { status: "suspended" })}>
                            Suspend
                          </button>
                        )}
                        {admin.status !== "revoked" && (
                          <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => quickUpdate(admin, { status: "revoked" })}>
                            Revoke
                          </button>
                        )}
                        <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => handleDelete(admin)}>
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {historyAdmin && (
        <div className="card">
          <div className="page-header" style={{ marginBottom: 12 }}>
            <div>
              <h3>Activity History — {historyAdmin.displayName}</h3>
              <p>{historyAdmin.email} ({historyAdmin.areaName})</p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setHistoryAdmin(null)}>
              Close
            </button>
          </div>
          {selectedAdminLogs.length === 0 ? (
            <div className="empty-state">No recorded actions for this admin yet.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Action</th><th>Summary</th><th>Changes</th><th>Time</th></tr>
                </thead>
                <tbody>
                  {selectedAdminLogs.map((l) => (
                    <tr key={l.id}>
                      <td><span className="pill pill-neutral">{l.action}</span></td>
                      <td>{l.summary || "—"}</td>
                      <td style={{ fontSize: "0.75rem", fontFamily: "ui-monospace, monospace" }}>
                        {l.previousValues && <div><strong>Prev:</strong> {JSON.stringify(l.previousValues)}</div>}
                        {l.newValues && <div><strong>New:</strong> {JSON.stringify(l.newValues)}</div>}
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: "0.8rem", color: "var(--muted)" }}>
                        {l.createdAt?.toDate ? l.createdAt.toDate().toLocaleString() : "Just now"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}
