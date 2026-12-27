import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Compass, LocateFixed, RotateCcw } from "lucide-react";
import {
  buildMonthGrid,
  formatDateInputValue,
  formatHijriDate,
  GREG_MONTHS_EN,
  GREG_MONTHS_UR,
  gregorianToHijri,
  HIJRI_MONTHS_EN,
  HIJRI_MONTHS_UR,
  hijriMonthLength,
  hijriToGregorian,
  WEEKDAYS_EN,
  WEEKDAYS_UR,
} from "../utils/hijriCalendar";

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
const TASBEEH_KEY = "ghousiya_web_tasbeeh";
const OFFSET_KEY = "ghousiya_web_hijri_offset";

function computeQiblaBearing(lat: number, lng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLng = toRad(KAABA_LNG - lng);
  const y = Math.sin(dLng);
  const x = Math.cos(toRad(lat)) * Math.tan(toRad(KAABA_LAT)) - Math.sin(toRad(lat)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const ZIKR_OPTIONS = [
  { id: "subhanallah", ar: "سُبْحَانَ اللَّهِ", en: "SubhanAllah" },
  { id: "alhamdulillah", ar: "الْحَمْدُ لِلَّهِ", en: "Alhamdulillah" },
  { id: "allahuakbar", ar: "اللَّهُ أَكْبَرُ", en: "Allahu Akbar" },
  { id: "astaghfirullah", ar: "أَسْتَغْفِرُ اللَّهَ", en: "Astaghfirullah" },
  { id: "durood", ar: "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ", en: "Durood Sharif" },
];

export function ToolsTab({ ur, globalHijriOffset = 0 }: { ur: boolean; globalHijriOffset?: number }) {
  // Qibla state
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [heading, setHeading] = useState<number>(0);
  const [gpsStatus, setGpsStatus] = useState<string>("");

  // Tasbeeh state
  const [count, setCount] = useState<number>(() => Number(localStorage.getItem(TASBEEH_KEY) || 0));
  const [target, setTarget] = useState<number>(33);
  const [zikrIdx, setZikrIdx] = useState<number>(0);

  // Hijri & Gregorian (Esvi) calendar state
  const [personalOffset, setPersonalOffset] = useState<number>(() => Number(localStorage.getItem(OFFSET_KEY) || 0));
  const totalOffset = globalHijriOffset + personalOffset;

  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12, 0, 0);
  });
  const [displayYear, setDisplayYear] = useState<number>(() => new Date().getFullYear());
  const [displayMonth, setDisplayMonth] = useState<number>(() => new Date().getMonth());
  const [pickerMode, setPickerMode] = useState<"gregorian" | "hijri">("gregorian");

  useEffect(() => {
    localStorage.setItem(TASBEEH_KEY, String(count));
  }, [count]);

  useEffect(() => {
    localStorage.setItem(OFFSET_KEY, String(personalOffset));
  }, [personalOffset]);

  useEffect(() => {
    const handler = (ev: DeviceOrientationEvent) => {
      const webkitHeading = (ev as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === "number") {
        setHeading(webkitHeading);
      } else if (typeof ev.alpha === "number") {
        setHeading((360 - ev.alpha) % 360);
      }
    };
    window.addEventListener("deviceorientation", handler);
    return () => window.removeEventListener("deviceorientation", handler);
  }, []);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus(ur ? "لوکیشن سپورٹ موجود نہیں۔" : "Geolocation is not supported in this browser.");
      return;
    }
    setGpsStatus(ur ? "لوکیشن حاصل کی جا رہی ہے..." : "Detecting location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.latitude, pos.coords.longitude]);
        setGpsStatus("");
      },
      () => setGpsStatus(ur ? "لوکیشن کی اجازت نہیں ملی۔" : "Location permission denied."),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const qiblaBearing = coords ? computeQiblaBearing(coords[0], coords[1]) : 260;
  const needleRotation = (qiblaBearing - heading + 360) % 360;

  const selectedHijri = useMemo(
    () => gregorianToHijri(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), totalOffset),
    [selectedDate, totalOffset]
  );

  const [draftHijriYear, setDraftHijriYear] = useState<number>(selectedHijri.year);
  const [draftHijriMonth, setDraftHijriMonth] = useState<number>(selectedHijri.month);
  const [draftHijriDay, setDraftHijriDay] = useState<number>(selectedHijri.day);

  useEffect(() => {
    setDraftHijriYear(selectedHijri.year);
    setDraftHijriMonth(selectedHijri.month);
    setDraftHijriDay(selectedHijri.day);
  }, [selectedHijri.year, selectedHijri.month, selectedHijri.day]);

  const jumpToDate = (d: Date) => {
    const clean = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
    setSelectedDate(clean);
    setDisplayYear(clean.getFullYear());
    setDisplayMonth(clean.getMonth());
  };

  const handleGregorianInput = (value: string) => {
    if (!value) return;
    const parts = value.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return;
    jumpToDate(new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
  };

  const handleHijriApply = (y: number, m: number, d: number) => {
    const maxDay = hijriMonthLength(y, m);
    const safeDay = Math.min(Math.max(1, d), maxDay);
    setDraftHijriYear(y);
    setDraftHijriMonth(m);
    setDraftHijriDay(safeDay);
    const converted = hijriToGregorian(y, m, safeDay, totalOffset);
    jumpToDate(converted);
  };

  const cells = useMemo(
    () => buildMonthGrid(displayYear, displayMonth, selectedDate, totalOffset),
    [displayYear, displayMonth, selectedDate, totalOffset]
  );

  const monthHijriSpan = useMemo(() => {
    const inMonth = cells.filter((c) => c.isCurrentMonth);
    if (inMonth.length === 0) return "";
    const first = inMonth[0].hijri;
    const last = inMonth[inMonth.length - 1].hijri;
    const names = ur ? HIJRI_MONTHS_UR : HIJRI_MONTHS_EN;
    if (first.month === last.month) return `${names[first.month - 1]} ${first.year}`;
    return `${names[first.month - 1]} / ${names[last.month - 1]} ${last.year}`;
  }, [cells, ur]);

  const dayDiff = useMemo(() => {
    const n = new Date();
    const todayNoon = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12, 0, 0);
    return Math.round((selectedDate.getTime() - todayNoon.getTime()) / (24 * 60 * 60 * 1000));
  }, [selectedDate]);

  const gregorianFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat(ur ? "ur-PK" : "en-US", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(selectedDate),
    [selectedDate, ur]
  );

  const incrementTasbeeh = () => {
    setCount((c) => c + 1);
    if (navigator.vibrate) navigator.vibrate(25);
  };

  const zikr = ZIKR_OPTIONS[zikrIdx];
  const weekLabels = ur ? WEEKDAYS_UR : WEEKDAYS_EN;
  const maxDraftDays = hijriMonthLength(draftHijriYear, draftHijriMonth);

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      {/* Qibla Compass */}
      <section className="card" style={{ textAlign: "center" }}>
        <h3 className="section-title" style={{ justifyContent: "center" }}>
          <Compass size={19} /> {ur ? "قبلہ کمپاس" : "Qibla Compass"}
        </h3>
        <div style={{ display: "flex", justifyContent: "center", margin: "12px 0" }}>
          <svg width="210" height="210" viewBox="0 0 210 210" aria-label="Qibla direction compass">
            <circle cx="105" cy="105" r="96" fill="var(--emerald-100)" stroke="var(--emerald-900)" strokeWidth="4" />
            <circle cx="105" cy="105" r="82" fill="#ffffff" stroke="var(--gold-500)" strokeWidth="2" strokeDasharray="4 4" />
            <text x="105" y="29" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--emerald-900)">N</text>
            <g transform={`rotate(${needleRotation} 105 105)`}>
              <polygon points="105,28 115,105 105,94 95,105" fill="var(--emerald-800)" />
              <polygon points="105,182 113,105 105,115 97,105" fill="var(--gold-500)" />
              <circle cx="105" cy="105" r="8" fill="var(--emerald-950)" />
            </g>
          </svg>
        </div>
        <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--emerald-900)" }}>
          {qiblaBearing.toFixed(1)}° {ur ? "قبلہ رخ" : "from North"}
        </div>
        <div style={{ fontSize: "0.82rem", color: "var(--muted)", margin: "6px 0 12px" }}>
          {coords
            ? `${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}`
            : ur
              ? "درست زاویے کے لیے لوکیشن آن کریں"
              : "Enable location for exact Qibla bearing"}
          {gpsStatus && ` — ${gpsStatus}`}
        </div>
        <button type="button" className="btn btn-emerald btn-sm" onClick={detectLocation}>
          <LocateFixed size={15} /> {ur ? "میری لوکیشن" : "Detect My Location"}
        </button>
      </section>

      {/* Digital Tasbeeh */}
      <section className="card" style={{ textAlign: "center" }}>
        <h3 className="section-title" style={{ justifyContent: "center" }}>
          {ur ? "ڈیجیٹل تسبیح کاؤنٹر" : "Digital Tasbeeh"}
        </h3>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", marginBottom: 10 }}>
          {ZIKR_OPTIONS.map((z, idx) => (
            <button
              key={z.id}
              type="button"
              className={`btn btn-sm ${idx === zikrIdx ? "btn-emerald" : "btn-outline"}`}
              onClick={() => setZikrIdx(idx)}
            >
              {z.en}
            </button>
          ))}
        </div>
        <div style={{ fontSize: "1.45rem", fontWeight: 700, color: "var(--emerald-900)", marginBottom: 10 }}>
          {zikr.ar}
        </div>
        <button
          type="button"
          onClick={incrementTasbeeh}
          style={{
            width: 148,
            height: 148,
            borderRadius: "999px",
            border: "5px solid var(--gold-500)",
            background: "linear-gradient(145deg, var(--emerald-950), var(--emerald-800))",
            color: "#fff",
            fontSize: "2.6rem",
            fontWeight: 700,
            cursor: "pointer",
            margin: "6px auto 14px",
            display: "grid",
            placeItems: "center",
            boxShadow: "0 10px 24px rgba(4, 40, 29, 0.25)",
          }}
        >
          {count}
        </button>
        <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {[33, 99, 100, 0].map((t) => (
            <button
              key={t}
              type="button"
              className={`btn btn-sm ${target === t ? "btn-gold" : "btn-outline"}`}
              onClick={() => setTarget(t)}
            >
              {t === 0 ? "∞" : t}
            </button>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setCount(0)}>
            <RotateCcw size={14} /> {ur ? "ری سیٹ" : "Reset"}
          </button>
        </div>
        {target > 0 && count >= target && (
          <div style={{ marginTop: 10, color: "var(--emerald-800)", fontWeight: 700, fontSize: "0.88rem" }}>
            {ur ? `ماشاء اللہ! ہدف (${target}) مکمل ہو گیا۔` : `MashaAllah! Target (${target}) completed.`}
          </div>
        )}
      </section>

      {/* Interactive Hijri & Gregorian (Esvi) Calendar & Date Selector */}
      <section className="card" style={{ gridColumn: "1 / -1" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
          <h3 className="section-title" style={{ margin: 0 }}>
            <CalendarDays size={19} /> {ur ? "ہجری اور عیسوی کیلنڈر (تاریخ منتخب کریں)" : "Hijri & Gregorian (Esvi) Calendar"}
          </h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => jumpToDate(new Date())}>
            {ur ? "آج پر جائیں" : "Jump to Today"}
          </button>
        </div>

        {/* Selected Dual Date Banner */}
        <div
          style={{
            background: "linear-gradient(125deg, var(--emerald-950), var(--emerald-800))",
            color: "#ffffff",
            borderRadius: "var(--radius)",
            padding: "18px 20px",
            marginBottom: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            border: "1px solid var(--gold-500)",
          }}
        >
          <div>
            <span
              style={{
                display: "inline-block",
                fontSize: "0.72rem",
                fontWeight: 700,
                padding: "3px 10px",
                borderRadius: 99,
                background: "rgba(255,255,255,0.16)",
                marginBottom: 6,
              }}
            >
              {dayDiff === 0
                ? ur
                  ? "آج کی تاریخ"
                  : "Today"
                : dayDiff > 0
                  ? ur
                    ? `${dayDiff} دن بعد`
                    : `${dayDiff} day(s) ahead`
                  : ur
                    ? `${Math.abs(dayDiff)} دن پہلے`
                    : `${Math.abs(dayDiff)} day(s) ago`}
            </span>
            <div style={{ fontSize: "1.55rem", fontWeight: 700 }}>{formatHijriDate(selectedHijri, ur)}</div>
            <div style={{ opacity: 0.9, fontSize: "0.94rem", marginTop: 2 }}>{gregorianFormatted}</div>
          </div>
          <div style={{ textAlign: ur ? "left" : "right", fontSize: "0.8rem", opacity: 0.88 }}>
            {ur
              ? `مرکزی ترتیب: ${globalHijriOffset >= 0 ? `+${globalHijriOffset}` : globalHijriOffset} دن • ذاتی: ${personalOffset >= 0 ? `+${personalOffset}` : personalOffset} دن`
              : `Global offset: ${globalHijriOffset >= 0 ? `+${globalHijriOffset}` : globalHijriOffset}d • Personal: ${personalOffset >= 0 ? `+${personalOffset}` : personalOffset}d`}
          </div>
        </div>

        {/* Dual Picker Controls */}
        <div
          style={{
            background: "var(--bg)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            padding: 14,
            marginBottom: 16,
          }}
        >
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <button
              type="button"
              className={`btn btn-sm ${pickerMode === "gregorian" ? "btn-emerald" : "btn-outline"}`}
              onClick={() => setPickerMode("gregorian")}
            >
              {ur ? "عیسوی تاریخ چنیں (Gregorian)" : "Pick Gregorian (Esvi) Date"}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${pickerMode === "hijri" ? "btn-emerald" : "btn-outline"}`}
              onClick={() => setPickerMode("hijri")}
            >
              {ur ? "ہجری تاریخ چنیں (Hijri)" : "Pick Hijri Date"}
            </button>
          </div>

          {pickerMode === "gregorian" ? (
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <label htmlFor="esvi-date-picker" style={{ fontSize: "0.86rem", fontWeight: 600, color: "var(--text)" }}>
                {ur ? "عیسوی تاریخ:" : "Gregorian Date:"}
              </label>
              <input
                id="esvi-date-picker"
                type="date"
                value={formatDateInputValue(selectedDate)}
                onChange={(e) => handleGregorianInput(e.target.value)}
                style={{
                  padding: "9px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  color: "var(--text)",
                  fontSize: "0.94rem",
                }}
              />
            </div>
          ) : (
            <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.8rem", fontWeight: 600 }}>
                {ur ? "دن" : "Day"}
                <select
                  value={Math.min(draftHijriDay, maxDraftDays)}
                  onChange={(e) => handleHijriApply(draftHijriYear, draftHijriMonth, Number(e.target.value))}
                  style={{
                    padding: "9px 10px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    color: "var(--text)",
                  }}
                >
                  {Array.from({ length: maxDraftDays }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.8rem", fontWeight: 600 }}>
                {ur ? "ہجری مہینہ" : "Hijri Month"}
                <select
                  value={draftHijriMonth}
                  onChange={(e) => handleHijriApply(draftHijriYear, Number(e.target.value), draftHijriDay)}
                  style={{
                    padding: "9px 10px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    color: "var(--text)",
                  }}
                >
                  {(ur ? HIJRI_MONTHS_UR : HIJRI_MONTHS_EN).map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {idx + 1}. {name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.8rem", fontWeight: 600 }}>
                {ur ? "ہجری سال" : "Hijri Year"}
                <select
                  value={draftHijriYear}
                  onChange={(e) => handleHijriApply(Number(e.target.value), draftHijriMonth, draftHijriDay)}
                  style={{
                    padding: "9px 10px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    color: "var(--text)",
                  }}
                >
                  {Array.from({ length: 151 }, (_, i) => 1350 + i).map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} {ur ? "ھ" : "AH"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        {/* Interactive Monthly Grid */}
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            padding: 12,
            background: "var(--surface)",
            marginBottom: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-label="Previous month"
              onClick={() => {
                if (displayMonth === 0) {
                  setDisplayMonth(11);
                  setDisplayYear((y) => y - 1);
                } else {
                  setDisplayMonth((m) => m - 1);
                }
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontWeight: 700, color: "var(--emerald-900)" }}>
                {(ur ? GREG_MONTHS_UR : GREG_MONTHS_EN)[displayMonth]} {displayYear}
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--muted)", fontWeight: 600 }}>{monthHijriSpan}</div>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-label="Next month"
              onClick={() => {
                if (displayMonth === 11) {
                  setDisplayMonth(0);
                  setDisplayYear((y) => y + 1);
                } else {
                  setDisplayMonth((m) => m + 1);
                }
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 6 }}>
            {weekLabels.map((lbl) => (
              <div
                key={lbl}
                style={{ textAlign: "center", fontSize: "0.74rem", fontWeight: 700, color: "var(--muted)" }}
              >
                {ur ? lbl : lbl.slice(0, 3)}
              </div>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
            {cells.map((cell) => {
              const bg = cell.isSelected
                ? "var(--emerald-900)"
                : cell.isToday
                  ? "var(--gold-100)"
                  : cell.isCurrentMonth
                    ? "var(--bg)"
                    : "transparent";
              const color = cell.isSelected ? "#ffffff" : "var(--text)";
              return (
                <button
                  key={`${cell.gYear}-${cell.gMonth}-${cell.gDay}`}
                  type="button"
                  onClick={() => jumpToDate(new Date(cell.gYear, cell.gMonth, cell.gDay, 12, 0, 0))}
                  style={{
                    borderRadius: 10,
                    border: cell.isSelected || cell.isToday ? "1.5px solid var(--gold-500)" : "1px solid transparent",
                    background: bg,
                    color,
                    opacity: cell.isCurrentMonth || cell.isSelected ? 1 : 0.42,
                    padding: "7px 2px",
                    minHeight: 48,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: "transform 0.14s ease, background-color 0.2s ease",
                  }}
                >
                  <span style={{ fontSize: "0.86rem", fontWeight: cell.isSelected || cell.isToday ? 700 : 500 }}>
                    {cell.gDay}
                  </span>
                  <span
                    style={{
                      fontSize: "0.68rem",
                      fontWeight: 600,
                      color: cell.isSelected ? "var(--gold-100)" : "var(--muted)",
                    }}
                  >
                    {cell.hijri.day}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Personal Offset Controls */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
            {ur ? "اپنی ڈیوائس کے لیے چاند کے حساب سے ایڈجسٹمنٹ:" : "Personal moon-sighting adjustment:"}
          </span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[-2, -1, 0, 1, 2].map((off) => (
              <button
                key={off}
                type="button"
                className={`btn btn-sm ${personalOffset === off ? "btn-gold" : "btn-outline"}`}
                onClick={() => setPersonalOffset(off)}
              >
                {off > 0 ? `+${off}` : off} {ur ? "دن" : "d"}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
