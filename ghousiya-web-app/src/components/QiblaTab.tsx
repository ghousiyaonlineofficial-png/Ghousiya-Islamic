import { useEffect, useState } from "react";
import { Compass, LocateFixed } from "lucide-react";

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;

function computeQiblaBearing(lat: number, lng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLng = toRad(KAABA_LNG - lng);
  const y = Math.sin(dLng);
  const x = Math.cos(toRad(lat)) * Math.tan(toRad(KAABA_LAT)) - Math.sin(toRad(lat)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function computeDistanceKm(lat: number, lng: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(KAABA_LAT - lat);
  const dLng = toRad(KAABA_LNG - lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat)) * Math.cos(toRad(KAABA_LAT)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function cardinalFromDeg(deg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  const norm = ((deg % 360) + 360) % 360;
  return dirs[Math.floor((norm + 11.25) / 22.5) % 16];
}

function shortestDelta(fromDeg: number, toDeg: number): number {
  let diff = (toDeg - fromDeg) % 360;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

export function QiblaTab({ ur }: { ur: boolean }) {
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [heading, setHeading] = useState<number>(0);
  const [dialAngle, setDialAngle] = useState<number>(0);
  const [compassLive, setCompassLive] = useState<boolean>(false);
  const [gpsLive, setGpsLive] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<string>("");
  const [watchActive, setWatchActive] = useState<boolean>(false);

  // Live orientation compass listener (prefers absolute heading on Android Chrome + webkitCompassHeading on iOS)
  useEffect(() => {
    let smoothed = 0;
    let init = false;
    let hasAbsolute = false;

    const applyHeading = (raw: number) => {
      if (!init) {
        smoothed = raw;
        init = true;
      } else {
        smoothed += shortestDelta(smoothed, raw) * 0.25;
      }
      setDialAngle(smoothed);
      setHeading(((smoothed % 360) + 360) % 360);
      setCompassLive(true);
    };

    const handleAbsolute = (ev: DeviceOrientationEvent) => {
      if (typeof ev.alpha !== "number" || Number.isNaN(ev.alpha)) return;
      hasAbsolute = true;
      applyHeading(((360 - ev.alpha) % 360 + 360) % 360);
    };

    const handleRelative = (ev: DeviceOrientationEvent) => {
      const webkitHeading = (ev as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === "number" && !Number.isNaN(webkitHeading)) {
        hasAbsolute = true;
        applyHeading(((webkitHeading % 360) + 360) % 360);
        return;
      }
      if (hasAbsolute) return;
      if (ev.absolute === true && typeof ev.alpha === "number" && !Number.isNaN(ev.alpha)) {
        hasAbsolute = true;
        applyHeading(((360 - ev.alpha) % 360 + 360) % 360);
      }
    };

    window.addEventListener("deviceorientationabsolute" as keyof WindowEventMap, handleAbsolute as EventListener, true);
    window.addEventListener("deviceorientation", handleRelative, true);
    return () => {
      window.removeEventListener("deviceorientationabsolute" as keyof WindowEventMap, handleAbsolute as EventListener, true);
      window.removeEventListener("deviceorientation", handleRelative, true);
    };
  }, []);

  // Live continuous GPS tracking once enabled by user
  useEffect(() => {
    if (!watchActive || !navigator.geolocation) return;
    setGpsStatus(ur ? "لائیو لوکیشن حاصل کی جا رہی ہے..." : "Acquiring live GPS...");
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setCoords([pos.coords.latitude, pos.coords.longitude]);
        setGpsAccuracy(pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null);
        setGpsLive(true);
        setGpsStatus("");
      },
      () => {
        setGpsLive(false);
        setGpsStatus(ur ? "لوکیشن کی اجازت نہیں ملی۔" : "Location permission denied.");
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [watchActive, ur]);

  const enableLiveQibla = async () => {
    if (!navigator.geolocation) {
      setGpsStatus(ur ? "لوکیشن سپورٹ موجود نہیں۔" : "Geolocation is not supported in this browser.");
      return;
    }
    const devOri = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<"granted" | "denied"> };
    if (typeof devOri.requestPermission === "function") {
      try {
        const res = await devOri.requestPermission();
        if (res === "denied") {
          setGpsStatus(ur ? "کمپاس کی اجازت نہیں ملی؛ صرف GPS زاویہ دکھایا جائے گا۔" : "Compass permission denied; showing GPS bearing only.");
        }
      } catch {
        setGpsStatus(ur ? "کمپاس شروع نہیں ہو سکا؛ صرف GPS زاویہ دکھایا جائے گا۔" : "Could not enable compass; showing GPS bearing only.");
      }
    }
    setWatchActive(true);
  };

  const qiblaBearing = coords ? computeQiblaBearing(coords[0], coords[1]) : 267.7;
  const distanceKm = coords ? computeDistanceKm(coords[0], coords[1]) : null;
  const turnDelta = shortestDelta(heading, qiblaBearing);
  const absTurn = Math.abs(turnDelta);
  const isAligned = compassLive && coords !== null && absTurn <= 6;
  const needleRotation = -dialAngle;

  return (
    <div style={{ maxWidth: 560, margin: "0 auto" }}>
      <section className="card" style={{ textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <h2 className="section-title" style={{ margin: 0 }}>
            <Compass size={20} /> {ur ? "لائیو قبلہ کمپاس" : "Live Qibla Compass"}
          </h2>
          <span
            style={{
              fontSize: "0.72rem",
              fontWeight: 700,
              padding: "3px 9px",
              borderRadius: 99,
              background: gpsLive && compassLive ? "#DCFCE7" : "#FEF3C7",
              color: gpsLive && compassLive ? "#166534" : "#92400E",
            }}
          >
            {gpsLive && compassLive
              ? ur ? "● لائیو" : "● LIVE"
              : gpsLive
                ? ur ? "جی پی ایس لائیو" : "GPS Live"
                : ur ? "اسٹینڈ بائی" : "Tap Enable"}
          </span>
        </div>

        <div style={{ marginBottom: 10, fontSize: "0.9rem", fontWeight: 700, color: isAligned ? "#047857" : "var(--emerald-900)" }}>
          {coords
            ? compassLive
              ? isAligned
                ? ur ? "ماشاء اللہ! قبلہ رخ درست ہے ✓" : "Aligned with Qibla ✓"
                : turnDelta > 0
                  ? ur ? `دائیں طرف ${Math.round(absTurn)}° گھمائیں →` : `Turn ${Math.round(absTurn)}° Right →`
                  : ur ? `← بائیں طرف ${Math.round(absTurn)}° گھمائیں` : `← Turn ${Math.round(absTurn)}° Left`
              : `${qiblaBearing.toFixed(1)}° ${cardinalFromDeg(qiblaBearing)} (${ur ? "شمال سے" : "from North"})`
            : ur ? "درست زاویے کے لیے لائیو قبلہ آن کریں" : "Enable Live Qibla for exact direction"}
        </div>

        <div style={{ display: "flex", justifyContent: "center", margin: "14px 0" }}>
          <svg width="268" height="268" viewBox="0 0 236 236" aria-label="Live Qibla direction compass">
            <polygon points="118,16 110,2 126,2" fill={isAligned ? "#10B981" : "var(--gold-500)"} />
            <g transform={`rotate(${needleRotation} 118 118)`}>
              <circle cx="118" cy="118" r="96" fill="var(--emerald-950)" stroke={isAligned ? "#10B981" : "var(--gold-500)"} strokeWidth={isAligned ? 6 : 4} />
              <circle cx="118" cy="118" r="82" fill="var(--emerald-900)" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeDasharray="4 4" />
              <text x="118" y="42" textAnchor="middle" fontSize="13" fontWeight="800" fill="#FCA5A5">N</text>
              <text x="195" y="123" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">E</text>
              <text x="118" y="201" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">S</text>
              <text x="41" y="123" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">W</text>
              <g transform={`rotate(${qiblaBearing} 118 118)`}>
                <line x1="118" y1="118" x2="118" y2="38" stroke={isAligned ? "#10B981" : "var(--gold-400)"} strokeWidth="5" strokeLinecap="round" />
                <polygon points="118,22 128,46 108,46" fill={isAligned ? "#10B981" : "var(--gold-400)"} />
              </g>
              <circle cx="118" cy="118" r="10" fill={isAligned ? "#10B981" : "var(--gold-500)"} />
            </g>
          </svg>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, margin: "10px 0 14px" }}>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: "10px 8px" }}>
            <div style={{ fontSize: "0.7rem", color: "var(--muted)" }}>{ur ? "قبلہ زاویہ" : "Bearing"}</div>
            <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--emerald-900)" }}>{qiblaBearing.toFixed(1)}°</div>
          </div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: "10px 8px" }}>
            <div style={{ fontSize: "0.7rem", color: "var(--muted)" }}>{ur ? "ہیڈنگ" : "Heading"}</div>
            <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--emerald-900)" }}>{compassLive ? `${Math.round(heading)}°` : "—"}</div>
          </div>
          <div style={{ background: "var(--bg)", borderRadius: 10, padding: "10px 8px" }}>
            <div style={{ fontSize: "0.7rem", color: "var(--muted)" }}>{ur ? "فاصلہ" : "Distance"}</div>
            <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--emerald-900)" }}>{distanceKm !== null ? `${Math.round(distanceKm)} km` : "—"}</div>
          </div>
        </div>

        <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginBottom: 12 }}>
          {coords
            ? `${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}${gpsAccuracy ? ` (±${gpsAccuracy}m)` : ""}`
            : gpsStatus || (ur ? "موبائل میں درست رخ کے لیے لائیو قبلہ آن کریں" : "Enable Live Qibla for real-time GPS & compass")}
        </div>
        <button type="button" className="btn btn-emerald" onClick={enableLiveQibla}>
          <LocateFixed size={16} /> {watchActive ? (ur ? "لائیو ٹریکنگ جاری ہے" : "Live Tracking Active") : ur ? "لائیو قبلہ شروع کریں" : "Enable Live Qibla"}
        </button>
      </section>
    </div>
  );
}
