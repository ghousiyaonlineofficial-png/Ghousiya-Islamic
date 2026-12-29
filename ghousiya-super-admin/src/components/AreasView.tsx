import { ChangeEvent, FormEvent, useMemo, useRef, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { Download, Edit3, Eye, Lock, MapPin, Plus, Save, Search, Trash2, Upload, UserPlus, X } from "lucide-react";
import { db } from "../firebase";
import type { AreaBounds, AreaItem } from "../types";
import { searchOsmAreas, validateBoundaryGeoJson, type OsmAreaSearchResult } from "../utils/osmAreaSearch";
import { KARACHI_DISTRICTS } from "../utils/karachiDistricts";
import { type AreaBoundaryOverlay, type BoundaryLevel, FreeOsmMap } from "./FreeOsmMap";

interface Props {
  areas: AreaItem[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
  onAssignAdmin?: (areaId: string) => void;
}

const DEFAULT_LAT = "24.8607";
const DEFAULT_LNG = "67.0011";

const KARACHI_DISTRICT_IDS = new Set(KARACHI_DISTRICTS.map((d) => d.districtId));
const KARACHI_TOWN_IDS = new Set(KARACHI_DISTRICTS.flatMap((d) => d.towns.map((t) => t.id)));
const TOWN_TO_DISTRICT = new Map<string, string>();
KARACHI_DISTRICTS.forEach((d) => {
  d.towns.forEach((t) => {
    TOWN_TO_DISTRICT.set(t.id, d.districtId);
  });
});

function getBoundaryLevel(areaId: string): BoundaryLevel {
  if (KARACHI_DISTRICT_IDS.has(areaId)) return "district";
  if (KARACHI_TOWN_IDS.has(areaId)) return "town";
  return "area";
}

function isPredefinedTown(areaId: string): boolean {
  return KARACHI_TOWN_IDS.has(areaId);
}

export function AreasView({ areas, actorUid, actorEmail, onNotify, onAssignAdmin }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingTownId, setViewingTownId] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameUr, setNameUr] = useState("");
  const [city, setCity] = useState("Karachi");
  const [country, setCountry] = useState("Pakistan");
  const [lat, setLat] = useState(DEFAULT_LAT);
  const [lng, setLng] = useState(DEFAULT_LNG);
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

  // Configured Areas list filters
  const [tableSearch, setTableSearch] = useState("");
  const [districtFilter, setDistrictFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | BoundaryLevel>("all");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isLockedTownForm = Boolean(editingId && isPredefinedTown(editingId));

  const resetForm = () => {
    setEditingId(null);
    setViewingTownId(null);
    setSlug("");
    setNameEn("");
    setNameUr("");
    setCity("Karachi");
    setCountry("Pakistan");
    setLat(DEFAULT_LAT);
    setLng(DEFAULT_LNG);
    setBounds(null);
    setBoundaryGeoJson(null);
    setActive(true);
    setSearchResults([]);
    setSearchError(null);
    setFitKey(`reset_${Date.now()}`);
  };

  const startEdit = (area: AreaItem) => {
    if (isPredefinedTown(area.id)) {
      setViewingTownId(area.id);
      setFitKey(`view_${area.id}_${Date.now()}`);
      onNotify(
        `Predefined Karachi Town "${area.nameEn}" is read-only. You can view it on the map or toggle it ON/OFF.`
      );
      return;
    }
    setViewingTownId(null);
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

  const fetchOsmBoundaryForQuery = async (queryText: string, label: string) => {
    setSearching(true);
    setSearchError(null);
    try {
      const results = await searchOsmAreas(queryText);
      setSearchResults(results);
      const match = results.find((r) => r.hasPolygon) || results[0];
      if (match) {
        setLat(String(match.latitude));
        setLng(String(match.longitude));
        if (match.bounds) setBounds(match.bounds);
        if (match.boundaryGeoJson) {
          setBoundaryGeoJson(match.boundaryGeoJson);
          onNotify(`Loaded verified OSM boundary for "${label}".`);
        } else {
          onNotify(`Loaded OSM bounding box for "${label}". You can draw/refine the polygon on the map.`);
        }
        setFitKey(`osm_${match.placeId}_${Date.now()}`);
      } else {
        setSearchError(`No OSM boundary found for "${label}". You can draw it manually using the map tools.`);
      }
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : "Failed to fetch OSM boundary.");
    } finally {
      setSearching(false);
    }
  };

  const runAreaSearch = async () => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchError("Type at least 2 characters (e.g. Karachi East, Gulshan-e-Iqbal, Saddar).");
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const results = await searchOsmAreas(q);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError("No matching area or city found. Try adding the city name (e.g. 'Saddar Karachi').");
      } else {
        applySearchResult(results[0], false);
      }
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : "Failed to search OpenStreetMap.");
    } finally {
      setSearching(false);
    }
  };

  const applySearchResult = (item: OsmAreaSearchResult, notifyUser = true) => {
    if (isLockedTownForm) {
      onNotify("Predefined town boundaries cannot be edited.", true);
      return;
    }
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
          : `Highlighted bounding box for "${item.nameEn}".`
      );
    }
  };

  const handleImportGeoJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (isLockedTownForm) {
      onNotify("Predefined town boundaries are locked and cannot be replaced.", true);
      return;
    }
    try {
      const text = await file.text();
      const res = validateBoundaryGeoJson(text);
      if (!res.valid || !res.normalizedJson) {
        onNotify(res.error || "Invalid GeoJSON file.", true);
        return;
      }
      setBoundaryGeoJson(res.normalizedJson);
      if (res.bounds) setBounds(res.bounds);
      if (res.centroid) {
        setLat(String(res.centroid.lat));
        setLng(String(res.centroid.lng));
      }
      setFitKey(`import_${Date.now()}`);
      onNotify("GeoJSON polygon validated and loaded onto the map.");
    } catch {
      onNotify("Could not read GeoJSON file.", true);
    }
  };

  const handleExportGeoJson = (
    geoJsonStr?: string | null,
    fileSlug?: string,
    meta?: { name?: string; city?: string; country?: string }
  ) => {
    if (!geoJsonStr) {
      onNotify("No polygon boundary available to export.", true);
      return;
    }
    try {
      const parsed = JSON.parse(geoJsonStr);
      const featureCollection = {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {
              id: fileSlug || slug || "boundary",
              name: meta?.name || nameEn || fileSlug || "Boundary",
              city: meta?.city || city,
              country: meta?.country || country,
              crs: "EPSG:4326",
            },
            geometry: parsed,
          },
        ],
      };
      const blob = new Blob([JSON.stringify(featureCollection, null, 2)], { type: "application/geo+json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(fileSlug || slug || "boundary").replace(/[^a-z0-9_-]/gi, "_")}.geojson`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onNotify("GeoJSON file exported.");
    } catch {
      onNotify("Failed to export GeoJSON.", true);
    }
  };

  const pickBoundaryOverlays: AreaBoundaryOverlay[] = useMemo(() => {
    if (!bounds && !boundaryGeoJson) return [];
    const currentId = editingId || slug || "preview";
    return [
      {
        id: currentId,
        label: nameEn.trim() || "Selected Area",
        subtitle: `${city.trim()}${country.trim() ? `, ${country.trim()}` : ""}`,
        lat: Number(lat) || Number(DEFAULT_LAT),
        lng: Number(lng) || Number(DEFAULT_LNG),
        bounds,
        boundaryGeoJson,
        boundaryType: getBoundaryLevel(currentId),
        active,
        selected: true,
      },
    ];
  }, [editingId, slug, nameEn, city, country, lat, lng, bounds, boundaryGeoJson, active]);

  const filteredAreas = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return areas.filter((a) => {
      const level = getBoundaryLevel(a.id);
      if (typeFilter !== "all" && level !== typeFilter) return false;
      if (districtFilter !== "all") {
        const matchesDistrict = a.id === districtFilter || TOWN_TO_DISTRICT.get(a.id) === districtFilter;
        if (!matchesDistrict) return false;
      }
      if (q) {
        const hay = `${a.id} ${a.nameEn} ${a.nameUr} ${a.city} ${a.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [areas, tableSearch, districtFilter, typeFilter]);

  const overviewBoundaries: AreaBoundaryOverlay[] = useMemo(
    () =>
      filteredAreas.map((a) => ({
        id: a.id,
        label: `${a.nameEn} (${a.nameUr})`,
        subtitle: `${a.city}, ${a.country}`,
        lat: a.latitude,
        lng: a.longitude,
        bounds: a.bounds || null,
        boundaryGeoJson: a.boundaryGeoJson || null,
        boundaryType: getBoundaryLevel(a.id),
        active: a.active,
        selected: editingId === a.id || viewingTownId === a.id,
      })),
    [filteredAreas, editingId, viewingTownId]
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    if (isLockedTownForm) {
      onNotify("Predefined Karachi Towns cannot be modified. Only ON/OFF status is allowed.", true);
      return;
    }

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
    if (!editingId && areas.some((a) => a.id === cleanId)) {
      if (isPredefinedTown(cleanId)) {
        onNotify(`Predefined Karachi Town "${cleanId}" already exists and is locked to ON/OFF toggle only.`, true);
      } else {
        onNotify(`Boundary "${cleanId}" already exists. Click Edit in the table below to update it.`, true);
      }
      return;
    }

    let finalGeoJson: string | null = boundaryGeoJson || null;
    if (finalGeoJson) {
      const check = validateBoundaryGeoJson(finalGeoJson);
      if (!check.valid || !check.normalizedJson) {
        onNotify(check.error || "Boundary GeoJSON failed validation.", true);
        return;
      }
      finalGeoJson = check.normalizedJson;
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
        boundaryGeoJson: finalGeoJson,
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
        onNotify("Area & validated GeoJSON boundary updated.");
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
        onNotify("Area created with OpenStreetMap boundary.");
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
        summary: `Set ${getBoundaryLevel(area.id)} ${area.nameEn} active=${!area.active}`,
        previousValues: { active: area.active },
        newValues: { active: !area.active },
        createdAt: serverTimestamp(),
      });
      onNotify(`${area.nameEn} is now ${!area.active ? "ON (active)" : "OFF (hidden)"}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update status.", true);
    } finally {
      setBusy(false);
    }
  };

  const removeArea = async (area: AreaItem) => {
    if (!db) return;
    if (isPredefinedTown(area.id)) {
      onNotify("Predefined Karachi Towns cannot be deleted. Toggle OFF instead.", true);
      return;
    }
    const firestore = db;
    setBusy(true);
    try {
      const [masjidSnap, ramadanSnap, adminSnap] = await Promise.all([
        getDocs(query(collection(firestore, "masjids"), where("areaId", "==", area.id))),
        getDocs(query(collection(firestore, "ramadan_calendars"), where("areaId", "==", area.id))),
        getDocs(query(collection(firestore, "area_admins"), where("areaId", "==", area.id))),
      ]);
      if (!masjidSnap.empty || !ramadanSnap.empty || !adminSnap.empty) {
        onNotify(
          `Cannot delete "${area.nameEn}" while linked records exist (${masjidSnap.size} masjid(s), ${ramadanSnap.size} Ramadan calendar(s), ${adminSnap.size} area admin(s)). Toggle it OFF or reassign them first.`,
          true
        );
        return;
      }
      if (!window.confirm(`Delete area "${area.nameEn}"?`)) return;
      await deleteDoc(doc(firestore, "areas", area.id));
      await addDoc(collection(firestore, "audit_logs"), {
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
          <h2>Karachi Districts, Towns &amp; Areas (OpenStreetMap)</h2>
          <p>
            Manage District &amp; Area boundaries using OpenStreetMap, Leaflet Draw polygons, and validated WGS84 GeoJSON.
            Predefined Karachi Towns are locked to View &amp; ON/OFF only.
          </p>
        </div>
      </div>

      <div className="card">
        <h3>
          <MapPin size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {editingId ? `Edit ${getBoundaryLevel(editingId) === "district" ? "District" : "Area"} — ${editingId}` : "Add District or Area with OpenStreetMap Polygon"}
        </h3>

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
            🏛️ Quick Karachi District &amp; Town Selector (Auto-fetches OSM Boundary)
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
                const existingDistrict = areas.find((a) => a.id === district.districtId);
                if (existingDistrict) {
                  startEdit(existingDistrict);
                  onNotify(`Loaded existing district "${existingDistrict.nameEn}" for editing.`);
                  return;
                }
                setEditingId(null);
                setSlug(district.districtId);
                setNameEn(district.districtNameEn);
                setNameUr(district.districtNameUr);
                setCity("Karachi");
                setCountry("Pakistan");
                setLat(DEFAULT_LAT);
                setLng(DEFAULT_LNG);
                setBounds(null);
                setBoundaryGeoJson(null);
                setSearchQuery(`${district.districtNameEn}, Karachi, Pakistan`);
                void fetchOsmBoundaryForQuery(`${district.districtNameEn} District, Karachi, Pakistan`, district.districtNameEn);
              } else {
                const town = district.towns.find((t) => t.id === townId);
                if (!town) return;
                const existing = areas.find((a) => a.id === town.id);
                if (existing) {
                  setViewingTownId(existing.id);
                  setFitKey(`view_${existing.id}_${Date.now()}`);
                  onNotify(`"${town.nameEn}" is already loaded and locked to ON/OFF toggle.`);
                  return;
                }
                setEditingId(null);
                setSlug(town.id);
                setNameEn(town.nameEn);
                setNameUr(town.nameUr);
                setCity("Karachi");
                setCountry("Pakistan");
                setLat(String(town.lat));
                setLng(String(town.lng));
                setBounds({
                  south: town.lat - 0.035,
                  north: town.lat + 0.035,
                  west: town.lng - 0.035,
                  east: town.lng + 0.035,
                });
                setBoundaryGeoJson(null);
                setSearchQuery(`${town.nameEn}, Karachi, Pakistan`);
                setFitKey(`town_${town.id}_${Date.now()}`);
                void fetchOsmBoundaryForQuery(`${town.nameEn}, Karachi, Pakistan`, town.nameEn);
              }
            }}
            defaultValue=""
          >
            <option value="" disabled>-- Select Karachi District or Town --</option>
            {KARACHI_DISTRICTS.map((d) => (
              <optgroup key={d.districtId} label={`${d.districtNameEn} – ${d.districtNameUr}`}>
                <option value={`${d.districtId}___DISTRICT_ROOT`}>⭐ {d.districtNameEn} (District)</option>
                {d.towns.map((t) => (
                  <option key={t.id} value={`${d.districtId}___${t.id}`}>
                    &nbsp;&nbsp;📍 {t.nameEn} ({t.nameUr})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <label style={{ display: "block", fontWeight: 700, fontSize: "0.86rem", color: "#064e3b", marginBottom: 8 }}>
            Search Area or District on OpenStreetMap (Cached &amp; Rate-Limited)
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
              placeholder="e.g. Karachi East, Gulshan-e-Iqbal, Orangi Town..."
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
                    {item.hasPolygon ? "Full Polygon" : "Bounding Box"}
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
                  Interactive OpenStreetMap &amp; Polygon Draw{" "}
                  {boundaryGeoJson ? (
                    <span className="pill pill-ok" style={{ marginLeft: 6 }}>GeoJSON Polygon Validated</span>
                  ) : bounds ? (
                    <span className="pill pill-neutral" style={{ marginLeft: 6 }}>Bounding Box Only</span>
                  ) : (
                    <span style={{ color: "var(--muted)", fontWeight: 400, fontSize: "0.8rem" }}>
                      — Search above or draw polygon using map controls
                    </span>
                  )}
                </label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".geojson,.json,application/geo+json,application/json"
                    style={{ display: "none" }}
                    onChange={(e) => void handleImportGeoJson(e)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={isLockedTownForm}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={13} /> Import GeoJSON
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={!boundaryGeoJson}
                    onClick={() => handleExportGeoJson(boundaryGeoJson, editingId || slug)}
                  >
                    <Download size={13} /> Export GeoJSON
                  </button>
                  {(bounds || boundaryGeoJson) && !isLockedTownForm && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setBounds(null);
                        setBoundaryGeoJson(null);
                        setFitKey(`clear_${Date.now()}`);
                      }}
                    >
                      <X size={13} /> Clear Polygon
                    </button>
                  )}
                </div>
              </div>
              <FreeOsmMap
                mode="pick"
                pickedLat={Number(lat) || Number(DEFAULT_LAT)}
                pickedLng={Number(lng) || Number(DEFAULT_LNG)}
                height="340px"
                enableDraw={!isLockedTownForm}
                drawnGeoJson={boundaryGeoJson}
                areaBoundaries={pickBoundaryOverlays}
                fitBoundariesKey={fitKey}
                onNotify={onNotify}
                onLocationPicked={(newLat, newLng) => {
                  if (isLockedTownForm) return;
                  setLat(String(newLat));
                  setLng(String(newLng));
                }}
                onBoundaryChange={(newGeoJson, newBounds, newLat, newLng) => {
                  if (isLockedTownForm) return;
                  if (newGeoJson) {
                    const check = validateBoundaryGeoJson(newGeoJson);
                    if (!check.valid || !check.normalizedJson) {
                      onNotify(check.error || "Invalid drawn polygon.", true);
                      return;
                    }
                    setBoundaryGeoJson(check.normalizedJson);
                    setBounds(check.bounds || newBounds);
                    if (newLat !== undefined && newLng !== undefined) {
                      setLat(String(newLat));
                      setLng(String(newLng));
                    }
                    onNotify("Drawn polygon captured & validated.");
                  } else {
                    setBoundaryGeoJson(null);
                    setBounds(null);
                    onNotify("Polygon cleared. Draw a new one or search OSM.");
                  }
                }}
              />
            </div>

            <div className="field">
              <label>Area ID (slug)</label>
              <input value={slug} onChange={(e) => setSlug(e.target.value)} disabled={Boolean(editingId)} placeholder="karachi_east" required />
            </div>
            <div className="field">
              <label>Area Name (English)</label>
              <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} disabled={isLockedTownForm} placeholder="Karachi East" required />
            </div>
            <div className="field">
              <label>Area Name (Urdu)</label>
              <input value={nameUr} onChange={(e) => setNameUr(e.target.value)} disabled={isLockedTownForm} dir="rtl" placeholder="کراچی شرقی" required />
            </div>
            <div className="field">
              <label>City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} disabled={isLockedTownForm} placeholder="Karachi" required />
            </div>
            <div className="field">
              <label>Country</label>
              <input value={country} onChange={(e) => setCountry(e.target.value)} disabled={isLockedTownForm} required />
            </div>
            <div className="field">
              <label>Latitude</label>
              <input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} disabled={isLockedTownForm} required />
            </div>
            <div className="field">
              <label>Longitude</label>
              <input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} disabled={isLockedTownForm} required />
            </div>

            <div className="field" style={{ justifyContent: "flex-end" }}>
              <label className="check-label">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                Active (Visible in Android &amp; Web App)
              </label>
            </div>
          </div>
          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy || isLockedTownForm}>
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
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Configured Boundaries ({filteredAreas.length} / {areas.length})</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="Search District, Town or Area..."
              style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", minWidth: 190 }}
            />
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "#fff" }}
            >
              <option value="all">All Districts</option>
              {KARACHI_DISTRICTS.map((d) => (
                <option key={d.districtId} value={d.districtId}>{d.districtNameEn}</option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | BoundaryLevel)}
              style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "#fff" }}
            >
              <option value="all">All Levels</option>
              <option value="district">Districts</option>
              <option value="town">Towns (ON/OFF Lock)</option>
              <option value="area">Custom Areas</option>
            </select>
          </div>
        </div>

        {filteredAreas.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <FreeOsmMap
              mode="overview"
              height="340px"
              areaBoundaries={overviewBoundaries}
              onNotify={onNotify}
              fitBoundariesKey={`overview_${districtFilter}_${typeFilter}_${filteredAreas.length}_${viewingTownId || editingId || "all"}`}
              onBoundaryClick={(id) => {
                const found = areas.find((a) => a.id === id);
                if (found) startEdit(found);
              }}
              markers={filteredAreas.map((a) => ({
                id: a.id,
                lat: a.latitude,
                lng: a.longitude,
                title: `${a.nameEn} (${a.nameUr})`,
                subtitle: `${a.city}, ${a.country}`,
                badge: isPredefinedTown(a.id)
                  ? `Locked Town • ${a.active ? "ON" : "OFF"}`
                  : a.boundaryGeoJson
                    ? "Polygon Saved"
                    : a.active
                      ? "Active"
                      : "Inactive",
              }))}
              onMarkerClick={(id) => {
                const found = areas.find((a) => a.id === id);
                if (found) startEdit(found);
              }}
            />
          </div>
        )}

        {filteredAreas.length === 0 ? (
          <div className="empty-state">No boundaries match your filter.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID / Type</th>
                  <th>English / Urdu</th>
                  <th>Location</th>
                  <th>Boundary</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAreas.map((a) => {
                  const level = getBoundaryLevel(a.id);
                  const lockedTown = level === "town";
                  return (
                    <tr key={a.id}>
                      <td>
                        <code>{a.id}</code>
                        <div style={{ marginTop: 4 }}>
                          {level === "district" && (
                            <span className="pill" style={{ background: "#dbeafe", color: "#1d4ed8", fontSize: "0.7rem" }}>
                              District
                            </span>
                          )}
                          {level === "town" && (
                            <span className="pill" style={{ background: "#d1fae5", color: "#047857", fontSize: "0.7rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
                              <Lock size={10} /> Locked Town
                            </span>
                          )}
                          {level === "area" && (
                            <span className="pill" style={{ background: "#ede9fe", color: "#6d28d9", fontSize: "0.7rem" }}>
                              Custom Area
                            </span>
                          )}
                        </div>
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
                          {a.active ? "ON" : "OFF"}
                        </span>
                      </td>
                      <td>
                        <div className="actions-row">
                          {onAssignAdmin && (
                            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onAssignAdmin(a.id)}>
                              <UserPlus size={13} /> Assign Admin
                            </button>
                          )}
                          {lockedTown ? (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setViewingTownId(a.id);
                                onNotify(`Viewing locked town "${a.nameEn}" on the map.`);
                              }}
                            >
                              <Eye size={13} /> View
                            </button>
                          ) : (
                            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => startEdit(a)}>
                              <Edit3 size={13} /> Edit
                            </button>
                          )}
                          {a.boundaryGeoJson && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              title="Export GeoJSON"
                              onClick={() =>
                                handleExportGeoJson(a.boundaryGeoJson, a.id, {
                                  name: a.nameEn,
                                  city: a.city,
                                  country: a.country,
                                })
                              }
                            >
                              <Download size={13} />
                            </button>
                          )}
                          <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => toggleActive(a)}>
                            {a.active ? "Turn OFF" : "Turn ON"}
                          </button>
                          {!lockedTown && (
                            <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => removeArea(a)}>
                              <Trash2 size={14} />
                            </button>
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
