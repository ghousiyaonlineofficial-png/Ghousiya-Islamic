import { FormEvent, Fragment, useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Calendar, Eye, History, Plus, Save, Send, Trash2, Upload } from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type { AreaItem, AuditLogEntry, RamadanCalendar, RamadanCalendarVersion, RamadanDayEntry } from "../types";

interface RamadanProps {
  calendars: RamadanCalendar[];
  versions: RamadanCalendarVersion[];
  areas: AreaItem[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function RamadanView({ calendars, versions, areas, actorUid, actorEmail, onNotify }: RamadanProps) {
  const [countryFilter, setCountryFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [areaId, setAreaId] = useState("");
  const [areaName, setAreaName] = useState("");
  const [yearHijri, setYearHijri] = useState("1448");
  const [yearGregorian, setYearGregorian] = useState("2027");
  const [entries, setEntries] = useState<RamadanDayEntry[]>([
    { day: 1, gregorianDate: "2027-02-08", sehri: "05:10", iftar: "17:48" },
    { day: 2, gregorianDate: "2027-02-09", sehri: "05:09", iftar: "17:49" },
    { day: 3, gregorianDate: "2027-02-10", sehri: "05:08", iftar: "17:50" },
  ]);
  const [showCsv, setShowCsv] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [expandedVer, setExpandedVer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const countries = useMemo(() => Array.from(new Set(areas.map((a) => a.country))).sort(), [areas]);
  const cities = useMemo(
    () => Array.from(new Set(areas.filter((a) => !countryFilter || a.country === countryFilter).map((a) => a.city))).sort(),
    [areas, countryFilter]
  );
  const filteredAreas = useMemo(
    () => areas.filter((a) => (!countryFilter || a.country === countryFilter) && (!cityFilter || a.city === cityFilter)),
    [areas, countryFilter, cityFilter]
  );

  const updateRow = (idx: number, field: keyof RamadanDayEntry, value: string) => {
    setEntries((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: field === "day" ? Number(value) || idx + 1 : value } : row))
    );
  };

  const generate30Days = () => {
    const startStr = entries[0]?.gregorianDate || `${yearGregorian}-02-08`;
    const baseDate = new Date(`${startStr}T12:00:00Z`);
    const next: RamadanDayEntry[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(baseDate.getTime());
      d.setUTCDate(baseDate.getUTCDate() + i);
      next.push({
        day: i + 1,
        gregorianDate: Number.isNaN(d.getTime()) ? startStr : d.toISOString().slice(0, 10),
        sehri: entries[i]?.sehri || entries[0]?.sehri || "05:10",
        iftar: entries[i]?.iftar || entries[0]?.iftar || "17:48",
      });
    }
    setEntries(next);
  };

  const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

  const applyCsv = () => {
    const rawLines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: RamadanDayEntry[] = [];
    let skipped = 0;
    for (const line of rawLines) {
      if (parsed.length >= 30) break;
      const parts = line.split(",").map((p) => p.trim());
      if (parts.length < 4) {
        skipped += 1;
        continue;
      }
      const [d, greg, sehri, iftar] = parts;
      const dayNum = Number(d);
      if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 30 || !DATE_REGEX.test(greg) || !TIME_REGEX.test(sehri) || !TIME_REGEX.test(iftar)) {
        skipped += 1;
        continue;
      }
      parsed.push({ day: dayNum, gregorianDate: greg, sehri, iftar });
    }
    if (parsed.length === 0) {
      onNotify("No valid CSV rows found. Use: day,YYYY-MM-DD,HH:mm,HH:mm", true);
      return;
    }
    setEntries(parsed);
    setShowCsv(false);
    setCsvText("");
    onNotify(
      skipped > 0
        ? `Imported ${parsed.length} row(s); skipped ${skipped} header/invalid row(s).`
        : `Imported ${parsed.length} CSV row(s).`
    );
  };

  const saveCalendar = async (status: "pending" | "approved") => {
    const cleanAreaId = areaId.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
    const hijriNum = Number(yearHijri);
    const gregNum = Number(yearGregorian);
    if (!cleanAreaId || !areaName.trim() || entries.length === 0) {
      onNotify("Select an area and provide at least one daily entry.", true);
      return;
    }
    if (!Number.isInteger(hijriNum) || hijriNum < 1440 || hijriNum > 1600) {
      onNotify("Hijri year must be a whole number between 1440 and 1600.", true);
      return;
    }
    if (!Number.isInteger(gregNum) || gregNum < 2020 || gregNum > 2200) {
      onNotify("Gregorian year must be a whole number between 2020 and 2200.", true);
      return;
    }
    const invalidRow = entries.find(
      (r) =>
        !Number.isInteger(Number(r.day)) ||
        Number(r.day) < 1 ||
        Number(r.day) > 30 ||
        !DATE_REGEX.test(r.gregorianDate) ||
        !TIME_REGEX.test(r.sehri) ||
        !TIME_REGEX.test(r.iftar)
    );
    if (invalidRow) {
      onNotify("Each day requires valid day (1-30), YYYY-MM-DD date, and HH:mm Sehri/Iftar times.", true);
      return;
    }
    setBusy(true);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "saveAreaRamadanCalendar");
          await fn({
            areaId: cleanAreaId,
            areaName: areaName.trim(),
            yearHijri: Number(yearHijri),
            yearGregorian: Number(yearGregorian),
            entries,
            status,
          });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled && db) {
        const docId = `${cleanAreaId}_${Number(yearHijri)}`;
        const existing = calendars.find((c) => c.id === docId);
        const nextVer = existing ? (existing.version || 1) + 1 : 1;
        if (existing) {
          await updateDoc(doc(db, "ramadan_calendars", docId), {
            areaName: areaName.trim(),
            yearHijri: Number(yearHijri),
            yearGregorian: Number(yearGregorian),
            entries,
            status,
            version: nextVer,
            updatedBy: actorUid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, "ramadan_calendars", docId), {
            areaId: cleanAreaId,
            areaName: areaName.trim(),
            yearHijri: Number(yearHijri),
            yearGregorian: Number(yearGregorian),
            entries,
            status,
            version: nextVer,
            updatedBy: actorUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: status === "approved" ? "AREA_PUBLISH_RAMADAN" : "AREA_SUBMIT_RAMADAN_DRAFT",
          targetCollection: "ramadan_calendars",
          targetId: docId,
          areaId: cleanAreaId,
          summary: `${status === "approved" ? "Published" : "Saved draft"} Ramadan ${yearHijri} v${nextVer} for ${areaName.trim()}`,
          newValues: { version: nextVer, status, days: entries.length },
          createdAt: serverTimestamp(),
        });
      }
      onNotify(status === "approved" ? "Ramadan calendar published." : "Ramadan calendar saved as unpublished draft.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save calendar.", true);
    } finally {
      setBusy(false);
    }
  };

  const togglePublish = async (cal: RamadanCalendar) => {
    if (!db) return;
    const nextStatus = cal.status === "approved" ? "pending" : "approved";
    setBusy(true);
    try {
      await updateDoc(doc(db, "ramadan_calendars", cal.id), {
        status: nextStatus,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: nextStatus === "approved" ? "PUBLISH_RAMADAN" : "UNPUBLISH_RAMADAN",
        targetCollection: "ramadan_calendars",
        targetId: cal.id,
        areaId: cal.areaId,
        summary: `${nextStatus === "approved" ? "Published" : "Unpublished"} Ramadan ${cal.yearHijri} for ${cal.areaName}`,
        previousValues: { status: cal.status },
        newValues: { status: nextStatus },
        createdAt: serverTimestamp(),
      });
      onNotify(`Calendar is now ${nextStatus === "approved" ? "published" : "unpublished"}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Status update failed.", true);
    } finally {
      setBusy(false);
    }
  };

  const removeCalendar = async (cal: RamadanCalendar) => {
    if (!db || !window.confirm(`Delete Ramadan ${cal.yearHijri} calendar for ${cal.areaName}?`)) return;
    try {
      await deleteDoc(doc(db, "ramadan_calendars", cal.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_RAMADAN",
        targetCollection: "ramadan_calendars",
        targetId: cal.id,
        areaId: cal.areaId,
        summary: `Deleted Ramadan ${cal.yearHijri} calendar for ${cal.areaName}`,
        previousValues: { status: cal.status, days: cal.entries?.length ?? 0 },
        newValues: null,
        createdAt: serverTimestamp(),
      });
      onNotify("Ramadan calendar deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Delete failed.", true);
    }
  };

  const loadIntoEditor = (c: { areaId: string; areaName: string; yearHijri: number; yearGregorian: number; entries: RamadanDayEntry[] }) => {
    setAreaId(c.areaId);
    setAreaName(c.areaName);
    setYearHijri(String(c.yearHijri));
    setYearGregorian(String(c.yearGregorian));
    setEntries((c.entries || []).map((e) => ({ ...e })));
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Ramadan Calendar Management</h2>
          <p>Create, edit, publish/unpublish, or override any area's Sehri &amp; Iftar schedule with full version history.</p>
        </div>
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>
            <Calendar size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
            Create / Override Area Calendar
          </h3>
          <div className="actions-row">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowCsv((v) => !v)}>
              <Upload size={14} /> Import CSV
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={generate30Days}>Generate 30 Days</button>
          </div>
        </div>

        <form onSubmit={(e: FormEvent) => { e.preventDefault(); saveCalendar("approved"); }}>
          <div className="form-grid">
            <div className="field">
              <label>Country</label>
              <select value={countryFilter} onChange={(e) => { setCountryFilter(e.target.value); setCityFilter(""); }}>
                <option value="">All Countries</option>
                {countries.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>City</label>
              <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}>
                <option value="">All Cities</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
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
                <option value="">-- Select Area --</option>
                {filteredAreas.map((a) => <option key={a.id} value={a.id}>{a.nameEn} ({a.city})</option>)}
              </select>
            </div>
            <div className="field"><label>Area ID</label><input value={areaId} onChange={(e) => setAreaId(e.target.value)} required /></div>
            <div className="field"><label>Area Name</label><input value={areaName} onChange={(e) => setAreaName(e.target.value)} required /></div>
            <div className="field"><label>Hijri Year</label><input type="number" min={1440} max={1600} value={yearHijri} onChange={(e) => setYearHijri(e.target.value)} required /></div>
            <div className="field"><label>Gregorian Year</label><input type="number" min={2020} max={2200} value={yearGregorian} onChange={(e) => setYearGregorian(e.target.value)} required /></div>
          </div>

          {showCsv && (
            <div className="alert alert-warn" style={{ marginTop: 14 }}>
              <div className="field" style={{ marginBottom: 8 }}>
                <label>CSV: day,YYYY-MM-DD,sehri HH:mm,iftar HH:mm</label>
                <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} />
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={applyCsv}>Apply CSV Rows</button>
            </div>
          )}

          <div className="table-wrap" style={{ marginTop: 14 }}>
            <table>
              <thead>
                <tr><th style={{ width: 70 }}>Day</th><th>Date</th><th>Sehri</th><th>Iftar</th><th style={{ width: 56 }}></th></tr>
              </thead>
              <tbody>
                {entries.map((row, idx) => (
                  <tr key={idx}>
                    <td><input type="number" min={1} max={30} value={row.day} onChange={(e) => updateRow(idx, "day", e.target.value)} style={{ width: 64, padding: 6 }} /></td>
                    <td><input type="date" value={row.gregorianDate} onChange={(e) => updateRow(idx, "gregorianDate", e.target.value)} style={{ padding: 6 }} /></td>
                    <td><input type="time" value={row.sehri} onChange={(e) => updateRow(idx, "sehri", e.target.value)} style={{ padding: 6 }} /></td>
                    <td><input type="time" value={row.iftar} onChange={(e) => updateRow(idx, "iftar", e.target.value)} style={{ padding: 6 }} /></td>
                    <td>
                      <button type="button" className="btn btn-danger btn-sm" disabled={entries.length <= 1} onClick={() => setEntries((prev) => prev.filter((_, i) => i !== idx))}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="actions-row" style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={entries.length >= 30}
              onClick={() => {
                const last = entries[entries.length - 1];
                const d = last?.gregorianDate ? new Date(`${last.gregorianDate}T12:00:00Z`) : new Date("2027-02-08T12:00:00Z");
                if (last) d.setUTCDate(d.getUTCDate() + 1);
                setEntries([...entries, { day: entries.length + 1, gregorianDate: d.toISOString().slice(0, 10), sehri: last?.sehri || "05:05", iftar: last?.iftar || "17:50" }]);
              }}
            >
              <Plus size={14} /> Add Day
            </button>
            <button type="button" className="btn btn-gold" disabled={busy} onClick={() => saveCalendar("pending")}>
              <Save size={15} /> Save Draft (Unpublished)
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Send size={15} /> Publish Approved Calendar
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3>Area Calendars ({calendars.length})</h3>
        {calendars.length === 0 ? (
          <div className="empty-state">No Ramadan calendars found yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Area</th><th>Year</th><th>Version</th><th>Days</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {calendars.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.areaName}</strong> <span style={{ color: "var(--muted)" }}>({c.areaId})</span></td>
                    <td>{c.yearHijri} AH / {c.yearGregorian}</td>
                    <td>v{c.version || 1}</td>
                    <td>{c.entries?.length ?? 0} days</td>
                    <td><span className={c.status === "approved" ? "pill pill-ok" : "pill pill-warn"}>{c.status}</span></td>
                    <td className="actions-row">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => loadIntoEditor(c)}>Edit</button>
                      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => togglePublish(c)}>
                        {c.status === "approved" ? "Unpublish" : "Publish"}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => removeCalendar(c)}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3><History size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />Calendar Update History ({versions.length})</h3>
        {versions.length === 0 ? (
          <div className="empty-state">No archived calendar versions yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Area</th><th>Year</th><th>Version</th><th>Days</th><th>Archived</th><th></th></tr></thead>
              <tbody>
                {versions.map((v) => (
                  <Fragment key={v.id}>
                    <tr>
                      <td>{v.areaName}</td>
                      <td>{v.yearHijri} AH</td>
                      <td>v{v.version}</td>
                      <td>{v.entries?.length ?? 0}</td>
                      <td style={{ fontSize: "0.8rem", color: "var(--muted)" }}>{v.archivedAt?.toDate ? v.archivedAt.toDate().toLocaleString() : "—"}</td>
                      <td>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setExpandedVer(expandedVer === v.id ? null : v.id)}>
                          <Eye size={13} /> Preview
                        </button>
                      </td>
                    </tr>
                    {expandedVer === v.id && (
                      <tr>
                        <td colSpan={6}>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 6, fontSize: "0.78rem" }}>
                            {(v.entries || []).map((e) => (
                              <div key={e.day} style={{ padding: "5px 8px", border: "1px solid var(--border)", borderRadius: 6, background: "var(--emerald-50)" }}>
                                <strong>#{e.day}</strong> {e.gregorianDate} · S:{e.sehri} · I:{e.iftar}
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export function AuditView({ logs }: { logs: AuditLogEntry[] }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "super_admin" | "area_admin" | "system">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs
      .filter((l) => (roleFilter === "all" ? true : l.actorRole === roleFilter))
      .filter(
        (l) =>
          !q ||
          l.action.toLowerCase().includes(q) ||
          (l.summary || "").toLowerCase().includes(q) ||
          (l.actorEmail || "").toLowerCase().includes(q) ||
          l.targetCollection.toLowerCase().includes(q)
      );
  }, [logs, search, roleFilter]);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Immutable Audit Logs</h2>
          <p>Protected append-only log of Super Admin and Area Admin actions across the platform.</p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <input className="search-input" placeholder="Search action, actor, target, or summary..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="filter-pills">
            {(["all", "super_admin", "area_admin", "system"] as const).map((r) => (
              <button key={r} type="button" className={`filter-pill ${roleFilter === r ? "active" : ""}`} onClick={() => setRoleFilter(r)}>
                {r === "all" ? "All Roles" : r.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">No matching audit logs found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Target</th>
                  <th>Summary</th>
                  <th>Previous → New</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <tr key={log.id}>
                    <td><span className="pill pill-neutral">{log.action}</span></td>
                    <td>
                      <strong>{log.actorRole}</strong>
                      <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>{log.actorEmail || log.actorUid}</div>
                    </td>
                    <td><code>{log.targetCollection}/{log.targetId}</code></td>
                    <td>{log.summary || "—"}</td>
                    <td style={{ fontSize: "0.74rem", fontFamily: "ui-monospace, monospace", maxWidth: 260, wordBreak: "break-word" }}>
                      {log.previousValues ? <div><strong>Prev:</strong> {JSON.stringify(log.previousValues)}</div> : null}
                      {log.newValues ? <div><strong>New:</strong> {JSON.stringify(log.newValues)}</div> : null}
                      {!log.previousValues && !log.newValues ? "—" : null}
                    </td>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.82rem", color: "var(--muted)" }}>
                      {log.createdAt?.toDate ? log.createdAt.toDate().toLocaleString() : "Just now"}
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
