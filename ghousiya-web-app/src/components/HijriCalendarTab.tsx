import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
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

const OFFSET_KEY = "ghousiya_web_hijri_offset";

export function HijriCalendarTab({ ur, globalHijriOffset = 0 }: { ur: boolean; globalHijriOffset?: number }) {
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
    localStorage.setItem(OFFSET_KEY, String(personalOffset));
  }, [personalOffset]);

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

  const weekLabels = ur ? WEEKDAYS_UR : WEEKDAYS_EN;
  const maxDraftDays = hijriMonthLength(draftHijriYear, draftHijriMonth);

  return (
    <section className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          <CalendarDays size={20} /> {ur ? "ہجری اور عیسوی کیلنڈر (تاریخ منتخب کریں)" : "Hijri & Gregorian (Esvi) Calendar"}
        </h2>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => jumpToDate(new Date())}>
          {ur ? "آج پر جائیں" : "Jump to Today"}
        </button>
      </div>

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
              ? ur ? "آج کی تاریخ" : "Today"
              : dayDiff > 0
                ? ur ? `${dayDiff} دن بعد` : `${dayDiff} day(s) ahead`
                : ur ? `${Math.abs(dayDiff)} دن پہلے` : `${Math.abs(dayDiff)} day(s) ago`}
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
                  <option key={d} value={d}>{d}</option>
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
                  <option key={name} value={idx + 1}>{idx + 1}. {name}</option>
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
                  <option key={yr} value={yr}>{yr} {ur ? "ھ" : "AH"}</option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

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
            <div key={lbl} style={{ textAlign: "center", fontSize: "0.74rem", fontWeight: 700, color: "var(--muted)" }}>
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
  );
}
