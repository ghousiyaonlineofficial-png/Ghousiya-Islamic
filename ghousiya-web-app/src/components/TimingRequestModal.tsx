import { FormEvent, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { Clock, X } from "lucide-react";
import { db } from "../firebase";
import type { Masjid } from "../types";

interface TimingRequestModalProps {
  userId: string;
  masjid: Masjid;
  ur: boolean;
  onClose: () => void;
  onSubmitted: (msg: string) => void;
}

const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function TimingRequestModal({
  userId,
  masjid,
  ur,
  onClose,
  onSubmitted,
}: TimingRequestModalProps) {
  const [fajr, setFajr] = useState(masjid.fajr || "05:15");
  const [zuhr, setZuhr] = useState(masjid.zuhr || "13:15");
  const [asr, setAsr] = useState(masjid.asr || "16:45");
  const [maghrib, setMaghrib] = useState(masjid.maghrib || "18:05");
  const [isha, setIsha] = useState(masjid.isha || "19:45");
  const [jummah, setJummah] = useState(masjid.jummah || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    if (
      ![fajr, zuhr, asr, maghrib, isha].every((t) => TIME_RE.test(t.trim())) ||
      (jummah.trim() && !TIME_RE.test(jummah.trim()))
    ) {
      setError(
        ur
          ? "برائے مہربانی تمام اوقات 24 گھنٹے HH:MM فارمیٹ میں درج کریں (مثلاً 05:15، 13:30)۔"
          : "Please enter all prayer times in 24-hour HH:MM format (e.g. 05:15, 13:30)."
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await addDoc(collection(db, "timing_requests"), {
        userId,
        masjidId: masjid.id,
        masjidName: masjid.name.slice(0, 120),
        areaId: masjid.areaId,
        fajr: fajr.trim(),
        zuhr: zuhr.trim(),
        asr: asr.trim(),
        maghrib: maghrib.trim(),
        isha: isha.trim(),
        jummah: jummah.trim() || null,
        status: "pending",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onSubmitted(
        ur
          ? "نماز کے اوقات کی تبدیلی کی درخواست منظوری کے لیے بھیج دی گئی ہے۔"
          : "Prayer timing update request submitted for admin approval!"
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit timing request.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "rgba(4,40,29,0.58)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div className="card" style={{ width: "100%", maxWidth: 520, maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
              <Clock size={18} />
              {ur ? "نماز کے اوقات کی تبدیلی" : "Suggest Prayer Time Update"}
            </h3>
            <div style={{ fontSize: "0.84rem", color: "var(--muted)", marginTop: 2 }}>
              {masjid.name} · {masjid.areaName}
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {error && (
          <div
            style={{
              color: "#b91c1c",
              background: "#fef2f2",
              padding: "8px 12px",
              borderRadius: 10,
              marginBottom: 12,
              fontSize: "0.86rem",
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="timings-grid">
            <label style={{ fontSize: "0.8rem" }}>
              {ur ? "فجر (HH:MM)" : "Fajr (HH:MM)"}
              <input className="input" style={{ minWidth: 0, width: "100%" }} value={fajr} onChange={(e) => setFajr(e.target.value)} required />
            </label>
            <label style={{ fontSize: "0.8rem" }}>
              {ur ? "ظہر (HH:MM)" : "Zuhr (HH:MM)"}
              <input className="input" style={{ minWidth: 0, width: "100%" }} value={zuhr} onChange={(e) => setZuhr(e.target.value)} required />
            </label>
            <label style={{ fontSize: "0.8rem" }}>
              {ur ? "عصر (HH:MM)" : "Asr (HH:MM)"}
              <input className="input" style={{ minWidth: 0, width: "100%" }} value={asr} onChange={(e) => setAsr(e.target.value)} required />
            </label>
            <label style={{ fontSize: "0.8rem" }}>
              {ur ? "مغرب (HH:MM)" : "Maghrib (HH:MM)"}
              <input className="input" style={{ minWidth: 0, width: "100%" }} value={maghrib} onChange={(e) => setMaghrib(e.target.value)} required />
            </label>
            <label style={{ fontSize: "0.8rem" }}>
              {ur ? "عشاء (HH:MM)" : "Isha (HH:MM)"}
              <input className="input" style={{ minWidth: 0, width: "100%" }} value={isha} onChange={(e) => setIsha(e.target.value)} required />
            </label>
            <label style={{ fontSize: "0.8rem" }}>
              {ur ? "جمعہ (اختیاری)" : "Jummah (Optional)"}
              <input className="input" style={{ minWidth: 0, width: "100%" }} value={jummah} onChange={(e) => setJummah(e.target.value)} placeholder="13:30" />
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              {ur ? "منسوخ" : "Cancel"}
            </button>
            <button type="submit" className="btn btn-emerald" disabled={saving}>
              {saving
                ? ur
                  ? "بھیجا جا رہا ہے..."
                  : "Submitting..."
                : ur
                ? "درخواست بھیجیں"
                : "Submit Update"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
