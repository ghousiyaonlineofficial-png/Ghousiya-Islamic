import { FormEvent, useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { Edit3, MapPin, Plus, Save, Search, Trash2, UserPlus, X } from "lucide-react";
import { db } from "../firebase";
import type { AreaBounds, AreaItem } from "../types";
import { searchOsmAreas, type OsmAreaSearchResult } from "../utils/osmAreaSearch";
import { KARACHI_DISTRICTS } from "../utils/karachiDistricts";
import { type AreaBoundaryOverlay, FreeOsmMap } from "./FreeOsmMap";

interface Props {
  areas: AreaItem[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
  onAssignAdmin?: (areaId: string) => void;
}

export function AreasView({ areas, actorUid, actorEmail, onNotify, onAssignAdmin }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameUr, setNameUr] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Pakistan");
  const [lat, setLat] = useState("31.5204");
  const [lng, setLng] = useState("74.3587");
  const [bounds, setBounds] = useState<AreaBounds | null>(null);
  const [boundaryGeoJson, setBoundaryGeoJson] = useState<string | null>(null);
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  // Live area / city search on OpenStreetMap
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<OsmAreaSearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [fitKey, setFitKey] = useState("init");

  const resetForm = () => {
    setEditingId(null);
    setSlug("");
    setNameEn("");
    setNameUr("");
    setCity("");
    setCountry("Pakistan");
    setLat("31.5204");
    setLng("74.3587");
    setBounds(null);
    setBoundaryGeoJson(null);
    setActive(true);
    setSearchResults([]);
    setSearchError(null);
    setFitKey(`reset_${Date.now()}`);
  };

  const startEdit = (area: AreaItem) => {
    setEditingId(area.id);
    setSlug(area.id);
    setNameEn(area.nameEn);
    setNameUr(area.nameUr);
    setCity(area.city);
    setCountry(area.country);
    setLat(String(area.latitude));
    setLng(String(area.longitude));
    setBounds(area.bounds || null);
    setBoundaryGeoJson(area.boundaryGeoJson || null);
    setActive(area.active);
    setFitKey(`edit_${area.id}_${Date.now()}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const runAreaSearch = async () => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchError("Type at least 2 characters (e.g. Garden Karachi, Garden Town Lahore, Multan).");
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const results = await searchOsmAreas(q);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError("No matching area or city found. Try adding the city name (e.g. 'Garden Karachi').");
      } else {
        // Automatically preview & highlight the top match immediately!
        applySearchResult(results[0], false);
      }
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : "Failed to search OpenStreetMap.");
    } finally {
      setSearching(false);
    }
  };

  const applySearchResult = (item: OsmAreaSearchResult, notifyUser = true) => {
    setLat(String(item.latitude));
    setLng(String(item.longitude));
    setBounds(item.bounds);
    setBoundaryGeoJson(item.boundaryGeoJson);
    if (!editingId) {
      setSlug(item.suggestedSlug);
    }
    setNameEn(item.nameEn);
    const hasRealUrdu = /[\u0600-\u06FF]/.test(item.nameUr);
    if (hasRealUrdu || !nameUr.trim()) {
      setNameUr(item.nameUr);
    }
    setCity(item.city);
    setCountry(item.country);
    setFitKey(`search_${item.placeId}_${Date.now()}`);
    if (notifyUser) {
      onNotify(
        item.hasPolygon
          ? `Highlighted full OSM boundary for "${item.nameEn}".`
          : `Highlighted area box for "${item.nameEn}".`
      );
    }
  };

  const pickBoundaryOverlays: AreaBoundaryOverlay[] = useMemo(() => {
    if (!bounds && !boundaryGeoJson) return [];
    return [
      {
        id: editingId || slug || "preview",
        label: nameEn.trim() || "Selected Area",
        subtitle: `${city.trim()}${country.trim() ? `, ${country.trim()}` : ""}`,
        lat: Number(lat) || 31.5204,
        lng: Number(lng) || 74.3587,
        bounds,
        boundaryGeoJson,
        active,
        selected: true,
      },
    ];
  }, [editingId, slug, nameEn, city, country, lat, lng, bounds, boundaryGeoJson, active]);

  const overviewBoundaries: AreaBoundaryOverlay[] = useMemo(
    () =>
      areas.map((a) => ({
        id: a.id,
        label: `${a.nameEn} (${a.nameUr})`,
        subtitle: `${a.city}, ${a.country}`,
        lat: a.latitude,
        lng: a.longitude,
        bounds: a.bounds || null,
        boundaryGeoJson: a.boundaryGeoJson || null,
        active: a.active,
        selected: editingId === a.id,
      })),
    [areas, editingId]
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanId = (editingId || slug).trim().replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase();
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!cleanId || !nameEn.trim() || !nameUr.trim() || !city.trim() || !country.trim()) {
      onNotify("All area fields are required.", true);
      return;
    }
    if (Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      onNotify("Latitude/longitude values are out of range.", true);
      return;
    }

    setBusy(true);
    try {
      const payload = {
        nameEn: nameEn.trim(),
        nameUr: nameUr.trim(),
        city: city.trim(),
        country: country.trim(),
        latitude,
        longitude,
        bounds: bounds || null,
        boundaryGeoJson: boundaryGeoJson || null,
        active,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        const prev = areas.find((a) => a.id === editingId);
        await updateDoc(doc(db, "areas", editingId), payload);
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "UPDATE_AREA",
          targetCollection: "areas",
          targetId: editingId,
          areaId: editingId,
          summary: `Updated area ${nameEn.trim()} (${city.trim()}, ${country.trim()})`,
          previousValues: prev ? { nameEn: prev.nameEn, nameUr: prev.nameUr, city: prev.city, country: prev.country, active: prev.active } : null,
          newValues: { nameEn: nameEn.trim(), nameUr: nameUr.trim(), city: city.trim(), country: country.trim(), active },
          createdAt: serverTimestamp(),
        });
        onNotify("Area & highlighted boundary updated.");
      } else {
        await setDoc(doc(db, "areas", cleanId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "CREATE_AREA",
          targetCollection: "areas",
          targetId: cleanId,
          areaId: cleanId,
          summary: `Created area ${nameEn.trim()} (${city.trim()}, ${country.trim()})`,
          createdAt: serverTimestamp(),
        });
        onNotify("Area created with highlighted map boundary.");
      }
      resetForm();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save area.", true);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (area: AreaItem) => {
    if (!db) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, "areas", area.id), {
        nameEn: area.nameEn,
        nameUr: area.nameUr,
        city: area.city,
        country: area.country,
        latitude: area.latitude,
        longitude: area.longitude,
        bounds: area.bounds || null,
        boundaryGeoJson: area.boundaryGeoJson || null,
        active: !area.active,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "TOGGLE_AREA_ACTIVE",
        targetCollection: "areas",
        targetId: area.id,
        areaId: area.id,
        summary: `Set area ${area.nameEn} active=${!area.active}`,
        previousValues: { active: area.active },
        newValues: { active: !area.active },
        createdAt: serverTimestamp(),
      });
      onNotify(`Area "${area.nameEn}" is now ${!area.active ? "active" : "inactive"}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update area.", true);
    } finally {
      setBusy(false);
    }
  };

  const removeArea = async (area: AreaItem) => {
    if (!db) return;
    if (!window.confirm(`Delete area "${area.nameEn}"?`)) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, "areas", area.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_AREA",
        targetCollection: "areas",
        targetId: area.id,
        areaId: area.id,
        summary: `Deleted area ${area.nameEn}`,
        createdAt: serverTimestamp(),
      });
      if (editingId === area.id) resetForm();
      onNotify("Area deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete area.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Countries, Cities &amp; Areas</h2>
          <p>Type any area or city (e.g. &ldquo;Garden&rdquo;, &ldquo;Model Town&rdquo;, &ldquo;Karachi&rdquo;) to highlight its complete boundary on the map, save it, and assign an Area Admin in one click.</p>
        </div>
      </div>

      <div className="card">
        <h3>
          <MapPin size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {editingId ? `Edit Area — ${editingId}` : "Add Area with Live Map Highlight"}
        </h3>

        {/* Area / City Search Bar */}
        <div
          style={{
            background: "rgba(6, 78, 59, 0.05)",
            border: "1px solid rgba(6, 78, 59, 0.18)",
            borderRadius: 12,
            padding: 14,
            marginBottom: 16,
          }}
        >
          <label style={{ display: "block", fontWeight: 700, fontSize: "0.86rem", color: "#064e3b", marginBottom: 8 }}>
            🏛️ Quick Karachi District &amp; Town Selector (1-Click Pre-fill)
          </label>
          <select
            className="field"
            style={{ width: "100%", marginBottom: 10, padding: "8px 12px", borderRadius: 8, border: "1px solid #064E3B", background: "#fff", fontWeight: 600, color: "#064E3B" }}
            onChange={(e) => {
              const val = e.target.value;
              if (!val) return;
              const [distId, townId] = val.split("___");
              const district = KARACHI_DISTRICTS.find((d) => d.districtId === distId);
              if (!district) return;
              if (townId === "DISTRICT_ROOT") {
                setSlug(district.districtId);
                setNameEn(district.districtNameEn);
                setNameUr(district.districtNameUr);
                setCity("Karachi");
                setCountry("Pakistan");
                // Find average lat/lng of towns or default
                setLat("24.8607");
                setLng("67.0011");
                setBounds(null);
                setBoundaryGeoJson(null);
                onNotify(`Selected District: ${district.districtNameEn}`);
              } else {
                const town = district.towns.find((t) => t.id === townId);
                if (town) {
                  setSlug(town.id);
                  setNameEn(town.nameEn);
                  setNameUr(town.nameUr);
                  setCity("Karachi");
                  setCountry("Pakistan");
                  setLat(String(town.lat));
                  setLng(String(town.lng));
                  setBounds({
                    south: town.lat - 0.04,
                    north: town.lat + 0.04,
                    west: town.lng - 0.04,
                    east: town.lng + 0.04,
                  });
                  setBoundaryGeoJson(null);
                  setFitKey(`town_${town.id}_${Date.now()}`);
                  onNotify(`Selected Town: ${town.nameEn} (${district.districtNameEn})`);
                }
              }
            }}
            defaultValue=""
          >
            <option value="" disabled>-- Select Karachi District or Town --</option>
            {KARACHI_DISTRICTS.map((d) => (
              <optgroup key={d.districtId} label={`${d.districtNameEn} – ${d.districtNameUr}`}>
                <option value={`${d.districtId}___DISTRICT_ROOT`}>⭐ Add Whole [{d.districtNameEn}]</option>
                {d.towns.map((t) => (
                  <option key={t.id} value={`${d.districtId}___${t.id}`}>
                    &nbsp;&nbsp;📍 {t.nameEn} ({t.nameUr})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <label style={{ display: "block", fontWeight: 700, fontSize: "0.86rem", color: "#064e3b", marginBottom: 8 }}>
            Search Area or City on OpenStreetMap
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void runAreaSearch();
                }
              }}
              placeholder="e.g. Garden Karachi, Gulshan-e-Iqbal, Orangi Town..."
              style={{ flex: "1 1 260px" }}
            />
            <button type="button" className="btn btn-primary" onClick={() => void runAreaSearch()} disabled={searching}>
              <Search size={15} /> {searching ? "Searching..." : "Find & Highlight"}
            </button>
          </div>
          {searchError && (
            <div style={{ color: "#b91c1c", fontSize: "0.82rem", marginTop: 8 }}>{searchError}</div>
          )}
          {searchResults.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
              {searchResults.map((item) => (
                <button
                  key={item.placeId}
                  type="button"
                  onClick={() => applySearchResult(item)}
                  style={{
                    textAlign: "left",
                    padding: "8px 12px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    background: nameEn === item.nameEn && city === item.city ? "#fef3c7" : "#ffffff",
                    cursor: "pointer",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <div>
                    <strong style={{ color: "#064e3b", fontSize: "0.88rem" }}>{item.nameEn}</strong>
                    <div style={{ fontSize: "0.76rem", color: "#64748b" }}>{item.displayName}</div>
                  </div>
                  <span
                    className={item.hasPolygon ? "pill pill-ok" : "pill pill-neutral"}
                    style={{ whiteSpace: "nowrap", fontSize: "0.7rem" }}
                  >
                    {item.hasPolygon ? "Full Boundary" : "Bounding Box"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSave}>
          <div className="form-grid">
            <div className="field" style={{ gridColumn: "span 2" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 8 }}>
                <label style={{ margin: 0 }}>
                  Live Area Highlight Map{" "}
                  {boundaryGeoJson ? (
                    <span className="pill pill-ok" style={{ marginLeft: 6 }}>Full Boundary Highlighted</span>
                  ) : bounds ? (
                    <span className="pill pill-neutral" style={{ marginLeft: 6 }}>Bounding Box Highlighted</span>
                  ) : (
                    <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: "0.8rem" }}>
                      — Search an area above to highlight its full boundary
                    </span>
                  )}
                </label>
                {(bounds || boundaryGeoJson) && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setBounds(null);
                      setBoundaryGeoJson(null);
                    }}
                  >
                    <X size={13} /> Clear Highlight
                  </button>
                )}
              </div>
              <FreeOsmMap
                mode="pick"
                pickedLat={Number(lat) || 31.5204}
                pickedLng={Number(lng) || 74.3587}
                height="300px"
                areaBoundaries={pickBoundaryOverlays}
                fitBoundariesKey={fitKey}
                onLocationPicked={(newLat, newLng) => {
                  setLat(String(newLat));
                  setLng(String(newLng));
                }}
              />
            </div>

            <div className="field">
              <label>Area ID (slug)</label>
              <input value={slug} onChange={(e) => setSlug(e.target.value)} disabled={Boolean(editingId)} placeholder="karachi_garden" required />
            </div>
            <div className="field">
              <label>Area Name (English)</label>
              <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Garden" required />
            </div>
            <div className="field">
              <label>Area Name (Urdu)</label>
              <input value={nameUr} onChange={(e) => setNameUr(e.target.value)} dir="rtl" placeholder="گارڈن" required />
            </div>
            <div className="field">
              <label>City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Karachi" required />
            </div>
            <div className="field">
              <label>Country</label>
              <input value={country} onChange={(e) => setCountry(e.target.value)} required />
            </div>
            <div className="field">
              <label>Latitude</label>
              <input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} required />
            </div>
            <div className="field">
              <label>Longitude</label>
              <input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} required />
            </div>

            <div className="field" style={{ justifyContent: "flex-end" }}>
              <label className="check-label">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                Area Active (Visible in Android App)
              </label>
            </div>
          </div>
          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {editingId ? <Save size={16} /> : <Plus size={16} />} {editingId ? "Update Area" : "Save Area"}
            </button>
            {editingId && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                <X size={15} /> Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h3>Configured Areas ({areas.length})</h3>

        {areas.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <FreeOsmMap
              mode="overview"
              height="320px"
              areaBoundaries={overviewBoundaries}
              onBoundaryClick={(id) => {
                const found = areas.find((a) => a.id === id);
                if (found) startEdit(found);
              }}
              markers={areas.map((a) => ({
                id: a.id,
                lat: a.latitude,
                lng: a.longitude,
                title: `${a.nameEn} (${a.nameUr})`,
                subtitle: `${a.city}, ${a.country}`,
                badge: a.boundaryGeoJson ? "Boundary Saved" : a.active ? "Active" : "Inactive",
              }))}
              onMarkerClick={(id) => {
                const found = areas.find((a) => a.id === id);
                if (found) startEdit(found);
              }}
            />
          </div>
        )}

        {areas.length === 0 ? (
          <div className="empty-state">No areas configured yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>English / Urdu</th>
                  <th>Location</th>
                  <th>Boundary</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {areas.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <code>{a.id}</code>
                    </td>
                    <td>
                      <strong>{a.nameEn}</strong>
                      <div dir="rtl" style={{ color: "var(--muted)" }}>
                        {a.nameUr}
                      </div>
                    </td>
                    <td>
                      {a.city}, {a.country}
                      <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>
                        {a.latitude.toFixed(4)}, {a.longitude.toFixed(4)}
                      </div>
                    </td>
                    <td>
                      {a.boundaryGeoJson ? (
                        <span className="pill pill-ok">Full Polygon</span>
                      ) : a.bounds ? (
                        <span className="pill pill-neutral">Bounding Box</span>
                      ) : (
                        <span style={{ color: "var(--muted)", fontSize: "0.8rem" }}>Center Pin</span>
                      )}
                    </td>
                    <td>
                      <span className={a.active ? "pill pill-ok" : "pill pill-danger"}>
                        {a.active ? "Active" : "Hidden"}
                      </span>
                    </td>
                    <td>
                      <div className="actions-row">
                        {onAssignAdmin && (
                          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onAssignAdmin(a.id)}>
                            <UserPlus size={13} /> Assign Admin
                          </button>
                        )}
                        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => startEdit(a)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => toggleActive(a)}>
                          {a.active ? "Deactivate" : "Activate"}
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => removeArea(a)}>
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
