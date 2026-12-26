import { FormEvent, useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { CheckCircle2, Edit3, Eye, PauseCircle, Save, ShieldAlert, Trash2, X } from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type { SuperStrings } from "../i18n";
import type { AreaItem, MasjidSubmission, TimingRequest, UserProfileRecord } from "../types";

export function UsersView({
  users,
  areas,
  submissions,
  timingRequests,
  actorUid,
  actorEmail,
  onNotify,
  t,
}: {
  users: UserProfileRecord[];
  areas: AreaItem[];
  submissions: MasjidSubmission[];
  timingRequests: TimingRequest[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
  t: SuperStrings;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "suspended">("all");
  const [selected, setSelected] = useState<UserProfileRecord | null>(null);
  const [editing, setEditing] = useState<UserProfileRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAreaId, setEditAreaId] = useState("");
  const [editAreaName, setEditAreaName] = useState("");
  const [editLang, setEditLang] = useState<"en" | "ur">("en");
  const [editStatus, setEditStatus] = useState<"active" | "inactive" | "suspended">("active");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => {
        const st = u.status || "active";
        return statusFilter === "all" ? true : st === statusFilter;
      })
      .filter(
        (u) =>
          !q ||
          (u.displayName || "").toLowerCase().includes(q) ||
          (u.email || "").toLowerCase().includes(q) ||
          (u.phone || "").toLowerCase().includes(q) ||
          (u.areaName || "").toLowerCase().includes(q)
      );
  }, [users, search, statusFilter]);

  const startEdit = (u: UserProfileRecord) => {
    setEditing(u);
    setEditName(u.displayName || "");
    setEditPhone(u.phone || "");
    setEditAreaId(u.areaId || "");
    setEditAreaName(u.areaName || "");
    setEditLang(u.language === "ur" ? "ur" : "en");
    setEditStatus(u.status || "active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !editing) return;
    const cleanName = editName.trim();
    if (cleanName.length < 1 || cleanName.length > 80) {
      onNotify("Display name must be 1–80 characters.", true);
      return;
    }
    setBusyId(editing.id);
    try {
      const payload = {
        displayName: cleanName,
        phone: editPhone.trim() ? editPhone.trim().slice(0, 30) : null,
        areaId: editAreaId.trim() ? editAreaId.trim().slice(0, 128) : null,
        areaName: editAreaName.trim() ? editAreaName.trim().slice(0, 120) : null,
        language: editLang,
        status: editStatus,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, "users", editing.id), payload);
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "UPDATE_USER_PROFILE",
        targetCollection: "users",
        targetId: editing.id,
        areaId: payload.areaId,
        summary: `Updated user profile for ${cleanName} (${editing.email || editing.id})`,
        previousValues: {
          displayName: editing.displayName,
          phone: editing.phone || null,
          areaId: editing.areaId || null,
          language: editing.language,
          status: editing.status || "active",
        },
        newValues: {
          displayName: cleanName,
          phone: payload.phone,
          areaId: payload.areaId,
          language: editLang,
          status: editStatus,
        },
        createdAt: serverTimestamp(),
      });
      if (selected?.id === editing.id) {
        setSelected({
          ...selected,
          displayName: cleanName,
          phone: payload.phone,
          areaId: payload.areaId,
          areaName: payload.areaName,
          language: editLang,
          status: editStatus,
        });
      }
      onNotify(`User profile "${cleanName}" updated.`);
      setEditing(null);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update user profile.", true);
    } finally {
      setBusyId(null);
    }
  };

  const setStatus = async (u: UserProfileRecord, status: "active" | "inactive" | "suspended") => {
    setBusyId(u.id);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "setUserAccountStatus");
          await fn({ uid: u.id, status });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled && db) {
        await updateDoc(doc(db, "users", u.id), { status, updatedAt: serverTimestamp() });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "SET_USER_STATUS",
          targetCollection: "users",
          targetId: u.id,
          areaId: u.areaId || null,
          summary: `Set user ${u.displayName || u.id} status to ${status}`,
          previousValues: { status: u.status || "active" },
          newValues: { status },
          createdAt: serverTimestamp(),
        });
      }
      onNotify(`User ${u.displayName} is now ${status}.`);
      if (selected?.id === u.id) setSelected({ ...selected, status });
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update user status.", true);
    } finally {
      setBusyId(null);
    }
  };

  const deleteUser = async (u: UserProfileRecord) => {
    if (!db) return;
    if (!window.confirm(`Delete user profile "${u.displayName || u.email || u.id}" from Firestore?`)) return;
    setBusyId(u.id);
    try {
      await deleteDoc(doc(db, "users", u.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_USER_PROFILE",
        targetCollection: "users",
        targetId: u.id,
        areaId: u.areaId || null,
        summary: `Deleted user profile ${u.displayName || u.email || u.id}`,
        previousValues: { displayName: u.displayName, email: u.email || null },
        createdAt: serverTimestamp(),
      });
      if (selected?.id === u.id) setSelected(null);
      if (editing?.id === u.id) setEditing(null);
      onNotify(`Deleted user profile "${u.displayName || u.id}".`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete user profile.", true);
    } finally {
      setBusyId(null);
    }
  };

  const userMasjidSubs = selected ? submissions.filter((s) => s.userId === selected.id) : [];
  const userTimingReqs = selected ? timingRequests.filter((r) => r.userId === selected.id) : [];

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{t.usersTitle}</h2>
          <p>{t.usersSub}</p>
        </div>
      </div>

      {editing && (
        <div className="card" style={{ borderTop: "3px solid var(--emerald-800)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>
              <Edit3 size={17} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
              Edit User Profile — {editing.displayName}
            </h3>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>
              <X size={14} /> {t.cancel}
            </button>
          </div>
          <form onSubmit={handleSaveEdit}>
            <div className="form-grid">
              <div className="field">
                <label>Full Name</label>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={80} required />
              </div>
              <div className="field">
                <label>Email (read-only)</label>
                <input value={editing.email || "—"} disabled />
              </div>
              <div className="field">
                <label>Phone</label>
                <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} maxLength={30} placeholder="+92 300 0000000" />
              </div>
              <div className="field">
                <label>Assigned Area</label>
                <select
                  value={editAreaId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setEditAreaId(id);
                    const found = areas.find((a) => a.id === id);
                    setEditAreaName(found ? found.nameEn : "");
                  }}
                >
                  <option value="">-- None --</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nameEn} ({a.city})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Area Name</label>
                <input value={editAreaName} onChange={(e) => setEditAreaName(e.target.value)} maxLength={120} placeholder="Area name" />
              </div>
              <div className="field">
                <label>Language</label>
                <select value={editLang} onChange={(e) => setEditLang(e.target.value === "ur" ? "ur" : "en")}>
                  <option value="en">English (en)</option>
                  <option value="ur">Urdu (ur)</option>
                </select>
              </div>
              <div className="field">
                <label>Account Status</label>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as "active" | "inactive" | "suspended")}>
                  <option value="active">{t.active}</option>
                  <option value="inactive">{t.inactive}</option>
                  <option value="suspended">{t.suspended}</option>
                </select>
              </div>
            </div>
            <div className="actions-row" style={{ marginTop: 14 }}>
              <button type="submit" className="btn btn-primary" disabled={busyId === editing.id}>
                <Save size={15} /> {t.save}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {selected && (
        <div className="card" style={{ borderTop: "3px solid var(--gold-500)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
            <div>
              <h3>{selected.displayName}</h3>
              <div style={{ color: "var(--muted)", fontSize: "0.86rem" }}>
                {selected.email || "—"} {selected.phone ? `· ${selected.phone}` : ""} {selected.areaName ? `· ${selected.areaName}` : ""} · ID: <code>{selected.id}</code>
              </div>
            </div>
            <div className="actions-row">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(selected)}>
                <Edit3 size={13} /> {t.edit}
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelected(null)}>
                <X size={14} /> {t.close}
              </button>
            </div>
          </div>
          <h4 style={{ margin: "12px 0 8px", color: "var(--emerald-900)" }}>
            {t.userSubmissions} ({userMasjidSubs.length + userTimingReqs.length})
          </h4>
          {userMasjidSubs.length === 0 && userTimingReqs.length === 0 ? (
            <div style={{ color: "var(--muted)", fontSize: "0.86rem" }}>No masjid or prayer timing submissions yet.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Type</th><th>Name / Masjid</th><th>Status</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {userMasjidSubs.map((s) => (
                    <tr key={`m-${s.id}`}>
                      <td>Masjid</td>
                      <td>{s.name}</td>
                      <td><span className={s.status === "approved" ? "pill pill-ok" : s.status === "rejected" ? "pill pill-danger" : "pill pill-warn"}>{s.status}</span></td>
                      <td>{s.createdAt?.toDate ? s.createdAt.toDate().toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                  {userTimingReqs.map((r) => (
                    <tr key={`t-${r.id}`}>
                      <td>Timing</td>
                      <td>{r.masjidName}</td>
                      <td><span className={r.status === "approved" ? "pill pill-ok" : r.status === "rejected" ? "pill pill-danger" : "pill pill-warn"}>{r.status}</span></td>
                      <td>{r.createdAt?.toDate ? r.createdAt.toDate().toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <input
            className="search-input"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="filter-pills">
            {(["all", "active", "inactive", "suspended"] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-pill ${statusFilter === st ? "active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {t[st]}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">{t.noUsers}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Area</th>
                  <th>Lang</th>
                  <th>Submissions</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const st = u.status || "active";
                  const count =
                    submissions.filter((s) => s.userId === u.id).length +
                    timingRequests.filter((r) => r.userId === u.id).length;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          {u.photoUrl ? (
                            <img
                              src={u.photoUrl}
                              alt={u.displayName}
                              style={{ width: 38, height: 38, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: "50%",
                                background: "#064e3b",
                                color: "#fef08a",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: "bold",
                                fontSize: "0.85rem",
                                flexShrink: 0,
                              }}
                            >
                              {(u.displayName || "U").charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <strong>{u.displayName}</strong>
                            <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>{u.email || u.id}</div>
                            {u.phone && <div style={{ color: "var(--muted)", fontSize: "0.75rem" }}>{u.phone}</div>}
                          </div>
                        </div>
                      </td>
                      <td>{u.areaName || "—"}</td>
                      <td>{u.language === "ur" ? "اردو" : "EN"}</td>
                      <td>{count}</td>
                      <td>
                        <span className={st === "active" ? "pill pill-ok" : st === "suspended" ? "pill pill-danger" : "pill pill-warn"}>
                          {st}
                        </span>
                      </td>
                      <td>
                        <div className="actions-row">
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelected(u)}>
                            <Eye size={13} /> Profile
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(u)}>
                            <Edit3 size={13} /> {t.edit}
                          </button>
                          {st !== "active" ? (
                            <button type="button" className="btn btn-primary btn-sm" disabled={busyId === u.id} onClick={() => setStatus(u, "active")}>
                              <CheckCircle2 size={13} /> {st === "suspended" ? t.restore : t.activate}
                            </button>
                          ) : (
                            <>
                              <button type="button" className="btn btn-outline btn-sm" disabled={busyId === u.id} onClick={() => setStatus(u, "inactive")}>
                                <PauseCircle size={13} /> {t.deactivate}
                              </button>
                              <button type="button" className="btn btn-danger btn-sm" disabled={busyId === u.id} onClick={() => setStatus(u, "suspended")}>
                                <ShieldAlert size={13} /> {t.suspend}
                              </button>
                            </>
                          )}
                          <button type="button" className="btn btn-danger btn-sm" disabled={busyId === u.id} onClick={() => deleteUser(u)} title={t.delete}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
