import { FormEvent, useEffect, useRef, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { ImagePlus, LocateFixed, Search, X } from "lucide-react";
import { db } from "../firebase";
import type { AreaItem, DefaultPrayerSchedule } from "../types";
import { uploadWebImage } from "../utils/cloudinary";
import { hasExplicitAreaBoundary, isPointInsideArea } from "../utils/geoValidation";

const KARACHI_DISTRICT_IDS = new Set<string>([
  "karachi_central",
  "karachi_east",
  "karachi_south",
  "karachi_west",
  "korangi",
  "malir",
  "keamari",
]);

function areaMatchPriority(a: AreaItem): number {
  return KARACHI_DISTRICT_IDS.has(a.id) ? 1 : 0;
}

const NOMINATIM_CACHE = new Map<string, unknown>();
const NOMINATIM_MIN_INTERVAL_MS = 1150;
let lastNominatimCallMs = 0;

async function fetchNominatimCached<T>(url: string): Promise<T | null> {
  if (NOMINATIM_CACHE.has(url)) {
    return NOMINATIM_CACHE.get(url) as T;
  }
  const now = Date.now();
  const wait = NOMINATIM_MIN_INTERVAL_MS - (now - lastNominatimCallMs);
  if (wait > 0) {
    await new Promise((resolve) => window.setTimeout(resolve, wait));
  }
  lastNominatimCallMs = Date.now();
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = (await res.json()) as T;
  if (NOMINATIM_CACHE.size > 100) {
    const firstKey = NOMINATIM_CACHE.keys().next().value;
    if (firstKey) NOMINATIM_CACHE.delete(firstKey);
  }
  NOMINATIM_CACHE.set(url, data);
  return data;
}

interface SubmitMasjidModalProps {
  userId: string;
  areas: AreaItem[];
  defaultSchedule?: DefaultPrayerSchedule | null;
  ur: boolean;
  onClose: () => void;
  onSubmitted: (msg: string) => void;
}

const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function SubmitMasjidModal({ userId, areas, defaultSchedule, ur, onClose, onSubmitted }: SubmitMasjidModalProps) {
  const [name, setName] = useState("");
  const [areaId, setAreaId] = useState(areas[0]?.id || "");
  const [customAreaName, setCustomAreaName] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState(areas[0]?.latitude || 24.8607);
  const [lng, setLng] = useState(areas[0]?.longitude || 67.0011);
  const [fajr, setFajr] = useState(defaultSchedule?.fajr || "05:15");
  const [zuhr, setZuhr] = useState(defaultSchedule?.zuhr || "13:15");
  const [asr, setAsr] = useState(defaultSchedule?.asr || "16:45");
  const [maghrib, setMaghrib] = useState(defaultSchedule?.maghrib || "18:05");
  const [isha, setIsha] = useState(defaultSchedule?.isha || "19:45");
  const [jummah, setJummah] = useState(defaultSchedule?.jummah || "13:30");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [geocoding, setGeocoding] = useState(false);

  useEffect(() => {
    if (areaId === "__custom__") return;
    if (areas.length > 0 && (!areaId || !areas.some((a) => a.id === areaId))) {
      const first = areas[0];
      setAreaId(first.id);
      if (typeof first.latitude === "number" && typeof first.longitude === "number" && (first.latitude !== 0 || first.longitude !== 0)) {
        setLat(first.latitude);
        setLng(first.longitude);
        markerRef.current?.setLatLng([first.latitude, first.longitude]);
        mapRef.current?.setView([first.latitude, first.longitude], 14);
      }
    }
  }, [areas, areaId]);

  const mapBoxRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<{ setView: (c: [number, number], z: number) => unknown; fitBounds: (b: unknown, o?: Record<string, unknown>) => unknown; remove: () => void } | null>(null);
  const markerRef = useRef<{ setLatLng: (c: [number, number]) => void } | null>(null);
  const boundaryLayerRef = useRef<{ clearLayers: () => void; getLayers: () => unknown[]; getBounds: () => { isValid: () => boolean } } | null>(null);
  const lastAutoAddressRef = useRef<string>("");
  const areasRef = useRef<AreaItem[]>(areas);
  const areaIdRef = useRef<string>(areaId);
  const reverseGeocodeRef = useRef<(la: number, ln: number) => Promise<void>>(async () => {});

  useEffect(() => {
    areasRef.current = areas;
  }, [areas]);

  useEffect(() => {
    areaIdRef.current = areaId;
  }, [areaId]);

  const haversineKm = (aLat: number, aLng: number, bLat: number, bLng: number) => {
    const R = 6371;
    const dLat = ((bLat - aLat) * Math.PI) / 180;
    const dLng = ((bLng - aLng) * Math.PI) / 180;
    const s =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((aLat * Math.PI) / 180) *
        Math.cos((bLat * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  };

  const findBestArea = (la: number, ln: number, city: string, sub: string, currentAreas: AreaItem[]): AreaItem | null => {
    if (currentAreas.length === 0) return null;

    // 1. Explicit GeoJSON polygon or bounding box containment (prefer towns/areas over broad districts)
    const boundaryMatches = currentAreas
      .filter((a) => hasExplicitAreaBoundary(a) && isPointInsideArea(la, ln, a))
      .sort((a, b) => {
        const prioDiff = areaMatchPriority(a) - areaMatchPriority(b);
        if (prioDiff !== 0) return prioDiff;
        const da = (typeof a.latitude === "number" && typeof a.longitude === "number") ? haversineKm(la, ln, a.latitude, a.longitude) : Number.MAX_VALUE;
        const db = (typeof b.latitude === "number" && typeof b.longitude === "number") ? haversineKm(la, ln, b.latitude, b.longitude) : Number.MAX_VALUE;
        return da - db;
      });
    if (boundaryMatches.length > 0) return boundaryMatches[0];

    // 2. Suburb / neighbourhood match whose boundary allows the pin
    if (sub.length >= 3) {
      const subMatches = currentAreas
        .filter((a) => {
          const en = (a.nameEn || "").toLowerCase();
          const urName = (a.nameUr || "").toLowerCase();
          return (en.includes(sub) || sub.includes(en) || (urName && urName.includes(sub))) &&
            (!hasExplicitAreaBoundary(a) || isPointInsideArea(la, ln, a));
        })
        .sort((a, b) => {
          const da = (typeof a.latitude === "number" && typeof a.longitude === "number") ? haversineKm(la, ln, a.latitude, a.longitude) : Number.MAX_VALUE;
          const db = (typeof b.latitude === "number" && typeof b.longitude === "number") ? haversineKm(la, ln, b.latitude, b.longitude) : Number.MAX_VALUE;
          return da - db;
        });
      if (subMatches.length > 0) return subMatches[0];
    }

    // 3. Nearest active area within 20 km whose boundary allows the pin
    let bestNear: AreaItem | null = null;
    let bestNearDist = Infinity;
    for (const a of currentAreas) {
      if (typeof a.latitude !== "number" || typeof a.longitude !== "number" || (a.latitude === 0 && a.longitude === 0)) continue;
      if (!isPointInsideArea(la, ln, a)) continue;
      const d = haversineKm(la, ln, a.latitude, a.longitude);
      if (d < bestNearDist) {
        bestNearDist = d;
        bestNear = a;
      }
    }
    if (bestNear && bestNearDist <= 20) return bestNear;

    // 4. City fallback (closest area in that city that doesn't reject the pin)
    if (city.length > 0) {
      const cityMatches = currentAreas
        .filter((a) => {
          const ct = (a.city || "").toLowerCase();
          const en = (a.nameEn || "").toLowerCase();
          return (ct.includes(city) || en.includes(city)) &&
            (!hasExplicitAreaBoundary(a) || isPointInsideArea(la, ln, a));
        })
        .sort((a, b) => {
          const da = (typeof a.latitude === "number" && typeof a.longitude === "number") ? haversineKm(la, ln, a.latitude, a.longitude) : Number.MAX_VALUE;
          const db = (typeof b.latitude === "number" && typeof b.longitude === "number") ? haversineKm(la, ln, b.latitude, b.longitude) : Number.MAX_VALUE;
          return da - db;
        });
      if (cityMatches.length > 0) return cityMatches[0];
    }
    return null;
  };

  const reverseGeocodeAndFill = async (la: number, ln: number) => {
    setGeocoding(true);
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${la.toFixed(4)}&lon=${ln.toFixed(4)}&zoom=17&addressdetails=1`;
      const data = await fetchNominatimCached<{
        display_name?: string;
        address?: Record<string, string | undefined>;
      }>(url);
      if (!data) return;
      if (data.display_name) {
        lastAutoAddressRef.current = data.display_name.trim();
        setAddress(data.display_name.trim());
      }
      const addr = data.address || {};
      const city = (addr.city || addr.town || addr.village || addr.county || "").toLowerCase();
      const sub = (addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || "").toLowerCase();
      if (areaIdRef.current !== "__custom__") {
        const matched = findBestArea(la, ln, city, sub, areasRef.current);
        if (matched) {
          setAreaId(matched.id);
        }
      }
    } catch {
      // ignore network error cleanly
    } finally {
      setGeocoding(false);
    }
  };

  reverseGeocodeRef.current = reverseGeocodeAndFill;

  const moveMapToText = async (queryText: string) => {
    const q = queryText.trim();
    if (q.length < 3) return;
    setGeocoding(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`;
      const list = await fetchNominatimCached<{ lat?: string; lon?: string }[]>(url);
      if (!list) return;
      const first = list[0];
      const la = first?.lat ? parseFloat(first.lat) : NaN;
      const ln = first?.lon ? parseFloat(first.lon) : NaN;
      if (Number.isFinite(la) && Number.isFinite(ln)) {
        const rLat = parseFloat(la.toFixed(6));
        const rLng = parseFloat(ln.toFixed(6));
        setLat(rLat);
        setLng(rLng);
        markerRef.current?.setLatLng([rLat, rLng]);
        mapRef.current?.setView([rLat, rLng], 15);
      }
    } catch {
      // ignore network error cleanly
    } finally {
      setGeocoding(false);
    }
  };

  useEffect(() => {
    const L = (window as unknown as {
      L?: {
        map: (el: HTMLElement) => { setView: (c: [number, number], z: number) => any; fitBounds: (b: unknown, o?: Record<string, unknown>) => any; on: (ev: string, fn: (e: { latlng: { lat: number; lng: number } }) => void) => void; remove: () => void };
        tileLayer: (url: string, opts: Record<string, unknown>) => { addTo: (m: unknown) => void };
        featureGroup: () => { addTo: (m: unknown) => any; clearLayers: () => void; getLayers: () => unknown[]; getBounds: () => { isValid: () => boolean } };
        marker: (c: [number, number], opts: Record<string, unknown>) => { addTo: (m: unknown) => any; setLatLng: (c: [number, number]) => void; on: (ev: string, fn: () => void) => void; getLatLng: () => { lat: number; lng: number } };
      };
    }).L;
    if (!L || !mapBoxRef.current || mapRef.current) return;
    const map = L.map(mapBoxRef.current).setView([lat, lng], 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
    const boundaryLayer = L.featureGroup().addTo(map);
    const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    marker.on("dragend", () => {
      const p = marker.getLatLng();
      const la = parseFloat(p.lat.toFixed(6));
      const ln = parseFloat(p.lng.toFixed(6));
      setLat(la);
      setLng(ln);
      void reverseGeocodeRef.current(la, ln);
    });
    map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
      const la = parseFloat(e.latlng.lat.toFixed(6));
      const ln = parseFloat(e.latlng.lng.toFixed(6));
      marker.setLatLng([la, ln]);
      setLat(la);
      setLng(ln);
      void reverseGeocodeRef.current(la, ln);
    });
    mapRef.current = map;
    markerRef.current = marker;
    boundaryLayerRef.current = boundaryLayer;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      boundaryLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = (window as unknown as {
      L?: {
        geoJSON: (data: unknown, opts?: Record<string, unknown>) => { addTo: (target: unknown) => unknown };
        rectangle: (bounds: [[number, number], [number, number]], opts?: Record<string, unknown>) => { addTo: (target: unknown) => unknown };
        circle: (coords: [number, number], opts?: Record<string, unknown>) => { addTo: (target: unknown) => unknown };
      };
    }).L;
    const boundaryLayer = boundaryLayerRef.current;
    if (!L || !boundaryLayer) return;
    boundaryLayer.clearLayers();
    if (areaId === "__custom__") return;
    const selected = areas.find((a) => a.id === areaId);
    if (!selected) return;

    const style = {
      color: "#047857",
      weight: 2.5,
      fillColor: "#10b981",
      fillOpacity: 0.14,
      dashArray: selected.boundaryGeoJson ? undefined : "6, 4",
    };

    let drawn = false;
    if (selected.boundaryGeoJson) {
      try {
        const parsed = typeof selected.boundaryGeoJson === "string"
          ? JSON.parse(selected.boundaryGeoJson)
          : selected.boundaryGeoJson;
        if (parsed && typeof parsed === "object") {
          L.geoJSON(parsed, { style: () => style }).addTo(boundaryLayer);
          drawn = true;
        }
      } catch {
        // Ignore malformed GeoJSON
      }
    }
    if (!drawn && selected.bounds) {
      const { south, west, north, east } = selected.bounds;
      if ([south, west, north, east].every((n) => typeof n === "number" && Number.isFinite(n))) {
        L.rectangle([[south, west], [north, east]], style).addTo(boundaryLayer);
        drawn = true;
      }
    }
    if (!drawn && typeof selected.latitude === "number" && typeof selected.longitude === "number" && (selected.latitude !== 0 || selected.longitude !== 0)) {
      L.circle([selected.latitude, selected.longitude], { ...style, radius: 1500 }).addTo(boundaryLayer);
    }
  }, [areaId, areas]);

  useEffect(() => {
    const trimmed = address.trim();
    if (trimmed.length < 4 || trimmed === lastAutoAddressRef.current) return;
    const timer = window.setTimeout(() => {
      const area = areas.find((a) => a.id === areaId);
      const cityHint = area ? area.city : customAreaName.trim();
      const q = cityHint && !trimmed.toLowerCase().includes(cityHint.toLowerCase())
        ? `${trimmed}, ${cityHint}`
        : trimmed;
      void moveMapToText(q);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [address, areaId, areas, customAreaName]);

  useEffect(() => {
    if (areaId !== "__custom__" && areas.length > 0) return;
    if (address.trim().length > 0) return;
    const trimmedArea = customAreaName.trim();
    if (trimmedArea.length < 3) return;
    const timer = window.setTimeout(() => {
      void moveMapToText(trimmedArea);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [customAreaName, areaId, areas.length, address]);

  const handleAreaChange = (newAreaId: string) => {
    setAreaId(newAreaId);
    if (newAreaId === "__custom__") return;
    const area = areas.find((a) => a.id === newAreaId);
    if (!area) return;
    if (typeof area.latitude === "number" && typeof area.longitude === "number" && (area.latitude !== 0 || area.longitude !== 0)) {
      setLat(area.latitude);
      setLng(area.longitude);
      markerRef.current?.setLatLng([area.latitude, area.longitude]);
      mapRef.current?.setView([area.latitude, area.longitude], 14);
    } else {
      void moveMapToText(`${area.nameEn}, ${area.city}`);
    }
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      setError(ur ? "آپ کے براؤزر میں GPS لوکیشن دستیاب نہیں ہے۔" : "Geolocation is not supported in this browser.");
      return;
    }
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const la = parseFloat(pos.coords.latitude.toFixed(6));
        const ln = parseFloat(pos.coords.longitude.toFixed(6));
        setLat(la);
        setLng(ln);
        markerRef.current?.setLatLng([la, ln]);
        mapRef.current?.setView([la, ln], 15);
        void reverseGeocodeAndFill(la, ln);
      },
      () => {
        setError(
          ur
            ? "GPS لوکیشن نہیں مل سکی۔ برائے مہربانی لوکیشن کی اجازت دیں یا نقشے پر پن لگائیں۔"
            : "Could not access GPS location. Please allow location permission or tap the map to place the pin."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadWebImage(file);
      setPhotoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const area = areaId === "__custom__" ? null : (areas.find((a) => a.id === areaId) || null);
    const cleanCustomArea = customAreaName.trim();
    if (!area && (!cleanCustomArea || cleanCustomArea.length < 2)) {
      setError(ur ? "برائے مہربانی علاقہ منتخب کریں یا درج کریں۔" : "Please select or enter an area.");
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
      setError(ur ? "برائے مہربانی نقشے پر درست مقام منتخب کریں۔" : "Please pick a valid location on the map.");
      return;
    }
    if ([fajr, zuhr, asr, maghrib, isha].some((t) => t && !TIME_RE.test(t.trim())) || (jummah && !TIME_RE.test(jummah.trim()))) {
      setError(ur ? "نماز کے اوقات HH:MM (24 گھنٹے) میں لکھیں۔" : "Please enter prayer times in 24h HH:MM format.");
      return;
    }
    if (area && !isPointInsideArea(parsedLat, parsedLng, area)) {
      setError(
        ur
          ? `مسجد کا پن منتخب کردہ علاقے (${area.nameUr || area.nameEn}) کی حدود کے اندر ہونا ضروری ہے۔`
          : `The masjid pin must be inside the selected area boundary (${area.nameEn}).`
      );
      return;
    }
    const resolvedAreaId = area
      ? area.id
      : cleanCustomArea
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 64) || "general";
    const resolvedAreaName = area ? area.nameEn : cleanCustomArea.slice(0, 120);

    setSaving(true);
    setError(null);
    try {
      await addDoc(collection(db, "masjid_submissions"), {
        userId,
        name: name.trim(),
        areaId: resolvedAreaId,
        areaName: resolvedAreaName,
        address: address.trim(),
        latitude: Number(lat),
        longitude: Number(lng),
        fajr: fajr.trim() || null,
        zuhr: zuhr.trim() || null,
        asr: asr.trim() || null,
        maghrib: maghrib.trim() || null,
        isha: isha.trim() || null,
        jummah: jummah.trim() || null,
        photoUrl: photoUrl || null,
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onSubmitted(ur ? "مسجد منظوری کے لیے بھیج دی گئی ہے!" : "Masjid submitted for admin approval!");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit masjid.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(4,40,29,0.58)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div className="card" style={{ width: "100%", maxWidth: 640, maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>{ur ? "نئی مسجد شامل کریں" : "Add New Masjid"}</h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}><X size={16} /></button>
        </div>
        {error && <div style={{ color: "#b91c1c", background: "#fef2f2", padding: "8px 12px", borderRadius: 10, marginBottom: 12, fontSize: "0.86rem" }}>{error}</div>}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input className="input" placeholder={ur ? "مسجد کا نام" : "Masjid Name"} value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={120} required />
          {areas.length > 0 ? (
            <>
              <select className="select" value={areaId} onChange={(e) => handleAreaChange(e.target.value)} required>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>{ur ? a.nameUr || a.nameEn : a.nameEn} ({a.city})</option>
                ))}
                <option value="__custom__">{ur ? "دوسرا علاقہ درج کریں (دیگر)" : "Other / Custom Area"}</option>
              </select>
              {areaId === "__custom__" && (
                <input
                  className="input"
                  placeholder={ur ? "اپنے علاقے / شہر کا نام درج کریں" : "Enter Area / City Name"}
                  value={customAreaName}
                  onChange={(e) => setCustomAreaName(e.target.value)}
                  minLength={2}
                  maxLength={120}
                  required
                />
              )}
            </>
          ) : (
            <input
              className="input"
              placeholder={ur ? "علاقے / شہر کا نام درج کریں" : "Enter Area / City Name"}
              value={customAreaName}
              onChange={(e) => setCustomAreaName(e.target.value)}
              minLength={2}
              maxLength={120}
              required
            />
          )}
          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder={ur ? "مکمل پتہ" : "Full Address"}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              minLength={4}
              maxLength={300}
              required
            />
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={geocoding || address.trim().length < 3}
              onClick={() => {
                const area = areas.find((a) => a.id === areaId);
                const cityHint = area ? area.city : customAreaName.trim();
                const q = cityHint && !address.toLowerCase().includes(cityHint.toLowerCase())
                  ? `${address.trim()}, ${cityHint}`
                  : address.trim();
                void moveMapToText(q);
              }}
              title={ur ? "نقشے پر تلاش کریں" : "Find on map"}
            >
              <Search size={14} />
            </button>
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>
                {geocoding
                  ? (ur ? "مقام تلاش کیا جا رہا ہے..." : "Resolving location...")
                  : (ur ? "نقشے پر مقام منتخب کریں" : "Pick location on map")}{" "}
                ({lat.toFixed(4)}, {lng.toFixed(4)})
              </span>
              <button type="button" className="btn btn-outline btn-sm" onClick={detectGps}><LocateFixed size={14} /> GPS</button>
            </div>
            <div ref={mapBoxRef} style={{ height: 210, borderRadius: 12, border: "1px solid var(--border)", overflow: "hidden" }} />
          </div>

          <div className="timings-grid">
            <label style={{ fontSize: "0.78rem" }}>Fajr <input className="input" style={{ minWidth: 0, width: "100%" }} value={fajr} onChange={(e) => setFajr(e.target.value)} /></label>
            <label style={{ fontSize: "0.78rem" }}>Zuhr <input className="input" style={{ minWidth: 0, width: "100%" }} value={zuhr} onChange={(e) => setZuhr(e.target.value)} /></label>
            <label style={{ fontSize: "0.78rem" }}>Asr <input className="input" style={{ minWidth: 0, width: "100%" }} value={asr} onChange={(e) => setAsr(e.target.value)} /></label>
            <label style={{ fontSize: "0.78rem" }}>Maghrib <input className="input" style={{ minWidth: 0, width: "100%" }} value={maghrib} onChange={(e) => setMaghrib(e.target.value)} /></label>
            <label style={{ fontSize: "0.78rem" }}>Isha <input className="input" style={{ minWidth: 0, width: "100%" }} value={isha} onChange={(e) => setIsha(e.target.value)} /></label>
            <label style={{ fontSize: "0.78rem" }}>Jummah <input className="input" style={{ minWidth: 0, width: "100%" }} value={jummah} onChange={(e) => setJummah(e.target.value)} /></label>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <ImagePlus size={15} /> {uploading ? (ur ? "اپلوڈ ہو رہی ہے..." : "Uploading...") : ur ? "تصویر شامل کریں" : "Upload Photo"}
              <input type="file" accept="image/*" hidden onChange={handlePhoto} disabled={uploading} />
            </label>
            {photoUrl && <img src={photoUrl} alt="Masjid preview" style={{ width: 64, height: 48, borderRadius: 8, objectFit: "cover" }} />}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>{ur ? "منسوخ" : "Cancel"}</button>
            <button type="submit" className="btn btn-emerald" disabled={saving || uploading}>
              {saving ? (ur ? "بھیجا جا رہا ہے..." : "Submitting...") : ur ? "منظوری کے لیے بھیجیں" : "Submit Masjid"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
