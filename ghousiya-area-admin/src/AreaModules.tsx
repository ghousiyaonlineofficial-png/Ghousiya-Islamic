import { FormEvent, useEffect, useMemo, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { BarChart3, Edit3, ExternalLink, History, Save } from "lucide-react";
import { functions } from "./firebase";
import type { Strings } from "./i18n";
import type { AreaActivityLog, AreaItem, AreaReportData, Masjid } from "./types";

export function MasjidDetailsModule({
  masjids,
  areaName,
  onNotify,
  t,
}: {
  masjids: Masjid[];
  areaName: string;
  onNotify: (msg: string, isError?: boolean) => void;
  t: Strings;
}) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Masjid | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return masjids.filter((m) => !q || m.name.toLowerCase().includes(q) || m.address.toLowerCase().includes(q));
  }, [masjids, search]);

  const openEdit = (m: Masjid) => {
    setEditing(m);
    setName(m.name);
    setAddress(m.address);
    setLat(String(m.latitude));
    setLng(String(m.longitude));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!functions || !editing) return;
    setBusy(true);
    try {
      const fn = httpsCallable(functions, "updateMasjidDetails");
      await fn({
        masjidId: editing.id,
        name: name.trim(),
        address: address.trim(),
        latitude: Number(lat),
        longitude: Number(lng),
      });
      onNotify(`Updated details for ${name.trim()}.`);
      setEditing(null);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update masjid details.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {editing && (
        <div className="card">
          <h3>
            {t.editMasjidTitle} — {editing.name}
          </h3>
          <form onSubmit={handleSave}>
            <div className="grid-2">
              <div className="field">
                <label>{t.masjidName}</label>
                <input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={120} required />
              </div>
              <div className="field">
                <label>{t.address}</label>
                <input value={address} onChange={(e) => setAddress(e.target.value)} minLength={4} maxLength={300} required />
              </div>
              <div className="field">
                <label>{t.latitude}</label>
                <input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} required />
              </div>
              <div className="field">
                <label>{t.longitude}</label>
                <input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} required />
              </div>
            </div>
            <div className="actions-row">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                <Save size={15} /> {t.saveDetails}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <h3>
          {t.approvedMasjids} — {areaName} ({masjids.length})
        </h3>
        <div className="toolbar">
          <input
            className="search-input"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {filtered.length === 0 ? (
          <div className="empty-state">{t.noApprovedMasjids}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.colMasjid}</th>
                  <th>{t.colAddress}</th>
                  <th>{t.colMap}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong></td>
                    <td>{m.address}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <a
                        className="map-link"
                        href={`https://www.openstreetmap.org/?mlat=${m.latitude}&mlon=${m.longitude}#map=16/${m.latitude}/${m.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink size={13} /> {t.viewOnMap}
                      </a>
                    </td>
                    <td>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(m)}>
                        <Edit3 size={14} /> {t.edit}
                      </button>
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

export function AreaInfoModule({
  area,
  masjids,
  onNotify,
  t,
}: {
  area: AreaItem | null;
  masjids: Masjid[];
  onNotify: (msg: string, isError?: boolean) => void;
  t: Strings;
}) {
  const [nameEn, setNameEn] = useState("");
  const [nameUr, setNameUr] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (area) {
      setNameEn(area.nameEn);
      setNameUr(area.nameUr);
      setLat(String(area.latitude));
      setLng(String(area.longitude));
    }
  }, [area]);

  if (!area) {
    return (
      <div className="card">
        <div className="empty-state">{t.areaNotCreated}</div>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!functions) return;
    setBusy(true);
    try {
      const fn = httpsCallable(functions, "updateAssignedAreaInfo");
      await fn({
        areaId: area.id,
        nameEn: nameEn.trim(),
        nameUr: nameUr.trim(),
        latitude: Number(lat),
        longitude: Number(lng),
      });
      onNotify("Assigned area metadata updated.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update area.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="card">
        <h3>
          {t.manageAreaTitle} — {area.city}, {area.country}
        </h3>
        <div className="alert alert-info" style={{ fontSize: "0.82rem" }}>{t.securityNote}</div>
        <form onSubmit={handleSave}>
          <div className="grid-2">
            <div className="field">
              <label>{t.areaNameEn}</label>
              <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
            </div>
            <div className="field">
              <label>{t.areaNameUr}</label>
              <input value={nameUr} onChange={(e) => setNameUr(e.target.value)} dir="rtl" required />
            </div>
            <div className="field">
              <label>{t.latitude}</label>
              <input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} required />
            </div>
            <div className="field">
              <label>{t.longitude}</label>
              <input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} required />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Save size={15} /> {t.saveAreaInfo}
          </button>
        </form>
      </div>

      <div className="card">
        <h3>
          {t.assignedMasjidsList} ({masjids.length})
        </h3>
        {masjids.length === 0 ? (
          <div className="empty-state">{t.noApprovedMasjids}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.colMasjid}</th>
                  <th>{t.colAddress}</th>
                  <th>{t.fajr}</th>
                  <th>{t.zuhr}</th>
                  <th>{t.asr}</th>
                  <th>{t.maghrib}</th>
                  <th>{t.isha}</th>
                </tr>
              </thead>
              <tbody>
                {masjids.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong></td>
                    <td>{m.address}</td>
                    <td>{m.fajr}</td>
                    <td>{m.zuhr}</td>
                    <td>{m.asr}</td>
                    <td>{m.maghrib}</td>
                    <td>{m.isha}</td>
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

type ReportSubTab = "approved" | "rejected" | "pending" | "timings" | "ramadan" | "activity";

export function ReportsModule({
  areaId,
  canViewActivity,
  t,
}: {
  areaId: string;
  canViewActivity: boolean;
  t: Strings;
}) {
  const [report, setReport] = useState<AreaReportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<ReportSubTab>("approved");

  useEffect(() => {
    if (!functions) return;
    const fn = httpsCallable<{ areaId: string }, AreaReportData>(functions, "getAreaReports");
    fn({ areaId })
      .then((res) => setReport(res.data))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Unable to load reports."));
  }, [areaId]);

  if (error) return <div className="alert alert-error">{error}</div>;
  if (!report) return <div className="card"><div className="empty-state">{t.loading}</div></div>;

  const kpis = [
    { label: t.approvedMasjids, value: report.approvedMasjids },
    { label: t.pendingMasjidSubs, value: report.pendingMasjidSubmissions },
    { label: t.reportRejected, value: report.rejectedMasjidSubmissions },
    { label: t.pendingTimingUpdates, value: report.pendingTimingRequests },
    { label: t.publishedRamadan, value: report.ramadanCalendars },
    { label: t.pendingRamadan, value: report.pendingRamadanCalendars ?? 0 },
  ];

  return (
    <>
      <div className="kpi-grid">
        {kpis.map((item) => (
          <div key={item.label} className="kpi-card">
            <div className="kpi-label">{item.label}</div>
            <div className="kpi-val">{item.value}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>
          <BarChart3 size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
          {t.reportsTitle}
        </h3>
        <div className="sub-tabs">
          <button type="button" className={`filter-pill ${subTab === "approved" ? "active" : ""}`} onClick={() => setSubTab("approved")}>
            {t.reportApproved} ({report.approvedMasjidsList?.length ?? report.approvedMasjids})
          </button>
          <button type="button" className={`filter-pill ${subTab === "rejected" ? "active" : ""}`} onClick={() => setSubTab("rejected")}>
            {t.reportRejected} ({report.rejectedSubmissionsList?.length ?? report.rejectedMasjidSubmissions})
          </button>
          <button type="button" className={`filter-pill ${subTab === "pending" ? "active" : ""}`} onClick={() => setSubTab("pending")}>
            {t.reportPending} ({report.pendingSubmissionsList?.length ?? report.pendingMasjidSubmissions})
          </button>
          <button type="button" className={`filter-pill ${subTab === "timings" ? "active" : ""}`} onClick={() => setSubTab("timings")}>
            {t.reportTimings} ({report.timingHistoryList?.length ?? 0})
          </button>
          <button type="button" className={`filter-pill ${subTab === "ramadan" ? "active" : ""}`} onClick={() => setSubTab("ramadan")}>
            {t.reportRamadan} ({report.ramadanHistoryList?.length ?? 0})
          </button>
          {canViewActivity && (
            <button type="button" className={`filter-pill ${subTab === "activity" ? "active" : ""}`} onClick={() => setSubTab("activity")}>
              {t.reportActivity}
            </button>
          )}
        </div>

        {subTab === "approved" && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>{t.colMasjid}</th><th>{t.colAddress}</th><th>{t.fajr}</th><th>{t.zuhr}</th><th>{t.asr}</th><th>{t.maghrib}</th><th>{t.isha}</th></tr>
              </thead>
              <tbody>
                {(report.approvedMasjidsList || []).map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong></td><td>{m.address}</td><td>{m.fajr}</td><td>{m.zuhr}</td><td>{m.asr}</td><td>{m.maghrib}</td><td>{m.isha}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subTab === "rejected" && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>{t.colMasjid}</th><th>{t.colAddress}</th><th>{t.colSummary}</th><th>{t.colTime}</th></tr></thead>
              <tbody>
                {(report.rejectedSubmissionsList || []).map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td><td>{s.address}</td><td>{s.reviewNote || "—"}</td>
                    <td>{s.updatedAt ? new Date(s.updatedAt).toLocaleString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subTab === "pending" && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>{t.colMasjid}</th><th>{t.colAddress}</th><th>{t.colStatus}</th><th>{t.colTime}</th></tr></thead>
              <tbody>
                {(report.pendingSubmissionsList || []).map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td><td>{s.address}</td><td><span className="pill pill-warn">{t.pending}</span></td>
                    <td>{s.createdAt ? new Date(s.createdAt).toLocaleString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subTab === "timings" && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>{t.colMasjid}</th><th>{t.fajr}</th><th>{t.zuhr}</th><th>{t.asr}</th><th>{t.maghrib}</th><th>{t.isha}</th><th>{t.colStatus}</th></tr></thead>
              <tbody>
                {(report.timingHistoryList || []).map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.masjidName}</strong></td><td>{r.fajr}</td><td>{r.zuhr}</td><td>{r.asr}</td><td>{r.maghrib}</td><td>{r.isha}</td>
                    <td><span className={r.status === "approved" ? "pill pill-ok" : r.status === "rejected" ? "pill pill-danger" : "pill pill-warn"}>{r.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subTab === "ramadan" && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>{t.hijriYear}</th><th>{t.version}</th><th>{t.days}</th><th>{t.colStatus}</th><th>{t.colTime}</th></tr></thead>
              <tbody>
                {(report.ramadanHistoryList || []).map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.yearHijri} AH / {c.yearGregorian}</strong></td><td>v{c.version}</td><td>{c.days}</td>
                    <td><span className={c.status === "approved" ? "pill pill-ok" : "pill pill-warn"}>{c.status}</span></td>
                    <td>{c.updatedAt ? new Date(c.updatedAt).toLocaleString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subTab === "activity" && canViewActivity && (
          <ActivityHistoryModule areaId={areaId} t={t} embedded />
        )}
      </div>
    </>
  );
}

export function ActivityHistoryModule({
  areaId,
  t,
  embedded = false,
}: {
  areaId: string;
  t: Strings;
  embedded?: boolean;
}) {
  const [logs, setLogs] = useState<AreaActivityLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!functions) return;
    const fn = httpsCallable<{ areaId: string }, { logs: AreaActivityLog[] }>(functions, "getAreaActivityHistory");
    fn({ areaId })
      .then((res) => setLogs(res.data.logs))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Unable to load activity history."))
      .finally(() => setLoading(false));
  }, [areaId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter(
      (l) => !q || l.action.toLowerCase().includes(q) || (l.summary || "").toLowerCase().includes(q)
    );
  }, [logs, search]);

  if (loading) return <div className={embedded ? "" : "card"}><div className="empty-state">{t.loading}</div></div>;
  if (error) return <div className="alert alert-error">{error}</div>;

  const content = (
    <>
      {!embedded && (
        <h3>
          <History size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
          {t.activityTitle}
        </h3>
      )}
      <div className="toolbar">
        <input className="search-input" placeholder={t.searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {filtered.length === 0 ? (
        <div className="empty-state">{t.noActivity}</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t.colAction}</th>
                <th>{t.colRole}</th>
                <th>{t.colSummary}</th>
                <th>{t.colChanges}</th>
                <th>{t.colTime}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td><span className="pill pill-warn">{l.action}</span></td>
                  <td>{l.actorRole}</td>
                  <td>{l.summary || "—"}</td>
                  <td style={{ fontSize: "0.75rem", color: "var(--muted)", maxWidth: 260, wordBreak: "break-word" }}>
                    {l.previousValues || l.newValues ? (
                      <>
                        {l.previousValues ? <div><strong>Prev:</strong> {JSON.stringify(l.previousValues)}</div> : null}
                        {l.newValues ? <div><strong>New:</strong> {JSON.stringify(l.newValues)}</div> : null}
                      </>
                    ) : "—"}
                  </td>
                  <td style={{ whiteSpace: "nowrap", fontSize: "0.78rem", color: "var(--muted)" }}>
                    {l.createdAt ? new Date(l.createdAt).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );

  return embedded ? content : <div className="card">{content}</div>;
}
