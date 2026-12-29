import { useMemo, useState } from "react";
import { AlertTriangle, Check, ExternalLink, History, ShieldCheck, X } from "lucide-react";
import type { Strings } from "../i18n";
import type { AreaActivityLog, AreaAdminProfile, AreaItem, Masjid, MasjidSubmission, RamadanCalendar, TimingRequest } from "../types";
import { FreeOsmMap } from "./FreeOsmMap";

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatTs(ts: { toDate?: () => Date } | null | undefined): string {
  if (!ts || typeof ts.toDate !== "function") return "—";
  return ts.toDate().toLocaleString();
}

export function DashboardOverview({
  profile,
  assignedArea,
  masjids,
  submissions,
  timingRequests,
  ramadanCalendars,
  recentLogs,
  onNotify,
  t,
}: {
  profile: AreaAdminProfile;
  assignedArea?: AreaItem | null;
  masjids: Masjid[];
  submissions: MasjidSubmission[];
  timingRequests: TimingRequest[];
  ramadanCalendars: RamadanCalendar[];
  recentLogs: AreaActivityLog[];
  onNotify?: (msg: string, isError?: boolean) => void;
  t: Strings;
}) {
  const pendingSubs = submissions.filter((s) => s.status === "pending").length;
  const pendingTimings = timingRequests.filter((r) => r.status === "pending").length;
  const publishedRamadan = ramadanCalendars.filter((c) => c.status === "approved").length;
  const pendingRamadan = ramadanCalendars.filter((c) => c.status === "pending").length;
  const totalInArea = masjids.length + pendingSubs;

  const stats = [
    { label: t.totalMasjids, value: profile.canApproveNewMasjids || profile.canApproveMasjidDetails ? totalInArea : "—", cls: "" },
    { label: t.approvedMasjids, value: profile.canApproveNewMasjids || profile.canApproveMasjidDetails ? masjids.length : "—", cls: "" },
    { label: t.pendingMasjidSubs, value: profile.canApproveNewMasjids ? pendingSubs : "—", cls: pendingSubs > 0 ? "warn" : "" },
    { label: t.pendingTimingUpdates, value: profile.canApprovePrayerTimings ? pendingTimings : "—", cls: pendingTimings > 0 ? "warn" : "" },
    { label: t.publishedRamadan, value: profile.canManageRamadan ? publishedRamadan : "—", cls: "gold" },
    { label: t.pendingRamadan, value: profile.canManageRamadan ? pendingRamadan : "—", cls: pendingRamadan > 0 ? "warn" : "gold" },
  ];

  return (
    <>
      <div className="alert alert-info" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <ShieldCheck size={18} style={{ flexShrink: 0 }} />
        <div>
          <strong>
            {t.assignedArea}: {profile.areaName} ({profile.city}, {profile.country})
          </strong>
          <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: 2 }}>{t.securityNote}</div>
        </div>
      </div>

      <div className="kpi-grid">
        {stats.map((s) => (
          <div key={s.label} className={`kpi-card ${s.cls}`}>
            <div className="kpi-label">{s.label}</div>
            <div className="kpi-val">{s.value}</div>
          </div>
        ))}
      </div>

      {assignedArea && (
        <div className="card">
          <div className="card-head">
            <h3>
              {t.assignedArea}: {assignedArea.nameEn} ({assignedArea.nameUr})
            </h3>
            <span className="pill pill-ok">
              {assignedArea.boundaryGeoJson ? "Highlighted Boundary" : assignedArea.bounds ? "Area Zone" : "Assigned Area"}
            </span>
          </div>
          <FreeOsmMap
            mode="overview"
            height="280px"
            centerLat={assignedArea.latitude}
            centerLng={assignedArea.longitude}
            onNotify={onNotify}
            areaBoundaries={[
              {
                id: assignedArea.id,
                label: `${assignedArea.nameEn} (${assignedArea.nameUr})`,
                subtitle: `${assignedArea.city}, ${assignedArea.country}`,
                lat: assignedArea.latitude,
                lng: assignedArea.longitude,
                bounds: assignedArea.bounds || null,
                boundaryGeoJson: assignedArea.boundaryGeoJson || null,
                active: assignedArea.active,
                selected: true,
              },
            ]}
            markers={masjids.map((m) => ({
              id: m.id,
              lat: m.latitude,
              lng: m.longitude,
              title: m.name,
              subtitle: m.address,
              photoUrl: m.photoUrl,
              badge: "Approved",
            }))}
          />
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h3>
            <History size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
            {t.recentActivities}
          </h3>
        </div>
        {!profile.canViewActivityHistory ? (
          <div className="empty-state" style={{ padding: 20 }}>
            {t.noModulesDesc}
          </div>
        ) : recentLogs.length === 0 ? (
          <div className="empty-state" style={{ padding: 20 }}>
            {t.noRecentActivities}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.colAction}</th>
                  <th>{t.colSummary}</th>
                  <th>{t.colTime}</th>
                </tr>
              </thead>
              <tbody>
                {recentLogs.slice(0, 8).map((l) => (
                  <tr key={l.id}>
                    <td><span className="pill pill-warn">{l.action}</span></td>
                    <td>{l.summary || "—"}</td>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.8rem", color: "var(--muted)" }}>
                      {l.createdAt ? new Date(l.createdAt).toLocaleString() : "—"}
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

export function NewMasjidsModule({
  submissions,
  approvedMasjids,
  areaName,
  assignedArea,
  busyId,
  noteById,
  onNoteChange,
  onReview,
  onNotify,
  t,
}: {
  submissions: MasjidSubmission[];
  approvedMasjids: Masjid[];
  areaName: string;
  assignedArea?: AreaItem | null;
  busyId: string | null;
  noteById: Record<string, string>;
  onNoteChange: (id: string, value: string) => void;
  onReview: (id: string, decision: "approved" | "rejected") => void;
  onNotify?: (msg: string, isError?: boolean) => void;
  t: Strings;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions
      .filter((s) => (statusFilter === "all" ? true : s.status === statusFilter))
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q));
  }, [submissions, search, statusFilter]);

  const findDuplicate = (s: MasjidSubmission): Masjid | undefined => {
    const norm = s.name.trim().toLowerCase();
    return approvedMasjids.find(
      (m) =>
        m.name.trim().toLowerCase() === norm ||
        haversineMeters(m.latitude, m.longitude, s.latitude, s.longitude) < 150
    );
  };

  return (
    <div className="card">
      <h3>
        {t.masjidApprovalsTitle} — {areaName}
      </h3>
      <div className="toolbar">
        <input
          className="search-input"
          placeholder={t.searchPlaceholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="filter-pills">
          {(["all", "pending", "approved", "rejected"] as const).map((st) => (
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

      {(filtered.length > 0 || assignedArea) && (
        <div style={{ marginBottom: 16 }}>
          <FreeOsmMap
            mode="overview"
            height="260px"
            onNotify={onNotify}
            areaBoundaries={
              assignedArea
                ? [
                    {
                      id: assignedArea.id,
                      label: `${assignedArea.nameEn} (${assignedArea.nameUr})`,
                      subtitle: `${assignedArea.city}, ${assignedArea.country}`,
                      lat: assignedArea.latitude,
                      lng: assignedArea.longitude,
                      bounds: assignedArea.bounds || null,
                      boundaryGeoJson: assignedArea.boundaryGeoJson || null,
                      active: assignedArea.active,
                      selected: true,
                    },
                  ]
                : []
            }
            markers={filtered.map((s) => ({
              id: s.id,
              lat: s.latitude,
              lng: s.longitude,
              title: s.name,
              subtitle: s.address,
              photoUrl: s.photoUrl,
              badge: s.status === "pending" ? "Pending Approval" : s.status,
            }))}
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="empty-state">{t.noSubmissions}</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t.colMasjid}</th>
                <th>{t.colAddress}</th>
                <th>{t.colMap}</th>
                <th>{t.colSubmitter}</th>
                <th>{t.colStatus}</th>
                <th>{t.colReview}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const dup = s.status === "pending" ? findDuplicate(s) : undefined;
                return (
                  <tr key={s.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {s.photoUrl && (
                          <img
                            src={s.photoUrl}
                            alt={s.name}
                            style={{ width: 42, height: 42, borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
                          />
                        )}
                        <div>
                          <strong>{s.name}</strong>
                          {dup && (
                            <div>
                              <span className="dup-badge">
                                <AlertTriangle size={12} /> {t.duplicateWarning}: {dup.name}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>{s.address}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {Number.isFinite(s.latitude) && Number.isFinite(s.longitude) && (s.latitude !== 0 || s.longitude !== 0) ? (
                        <>
                          <a
                            className="map-link"
                            href={`https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=16/${s.latitude}/${s.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink size={13} /> {t.viewOnMap}
                          </a>
                          <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                            {s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: "var(--muted)", fontSize: "0.8rem" }}>No coordinates</span>
                      )}
                    </td>
                    <td style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                      <div>{s.userId ? `${s.userId.slice(0, 10)}…` : "—"}</div>
                      <div>{formatTs(s.createdAt)}</div>
                    </td>
                    <td>
                      <span
                        className={
                          s.status === "approved"
                            ? "pill pill-ok"
                            : s.status === "rejected"
                            ? "pill pill-danger"
                            : "pill pill-warn"
                        }
                      >
                        {t[s.status]}
                      </span>
                      {s.reviewNote && (
                        <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 4 }}>{s.reviewNote}</div>
                      )}
                    </td>
                    <td style={{ minWidth: 210 }}>
                      {s.status === "pending" ? (
                        <>
                          <input
                            className="inline-input"
                            placeholder={t.rejectionReasonPlaceholder}
                            value={noteById[s.id] || ""}
                            onChange={(e) => onNoteChange(s.id, e.target.value)}
                            style={{ marginBottom: 8 }}
                          />
                          <div className="actions-row">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === s.id}
                              onClick={() => onReview(s.id, "approved")}
                            >
                              <Check size={14} /> {t.approve}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busyId === s.id}
                              onClick={() => onReview(s.id, "rejected")}
                            >
                              <X size={14} /> {t.reject}
                            </button>
                          </div>
                        </>
                      ) : (
                        <span style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
                          {t.reviewed}
                          {s.updatedAt ? ` · ${formatTs(s.updatedAt)}` : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function TimingApprovalsModule({
  requests,
  masjids,
  areaName,
  busyId,
  noteById,
  onNoteChange,
  onReview,
  t,
}: {
  requests: TimingRequest[];
  masjids: Masjid[];
  areaName: string;
  busyId: string | null;
  noteById: Record<string, string>;
  onNoteChange: (id: string, value: string) => void;
  onReview: (id: string, decision: "approved" | "rejected") => void;
  t: Strings;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");

  const masjidMap = useMemo(() => {
    const map = new Map<string, Masjid>();
    masjids.forEach((m) => map.set(m.id, m));
    return map;
  }, [masjids]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests
      .filter((r) => (statusFilter === "all" ? true : r.status === statusFilter))
      .filter((r) => !q || r.masjidName.toLowerCase().includes(q));
  }, [requests, search, statusFilter]);

  const renderDiffChips = (r: TimingRequest) => {
    const oldM = masjidMap.get(r.masjidId);
    const pairs: Array<{ label: string; oldVal?: string | null; newVal?: string | null }> = [
      { label: t.fajr, oldVal: oldM?.fajr, newVal: r.fajr },
      { label: t.zuhr, oldVal: oldM?.zuhr, newVal: r.zuhr },
      { label: t.asr, oldVal: oldM?.asr, newVal: r.asr },
      { label: t.maghrib, oldVal: oldM?.maghrib, newVal: r.maghrib },
      { label: t.isha, oldVal: oldM?.isha, newVal: r.isha },
    ];
    if (r.jummah || oldM?.jummah) {
      pairs.push({ label: t.jummah, oldVal: oldM?.jummah, newVal: r.jummah });
    }
    return (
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
    );
  };

  const reviewedRecords = requests.filter((r) => r.status !== "pending");

  return (
    <>
      <div className="card">
        <h3>
          {t.timingApprovalsTitle} — {areaName}
        </h3>
        <div className="toolbar">
          <input
            className="search-input"
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="filter-pills">
            {(["all", "pending", "approved", "rejected"] as const).map((st) => (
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
          <div className="empty-state">{t.noTimings}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.colMasjid}</th>
                  <th>{t.colComparison}</th>
                  <th>{t.colSubmitter}</th>
                  <th>{t.colStatus}</th>
                  <th>{t.colReview}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.masjidName}</strong></td>
                    <td style={{ minWidth: 320 }}>{renderDiffChips(r)}</td>
                    <td style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                      <div>{r.userId ? `${r.userId.slice(0, 10)}…` : "—"}</div>
                      <div>{formatTs(r.createdAt)}</div>
                    </td>
                    <td>
                      <span
                        className={
                          r.status === "approved"
                            ? "pill pill-ok"
                            : r.status === "rejected"
                            ? "pill pill-danger"
                            : "pill pill-warn"
                        }
                      >
                        {t[r.status]}
                      </span>
                      {r.reviewNote && (
                        <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 4 }}>{r.reviewNote}</div>
                      )}
                    </td>
                    <td style={{ minWidth: 210 }}>
                      {r.status === "pending" ? (
                        <>
                          <input
                            className="inline-input"
                            placeholder={t.rejectionReasonPlaceholder}
                            value={noteById[r.id] || ""}
                            onChange={(e) => onNoteChange(r.id, e.target.value)}
                            style={{ marginBottom: 8 }}
                          />
                          <div className="actions-row">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === r.id}
                              onClick={() => onReview(r.id, "approved")}
                            >
                              <Check size={14} /> {t.approve}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={busyId === r.id}
                              onClick={() => onReview(r.id, "rejected")}
                            >
                              <X size={14} /> {t.reject}
                            </button>
                          </div>
                        </>
                      ) : (
                        <span style={{ color: "var(--muted)", fontSize: "0.8rem" }}>
                          {t.reviewed}
                          {r.updatedAt ? ` · ${formatTs(r.updatedAt)}` : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {reviewedRecords.length > 0 && (
        <div className="card">
          <h3>{t.previousRecords}</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.colMasjid}</th>
                  <th>{t.fajr}</th>
                  <th>{t.zuhr}</th>
                  <th>{t.asr}</th>
                  <th>{t.maghrib}</th>
                  <th>{t.isha}</th>
                  <th>{t.colStatus}</th>
                  <th>{t.colTime}</th>
                </tr>
              </thead>
              <tbody>
                {reviewedRecords.slice(0, 20).map((r) => (
                  <tr key={`hist-${r.id}`}>
                    <td><strong>{r.masjidName}</strong></td>
                    <td>{r.fajr}</td>
                    <td>{r.zuhr}</td>
                    <td>{r.asr}</td>
                    <td>{r.maghrib}</td>
                    <td>{r.isha}</td>
                    <td>
                      <span className={r.status === "approved" ? "pill pill-ok" : "pill pill-danger"}>
                        {t[r.status]}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.78rem", color: "var(--muted)", whiteSpace: "nowrap" }}>
                      {formatTs(r.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
