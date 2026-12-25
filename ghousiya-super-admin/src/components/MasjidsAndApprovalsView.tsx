import { FormEvent, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Check, Plus, Trash2, X } from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type { AreaItem, Masjid, MasjidSubmission, TimingRequest } from "../types";

const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

interface MasjidsProps {
  masjids: Masjid[];
  areas: AreaItem[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function MasjidsView({ masjids, areas, actorUid, actorEmail, onNotify }: MasjidsProps) {
  const [name, setName] = useState("");
  const [areaId, setAreaId] = useState("");
  const [areaName, setAreaName] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("31.5204");
  const [lng, setLng] = useState("74.3587");
  const [fajr, setFajr] = useState("05:15");
  const [zuhr, setZuhr] = useState("13:15");
  const [asr, setAsr] = useState("16:45");
  const [maghrib, setMaghrib] = useState("18:05");
  const [isha, setIsha] = useState("19:45");
  const [jummah, setJummah] = useState("13:30");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("all");

  const filteredMasjids = masjids.filter((m) => {
    const matchesArea = areaFilter === "all" || m.areaId === areaFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery = !q || m.name.toLowerCase().includes(q) || m.address.toLowerCase().includes(q) || m.areaName.toLowerCase().includes(q);
    return matchesArea && matchesQuery;
  });

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setAddress("");
    setJummah("13:30");
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    if (![fajr, zuhr, asr, maghrib, isha].every((t) => TIME_REGEX.test(t))) {
      onNotify("Prayer times must use 24-hour HH:mm format.", true);
      return;
    }
    if (jummah.trim() && !TIME_REGEX.test(jummah.trim())) {
      onNotify("Jummah time must use HH:mm format.", true);
      return;
    }
    const cleanAreaId = areaId.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
    if (!cleanAreaId || !areaName.trim()) {
      onNotify("Please select or specify an area.", true);
      return;
    }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        areaId: cleanAreaId,
        areaName: areaName.trim(),
        address: address.trim(),
        latitude: Number(lat),
        longitude: Number(lng),
        fajr,
        zuhr,
        asr,
        maghrib,
        isha,
        status: "approved",
        approvedBy: actorUid,
        updatedAt: serverTimestamp(),
      };
      if (jummah.trim()) payload.jummah = jummah.trim();

      if (editingId) {
        const prev = masjids.find((m) => m.id === editingId);
        await updateDoc(doc(db, "masjids", editingId), payload);
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "UPDATE_MASJID",
          targetCollection: "masjids",
          targetId: editingId,
          areaId: cleanAreaId,
          summary: `Updated approved masjid: ${name.trim()}`,
          previousValues: prev ? { name: prev.name, fajr: prev.fajr, zuhr: prev.zuhr, asr: prev.asr, maghrib: prev.maghrib, isha: prev.isha } : null,
          newValues: { name: name.trim(), fajr, zuhr, asr, maghrib, isha },
          createdAt: serverTimestamp(),
        });
        onNotify("Masjid updated.");
      } else {
        const ref = await addDoc(collection(db, "masjids"), {
          ...payload,
          submittedBy: actorUid,
          createdAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "CREATE_MASJID",
          targetCollection: "masjids",
          targetId: ref.id,
          areaId: cleanAreaId,
          summary: `Published approved masjid: ${name.trim()}`,
          newValues: { name: name.trim(), areaName: areaName.trim(), fajr, zuhr, asr, maghrib, isha },
          createdAt: serverTimestamp(),
        });
        onNotify("Approved masjid published to all users.");
      }
      resetForm();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save masjid.", true);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (m: Masjid) => {
    setEditingId(m.id);
    setName(m.name);
    setAreaId(m.areaId);
    setAreaName(m.areaName);
    setAddress(m.address);
    setLat(String(m.latitude));
    setLng(String(m.longitude));
    setFajr(m.fajr);
    setZuhr(m.zuhr);
    setAsr(m.asr);
    setMaghrib(m.maghrib);
    setIsha(m.isha);
    setJummah(m.jummah || "");
  };

  const removeMasjid = async (m: Masjid) => {
    if (!db || !window.confirm(`Delete approved masjid "${m.name}"?`)) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, "masjids", m.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_MASJID",
        targetCollection: "masjids",
        targetId: m.id,
        areaId: m.areaId,
        summary: `Deleted masjid: ${m.name}`,
        createdAt: serverTimestamp(),
      });
      onNotify("Masjid removed.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Delete failed.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Approved Masjids &amp; Prayer Timings</h2>
          <p>Directly publish, edit, or remove approved masjids visible in the Android community app.</p>
        </div>
      </div>

      <div className="card">
        <h3>{editingId ? "Edit Masjid" : "Publish Approved Masjid"}</h3>
        <form onSubmit={handleSave}>
          <div className="form-grid">
            <div className="field">
              <label>Masjid Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={120} required />
            </div>
            <div className="field">
              <label>Area</label>
              <select
                value={areaId}
                onChange={(e) => {
                  setAreaId(e.target.value);
                  const found = areas.find((a) => a.id === e.target.value);
                  if (found) setAreaName(found.nameEn);
                }}
              >
                <option value="">-- Select or type Area ID --</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nameEn} ({a.city})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Area ID</label>
              <input value={areaId} onChange={(e) => setAreaId(e.target.value)} required />
            </div>
            <div className="field">
              <label>Area Name</label>
              <input value={areaName} onChange={(e) => setAreaName(e.target.value)} required />
            </div>
            <div className="field" style={{ gridColumn: "span 2" }}>
              <label>Full Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} minLength={4} maxLength={300} required />
            </div>
            <div className="field">
              <label>Latitude</label>
              <input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} required />
            </div>
            <div className="field">
              <label>Longitude</label>
              <input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} required />
            </div>
            <div className="field"><label>Fajr (HH:mm)</label><input value={fajr} onChange={(e) => setFajr(e.target.value)} required /></div>
            <div className="field"><label>Zuhr (HH:mm)</label><input value={zuhr} onChange={(e) => setZuhr(e.target.value)} required /></div>
            <div className="field"><label>Asr (HH:mm)</label><input value={asr} onChange={(e) => setAsr(e.target.value)} required /></div>
            <div className="field"><label>Maghrib (HH:mm)</label><input value={maghrib} onChange={(e) => setMaghrib(e.target.value)} required /></div>
            <div className="field"><label>Isha (HH:mm)</label><input value={isha} onChange={(e) => setIsha(e.target.value)} required /></div>
            <div className="field"><label>Jummah (optional)</label><input value={jummah} onChange={(e) => setJummah(e.target.value)} /></div>
          </div>
          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Plus size={16} /> {editingId ? "Update Masjid" : "Publish Masjid"}
            </button>
            {editingId && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h3>Public Masjids ({filteredMasjids.length})</h3>
        <div className="toolbar">
          <input
            className="search-input"
            placeholder="Search masjid, address, or area..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: 10, border: "1px solid var(--border)" }}
          >
            <option value="all">All Areas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nameEn}
              </option>
            ))}
          </select>
        </div>
        {filteredMasjids.length === 0 ? (
          <div className="empty-state">No approved masjids match your filter.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Masjid</th>
                  <th>Area &amp; Map</th>
                  <th>Timings (F / Z / A / M / I / J)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMasjids.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.name}</strong>
                      <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>{m.address}</div>
                    </td>
                    <td>
                      <div>{m.areaName}</div>
                      <a
                        className="map-link"
                        href={`https://www.openstreetmap.org/?mlat=${m.latitude}&mlon=${m.longitude}#map=16/${m.latitude}/${m.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open Map ({m.latitude.toFixed(4)}, {m.longitude.toFixed(4)})
                      </a>
                    </td>
                    <td>
                      {m.fajr} · {m.zuhr} · {m.asr} · {m.maghrib} · {m.isha} {m.jummah ? `· J:${m.jummah}` : ""}
                    </td>
                    <td>
                      <div className="actions-row">
                        <button className="btn btn-outline btn-sm" onClick={() => startEdit(m)}>
                          Edit
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => removeMasjid(m)}>
                          <Trash2 size={14} />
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
    </>
  );
}

interface ApprovalsProps {
  submissions: MasjidSubmission[];
  timingRequests: TimingRequest[];
  masjids: Masjid[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function ApprovalsView({ submissions, timingRequests, masjids, actorUid, actorEmail, onNotify }: ApprovalsProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");

  const masjidMap = new Map(masjids.map((m) => [m.id, m]));

  const filteredSubs = submissions
    .filter((s) => (statusFilter === "all" ? true : s.status === statusFilter))
    .filter((s) => {
      const q = search.trim().toLowerCase();
      return !q || s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q) || s.areaName.toLowerCase().includes(q);
    });

  const filteredTimings = timingRequests
    .filter((r) => (statusFilter === "all" ? true : r.status === statusFilter))
    .filter((r) => {
      const q = search.trim().toLowerCase();
      return !q || r.masjidName.toLowerCase().includes(q) || r.areaId.toLowerCase().includes(q);
    });

  const cleanTime = (val: string | null | undefined, fallback: string) =>
    val && TIME_REGEX.test(val.trim()) ? val.trim() : fallback;

  const reviewMasjid = async (id: string, decision: "approved" | "rejected") => {
    const note = (noteById[id] || "").trim();
    const sub = submissions.find((s) => s.id === id);
    setBusyId(id);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "reviewMasjidSubmission");
          await fn({ submissionId: id, decision, reviewNote: note });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled) {
        if (!db || !sub) throw new Error("Firestore client unavailable or submission missing.");
        const batch = writeBatch(db);
        batch.update(doc(db, "masjid_submissions", id), {
          status: decision,
          reviewNote: note || null,
          reviewedBy: actorUid,
          updatedAt: serverTimestamp(),
        });
        if (decision === "approved") {
          const newMasjid: Record<string, unknown> = {
            name: sub.name,
            areaId: sub.areaId,
            areaName: sub.areaName,
            address: sub.address,
            latitude: sub.latitude,
            longitude: sub.longitude,
            fajr: cleanTime(sub.fajr, "05:30"),
            zuhr: cleanTime(sub.zuhr, "13:15"),
            asr: cleanTime(sub.asr, "16:45"),
            maghrib: cleanTime(sub.maghrib, "18:05"),
            isha: cleanTime(sub.isha, "19:45"),
            status: "approved",
            submittedBy: sub.userId,
            approvedBy: actorUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (sub.jummah && TIME_REGEX.test(sub.jummah.trim())) {
            newMasjid.jummah = sub.jummah.trim();
          }
          batch.set(doc(collection(db, "masjids")), newMasjid);
        }
        batch.set(doc(collection(db, "audit_logs")), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: decision === "approved" ? "APPROVE_MASJID_SUBMISSION" : "REJECT_MASJID_SUBMISSION",
          targetCollection: "masjid_submissions",
          targetId: id,
          areaId: sub.areaId,
          summary: `${decision === "approved" ? "Approved" : "Rejected"} masjid submission: ${sub.name}`,
          previousValues: { status: sub.status },
          newValues: { status: decision, reviewNote: note || null },
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      }
      onNotify(`Masjid submission ${decision}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to review submission.", true);
    } finally {
      setBusyId(null);
    }
  };

  const reviewTiming = async (id: string, decision: "approved" | "rejected") => {
    const note = (noteById[id] || "").trim();
    const req = timingRequests.find((r) => r.id === id);
    setBusyId(id);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "reviewTimingRequest");
          await fn({ requestId: id, decision, reviewNote: note });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled) {
        if (!db || !req) throw new Error("Firestore client unavailable or timing request missing.");
        const batch = writeBatch(db);
        batch.update(doc(db, "timing_requests", id), {
          status: decision,
          reviewNote: note || null,
          reviewedBy: actorUid,
          updatedAt: serverTimestamp(),
        });
        if (decision === "approved") {
          const updateMasjid: Record<string, unknown> = {
            fajr: req.fajr,
            zuhr: req.zuhr,
            asr: req.asr,
            maghrib: req.maghrib,
            isha: req.isha,
            approvedBy: actorUid,
            updatedAt: serverTimestamp(),
          };
          if (req.jummah && TIME_REGEX.test(req.jummah.trim())) {
            updateMasjid.jummah = req.jummah.trim();
          }
          batch.update(doc(db, "masjids", req.masjidId), updateMasjid);
        }
        batch.set(doc(collection(db, "audit_logs")), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: decision === "approved" ? "APPROVE_TIMING_REQUEST" : "REJECT_TIMING_REQUEST",
          targetCollection: "timing_requests",
          targetId: id,
          areaId: req.areaId,
          summary: `${decision === "approved" ? "Approved" : "Rejected"} timing request for ${req.masjidName}`,
          previousValues: { status: req.status },
          newValues: { status: decision, reviewNote: note || null },
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      }
      onNotify(`Timing request ${decision}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to review timing request.", true);
    } finally {
      setBusyId(null);
    }
  };

  const badge = (s: string) =>
    s === "approved" ? "pill pill-ok" : s === "rejected" ? "pill pill-danger" : "pill pill-warn";

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Approvals &amp; Super Admin Override</h2>
          <p>Review pending submissions across all areas or override prior Area Admin decisions.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 14 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <input className="search-input" placeholder="Search masjid, address, or area..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="filter-pills">
            {(["all", "pending", "approved", "rejected"] as const).map((st) => (
              <button key={st} type="button" className={`filter-pill ${statusFilter === st ? "active" : ""}`} onClick={() => setStatusFilter(st)}>
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Masjid Submissions ({filteredSubs.length})</h3>
        {filteredSubs.length === 0 ? (
          <div className="empty-state">No masjid submissions match your filter.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Masjid</th>
                  <th>Area &amp; Map</th>
                  <th>Status</th>
                  <th>Note &amp; Override Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubs.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.name}</strong>
                      <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>{s.address}</div>
                    </td>
                    <td>
                      <div>{s.areaName} ({s.areaId})</div>
                      <a
                        className="map-link"
                        href={`https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=16/${s.latitude}/${s.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open Map ({s.latitude.toFixed(4)}, {s.longitude.toFixed(4)})
                      </a>
                    </td>
                    <td>
                      <span className={badge(s.status)}>{s.status}</span>
                      {s.reviewNote && <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 4 }}>{s.reviewNote}</div>}
                    </td>
                    <td>
                      <input
                        placeholder="Review / override note"
                        value={noteById[s.id] || ""}
                        onChange={(e) => setNoteById((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", marginBottom: 8, width: "100%", maxWidth: 260 }}
                      />
                      <div className="actions-row">
                        <button className="btn btn-primary btn-sm" disabled={busyId === s.id} onClick={() => reviewMasjid(s.id, "approved")}>
                          <Check size={14} /> {s.status === "pending" ? "Approve" : "Override: Approve"}
                        </button>
                        <button className="btn btn-danger btn-sm" disabled={busyId === s.id} onClick={() => reviewMasjid(s.id, "rejected")}>
                          <X size={14} /> {s.status === "pending" ? "Reject" : "Override: Reject"}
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

      <div className="card">
        <h3>Prayer Timing Change Requests ({filteredTimings.length})</h3>
        {filteredTimings.length === 0 ? (
          <div className="empty-state">No prayer timing requests match your filter.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Masjid</th>
                  <th>Old → New Timings</th>
                  <th>Status</th>
                  <th>Note &amp; Override Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTimings.map((r) => {
                  const oldM = masjidMap.get(r.masjidId);
                  const pairs = [
                    { label: "Fajr", oldVal: oldM?.fajr, newVal: r.fajr },
                    { label: "Zuhr", oldVal: oldM?.zuhr, newVal: r.zuhr },
                    { label: "Asr", oldVal: oldM?.asr, newVal: r.asr },
                    { label: "Maghrib", oldVal: oldM?.maghrib, newVal: r.maghrib },
                    { label: "Isha", oldVal: oldM?.isha, newVal: r.isha },
                    ...(r.jummah || oldM?.jummah ? [{ label: "Jummah", oldVal: oldM?.jummah, newVal: r.jummah }] : []),
                  ];
                  return (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.masjidName}</strong>
                        <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>{r.areaId}</div>
                      </td>
                      <td style={{ minWidth: 300 }}>
                        <div className="diff-grid">
                          {pairs.map((p) => {
                            const changed = Boolean(oldM && (p.oldVal || "") !== (p.newVal || ""));
                            return (
                              <div key={p.label} className={`diff-chip ${changed ? "changed" : ""}`}>
                                <strong>{p.label}</strong>
                                {changed && p.oldVal && <span className="diff-old">{p.oldVal}</span>}
                                <span className="diff-new">{p.newVal || "—"}</span>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td>
                        <span className={badge(r.status)}>{r.status}</span>
                        {r.reviewNote && <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 4 }}>{r.reviewNote}</div>}
                      </td>
                      <td>
                        <input
                          placeholder="Review / override note"
                          value={noteById[r.id] || ""}
                          onChange={(e) => setNoteById((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", marginBottom: 8, width: "100%", maxWidth: 260 }}
                        />
                        <div className="actions-row">
                          <button className="btn btn-primary btn-sm" disabled={busyId === r.id} onClick={() => reviewTiming(r.id, "approved")}>
                            <Check size={14} /> {r.status === "pending" ? "Approve" : "Override: Approve"}
                          </button>
                          <button className="btn btn-danger btn-sm" disabled={busyId === r.id} onClick={() => reviewTiming(r.id, "rejected")}>
                            <X size={14} /> {r.status === "pending" ? "Reject" : "Override: Reject"}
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
