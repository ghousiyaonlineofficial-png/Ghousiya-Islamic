import { FormEvent, useEffect, useMemo, useState } from "react";
import { addDoc, collection, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { BarChart3, Edit3, ExternalLink, History, Image as ImageIcon, Megaphone, Save, Share2 } from "lucide-react";
import { auth, db, functions, isFunctionUnavailableError } from "./firebase";
import type { Strings } from "./i18n";
import type { AreaActivityLog, AreaAdminProfile, AreaItem, AreaReportData, BrandingSettings, Masjid } from "./types";
import { FreeOsmMap } from "./components/FreeOsmMap";
import { MasjidPosterModal, type PosterMode } from "./components/MasjidPosterModal";
import { isPointInsideArea, isPredefinedTown } from "./utils/geoValidation";
import { uploadImage } from "./utils/imageUpload";

function tsToIso(val: unknown): string | null {
  if (val && typeof val === "object" && "toDate" in val && typeof (val as { toDate: () => Date }).toDate === "function") {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof val === "string" ? val : null;
}

export function MasjidDetailsModule({
  masjids,
  areaName,
  assignedArea,
  branding,
  profile,
  canEditDetails = true,
  canSharePoster = false,
  onNotify,
  t,
}: {
  masjids: Masjid[];
  areaName: string;
  assignedArea?: AreaItem | null;
  branding?: BrandingSettings;
  profile?: AreaAdminProfile | null;
  canEditDetails?: boolean;
  canSharePoster?: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
  t: Strings;
}) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Masjid | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [posterState, setPosterState] = useState<{ masjid: Masjid | null; mode: PosterMode } | null>(null);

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
    setPhotoUrl(m.photoUrl || null);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    try {
      const uploadedUrl = await uploadImage(file);
      setPhotoUrl(uploadedUrl);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to upload image", true);
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const nextLat = Number(lat);
    const nextLng = Number(lng);
    if (
      !Number.isFinite(nextLat) ||
      !Number.isFinite(nextLng) ||
      nextLat < -90 ||
      nextLat > 90 ||
      nextLng < -180 ||
      nextLng > 180 ||
      (nextLat === 0 && nextLng === 0)
    ) {
      onNotify("Please enter valid non-zero latitude/longitude coordinates.", true);
      return;
    }
    if (!isPointInsideArea(nextLat, nextLng, assignedArea)) {
      onNotify(
        `Masjid pin must stay inside your assigned area boundary (${assignedArea?.nameEn || editing.areaName}).`,
        true
      );
      return;
    }
    setBusy(true);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "updateMasjidDetails");
          await fn({
            masjidId: editing.id,
            name: name.trim(),
            address: address.trim(),
            latitude: nextLat,
            longitude: nextLng,
            photoUrl: photoUrl || null,
          });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled) {
        const currentDb = db;
        if (!currentDb) throw new Error("Firestore client unavailable.");
        const actorUid = auth?.currentUser?.uid || "area_admin";
        await updateDoc(doc(currentDb, "masjids", editing.id), {
          name: name.trim(),
          address: address.trim(),
          latitude: Number(lat),
          longitude: Number(lng),
          photoUrl: photoUrl || null,
          approvedBy: actorUid,
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(currentDb, "audit_logs"), {
          actorUid,
          actorRole: "area_admin",
          actorEmail: auth?.currentUser?.email || null,
          action: "AREA_UPDATE_MASJID_DETAILS",
          targetCollection: "masjids",
          targetId: editing.id,
          areaId: editing.areaId,
          summary: `Updated details for ${name.trim()}`,
          previousValues: { name: editing.name, address: editing.address },
          newValues: { name: name.trim(), address: address.trim(), photoUrl: photoUrl || null },
          createdAt: serverTimestamp(),
        });
      }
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
      {editing && canEditDetails && (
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

              <div className="field" style={{ gridColumn: "span 2" }}>
                <label>Masjid Photo (Optional)</label>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    disabled={photoUploading}
                    style={{ fontSize: 13 }}
                  />
                  {photoUploading && <span style={{ fontSize: 12, color: "var(--muted)" }}>Compressing...</span>}
                  {photoUrl && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setPhotoUrl(null)}
                      style={{ color: "#ef4444" }}
                    >
                      Remove Photo
                    </button>
                  )}
                </div>
                {photoUrl && (
                  <div style={{ marginTop: 8, width: 140, height: 90, borderRadius: 8, overflow: "hidden", border: "1px solid var(--border)" }}>
                    <img src={photoUrl} alt="Masjid preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </div>
                )}
              </div>

              <div className="field" style={{ gridColumn: "span 2" }}>
                <label>Update Location on Free OpenStreetMap</label>
                {(() => {
                  const pLat = Number(lat);
                  const pLng = Number(lng);
                  const validPin = Number.isFinite(pLat) && Number.isFinite(pLng) && (pLat !== 0 || pLng !== 0);
                  return (
                    <FreeOsmMap
                      mode="pick"
                      pickedLat={validPin ? pLat : (assignedArea?.latitude ?? 24.8607)}
                      pickedLng={validPin ? pLng : (assignedArea?.longitude ?? 67.0011)}
                      height="220px"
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
                  onLocationPicked={(newLat, newLng) => {
                    setLat(String(newLat));
                    setLng(String(newLng));
                  }}
                />
                  );
                })()}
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
              markers={filtered.map((m) => ({
                id: m.id,
                lat: m.latitude,
                lng: m.longitude,
                title: m.name,
                subtitle: m.address,
                photoUrl: m.photoUrl,
                badge: "Approved",
              }))}
              onMarkerClick={(id) => {
                const found = filtered.find((m) => m.id === id);
                if (found && canEditDetails) openEdit(found);
              }}
            />
          </div>
        )}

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
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {m.photoUrl ? (
                          <img
                            src={m.photoUrl}
                            alt={m.name}
                            style={{ width: 44, height: 44, borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 8,
                              background: "var(--border)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "var(--muted)",
                              flexShrink: 0,
                            }}
                          >
                            <ImageIcon size={18} />
                          </div>
                        )}
                        <div>
                          <strong>{m.name}</strong>
                        </div>
                      </div>
                    </td>
                    <td>{m.address}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {Number.isFinite(m.latitude) && Number.isFinite(m.longitude) && (m.latitude !== 0 || m.longitude !== 0) ? (
                        <a
                          className="map-link"
                          href={`https://www.openstreetmap.org/?mlat=${m.latitude}&mlon=${m.longitude}#map=16/${m.latitude}/${m.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink size={13} /> {t.viewOnMap}
                        </a>
                      ) : (
                        <span style={{ color: "var(--muted)", fontSize: "0.8rem" }}>No coordinates</span>
                      )}
                    </td>
                    <td>
                      <div className="actions-row">
                        {canSharePoster && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => setPosterState({ masjid: m, mode: "timings" })}
                            >
                              <Share2 size={14} /> Poster
                            </button>
                            <button
                              type="button"
                              className="btn btn-gold btn-sm"
                              onClick={() => setPosterState({ masjid: m, mode: "announcement" })}
                            >
                              <Megaphone size={14} /> Aelan
                            </button>
                          </>
                        )}
                        {canEditDetails && (
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => openEdit(m)}>
                            <Edit3 size={14} /> {t.edit}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {posterState && canSharePoster && (
        <MasjidPosterModal
          masjid={posterState.masjid}
          masjids={masjids}
          branding={branding}
          profile={profile}
          initialMode={posterState.mode}
          onClose={() => setPosterState(null)}
          onNotify={onNotify}
        />
      )}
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

  const isLockedTown = isPredefinedTown(area.id);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (isLockedTown) {
      onNotify("Predefined Karachi Town details and coordinates are locked by system policy.", true);
      return;
    }
    const nextLat = Number(lat);
    const nextLng = Number(lng);
    if (
      !Number.isFinite(nextLat) ||
      !Number.isFinite(nextLng) ||
      nextLat < -90 ||
      nextLat > 90 ||
      nextLng < -180 ||
      nextLng > 180 ||
      (nextLat === 0 && nextLng === 0) ||
      !isPointInsideArea(nextLat, nextLng, area)
    ) {
      onNotify(`Pin location must be valid non-zero coordinates inside the assigned boundary (${area.nameEn}).`, true);
      return;
    }
    setBusy(true);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "updateAssignedAreaInfo");
          await fn({
            areaId: area.id,
            nameEn: nameEn.trim(),
            nameUr: nameUr.trim(),
            latitude: Number(lat),
            longitude: Number(lng),
          });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled) {
        const currentDb = db;
        if (!currentDb) throw new Error("Firestore client unavailable.");
        const actorUid = auth?.currentUser?.uid || "area_admin";
        await updateDoc(doc(currentDb, "areas", area.id), {
          nameEn: nameEn.trim(),
          nameUr: nameUr.trim(),
          latitude: Number(lat),
          longitude: Number(lng),
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(currentDb, "audit_logs"), {
          actorUid,
          actorRole: "area_admin",
          actorEmail: auth?.currentUser?.email || null,
          action: "AREA_UPDATE_INFO",
          targetCollection: "areas",
          targetId: area.id,
          areaId: area.id,
          summary: `Updated area info for ${nameEn.trim()}`,
          previousValues: { nameEn: area.nameEn, nameUr: area.nameUr },
          newValues: { nameEn: nameEn.trim(), nameUr: nameUr.trim() },
          createdAt: serverTimestamp(),
        });
      }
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
              <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} disabled={isLockedTown} required />
            </div>
            <div className="field">
              <label>{t.areaNameUr}</label>
              <input value={nameUr} onChange={(e) => setNameUr(e.target.value)} disabled={isLockedTown} dir="rtl" required />
            </div>
            <div className="field">
              <label>{t.latitude}</label>
              <input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} disabled={isLockedTown} required />
            </div>
            <div className="field">
              <label>{t.longitude}</label>
              <input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} disabled={isLockedTown} required />
            </div>
            <div className="field" style={{ gridColumn: "span 2" }}>
              <label>
                {t.assignedArea} Map Highlight (Read-only boundary set by Super Admin)
                {isLockedTown ? " — Locked Karachi Town (View Only)" : ""}
              </label>
              {(() => {
                const pLat = Number(lat);
                const pLng = Number(lng);
                const validPin = Number.isFinite(pLat) && Number.isFinite(pLng) && (pLat !== 0 || pLng !== 0);
                return (
                  <FreeOsmMap
                    mode={isLockedTown ? "overview" : "pick"}
                    pickedLat={validPin ? pLat : area.latitude}
                    pickedLng={validPin ? pLng : area.longitude}
                    height="260px"
                    onNotify={onNotify}
                areaBoundaries={[
                  {
                    id: area.id,
                    label: `${area.nameEn} (${area.nameUr})`,
                    subtitle: `${area.city}, ${area.country}`,
                    lat: area.latitude,
                    lng: area.longitude,
                    bounds: area.bounds || null,
                    boundaryGeoJson: area.boundaryGeoJson || null,
                    active: area.active,
                    selected: true,
                  },
                ]}
                onLocationPicked={(newLat, newLng) => {
                  if (isLockedTown) return;
                  setLat(String(newLat));
                  setLng(String(newLng));
                }}
              />
                );
              })()}
            </div>
          </div>
          {!isLockedTown && (
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Save size={15} /> {t.saveAreaInfo}
            </button>
          )}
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
    let cancelled = false;
    setError(null);
    const load = async () => {
      if (functions) {
        try {
          const fn = httpsCallable<{ areaId: string }, AreaReportData>(functions, "getAreaReports");
          const res = await fn({ areaId });
          if (!cancelled) setReport(res.data);
          return;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) {
            if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load reports.");
            return;
          }
        }
      }
      const currentDb = db;
      if (!currentDb) {
        if (!cancelled) setError("Firestore client unavailable.");
        return;
      }
      try {
        const [masjidsSnap, subsSnap, timingsSnap, ramadanSnap, versionsSnap] = await Promise.all([
          getDocs(query(collection(currentDb, "masjids"), where("areaId", "==", areaId), where("status", "==", "approved"))),
          getDocs(query(collection(currentDb, "masjid_submissions"), where("areaId", "==", areaId))),
          getDocs(query(collection(currentDb, "timing_requests"), where("areaId", "==", areaId))),
          getDocs(query(collection(currentDb, "ramadan_calendars"), where("areaId", "==", areaId))),
          getDocs(query(collection(currentDb, "ramadan_calendar_versions"), where("areaId", "==", areaId))),
        ]);

        const approvedMasjidsList = masjidsSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ""),
            address: String(data.address || ""),
            fajr: String(data.fajr || ""),
            zuhr: String(data.zuhr || ""),
            asr: String(data.asr || ""),
            maghrib: String(data.maghrib || ""),
            isha: String(data.isha || ""),
            jummah: (data.jummah as string | null) ?? null,
            updatedAt: tsToIso(data.updatedAt),
          };
        });

        const subsAll = subsSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ""),
            address: String(data.address || ""),
            status: String(data.status || "pending"),
            reviewNote: typeof data.reviewNote === "string" ? data.reviewNote : undefined,
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });

        const timingHistoryList = timingsSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            masjidName: String(data.masjidName || ""),
            fajr: String(data.fajr || ""),
            zuhr: String(data.zuhr || ""),
            asr: String(data.asr || ""),
            maghrib: String(data.maghrib || ""),
            isha: String(data.isha || ""),
            jummah: (data.jummah as string | null) ?? null,
            status: String(data.status || "pending"),
            reviewNote: typeof data.reviewNote === "string" ? data.reviewNote : undefined,
            updatedAt: tsToIso(data.updatedAt),
          };
        });

        const currentRamadan = ramadanSnap.docs.map((d) => {
          const data = d.data();
          const entries = Array.isArray(data.entries) ? data.entries : [];
          return {
            id: d.id,
            yearHijri: Number(data.yearHijri || 0),
            yearGregorian: Number(data.yearGregorian || 0),
            version: Number(data.version || 1),
            status: String(data.status || "pending"),
            days: entries.length,
            updatedAt: tsToIso(data.updatedAt),
            isCurrent: true,
          };
        });

        const versionRamadan = versionsSnap.docs.map((d) => {
          const data = d.data();
          const entries = Array.isArray(data.entries) ? data.entries : [];
          return {
            id: d.id,
            yearHijri: Number(data.yearHijri || 0),
            yearGregorian: Number(data.yearGregorian || 0),
            version: Number(data.version || 1),
            status: String(data.status || "pending"),
            days: entries.length,
            updatedAt: tsToIso(data.archivedAt),
            isCurrent: false,
          };
        });

        if (!cancelled) {
          setReport({
            areaId,
            approvedMasjids: approvedMasjidsList.length,
            pendingMasjidSubmissions: subsAll.filter((s) => s.status === "pending").length,
            approvedMasjidSubmissions: subsAll.filter((s) => s.status === "approved").length,
            rejectedMasjidSubmissions: subsAll.filter((s) => s.status === "rejected").length,
            pendingTimingRequests: timingHistoryList.filter((r) => r.status === "pending").length,
            approvedTimingRequests: timingHistoryList.filter((r) => r.status === "approved").length,
            ramadanCalendars: currentRamadan.filter((c) => c.status === "approved").length,
            pendingRamadanCalendars: currentRamadan.filter((c) => c.status === "pending").length,
            approvedMasjidsList,
            rejectedSubmissionsList: subsAll.filter((s) => s.status === "rejected"),
            pendingSubmissionsList: subsAll.filter((s) => s.status === "pending"),
            timingHistoryList,
            ramadanHistoryList: [...currentRamadan, ...versionRamadan],
          });
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load reports.");
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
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
    let cancelled = false;
    setLoading(true);
    setError(null);
    const load = async () => {
      if (functions) {
        try {
          const fn = httpsCallable<{ areaId: string }, { logs: AreaActivityLog[] }>(functions, "getAreaActivityHistory");
          const res = await fn({ areaId });
          if (!cancelled) {
            setLogs(res.data.logs);
            setLoading(false);
          }
          return;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) {
            if (!cancelled) {
              setError(err instanceof Error ? err.message : "Unable to load activity history.");
              setLoading(false);
            }
            return;
          }
        }
      }
      const currentDb = db;
      if (!currentDb) {
        if (!cancelled) {
          setError("Firestore client unavailable.");
          setLoading(false);
        }
        return;
      }
      try {
        const snap = await getDocs(
          query(collection(currentDb, "audit_logs"), where("areaId", "==", areaId))
        );
        if (!cancelled) {
          const rows: AreaActivityLog[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                action: String(data.action || ""),
                actorRole: String(data.actorRole || ""),
                targetCollection: String(data.targetCollection || ""),
                targetId: String(data.targetId || ""),
                summary: String(data.summary || ""),
                previousValues: (data.previousValues as Record<string, unknown> | null) ?? null,
                newValues: (data.newValues as Record<string, unknown> | null) ?? null,
                createdAt: tsToIso(data.createdAt),
              };
            })
            .sort((a, b) => (b.createdAt ? Date.parse(b.createdAt) : 0) - (a.createdAt ? Date.parse(a.createdAt) : 0))
            .slice(0, 100);
          setLogs(rows);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load activity history.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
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
