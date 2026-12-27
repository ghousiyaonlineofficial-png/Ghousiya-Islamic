import { FormEvent, useEffect, useRef, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { ImagePlus, LocateFixed, X } from "lucide-react";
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

  const mapBoxRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<{ setView: (c: [number, number], z: number) => unknown; remove: () => void } | null>(null);
  const markerRef = useRef<{ setLatLng: (c: [number, number]) => void } | null>(null);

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
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
    const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    marker.on("dragend", () => {
      const p = marker.getLatLng();
      setLat(parseFloat(p.lat.toFixed(6)));
      setLng(parseFloat(p.lng.toFixed(6)));
    });
    map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
      marker.setLatLng([e.latlng.lat, e.latlng.lng]);
      setLat(parseFloat(e.latlng.lat.toFixed(6)));
      setLng(parseFloat(e.latlng.lng.toFixed(6)));
    });
    mapRef.current = map;
    markerRef.current = marker;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  const detectGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const la = parseFloat(pos.coords.latitude.toFixed(6));
      const ln = parseFloat(pos.coords.longitude.toFixed(6));
      setLat(la);
      setLng(ln);
      markerRef.current?.setLatLng([la, ln]);
      mapRef.current?.setView([la, ln], 15);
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
          <select className="select" value={areaId} onChange={(e) => setAreaId(e.target.value)} required>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{ur ? a.nameUr || a.nameEn : a.nameEn} ({a.city})</option>
            ))}
          </select>
          <input className="input" placeholder={ur ? "مکمل پتہ" : "Full Address"} value={address} onChange={(e) => setAddress(e.target.value)} minLength={4} maxLength={300} required />

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>{ur ? "نقشے پر مقام منتخب کریں" : "Pick location on map"} ({lat.toFixed(4)}, {lng.toFixed(4)})</span>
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
