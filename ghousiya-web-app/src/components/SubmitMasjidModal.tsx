import { FormEvent, useEffect, useRef, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { ImagePlus, LocateFixed, Search, X } from "lucide-react";
import { db } from "../firebase";
import type { AreaItem } from "../types";
import { uploadWebImage } from "../utils/cloudinary";

interface SubmitMasjidModalProps {
  userId: string;
  areas: AreaItem[];
  ur: boolean;
  onClose: () => void;
  onSubmitted: (msg: string) => void;
}

const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function SubmitMasjidModal({ userId, areas, ur, onClose, onSubmitted }: SubmitMasjidModalProps) {
  const [name, setName] = useState("");
  const [areaId, setAreaId] = useState(areas[0]?.id || "");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState(areas[0]?.latitude || 24.8607);
  const [lng, setLng] = useState(areas[0]?.longitude || 67.0011);
  const [fajr, setFajr] = useState("05:15");
  const [zuhr, setZuhr] = useState("13:15");
  const [asr, setAsr] = useState("16:45");
  const [maghrib, setMaghrib] = useState("18:10");
  const [isha, setIsha] = useState("19:45");
  const [jummah, setJummah] = useState("13:30");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [geocoding, setGeocoding] = useState(false);

  const mapBoxRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<{ setView: (c: [number, number], z: number) => unknown; remove: () => void } | null>(null);
  const markerRef = useRef<{ setLatLng: (c: [number, number]) => void } | null>(null);
  const lastAutoAddressRef = useRef<string>("");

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

  const reverseGeocodeAndFill = async (la: number, ln: number) => {
    setGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${la.toFixed(6)}&lon=${ln.toFixed(6)}&zoom=17&addressdetails=1`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        display_name?: string;
        address?: Record<string, string | undefined>;
      };
      if (data.display_name) {
        lastAutoAddressRef.current = data.display_name.trim();
        setAddress(data.display_name.trim());
      }
      const addr = data.address || {};
      const city = (addr.city || addr.town || addr.village || addr.county || "").toLowerCase();
      const sub = (addr.suburb || addr.neighbourhood || addr.city_district || "").toLowerCase();
      const byName = areas.find((a) => {
        const ct = (a.city || "").toLowerCase();
        const en = (a.nameEn || "").toLowerCase();
        return (city && (ct.includes(city) || en.includes(city))) || (sub && en.includes(sub));
      });
      if (byName) {
        setAreaId(byName.id);
      } else if (areas.length > 0) {
        let best = areas[0];
        let bestDist = Infinity;
        for (const a of areas) {
          if (typeof a.latitude !== "number" || typeof a.longitude !== "number") continue;
          const d = haversineKm(la, ln, a.latitude, a.longitude);
          if (d < bestDist) {
            bestDist = d;
            best = a;
          }
        }
        if (bestDist <= 35) setAreaId(best.id);
      }
    } catch {
      // ignore network error cleanly
    } finally {
      setGeocoding(false);
    }
  };

  const moveMapToText = async (queryText: string) => {
    const q = queryText.trim();
    if (q.length < 3) return;
    setGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`
      );
      if (!res.ok) return;
      const list = (await res.json()) as { lat?: string; lon?: string }[];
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
        map: (el: HTMLElement) => { setView: (c: [number, number], z: number) => any; on: (ev: string, fn: (e: { latlng: { lat: number; lng: number } }) => void) => void; remove: () => void };
        tileLayer: (url: string, opts: Record<string, unknown>) => { addTo: (m: unknown) => void };
        marker: (c: [number, number], opts: Record<string, unknown>) => { addTo: (m: unknown) => any; setLatLng: (c: [number, number]) => void; on: (ev: string, fn: () => void) => void; getLatLng: () => { lat: number; lng: number } };
      };
    }).L;
    if (!L || !mapBoxRef.current || mapRef.current) return;
    const map = L.map(mapBoxRef.current).setView([lat, lng], 13);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap © CARTO" }).addTo(map);
    const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    marker.on("dragend", () => {
      const p = marker.getLatLng();
      const la = parseFloat(p.lat.toFixed(6));
      const ln = parseFloat(p.lng.toFixed(6));
      setLat(la);
      setLng(ln);
      void reverseGeocodeAndFill(la, ln);
    });
    map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
      const la = parseFloat(e.latlng.lat.toFixed(6));
      const ln = parseFloat(e.latlng.lng.toFixed(6));
      marker.setLatLng([la, ln]);
      setLat(la);
      setLng(ln);
      void reverseGeocodeAndFill(la, ln);
    });
    mapRef.current = map;
    markerRef.current = marker;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const trimmed = address.trim();
    if (trimmed.length < 4 || trimmed === lastAutoAddressRef.current) return;
    const timer = window.setTimeout(() => {
      const area = areas.find((a) => a.id === areaId);
      const cityHint = area?.city || "";
      const q = cityHint && !trimmed.toLowerCase().includes(cityHint.toLowerCase())
        ? `${trimmed}, ${cityHint}`
        : trimmed;
      void moveMapToText(q);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [address]);

  const handleAreaChange = (newAreaId: string) => {
    setAreaId(newAreaId);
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
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const la = parseFloat(pos.coords.latitude.toFixed(6));
      const ln = parseFloat(pos.coords.longitude.toFixed(6));
      setLat(la);
      setLng(ln);
      markerRef.current?.setLatLng([la, ln]);
      mapRef.current?.setView([la, ln], 15);
      void reverseGeocodeAndFill(la, ln);
    });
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
    const area = areas.find((a) => a.id === areaId);
    if (!area) {
      setError(ur ? "برائے مہربانی علاقہ منتخب کریں۔" : "Please select an area.");
      return;
    }
    if ([fajr, zuhr, asr, maghrib, isha].some((t) => t && !TIME_RE.test(t.trim())) || (jummah && !TIME_RE.test(jummah.trim()))) {
      setError(ur ? "نماز کے اوقات HH:MM (24 گھنٹے) میں لکھیں۔" : "Please enter prayer times in 24h HH:MM format.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addDoc(collection(db, "masjid_submissions"), {
        userId,
        name: name.trim(),
        areaId: area.id,
        areaName: area.nameEn,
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
          <select className="select" value={areaId} onChange={(e) => handleAreaChange(e.target.value)} required>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{ur ? a.nameUr || a.nameEn : a.nameEn} ({a.city})</option>
            ))}
          </select>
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
                const q = area?.city && !address.toLowerCase().includes(area.city.toLowerCase())
                  ? `${address.trim()}, ${area.city}`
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
