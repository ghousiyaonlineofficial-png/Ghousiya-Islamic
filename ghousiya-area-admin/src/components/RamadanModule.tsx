import { Fragment, useState } from "react";
import { addDoc, collection, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Calendar, Eye, History, Plus, Save, Send, Trash2, Upload } from "lucide-react";
import { auth, db, functions, isFunctionUnavailableError } from "../firebase";
import type { Strings } from "../i18n";
import type { AreaAdminProfile, RamadanCalendar, RamadanCalendarVersion, RamadanDayEntry } from "../types";

const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function RamadanModule({
  profile,
  calendars,
  versions,
  onNotify,
  t,
}: {
  profile: AreaAdminProfile;
  calendars: RamadanCalendar[];
  versions: RamadanCalendarVersion[];
  onNotify: (msg: string, isError?: boolean) => void;
  t: Strings;
}) {
  const [yearHijri, setYearHijri] = useState("1448");
  const [yearGregorian, setYearGregorian] = useState("2027");
  const [entries, setEntries] = useState<RamadanDayEntry[]>([
    { day: 1, gregorianDate: "2027-02-08", sehri: "05:10", iftar: "17:48" },
    { day: 2, gregorianDate: "2027-02-09", sehri: "05:09", iftar: "17:49" },
    { day: 3, gregorianDate: "2027-02-10", sehri: "05:08", iftar: "17:50" },
  ]);
  const [showCsv, setShowCsv] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expandedVersionId, setExpandedVersionId] = useState<string | null>(null);

  const updateRow = (idx: number, field: keyof RamadanDayEntry, value: string) => {
    setEntries((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: field === "day" ? Number(value) || idx + 1 : value } : row))
    );
  };

  const addDayRow = () => {
    if (entries.length >= 30) return;
    const last = entries[entries.length - 1];
    const nextDate = last?.gregorianDate ? new Date(`${last.gregorianDate}T12:00:00Z`) : new Date("2027-02-08T12:00:00Z");
    if (last) nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    setEntries([
      ...entries,
      {
        day: entries.length + 1,
        gregorianDate: nextDate.toISOString().slice(0, 10),
        sehri: last?.sehri || "05:05",
        iftar: last?.iftar || "17:50",
      },
    ]);
  };

  const generate30Days = () => {
    const startStr = entries[0]?.gregorianDate || `${yearGregorian}-02-08`;
    const baseDate = new Date(`${startStr}T12:00:00Z`);
    const generated: RamadanDayEntry[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(baseDate.getTime());
      d.setUTCDate(baseDate.getUTCDate() + i);
      generated.push({
        day: i + 1,
        gregorianDate: Number.isNaN(d.getTime()) ? startStr : d.toISOString().slice(0, 10),
        sehri: entries[i]?.sehri || entries[0]?.sehri || "05:10",
        iftar: entries[i]?.iftar || entries[0]?.iftar || "17:48",
      });
    }
    setEntries(generated);
  };

  const applyCsv = () => {
    const rawLines = csvText
      .split(/\r?\n/)
      .map((line) => line.trim())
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
    const hijriNum = Number(yearHijri);
    const gregNum = Number(yearGregorian);
    if (!Number.isInteger(hijriNum) || hijriNum < 1440 || hijriNum > 1600) {
      onNotify("Hijri year must be a whole number between 1440 and 1600.", true);
      return;
    }
    if (!Number.isInteger(gregNum) || gregNum < 2020 || gregNum > 2200) {
      onNotify("Gregorian year must be a whole number between 2020 and 2200.", true);
      return;
    }
    if (entries.length === 0 || entries.length > 30) {
      onNotify("Provide between 1 and 30 daily schedule entries.", true);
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
            areaId: profile.areaId,
            areaName: profile.areaName,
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
      if (!handled) {
        const currentDb = db;
        if (!currentDb) throw new Error("Firestore client unavailable.");
        const docId = `${profile.areaId}_${Number(yearHijri)}`;
        const existing = calendars.find((c) => c.id === docId);
        const nextVersion = existing ? (existing.version || 1) + 1 : 1;
        const cleanEntries = entries.map((e) => ({
          day: Number(e.day),
          gregorianDate: e.gregorianDate,
          sehri: e.sehri,
          iftar: e.iftar,
        }));
        const actorUid = auth?.currentUser?.uid || profile.userId;
        if (existing) {
          await updateDoc(doc(currentDb, "ramadan_calendars", docId), {
            areaName: profile.areaName,
            yearHijri: Number(yearHijri),
            yearGregorian: Number(yearGregorian),
            entries: cleanEntries,
            status,
            version: nextVersion,
            updatedBy: actorUid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(currentDb, "ramadan_calendars", docId), {
            areaId: profile.areaId,
            areaName: profile.areaName,
            yearHijri: Number(yearHijri),
            yearGregorian: Number(yearGregorian),
            entries: cleanEntries,
            status,
            version: nextVersion,
            updatedBy: actorUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await addDoc(collection(currentDb, "audit_logs"), {
          actorUid,
          actorRole: "area_admin",
          actorEmail: auth?.currentUser?.email || profile.email,
          action: status === "approved" ? "AREA_PUBLISH_RAMADAN" : "AREA_SUBMIT_RAMADAN_DRAFT",
          targetCollection: "ramadan_calendars",
          targetId: docId,
          areaId: profile.areaId,
          summary: `${status === "approved" ? "Published" : "Saved draft"} Ramadan ${yearHijri} v${nextVersion} for ${profile.areaName}`,
          newValues: { version: nextVersion, status, days: cleanEntries.length },
          createdAt: serverTimestamp(),
        });
      }
      onNotify(
        status === "approved"
          ? `Ramadan ${yearHijri} calendar published for ${profile.areaName}.`
          : `Ramadan ${yearHijri} draft saved as pending.`
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save calendar.", true);
    } finally {
      setBusy(false);
    }
  };

  const loadCalendarIntoEditor = (c: { yearHijri: number; yearGregorian: number; entries: RamadanDayEntry[] }) => {
    setYearHijri(String(c.yearHijri));
    setYearGregorian(String(c.yearGregorian));
    setEntries((c.entries || []).map((e) => ({ ...e })));
    setShowPreview(false);
  };

  return (
    <>
      <div className="card">
        <div className="card-head">
          <h3>
            <Calendar size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
            {t.ramadanTitle} — {profile.areaName}
          </h3>
          <div className="actions-row">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowCsv((v) => !v)}>
              <Upload size={14} /> {t.csvImport}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={generate30Days}>
              {t.generate30Days}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowPreview((v) => !v)}>
              <Eye size={14} /> {t.preview}
            </button>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 12 }}>
          <div className="field">
            <label>{t.hijriYear}</label>
            <input type="number" min={1440} max={1600} value={yearHijri} onChange={(e) => setYearHijri(e.target.value)} />
          </div>
          <div className="field">
            <label>{t.gregorianYear}</label>
            <input type="number" min={2020} max={2200} value={yearGregorian} onChange={(e) => setYearGregorian(e.target.value)} />
          </div>
        </div>

        {showCsv && (
          <div className="alert alert-info">
            <div className="field" style={{ marginBottom: 8 }}>
              <label>CSV: day,YYYY-MM-DD,sehri HH:mm,iftar HH:mm</label>
              <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} placeholder="1,2027-02-08,05:10,17:48" />
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={applyCsv}>
              {t.applyCsv}
            </button>
          </div>
        )}

        {showPreview ? (
          <div className="table-wrap" style={{ marginBottom: 16 }}>
            <table>
              <thead>
                <tr>
                  <th>{t.day}</th>
                  <th>{t.date}</th>
                  <th>{t.sehri}</th>
                  <th>{t.iftar}</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((row, idx) => (
                  <tr key={idx}>
                    <td><strong>{row.day}</strong></td>
                    <td>{row.gregorianDate}</td>
                    <td>{row.sehri}</td>
                    <td>{row.iftar}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-wrap" style={{ marginBottom: 14 }}>
            <table>
              <thead>
                <tr>
                  <th style={{ width: 80 }}>{t.day}</th>
                  <th>{t.date}</th>
                  <th>{t.sehri} (HH:mm)</th>
                  <th>{t.iftar} (HH:mm)</th>
                  <th style={{ width: 60 }}></th>
                </tr>
              </thead>
              <tbody>
                {entries.map((row, idx) => (
                  <tr key={idx}>
                    <td>
                      <input className="inline-input" type="number" min={1} max={30} value={row.day} onChange={(e) => updateRow(idx, "day", e.target.value)} />
                    </td>
                    <td>
                      <input className="inline-input" type="date" value={row.gregorianDate} onChange={(e) => updateRow(idx, "gregorianDate", e.target.value)} />
                    </td>
                    <td>
                      <input className="inline-input" type="time" value={row.sehri} onChange={(e) => updateRow(idx, "sehri", e.target.value)} />
                    </td>
                    <td>
                      <input className="inline-input" type="time" value={row.iftar} onChange={(e) => updateRow(idx, "iftar", e.target.value)} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={entries.length <= 1}
                        onClick={() => setEntries((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove day"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="actions-row">
          <button type="button" className="btn btn-outline btn-sm" disabled={entries.length >= 30} onClick={addDayRow}>
            <Plus size={14} /> {t.addDay}
          </button>
          <button type="button" className="btn btn-gold" disabled={busy} onClick={() => saveCalendar("pending")}>
            <Save size={15} /> {t.saveDraft}
          </button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => saveCalendar("approved")}>
            <Send size={15} /> {t.publishCalendar}
          </button>
        </div>
      </div>

      <div className="card">
        <h3>{t.currentCalendars}</h3>
        {calendars.length === 0 ? (
          <div className="empty-state">{t.noCalendars}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.hijriYear}</th>
                  <th>{t.version}</th>
                  <th>{t.days}</th>
                  <th>{t.colStatus}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {calendars.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.yearHijri} AH / {c.yearGregorian}</strong></td>
                    <td>v{c.version || 1}</td>
                    <td>{c.entries?.length || 0} {t.days}</td>
                    <td>
                      <span className={c.status === "approved" ? "pill pill-ok" : "pill pill-warn"}>
                        {t[c.status]}
                      </span>
                    </td>
                    <td>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => loadCalendarIntoEditor(c)}>
                        {t.loadIntoEditor}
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
        <h3>
          <History size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
          {t.previousVersions}
        </h3>
        {versions.length === 0 ? (
          <div className="empty-state">{t.noVersions}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.hijriYear}</th>
                  <th>{t.version}</th>
                  <th>{t.days}</th>
                  <th>{t.colTime}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <Fragment key={v.id}>
                    <tr>
                      <td><strong>{v.yearHijri} AH / {v.yearGregorian}</strong></td>
                      <td>v{v.version}</td>
                      <td>{v.entries?.length || 0} {t.days}</td>
                      <td style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                        {v.archivedAt?.toDate ? v.archivedAt.toDate().toLocaleString() : "—"}
                      </td>
                      <td className="actions-row">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setExpandedVersionId(expandedVersionId === v.id ? null : v.id)}
                        >
                          <Eye size={13} /> {t.preview}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => loadCalendarIntoEditor(v)}>
                          {t.loadIntoEditor}
                        </button>
                      </td>
                    </tr>
                    {expandedVersionId === v.id && (
                      <tr>
                        <td colSpan={5}>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 6, fontSize: "0.78rem" }}>
                            {(v.entries || []).map((e) => (
                              <div key={e.day} style={{ padding: "6px 8px", border: "1px solid var(--border)", borderRadius: 7, background: "var(--emerald-50)" }}>
                                <strong>#{e.day}</strong> ({e.gregorianDate}) · {t.sehri}: {e.sehri} · {t.iftar}: {e.iftar}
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
