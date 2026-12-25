import { useMemo, useState } from "react";
import { addDoc, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { CheckCircle2, Eye, PauseCircle, ShieldAlert, X } from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type { SuperStrings } from "../i18n";
import type { MasjidSubmission, TimingRequest, UserProfileRecord } from "../types";

export function UsersView({
  users,
  submissions,
  timingRequests,
  actorUid,
  actorEmail,
  onNotify,
  t,
}: {
  users: UserProfileRecord[];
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
          (u.areaName || "").toLowerCase().includes(q)
      );
  }, [users, search, statusFilter]);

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

      {selected && (
        <div className="card" style={{ borderTop: "3px solid var(--gold-500)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
            <div>
              <h3>{selected.displayName}</h3>
              <div style={{ color: "var(--muted)", fontSize: "0.86rem" }}>
                {selected.email || "—"} {selected.phone ? `· ${selected.phone}` : ""} {selected.areaName ? `· ${selected.areaName}` : ""}
              </div>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelected(null)}>
              <X size={14} /> {t.close}
            </button>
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
                        <strong>{u.displayName}</strong>
                        <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>{u.email || u.id}</div>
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
