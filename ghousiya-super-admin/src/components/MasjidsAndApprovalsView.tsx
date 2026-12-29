import { FormEvent, useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Check, Edit3, Image as ImageIcon, Megaphone, Plus, Save, Share2, Trash2, X } from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type { AreaItem, BrandingSettings, DefaultPrayerSchedule, Masjid, MasjidSubmission, TimingRequest } from "../types";
import { FreeOsmMap } from "./FreeOsmMap";
import { MasjidPosterModal, type PosterMode } from "./MasjidPosterModal";
import { uploadImage } from "../utils/imageUpload";

const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

interface MasjidsProps {
  masjids: Masjid[];
  areas: AreaItem[];
  branding?: BrandingSettings;
  defaultSchedule?: DefaultPrayerSchedule | null;
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function MasjidsView({ masjids, areas, branding, defaultSchedule, actorUid, actorEmail, onNotify }: MasjidsProps) {
  const [name, setName] = useState("");
  const [areaId, setAreaId] = useState("");
  const [areaName, setAreaName] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("24.8607");
  const [lng, setLng] = useState("67.0011");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [fajr, setFajr] = useState(defaultSchedule?.fajr || "05:15");
  const [zuhr, setZuhr] = useState(defaultSchedule?.zuhr || "13:15");
  const [asr, setAsr] = useState(defaultSchedule?.asr || "16:45");
  const [maghrib, setMaghrib] = useState(defaultSchedule?.maghrib || "18:05");
  const [isha, setIsha] = useState(defaultSchedule?.isha || "19:45");
  const [jummah, setJummah] = useState(defaultSchedule?.jummah || "13:30");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("all");
  const [posterState, setPosterState] = useState<{ masjid: Masjid | null; mode: PosterMode } | null>(null);
  const [timingsDirty, setTimingsDirty] = useState(false);

  useEffect(() => {
    if (!editingId && !timingsDirty && defaultSchedule) {
      setFajr(defaultSchedule.fajr || "05:15");
      setZuhr(defaultSchedule.zuhr || "13:15");
      setAsr(defaultSchedule.asr || "16:45");
      setMaghrib(defaultSchedule.maghrib || "18:05");
      setIsha(defaultSchedule.isha || "19:45");
      setJummah(defaultSchedule.jummah || "13:30");
    }
  }, [defaultSchedule, editingId, timingsDirty]);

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
    setFajr(defaultSchedule?.fajr || "05:15");
    setZuhr(defaultSchedule?.zuhr || "13:15");
    setAsr(defaultSchedule?.asr || "16:45");
    setMaghrib(defaultSchedule?.maghrib || "18:05");
    setIsha(defaultSchedule?.isha || "19:45");
    setJummah(defaultSchedule?.jummah || "13:30");
    setPhotoUrl(null);
    setTimingsDirty(false);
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
    if (!db) return;
    if (name.trim().length < 2 || address.trim().length < 4) {
      onNotify("Masjid name (min 2 chars) and full address (min 4 chars) are required.", true);
      return;
    }
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180 ||
      (parsedLat === 0 && parsedLng === 0)
    ) {
      onNotify("Please enter or pick valid non-zero latitude/longitude coordinates on the map.", true);
      return;
    }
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
        latitude: parsedLat,
        longitude: parsedLng,
        fajr,
        zuhr,
        asr,
        maghrib,
        isha,
        jummah: jummah.trim() ? jummah.trim() : null,
        photoUrl: photoUrl || null,
        status: "approved",
        approvedBy: actorUid,
        updatedAt: serverTimestamp(),
      };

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
    setPhotoUrl(m.photoUrl || null);
    setFajr(m.fajr);
    setZuhr(m.zuhr);
    setAsr(m.asr);
    setMaghrib(m.maghrib);
    setIsha(m.isha);
    setJummah(m.jummah || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const removeMasjid = async (m: Masjid) => {
    if (!db || !window.confirm(`Delete approved masjid "${m.name}" and its pending timing requests?`)) return;
    const firestore = db;
    setBusy(true);
    try {
      const reqSnap = await getDocs(query(collection(firestore, "timing_requests"), where("masjidId", "==", m.id)));
      const batch = writeBatch(firestore);
      reqSnap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(firestore, "masjids", m.id));
      await batch.commit();
      await addDoc(collection(firestore, "audit_logs"), {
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
      if (editingId === m.id) resetForm();
      onNotify("Masjid and linked timing requests removed.");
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
                  if (found) {
                    setAreaName(found.nameEn);
                    if (!editingId && Number.isFinite(found.latitude) && Number.isFinite(found.longitude) && (found.latitude !== 0 || found.longitude !== 0)) {
                      setLat(String(found.latitude));
                      setLng(String(found.longitude));
                    }
                  }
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
              <label>Pin Location on Free OpenStreetMap</label>
              {(() => {
                const pickedArea = areas.find((a) => a.id === areaId);
                const parsedLatNum = Number(lat);
                const parsedLngNum = Number(lng);
                const validLat = Number.isFinite(parsedLatNum) && (parsedLatNum !== 0 || parsedLngNum !== 0)
                  ? parsedLatNum
                  : (pickedArea?.latitude || 24.8607);
                const validLng = Number.isFinite(parsedLngNum) && (parsedLatNum !== 0 || parsedLngNum !== 0)
                  ? parsedLngNum
                  : (pickedArea?.longitude || 67.0011);
                return (
                  <FreeOsmMap
                    mode="pick"
                    pickedLat={validLat}
                    pickedLng={validLng}
                    height="240px"
                    onNotify={onNotify}
                    areaBoundaries={
                      pickedArea
                        ? [
                            {
                              id: pickedArea.id,
                              label: `${pickedArea.nameEn} (${pickedArea.nameUr})`,
                              subtitle: `${pickedArea.city}, ${pickedArea.country}`,
                              lat: pickedArea.latitude,
                              lng: pickedArea.longitude,
                              bounds: pickedArea.bounds || null,
                              boundaryGeoJson: pickedArea.boundaryGeoJson || null,
                              active: pickedArea.active,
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

            <div className="field"><label>Fajr (HH:mm)</label><input value={fajr} onChange={(e) => { setTimingsDirty(true); setFajr(e.target.value); }} required /></div>
            <div className="field"><label>Zuhr (HH:mm)</label><input value={zuhr} onChange={(e) => { setTimingsDirty(true); setZuhr(e.target.value); }} required /></div>
            <div className="field"><label>Asr (HH:mm)</label><input value={asr} onChange={(e) => { setTimingsDirty(true); setAsr(e.target.value); }} required /></div>
            <div className="field"><label>Maghrib (HH:mm)</label><input value={maghrib} onChange={(e) => { setTimingsDirty(true); setMaghrib(e.target.value); }} required /></div>
            <div className="field"><label>Isha (HH:mm)</label><input value={isha} onChange={(e) => { setTimingsDirty(true); setIsha(e.target.value); }} required /></div>
            <div className="field"><label>Jummah (optional)</label><input value={jummah} onChange={(e) => { setTimingsDirty(true); setJummah(e.target.value); }} /></div>
          </div>
          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {editingId ? <Save size={16} /> : <Plus size={16} />} {editingId ? "Update Masjid" : "Publish Masjid"}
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

        {(filteredMasjids.length > 0 || areaFilter !== "all") && (() => {
          const filteredAreaObj = areaFilter !== "all" ? areas.find((a) => a.id === areaFilter) : undefined;
          return (
            <div style={{ marginBottom: 16 }}>
              <FreeOsmMap
                mode="overview"
                height="260px"
                onNotify={onNotify}
                centerLat={filteredAreaObj?.latitude || undefined}
                centerLng={filteredAreaObj?.longitude || undefined}
                areaBoundaries={
                  filteredAreaObj
                    ? [
                        {
                          id: filteredAreaObj.id,
                          label: `${filteredAreaObj.nameEn} (${filteredAreaObj.nameUr})`,
                          subtitle: `${filteredAreaObj.city}, ${filteredAreaObj.country}`,
                          lat: filteredAreaObj.latitude,
                          lng: filteredAreaObj.longitude,
                          bounds: filteredAreaObj.bounds || null,
                          boundaryGeoJson: filteredAreaObj.boundaryGeoJson || null,
                          active: filteredAreaObj.active,
                          selected: true,
                        },
                      ]
                    : []
                }
                fitBoundariesKey={areaFilter}
                markers={filteredMasjids.map((m) => ({
                  id: m.id,
                  lat: m.latitude,
                  lng: m.longitude,
                  title: m.name,
                  subtitle: `${m.areaName} • ${m.address}`,
                  photoUrl: m.photoUrl,
                  badge: "Approved",
                }))}
                onMarkerClick={(id) => {
                  const found = filteredMasjids.find((m) => m.id === id);
                  if (found) startEdit(found);
                }}
              />
            </div>
          );
        })()}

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
                          <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>{m.address}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>{m.areaName}</div>
                      {Number.isFinite(m.latitude) && Number.isFinite(m.longitude) && (m.latitude !== 0 || m.longitude !== 0) ? (
                        <a
                          className="map-link"
                          href={`https://www.openstreetmap.org/?mlat=${m.latitude}&mlon=${m.longitude}#map=16/${m.latitude}/${m.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open Map ({m.latitude.toFixed(4)}, {m.longitude.toFixed(4)})
                        </a>
                      ) : (
                        <span style={{ color: "var(--muted)", fontSize: "0.78rem" }}>No coordinates</span>
                      )}
                    </td>
                    <td>
                      {m.fajr} · {m.zuhr} · {m.asr} · {m.maghrib} · {m.isha} {m.jummah ? `· J:${m.jummah}` : ""}
                    </td>
                    <td>
                      <div className="actions-row">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => setPosterState({ masjid: m, mode: "timings" })}
                        >
                          <Share2 size={13} /> Poster
                        </button>
                        <button
                          type="button"
                          className="btn btn-gold btn-sm"
                          onClick={() => setPosterState({ masjid: m, mode: "announcement" })}
                          title="Create Masjid Announcement with Poster"
                        >
                          <Megaphone size={13} /> Aelan
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(m)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => removeMasjid(m)}>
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

      {posterState && (
        <MasjidPosterModal
          masjid={posterState.masjid}
          masjids={masjids}
          areas={areas}
          branding={branding}
          initialMode={posterState.mode}
          actorUid={actorUid}
          actorEmail={actorEmail}
          onClose={() => setPosterState(null)}
          onNotify={onNotify}
        />
      )}
    </>
  );
}

interface ApprovalsProps {
  submissions: MasjidSubmission[];
  timingRequests: TimingRequest[];
  masjids: Masjid[];
  areas: AreaItem[];
  defaultSchedule?: DefaultPrayerSchedule | null;
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function ApprovalsView({ submissions, timingRequests, masjids, areas, defaultSchedule, actorUid, actorEmail, onNotify }: ApprovalsProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");

  // Edit Masjid Submission state
  const [editingSub, setEditingSub] = useState<MasjidSubmission | null>(null);
  const [subName, setSubName] = useState("");
  const [subAreaId, setSubAreaId] = useState("");
  const [subAreaName, setSubAreaName] = useState("");
  const [subAddress, setSubAddress] = useState("");
  const [subLat, setSubLat] = useState("");
  const [subLng, setSubLng] = useState("");
  const [subFajr, setSubFajr] = useState("");
  const [subZuhr, setSubZuhr] = useState("");
  const [subAsr, setSubAsr] = useState("");
  const [subMaghrib, setSubMaghrib] = useState("");
  const [subIsha, setSubIsha] = useState("");
  const [subJummah, setSubJummah] = useState("");
  const [subStatus, setSubStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [subReviewNote, setSubReviewNote] = useState("");

  // Edit Timing Request state
  const [editingReq, setEditingReq] = useState<TimingRequest | null>(null);
  const [reqMasjidName, setReqMasjidName] = useState("");
  const [reqFajr, setReqFajr] = useState("");
  const [reqZuhr, setReqZuhr] = useState("");
  const [reqAsr, setReqAsr] = useState("");
  const [reqMaghrib, setReqMaghrib] = useState("");
  const [reqIsha, setReqIsha] = useState("");
  const [reqJummah, setReqJummah] = useState("");
  const [reqStatus, setReqStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [reqReviewNote, setReqReviewNote] = useState("");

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

  const startEditSub = (s: MasjidSubmission) => {
    setEditingReq(null);
    setEditingSub(s);
    setSubName(s.name);
    setSubAreaId(s.areaId);
    setSubAreaName(s.areaName);
    setSubAddress(s.address);
    setSubLat(String(s.latitude));
    setSubLng(String(s.longitude));
    setSubFajr(s.fajr || "");
    setSubZuhr(s.zuhr || "");
    setSubAsr(s.asr || "");
    setSubMaghrib(s.maghrib || "");
    setSubIsha(s.isha || "");
    setSubJummah(s.jummah || "");
    setSubStatus(s.status);
    setSubReviewNote(s.reviewNote || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveEditSub = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !editingSub) return;
    const cleanName = subName.trim();
    const cleanAddr = subAddress.trim();
    const cleanAreaId = subAreaId.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
    const latitude = Number(subLat);
    const longitude = Number(subLng);
    if (cleanName.length < 2 || cleanAddr.length < 4 || !cleanAreaId || !subAreaName.trim()) {
      onNotify("Masjid name (min 2 chars), address (min 4 chars), and area are required.", true);
      return;
    }
    if (Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      onNotify("Latitude/longitude values are out of range.", true);
      return;
    }
    const optionalTimes = [subFajr, subZuhr, subAsr, subMaghrib, subIsha, subJummah];
    if (optionalTimes.some((t) => t.trim() !== "" && !TIME_REGEX.test(t.trim()))) {
      onNotify("Any entered prayer time must use 24-hour HH:mm format.", true);
      return;
    }

    setBusyId(editingSub.id);
    try {
      const batch = writeBatch(db);
      const subPatch = {
        name: cleanName.slice(0, 120),
        areaId: cleanAreaId.slice(0, 128),
        areaName: subAreaName.trim().slice(0, 120),
        address: cleanAddr.slice(0, 300),
        latitude,
        longitude,
        fajr: subFajr.trim() || null,
        zuhr: subZuhr.trim() || null,
        asr: subAsr.trim() || null,
        maghrib: subMaghrib.trim() || null,
        isha: subIsha.trim() || null,
        jummah: subJummah.trim() || null,
        status: subStatus,
        reviewNote: subReviewNote.trim() ? subReviewNote.trim().slice(0, 300) : null,
        reviewedBy: actorUid,
        updatedAt: serverTimestamp(),
      };
      batch.update(doc(db, "masjid_submissions", editingSub.id), subPatch);

      if (subStatus === "approved" && editingSub.status !== "approved") {
        const newMasjid: Record<string, unknown> = {
          name: subPatch.name,
          areaId: subPatch.areaId,
          areaName: subPatch.areaName,
          address: subPatch.address,
          latitude,
          longitude,
          fajr: cleanTime(subPatch.fajr, defaultSchedule?.fajr || "05:15"),
          zuhr: cleanTime(subPatch.zuhr, defaultSchedule?.zuhr || "13:15"),
          asr: cleanTime(subPatch.asr, defaultSchedule?.asr || "16:45"),
          maghrib: cleanTime(subPatch.maghrib, defaultSchedule?.maghrib || "18:05"),
          isha: cleanTime(subPatch.isha, defaultSchedule?.isha || "19:45"),
          status: "approved",
          submittedBy: editingSub.userId,
          approvedBy: actorUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        const fallbackJummah =
          defaultSchedule?.jummah && TIME_REGEX.test(defaultSchedule.jummah.trim())
            ? defaultSchedule.jummah.trim()
            : null;
        if (subPatch.jummah && TIME_REGEX.test(subPatch.jummah)) {
          newMasjid.jummah = subPatch.jummah;
        } else if (fallbackJummah) {
          newMasjid.jummah = fallbackJummah;
        }
        if (editingSub.photoUrl) {
          newMasjid.photoUrl = editingSub.photoUrl;
        }
        batch.set(doc(collection(db, "masjids")), newMasjid);
      }

      batch.set(doc(collection(db, "audit_logs")), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "EDIT_MASJID_SUBMISSION",
        targetCollection: "masjid_submissions",
        targetId: editingSub.id,
        areaId: cleanAreaId,
        summary: `Edited masjid submission: ${cleanName} (status=${subStatus})`,
        previousValues: { name: editingSub.name, status: editingSub.status, address: editingSub.address },
        newValues: { name: cleanName, status: subStatus, address: cleanAddr },
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      onNotify(
        subStatus === "approved" && editingSub.status !== "approved"
          ? `Masjid submission "${cleanName}" updated & published to live directory.`
          : `Masjid submission "${cleanName}" updated.`
      );
      setEditingSub(null);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update submission.", true);
    } finally {
      setBusyId(null);
    }
  };

  const deleteSub = async (s: MasjidSubmission) => {
    if (!db || !window.confirm(`Delete masjid submission "${s.name}"?`)) return;
    setBusyId(s.id);
    try {
      await deleteDoc(doc(db, "masjid_submissions", s.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_MASJID_SUBMISSION",
        targetCollection: "masjid_submissions",
        targetId: s.id,
        areaId: s.areaId,
        summary: `Deleted masjid submission: ${s.name}`,
        previousValues: { name: s.name, status: s.status },
        createdAt: serverTimestamp(),
      });
      if (editingSub?.id === s.id) setEditingSub(null);
      onNotify(`Deleted submission "${s.name}".`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Delete failed.", true);
    } finally {
      setBusyId(null);
    }
  };

  const startEditReq = (r: TimingRequest) => {
    setEditingSub(null);
    setEditingReq(r);
    setReqMasjidName(r.masjidName);
    setReqFajr(r.fajr);
    setReqZuhr(r.zuhr);
    setReqAsr(r.asr);
    setReqMaghrib(r.maghrib);
    setReqIsha(r.isha);
    setReqJummah(r.jummah || "");
    setReqStatus(r.status);
    setReqReviewNote(r.reviewNote || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const saveEditReq = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !editingReq) return;
    if (reqMasjidName.trim().length < 2) {
      onNotify("Masjid name must be at least 2 characters.", true);
      return;
    }
    if (![reqFajr, reqZuhr, reqAsr, reqMaghrib, reqIsha].every((t) => TIME_REGEX.test(t.trim()))) {
      onNotify("All five prayer times must use 24-hour HH:mm format.", true);
      return;
    }
    if (reqJummah.trim() && !TIME_REGEX.test(reqJummah.trim())) {
      onNotify("Jummah time must use 24-hour HH:mm format.", true);
      return;
    }

    setBusyId(editingReq.id);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "timing_requests", editingReq.id), {
        masjidName: reqMasjidName.trim().slice(0, 120),
        fajr: reqFajr.trim(),
        zuhr: reqZuhr.trim(),
        asr: reqAsr.trim(),
        maghrib: reqMaghrib.trim(),
        isha: reqIsha.trim(),
        jummah: reqJummah.trim() || null,
        status: reqStatus,
        reviewNote: reqReviewNote.trim() ? reqReviewNote.trim().slice(0, 300) : null,
        reviewedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      if (reqStatus === "approved") {
        if (!masjidMap.has(editingReq.masjidId)) {
          throw new Error("Target masjid no longer exists in approved masjids.");
        }
        const updateMasjid: Record<string, unknown> = {
          fajr: reqFajr.trim(),
          zuhr: reqZuhr.trim(),
          asr: reqAsr.trim(),
          maghrib: reqMaghrib.trim(),
          isha: reqIsha.trim(),
          approvedBy: actorUid,
          updatedAt: serverTimestamp(),
        };
        if (reqJummah.trim()) {
          updateMasjid.jummah = reqJummah.trim();
        }
        batch.update(doc(db, "masjids", editingReq.masjidId), updateMasjid);
      }
      batch.set(doc(collection(db, "audit_logs")), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "EDIT_TIMING_REQUEST",
        targetCollection: "timing_requests",
        targetId: editingReq.id,
        areaId: editingReq.areaId,
        summary: `Edited timing request for ${reqMasjidName.trim()} (status=${reqStatus})`,
        previousValues: { status: editingReq.status, fajr: editingReq.fajr, zuhr: editingReq.zuhr },
        newValues: { status: reqStatus, fajr: reqFajr.trim(), zuhr: reqZuhr.trim() },
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      onNotify(
        reqStatus === "approved"
          ? `Timing request for "${reqMasjidName.trim()}" updated & applied to live masjid timings.`
          : `Timing request for "${reqMasjidName.trim()}" updated.`
      );
      setEditingReq(null);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update timing request.", true);
    } finally {
      setBusyId(null);
    }
  };

  const deleteReq = async (r: TimingRequest) => {
    if (!db || !window.confirm(`Delete timing request for "${r.masjidName}"?`)) return;
    setBusyId(r.id);
    try {
      await deleteDoc(doc(db, "timing_requests", r.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_TIMING_REQUEST",
        targetCollection: "timing_requests",
        targetId: r.id,
        areaId: r.areaId,
        summary: `Deleted timing request for ${r.masjidName}`,
        previousValues: { masjidName: r.masjidName, status: r.status },
        createdAt: serverTimestamp(),
      });
      if (editingReq?.id === r.id) setEditingReq(null);
      onNotify(`Deleted timing request for "${r.masjidName}".`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Delete failed.", true);
    } finally {
      setBusyId(null);
    }
  };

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
            fajr: cleanTime(sub.fajr, defaultSchedule?.fajr || "05:15"),
            zuhr: cleanTime(sub.zuhr, defaultSchedule?.zuhr || "13:15"),
            asr: cleanTime(sub.asr, defaultSchedule?.asr || "16:45"),
            maghrib: cleanTime(sub.maghrib, defaultSchedule?.maghrib || "18:05"),
            isha: cleanTime(sub.isha, defaultSchedule?.isha || "19:45"),
            status: "approved",
            submittedBy: sub.userId,
            approvedBy: actorUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          const fallbackJummah = defaultSchedule?.jummah && TIME_REGEX.test(defaultSchedule.jummah.trim()) ? defaultSchedule.jummah.trim() : null;
          if (sub.jummah && TIME_REGEX.test(sub.jummah.trim())) {
            newMasjid.jummah = sub.jummah.trim();
          } else if (fallbackJummah) {
            newMasjid.jummah = fallbackJummah;
          }
          if (sub.photoUrl) {
            newMasjid.photoUrl = sub.photoUrl;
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
          if (!masjidMap.has(req.masjidId)) {
            throw new Error("Target masjid no longer exists in approved masjids.");
          }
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
          <p>Review, edit, update, delete, or override any masjid submission and prayer timing request across all areas.</p>
        </div>
      </div>

      {editingSub && (
        <div className="card" style={{ borderTop: "3px solid var(--emerald-800)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>
              <Edit3 size={17} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
              Edit Masjid Submission — {editingSub.name}
            </h3>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingSub(null)}>
              <X size={14} /> Cancel
            </button>
          </div>
          <form onSubmit={saveEditSub}>
            <div className="form-grid">
              <div className="field">
                <label>Masjid Name</label>
                <input value={subName} onChange={(e) => setSubName(e.target.value)} minLength={2} maxLength={120} required />
              </div>
              <div className="field">
                <label>Pick Area</label>
                <select
                  value={subAreaId}
                  onChange={(e) => {
                    setSubAreaId(e.target.value);
                    const found = areas.find((a) => a.id === e.target.value);
                    if (found) setSubAreaName(found.nameEn);
                  }}
                >
                  <option value="">-- Keep / Custom --</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>{a.nameEn} ({a.city})</option>
                  ))}
                </select>
              </div>
              <div className="field"><label>Area ID</label><input value={subAreaId} onChange={(e) => setSubAreaId(e.target.value)} required /></div>
              <div className="field"><label>Area Name</label><input value={subAreaName} onChange={(e) => setSubAreaName(e.target.value)} required /></div>
              <div className="field" style={{ gridColumn: "span 2" }}>
                <label>Address</label>
                <input value={subAddress} onChange={(e) => setSubAddress(e.target.value)} minLength={4} maxLength={300} required />
              </div>
              <div className="field"><label>Latitude</label><input type="number" step="any" value={subLat} onChange={(e) => setSubLat(e.target.value)} required /></div>
              <div className="field"><label>Longitude</label><input type="number" step="any" value={subLng} onChange={(e) => setSubLng(e.target.value)} required /></div>
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label>Adjust Masjid Pin on OpenStreetMap</label>
                {(() => {
                  const pickedArea = areas.find((a) => a.id === subAreaId);
                  const parsedLat = parseFloat(subLat);
                  const parsedLng = parseFloat(subLng);
                  const validLat = Number.isFinite(parsedLat) && parsedLat !== 0
                    ? parsedLat
                    : (pickedArea?.latitude || 24.8607);
                  const validLng = Number.isFinite(parsedLng) && parsedLng !== 0
                    ? parsedLng
                    : (pickedArea?.longitude || 67.0011);
                  return (
                    <FreeOsmMap
                      mode="pick"
                      pickedLat={validLat}
                      pickedLng={validLng}
                      height="220px"
                      onNotify={onNotify}
                      areaBoundaries={
                        pickedArea
                          ? [
                              {
                                id: pickedArea.id,
                                label: `${pickedArea.nameEn} (${pickedArea.nameUr})`,
                                subtitle: `${pickedArea.city}, ${pickedArea.country}`,
                                lat: pickedArea.latitude,
                                lng: pickedArea.longitude,
                                bounds: pickedArea.bounds || null,
                                boundaryGeoJson: pickedArea.boundaryGeoJson || null,
                                active: pickedArea.active,
                                selected: true,
                              },
                            ]
                          : []
                      }
                      onLocationPicked={(newLat, newLng) => {
                        setSubLat(String(newLat));
                        setSubLng(String(newLng));
                      }}
                    />
                  );
                })()}
              </div>
              <div className="field"><label>Fajr (HH:mm)</label><input value={subFajr} onChange={(e) => setSubFajr(e.target.value)} placeholder="05:30" /></div>
              <div className="field"><label>Zuhr (HH:mm)</label><input value={subZuhr} onChange={(e) => setSubZuhr(e.target.value)} placeholder="13:15" /></div>
              <div className="field"><label>Asr (HH:mm)</label><input value={subAsr} onChange={(e) => setSubAsr(e.target.value)} placeholder="16:45" /></div>
              <div className="field"><label>Maghrib (HH:mm)</label><input value={subMaghrib} onChange={(e) => setSubMaghrib(e.target.value)} placeholder="18:05" /></div>
              <div className="field"><label>Isha (HH:mm)</label><input value={subIsha} onChange={(e) => setSubIsha(e.target.value)} placeholder="19:45" /></div>
              <div className="field"><label>Jummah (optional)</label><input value={subJummah} onChange={(e) => setSubJummah(e.target.value)} placeholder="13:30" /></div>
              <div className="field">
                <label>Submission Status</label>
                <select value={subStatus} onChange={(e) => setSubStatus(e.target.value as "pending" | "approved" | "rejected")}>
                  <option value="pending">pending</option>
                  <option value="approved">approved</option>
                  <option value="rejected">rejected</option>
                </select>
              </div>
              <div className="field">
                <label>Review Note</label>
                <input value={subReviewNote} onChange={(e) => setSubReviewNote(e.target.value)} maxLength={300} />
              </div>
            </div>
            <div className="actions-row" style={{ marginTop: 14 }}>
              <button type="submit" className="btn btn-primary" disabled={busyId === editingSub.id}>
                <Save size={15} /> Update Submission
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setEditingSub(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {editingReq && (
        <div className="card" style={{ borderTop: "3px solid var(--gold-500)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>
              <Edit3 size={17} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
              Edit Timing Request — {editingReq.masjidName}
            </h3>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingReq(null)}>
              <X size={14} /> Cancel
            </button>
          </div>
          <form onSubmit={saveEditReq}>
            <div className="form-grid">
              <div className="field"><label>Masjid Name</label><input value={reqMasjidName} onChange={(e) => setReqMasjidName(e.target.value)} minLength={2} maxLength={120} required /></div>
              <div className="field"><label>Fajr (HH:mm)</label><input value={reqFajr} onChange={(e) => setReqFajr(e.target.value)} required /></div>
              <div className="field"><label>Zuhr (HH:mm)</label><input value={reqZuhr} onChange={(e) => setReqZuhr(e.target.value)} required /></div>
              <div className="field"><label>Asr (HH:mm)</label><input value={reqAsr} onChange={(e) => setReqAsr(e.target.value)} required /></div>
              <div className="field"><label>Maghrib (HH:mm)</label><input value={reqMaghrib} onChange={(e) => setReqMaghrib(e.target.value)} required /></div>
              <div className="field"><label>Isha (HH:mm)</label><input value={reqIsha} onChange={(e) => setReqIsha(e.target.value)} required /></div>
              <div className="field"><label>Jummah (optional)</label><input value={reqJummah} onChange={(e) => setReqJummah(e.target.value)} /></div>
              <div className="field">
                <label>Request Status</label>
                <select value={reqStatus} onChange={(e) => setReqStatus(e.target.value as "pending" | "approved" | "rejected")}>
                  <option value="pending">pending</option>
                  <option value="approved">approved</option>
                  <option value="rejected">rejected</option>
                </select>
              </div>
              <div className="field" style={{ gridColumn: "span 2" }}>
                <label>Review Note</label>
                <input value={reqReviewNote} onChange={(e) => setReqReviewNote(e.target.value)} maxLength={300} />
              </div>
            </div>
            <div className="actions-row" style={{ marginTop: 14 }}>
              <button type="submit" className="btn btn-primary" disabled={busyId === editingReq.id}>
                <Save size={15} /> Update Request
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setEditingReq(null)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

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
                  <th>Note &amp; Override / Edit / Delete</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubs.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {s.photoUrl ? (
                          <img
                            src={s.photoUrl}
                            alt={s.name}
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
                          <strong>{s.name}</strong>
                          <div style={{ color: "var(--muted)", fontSize: "0.8rem" }}>{s.address}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>{s.areaName} ({s.areaId})</div>
                      {Number.isFinite(s.latitude) && Number.isFinite(s.longitude) && (s.latitude !== 0 || s.longitude !== 0) ? (
                        <a
                          className="map-link"
                          href={`https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=16/${s.latitude}/${s.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open Map ({s.latitude.toFixed(4)}, {s.longitude.toFixed(4)})
                        </a>
                      ) : (
                        <span style={{ color: "var(--muted)", fontSize: "0.78rem" }}>No coordinates</span>
                      )}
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
                        <button type="button" className="btn btn-primary btn-sm" disabled={busyId === s.id} onClick={() => reviewMasjid(s.id, "approved")}>
                          <Check size={14} /> {s.status === "pending" ? "Approve" : "Override: Approve"}
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" disabled={busyId === s.id} onClick={() => reviewMasjid(s.id, "rejected")}>
                          <X size={14} /> {s.status === "pending" ? "Reject" : "Override: Reject"}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" disabled={busyId === s.id} onClick={() => startEditSub(s)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" disabled={busyId === s.id} onClick={() => deleteSub(s)} title="Delete submission">
                          <Trash2 size={13} />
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
                  <th>Note &amp; Override / Edit / Delete</th>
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
                          <button type="button" className="btn btn-primary btn-sm" disabled={busyId === r.id} onClick={() => reviewTiming(r.id, "approved")}>
                            <Check size={14} /> {r.status === "pending" ? "Approve" : "Override: Approve"}
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" disabled={busyId === r.id} onClick={() => reviewTiming(r.id, "rejected")}>
                            <X size={14} /> {r.status === "pending" ? "Reject" : "Override: Reject"}
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" disabled={busyId === r.id} onClick={() => startEditReq(r)}>
                            <Edit3 size={13} /> Edit
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" disabled={busyId === r.id} onClick={() => deleteReq(r)} title="Delete request">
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
