export interface HijriDate {
  day: number;
  month: number; // 1..12
  year: number;
}

export interface CalendarCell {
  gYear: number;
  gMonth: number; // 0..11
  gDay: number;
  hijri: HijriDate;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
}

export const HIJRI_MONTHS_EN = [
  "Muharram",
  "Safar",
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  "Jumada al-Ula",
  "Jumada al-Thani",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhul Qa'dah",
  "Dhul Hijjah",
];

export const HIJRI_MONTHS_UR = [
  "محرم الحرام",
  "صفر المظفر",
  "ربیع الاول",
  "ربیع الثانی",
  "جمادی الاولیٰ",
  "جمادی الثانیہ",
  "رجب المرجب",
  "شعبان المعظم",
  "رمضان المبارک",
  "شوال المکرم",
  "ذی القعدہ",
  "ذی الحجہ",
];

export const GREG_MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const GREG_MONTHS_UR = [
  "جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون",
  "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر",
];

export const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAYS_UR = ["اتوار", "پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ"];

export function isHijriLeapYear(hijriYear: number): boolean {
  return ((11 * hijriYear + 14) % 30) < 11;
}

export function hijriMonthLength(hijriYear: number, hijriMonth: number): number {
  const m = Math.max(1, Math.min(12, hijriMonth));
  if (m % 2 === 1) return 30;
  if (m === 12 && isHijriLeapYear(hijriYear)) return 30;
  return 29;
}

export function gregorianToHijri(
  gYear: number,
  gMonthZeroBased: number,
  gDay: number,
  totalOffsetDays = 0
): HijriDate {
  const d = new Date(gYear, gMonthZeroBased, gDay, 12, 0, 0);
  d.setDate(d.getDate() + totalOffsetDays);
  let y = d.getFullYear();
  let m = d.getMonth() + 1;
  const day = d.getDate();

  if (m < 3) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;

  const z = Math.floor(jd + 0.5);
  let l = z - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.max(1, Math.min(12, Math.floor((24 * l) / 709)));
  const hDay = Math.max(1, Math.min(30, l - Math.floor((709 * month) / 24)));
  const year = 30 * n + j - 30;
  return { day: hDay, month, year };
}

export function hijriToGregorian(
  hijriYear: number,
  hijriMonth: number,
  hijriDay: number,
  totalOffsetDays = 0
): Date {
  const y = hijriYear;
  const m = Math.max(1, Math.min(12, hijriMonth));
  const d = Math.max(1, Math.min(hijriMonthLength(y, m), hijriDay));

  const jd =
    Math.floor((11 * y + 3) / 30) +
    354 * y +
    30 * m -
    Math.floor((m - 1) / 2) +
    d +
    1948440 -
    385;

  let l = jd + 68569;
  const n = Math.floor((4 * l) / 146097);
  l -= Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l + 1)) / 1461001);
  l = l - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l) / 2447);
  const gDay = l - Math.floor((2447 * j) / 80);
  l = Math.floor(j / 11);
  const gMonth = j + 2 - 12 * l;
  const gYear = 100 * (n - 49) + i + l;

  const result = new Date(gYear, gMonth - 1, gDay, 12, 0, 0);
  result.setDate(result.getDate() - totalOffsetDays);
  return result;
}

export function formatHijriDate(h: HijriDate, ur: boolean): string {
  const monthName = ur ? HIJRI_MONTHS_UR[h.month - 1] : HIJRI_MONTHS_EN[h.month - 1];
  return `${h.day} ${monthName} ${h.year} ${ur ? "ھ" : "AH"}`;
}

export function formatDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function buildMonthGrid(
  gYear: number,
  gMonthZeroBased: number,
  selected: Date,
  totalOffsetDays: number
): CalendarCell[] {
  const now = new Date();
  const first = new Date(gYear, gMonthZeroBased, 1, 12, 0, 0);
  const start = new Date(first);
  start.setDate(start.getDate() - first.getDay());

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cy = start.getFullYear();
    const cm = start.getMonth();
    const cd = start.getDate();
    cells.push({
      gYear: cy,
      gMonth: cm,
      gDay: cd,
      hijri: gregorianToHijri(cy, cm, cd, totalOffsetDays),
      isCurrentMonth: cy === gYear && cm === gMonthZeroBased,
      isToday: cy === now.getFullYear() && cm === now.getMonth() && cd === now.getDate(),
      isSelected: cy === selected.getFullYear() && cm === selected.getMonth() && cd === selected.getDate(),
    });
    start.setDate(start.getDate() + 1);
  }
  return cells;
}
