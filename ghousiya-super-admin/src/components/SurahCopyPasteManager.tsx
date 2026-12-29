import { FormEvent, useMemo, useRef, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { BookOpen, Eye, EyeOff, Pencil, Plus, Save, Search, Scissors, Trash2, X } from "lucide-react";
import { db } from "../firebase";
import type { Language, QuranSurahAyah, QuranSurahRecord } from "../types";

interface SurahMetaPreset {
  number: number;
  ar: string;
  en: string;
  tr: string;
  rt: "Meccan" | "Medinan";
  juz: number;
}

const SURAH_PRESETS: SurahMetaPreset[] = [
  { number: 1, ar: "الفاتحة", en: "Al-Fatihah", tr: "The Opening", rt: "Meccan", juz: 1 },
  { number: 2, ar: "البقرة", en: "Al-Baqarah", tr: "The Cow", rt: "Medinan", juz: 1 },
  { number: 3, ar: "آل عمران", en: "Ali 'Imran", tr: "Family of Imran", rt: "Medinan", juz: 3 },
  { number: 4, ar: "النساء", en: "An-Nisa", tr: "The Women", rt: "Medinan", juz: 4 },
  { number: 5, ar: "المائدة", en: "Al-Ma'idah", tr: "The Table Spread", rt: "Medinan", juz: 6 },
  { number: 6, ar: "الأنعام", en: "Al-An'am", tr: "The Cattle", rt: "Meccan", juz: 7 },
  { number: 7, ar: "الأعراف", en: "Al-A'raf", tr: "The Heights", rt: "Meccan", juz: 8 },
  { number: 8, ar: "الأنفال", en: "Al-Anfal", tr: "The Spoils of War", rt: "Medinan", juz: 9 },
  { number: 9, ar: "التوبة", en: "At-Tawbah", tr: "The Repentance", rt: "Medinan", juz: 10 },
  { number: 10, ar: "يونس", en: "Yunus", tr: "Jonah", rt: "Meccan", juz: 11 },
  { number: 11, ar: "هود", en: "Hud", tr: "Hud", rt: "Meccan", juz: 11 },
  { number: 12, ar: "يوسف", en: "Yusuf", tr: "Joseph", rt: "Meccan", juz: 12 },
  { number: 13, ar: "الرعد", en: "Ar-Ra'd", tr: "The Thunder", rt: "Medinan", juz: 13 },
  { number: 14, ar: "إبراهيم", en: "Ibrahim", tr: "Abraham", rt: "Meccan", juz: 13 },
  { number: 15, ar: "الحجر", en: "Al-Hijr", tr: "The Rocky Tract", rt: "Meccan", juz: 14 },
  { number: 16, ar: "النحل", en: "An-Nahl", tr: "The Bee", rt: "Meccan", juz: 14 },
  { number: 17, ar: "الإسراء", en: "Al-Isra", tr: "The Night Journey", rt: "Meccan", juz: 15 },
  { number: 18, ar: "الكهف", en: "Al-Kahf", tr: "The Cave", rt: "Meccan", juz: 15 },
  { number: 19, ar: "مريم", en: "Maryam", tr: "Mary", rt: "Meccan", juz: 16 },
  { number: 20, ar: "طه", en: "Taha", tr: "Ta-Ha", rt: "Meccan", juz: 16 },
  { number: 21, ar: "الأنبياء", en: "Al-Anbya", tr: "The Prophets", rt: "Meccan", juz: 17 },
  { number: 22, ar: "الحج", en: "Al-Hajj", tr: "The Pilgrimage", rt: "Medinan", juz: 17 },
  { number: 23, ar: "المؤمنون", en: "Al-Mu'minun", tr: "The Believers", rt: "Meccan", juz: 18 },
  { number: 24, ar: "النور", en: "An-Nur", tr: "The Light", rt: "Medinan", juz: 18 },
  { number: 25, ar: "الفرقان", en: "Al-Furqan", tr: "The Criterion", rt: "Meccan", juz: 18 },
  { number: 26, ar: "الشعراء", en: "Ash-Shu'ara", tr: "The Poets", rt: "Meccan", juz: 19 },
  { number: 27, ar: "النمل", en: "An-Naml", tr: "The Ant", rt: "Meccan", juz: 19 },
  { number: 28, ar: "القصص", en: "Al-Qasas", tr: "The Stories", rt: "Meccan", juz: 20 },
  { number: 29, ar: "العنكبوت", en: "Al-'Ankabut", tr: "The Spider", rt: "Meccan", juz: 20 },
  { number: 30, ar: "الروم", en: "Ar-Rum", tr: "The Romans", rt: "Meccan", juz: 21 },
  { number: 31, ar: "لقمان", en: "Luqman", tr: "Luqman", rt: "Meccan", juz: 21 },
  { number: 32, ar: "السجدة", en: "As-Sajdah", tr: "The Prostration", rt: "Meccan", juz: 21 },
  { number: 33, ar: "الأحزاب", en: "Al-Ahzab", tr: "The Combined Forces", rt: "Medinan", juz: 21 },
  { number: 34, ar: "سبأ", en: "Saba", tr: "Sheba", rt: "Meccan", juz: 22 },
  { number: 35, ar: "فاطر", en: "Fatir", tr: "Originator", rt: "Meccan", juz: 22 },
  { number: 36, ar: "يس", en: "Ya-Sin", tr: "Ya Sin", rt: "Meccan", juz: 22 },
  { number: 37, ar: "الصافات", en: "As-Saffat", tr: "Those Who Set the Ranks", rt: "Meccan", juz: 23 },
  { number: 38, ar: "ص", en: "Sad", tr: "Sad", rt: "Meccan", juz: 23 },
  { number: 39, ar: "الزمر", en: "Az-Zumar", tr: "The Troops", rt: "Meccan", juz: 23 },
  { number: 40, ar: "غافر", en: "Ghafir", tr: "The Forgiver", rt: "Meccan", juz: 24 },
  { number: 41, ar: "فصلت", en: "Fussilat", tr: "Explained in Detail", rt: "Meccan", juz: 24 },
  { number: 42, ar: "الشورى", en: "Ash-Shuraa", tr: "The Consultation", rt: "Meccan", juz: 25 },
  { number: 43, ar: "الزخرف", en: "Az-Zukhruf", tr: "The Ornaments of Gold", rt: "Meccan", juz: 25 },
  { number: 44, ar: "الدخان", en: "Ad-Dukhan", tr: "The Smoke", rt: "Meccan", juz: 25 },
  { number: 45, ar: "الجاثية", en: "Al-Jathiyah", tr: "The Crouching", rt: "Meccan", juz: 25 },
  { number: 46, ar: "الأحقاف", en: "Al-Ahqaf", tr: "The Wind-Curved Sandhills", rt: "Meccan", juz: 26 },
  { number: 47, ar: "محمد", en: "Muhammad", tr: "Muhammad", rt: "Medinan", juz: 26 },
  { number: 48, ar: "الفتح", en: "Al-Fath", tr: "The Victory", rt: "Medinan", juz: 26 },
  { number: 49, ar: "الحجرات", en: "Al-Hujurat", tr: "The Rooms", rt: "Medinan", juz: 26 },
  { number: 50, ar: "ق", en: "Qaf", tr: "Qaf", rt: "Meccan", juz: 26 },
  { number: 51, ar: "الذاريات", en: "Adh-Dhariyat", tr: "The Winnowing Winds", rt: "Meccan", juz: 26 },
  { number: 52, ar: "الطور", en: "At-Tur", tr: "The Mount", rt: "Meccan", juz: 27 },
  { number: 53, ar: "النجم", en: "An-Najm", tr: "The Star", rt: "Meccan", juz: 27 },
  { number: 54, ar: "القمر", en: "Al-Qamar", tr: "The Moon", rt: "Meccan", juz: 27 },
  { number: 55, ar: "الرحمن", en: "Ar-Rahman", tr: "The Beneficent", rt: "Medinan", juz: 27 },
  { number: 56, ar: "الواقعة", en: "Al-Waqi'ah", tr: "The Inevitable", rt: "Meccan", juz: 27 },
  { number: 57, ar: "الحديد", en: "Al-Hadid", tr: "The Iron", rt: "Medinan", juz: 27 },
  { number: 58, ar: "المجادلة", en: "Al-Mujadila", tr: "The Pleading Woman", rt: "Medinan", juz: 28 },
  { number: 59, ar: "الحشر", en: "Al-Hashr", tr: "The Exile", rt: "Medinan", juz: 28 },
  { number: 60, ar: "الممتحنة", en: "Al-Mumtahanah", tr: "She That Is Examined", rt: "Medinan", juz: 28 },
  { number: 61, ar: "الصف", en: "As-Saf", tr: "The Ranks", rt: "Medinan", juz: 28 },
  { number: 62, ar: "الجمعة", en: "Al-Jumu'ah", tr: "The Congregation", rt: "Medinan", juz: 28 },
  { number: 63, ar: "المنافقون", en: "Al-Munafiqun", tr: "The Hypocrites", rt: "Medinan", juz: 28 },
  { number: 64, ar: "التغابن", en: "At-Taghabun", tr: "Mutual Disillusion", rt: "Medinan", juz: 28 },
  { number: 65, ar: "الطلاق", en: "At-Talaq", tr: "The Divorce", rt: "Medinan", juz: 28 },
  { number: 66, ar: "التحريم", en: "At-Tahrim", tr: "The Prohibition", rt: "Medinan", juz: 28 },
  { number: 67, ar: "الملك", en: "Al-Mulk", tr: "The Sovereignty", rt: "Meccan", juz: 29 },
  { number: 68, ar: "القلم", en: "Al-Qalam", tr: "The Pen", rt: "Meccan", juz: 29 },
  { number: 69, ar: "الحاقة", en: "Al-Haqqah", tr: "The Reality", rt: "Meccan", juz: 29 },
  { number: 70, ar: "المعارج", en: "Al-Ma'arij", tr: "The Ascending Stairways", rt: "Meccan", juz: 29 },
  { number: 71, ar: "نوح", en: "Nuh", tr: "Noah", rt: "Meccan", juz: 29 },
  { number: 72, ar: "الجن", en: "Al-Jinn", tr: "The Jinn", rt: "Meccan", juz: 29 },
  { number: 73, ar: "المزمل", en: "Al-Muzzammil", tr: "The Enshrouded One", rt: "Meccan", juz: 29 },
  { number: 74, ar: "المدثر", en: "Al-Muddaththir", tr: "The Cloaked One", rt: "Meccan", juz: 29 },
  { number: 75, ar: "القيامة", en: "Al-Qiyamah", tr: "The Resurrection", rt: "Meccan", juz: 29 },
  { number: 76, ar: "الإنسان", en: "Al-Insan", tr: "The Man", rt: "Medinan", juz: 29 },
  { number: 77, ar: "المرسلات", en: "Al-Mursalat", tr: "The Emissaries", rt: "Meccan", juz: 29 },
  { number: 78, ar: "النبأ", en: "An-Naba", tr: "The Tidings", rt: "Meccan", juz: 30 },
  { number: 79, ar: "النازعات", en: "An-Nazi'at", tr: "Those Who Drag Forth", rt: "Meccan", juz: 30 },
  { number: 80, ar: "عبس", en: "'Abasa", tr: "He Frowned", rt: "Meccan", juz: 30 },
  { number: 81, ar: "التكوير", en: "At-Takwir", tr: "The Overthrowing", rt: "Meccan", juz: 30 },
  { number: 82, ar: "الإنفطار", en: "Al-Infitar", tr: "The Cleaving", rt: "Meccan", juz: 30 },
  { number: 83, ar: "المطففين", en: "Al-Mutaffifin", tr: "The Defrauding", rt: "Meccan", juz: 30 },
  { number: 84, ar: "الإنشقاق", en: "Al-Inshiqaq", tr: "The Sundering", rt: "Meccan", juz: 30 },
  { number: 85, ar: "البروج", en: "Al-Buruj", tr: "The Mansions of the Stars", rt: "Meccan", juz: 30 },
  { number: 86, ar: "الطارق", en: "At-Tariq", tr: "The Nightcommer", rt: "Meccan", juz: 30 },
  { number: 87, ar: "الأعلى", en: "Al-A'la", tr: "The Most High", rt: "Meccan", juz: 30 },
  { number: 88, ar: "الغاشية", en: "Al-Ghashiyah", tr: "The Overwhelming", rt: "Meccan", juz: 30 },
  { number: 89, ar: "الفجر", en: "Al-Fajr", tr: "The Dawn", rt: "Meccan", juz: 30 },
  { number: 90, ar: "البلد", en: "Al-Balad", tr: "The City", rt: "Meccan", juz: 30 },
  { number: 91, ar: "الشمس", en: "Ash-Shams", tr: "The Sun", rt: "Meccan", juz: 30 },
  { number: 92, ar: "الليل", en: "Al-Layl", tr: "The Night", rt: "Meccan", juz: 30 },
  { number: 93, ar: "الضحى", en: "Ad-Duhaa", tr: "The Morning Hours", rt: "Meccan", juz: 30 },
  { number: 94, ar: "الشرح", en: "Ash-Sharh", tr: "The Relief", rt: "Meccan", juz: 30 },
  { number: 95, ar: "التين", en: "At-Tin", tr: "The Fig", rt: "Meccan", juz: 30 },
  { number: 96, ar: "العلق", en: "Al-'Alaq", tr: "The Clot", rt: "Meccan", juz: 30 },
  { number: 97, ar: "القدر", en: "Al-Qadr", tr: "The Power", rt: "Meccan", juz: 30 },
  { number: 98, ar: "البينة", en: "Al-Bayyinah", tr: "The Clear Proof", rt: "Medinan", juz: 30 },
  { number: 99, ar: "الزلزلة", en: "Az-Zalzalah", tr: "The Earthquake", rt: "Medinan", juz: 30 },
  { number: 100, ar: "العاديات", en: "Al-'Adiyat", tr: "The Courser", rt: "Meccan", juz: 30 },
  { number: 101, ar: "القارعة", en: "Al-Qari'ah", tr: "The Calamity", rt: "Meccan", juz: 30 },
  { number: 102, ar: "التكاثر", en: "At-Takathur", tr: "The Rivalry", rt: "Meccan", juz: 30 },
  { number: 103, ar: "العصر", en: "Al-'Asr", tr: "The Declining Day", rt: "Meccan", juz: 30 },
  { number: 104, ar: "الهمزة", en: "Al-Humazah", tr: "The Traducer", rt: "Meccan", juz: 30 },
  { number: 105, ar: "الفيل", en: "Al-Fil", tr: "The Elephant", rt: "Meccan", juz: 30 },
  { number: 106, ar: "قريش", en: "Quraysh", tr: "Quraysh", rt: "Meccan", juz: 30 },
  { number: 107, ar: "الماعون", en: "Al-Ma'un", tr: "Small Kindnesses", rt: "Meccan", juz: 30 },
  { number: 108, ar: "الكوثر", en: "Al-Kawthar", tr: "The Abundance", rt: "Meccan", juz: 30 },
  { number: 109, ar: "الكافرون", en: "Al-Kafirun", tr: "The Disbelievers", rt: "Meccan", juz: 30 },
  { number: 110, ar: "النصر", en: "An-Nasr", tr: "The Divine Support", rt: "Medinan", juz: 30 },
  { number: 111, ar: "المسد", en: "Al-Masad", tr: "The Palm Fiber", rt: "Meccan", juz: 30 },
  { number: 112, ar: "الإخلاص", en: "Al-Ikhlas", tr: "The Sincerity", rt: "Meccan", juz: 30 },
  { number: 113, ar: "الفلق", en: "Al-Falaq", tr: "The Daybreak", rt: "Meccan", juz: 30 },
  { number: 114, ar: "الناس", en: "An-Nas", tr: "Mankind", rt: "Meccan", juz: 30 },
];

function stripLeadingNumber(line: string): string {
  return line
    .replace(/^\s*(?:\([\d٠-٩]+\)|﴿[\d٠-٩]+﴾|[\d٠-٩]+[.)\-:،])\s*/, "")
    .replace(/\s*[﴿(][\d٠-٩]+[﴾)]\s*$/, "")
    .trim();
}

function splitByAyahMarkers(raw: string): string {
  return raw
    .replace(/\u06DD[\d٠-٩]*/g, "\n")
    .replace(/﴿[\d٠-٩]+﴾/g, "\n")
    .split(/\r?\n/)
    .map((line) => stripLeadingNumber(line))
    .filter((line) => line.length > 0)
    .join("\n");
}

function parseAyahLines(arabicBlock: string, translationBlock: string, defaultJuz: number): QuranSurahAyah[] {
  const arLines = arabicBlock
    .split(/\r?\n/)
    .map((line) => stripLeadingNumber(line))
    .filter((line) => line.length > 0);
  const trLines = translationBlock
    .split(/\r?\n/)
    .map((line) => stripLeadingNumber(line))
    .filter((line) => line.length > 0);
  const safeJuz = Math.max(1, Math.min(30, Math.round(defaultJuz) || 1));

  return arLines.slice(0, 300).map((text, idx) => ({
    numberInSurah: idx + 1,
    text,
    juz: safeJuz,
    translation: trLines[idx] ? trLines[idx] : null,
  }));
}

export function SurahCopyPasteManager({
  customSurahs,
  actorUid,
  actorEmail,
  lang,
  onNotify,
}: {
  customSurahs: QuranSurahRecord[];
  actorUid: string;
  actorEmail: string;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const ur = lang === "ur";
  const formRef = useRef<HTMLDivElement | null>(null);

  const [editingNumber, setEditingNumber] = useState<number | null>(null);
  const [surahNumber, setSurahNumber] = useState<number>(1);
  const [nameArabic, setNameArabic] = useState<string>(SURAH_PRESETS[0].ar);
  const [nameEnglish, setNameEnglish] = useState<string>(SURAH_PRESETS[0].en);
  const [meaning, setMeaning] = useState<string>(SURAH_PRESETS[0].tr);
  const [revelationType, setRevelationType] = useState<"Meccan" | "Medinan">(SURAH_PRESETS[0].rt);
  const [defaultJuz, setDefaultJuz] = useState<number>(SURAH_PRESETS[0].juz);
  const [ayahsText, setAyahsText] = useState<string>("");
  const [translationText, setTranslationText] = useState<string>("");
  const [active, setActive] = useState<boolean>(true);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");

  const parsedAyahs = useMemo(
    () => parseAyahLines(ayahsText, translationText, defaultJuz),
    [ayahsText, translationText, defaultJuz]
  );

  const sortedCustomSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...customSurahs]
      .filter((s) => {
        if (!q) return true;
        return (
          String(s.number) === q ||
          s.nameEnglish.toLowerCase().includes(q) ||
          s.nameArabic.includes(q) ||
          (s.englishNameTranslation || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.number - b.number);
  }, [customSurahs, search]);

  const applyPreset = (num: number) => {
    const preset = SURAH_PRESETS.find((p) => p.number === num);
    setSurahNumber(num);
    if (preset) {
      setNameArabic(preset.ar);
      setNameEnglish(preset.en);
      setMeaning(preset.tr);
      setRevelationType(preset.rt);
      setDefaultJuz(preset.juz);
    }
    const existing = customSurahs.find((s) => s.number === num);
    if (existing) {
      setEditingNumber(existing.number);
      setNameArabic(existing.nameArabic);
      setNameEnglish(existing.nameEnglish);
      setMeaning(existing.englishNameTranslation || "");
      setRevelationType(existing.revelationType);
      setDefaultJuz(existing.ayahs[0]?.juz || preset?.juz || 1);
      setAyahsText(existing.ayahs.map((a) => a.text).join("\n"));
      setTranslationText(existing.ayahs.map((a) => a.translation || "").some(Boolean) ? existing.ayahs.map((a) => a.translation || "").join("\n") : "");
      setActive(Boolean(existing.active));
    } else {
      setEditingNumber(null);
    }
  };

  const resetForm = () => {
    setEditingNumber(null);
    setAyahsText("");
    setTranslationText("");
    setShowPreview(false);
    setActive(true);
  };

  const handleEdit = (s: QuranSurahRecord) => {
    setEditingNumber(s.number);
    setSurahNumber(s.number);
    setNameArabic(s.nameArabic);
    setNameEnglish(s.nameEnglish);
    setMeaning(s.englishNameTranslation || "");
    setRevelationType(s.revelationType);
    setDefaultJuz(s.ayahs[0]?.juz || 1);
    setAyahsText(s.ayahs.map((a) => a.text).join("\n"));
    setTranslationText(
      s.ayahs.some((a) => a.translation?.trim())
        ? s.ayahs.map((a) => a.translation || "").join("\n")
        : ""
    );
    setActive(Boolean(s.active));
    setShowPreview(false);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const safeNum = Math.max(1, Math.min(114, Math.round(Number(surahNumber) || 1)));
    const cleanAr = nameArabic.trim().slice(0, 100);
    const cleanEn = nameEnglish.trim().slice(0, 100);
    if (!cleanAr || !cleanEn) {
      onNotify(ur ? "سورہ کا عربی اور انگریزی نام درج کریں۔" : "Please enter both Arabic and English Surah names.", true);
      return;
    }
    if (parsedAyahs.length === 0) {
      onNotify(ur ? "کم از کم ایک آیت پیسٹ کریں (ہر لائن پر ایک آیت)۔" : "Please paste at least one Ayah (one per line).", true);
      return;
    }

    setSaving(true);
    try {
      const docId = String(safeNum);
      const existing = customSurahs.find((s) => s.number === safeNum);
      const payload = {
        number: safeNum,
        nameArabic: cleanAr,
        nameEnglish: cleanEn,
        englishNameTranslation: meaning.trim().slice(0, 120) || null,
        revelationType,
        ayahs: parsedAyahs.map((a) => ({
          numberInSurah: a.numberInSurah,
          text: a.text,
          juz: a.juz,
          ...(a.translation ? { translation: a.translation } : {}),
        })),
        ayahCount: parsedAyahs.length,
        active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };

      if (existing) {
        await updateDoc(doc(db, "quran_surahs", docId), payload);
      } else {
        await setDoc(doc(db, "quran_surahs", docId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: existing ? "UPDATE_CUSTOM_SURAH" : "CREATE_CUSTOM_SURAH",
        targetCollection: "quran_surahs",
        targetId: docId,
        summary: `Saved Surah #${safeNum} ${cleanEn} (${parsedAyahs.length} Ayahs)`,
        createdAt: serverTimestamp(),
      }).catch(() => {});

      onNotify(
        ur
          ? `سورہ #${safeNum} ${cleanAr} (${parsedAyahs.length} آیات) ویب اور ایپ پر لائیو محفوظ ہو گئی!`
          : `Surah #${safeNum} ${cleanEn} (${parsedAyahs.length} Ayahs) saved live to Web & Android!`
      );
      resetForm();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save Surah.", true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (s: QuranSurahRecord) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "quran_surahs", String(s.number)), {
        active: !s.active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      onNotify(!s.active ? `Surah #${s.number} enabled live.` : `Surah #${s.number} hidden from custom overrides.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update Surah status.", true);
    }
  };

  const handleDelete = async (s: QuranSurahRecord) => {
    if (!db) return;
    if (
      !window.confirm(
        ur
          ? `سورہ #${s.number} (${s.nameEnglish}) کو حذف کریں؟`
          : `Delete custom Surah #${s.number} (${s.nameEnglish})?`
      )
    ) {
      return;
    }
    try {
      await deleteDoc(doc(db, "quran_surahs", String(s.number)));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_CUSTOM_SURAH",
        targetCollection: "quran_surahs",
        targetId: String(s.number),
        summary: `Deleted custom Surah #${s.number} ${s.nameEnglish}`,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      if (editingNumber === s.number) resetForm();
      onNotify(ur ? "کسٹم سورہ حذف کر دی گئی۔" : "Custom Surah deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete Surah.", true);
    }
  };

  return (
    <div ref={formRef} className="card" style={{ marginTop: 20, border: "1px solid var(--emerald-800)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
        <div>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <BookOpen size={18} />
            {ur ? "ایک ایک سورہ کاپی پیسٹ کرکے شامل کریں" : "Add / Edit Individual Surah (Copy-Paste)"}
          </h3>
          <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "var(--muted)" }}>
            {ur
              ? "ہر لائن پر ایک آیت پیسٹ کریں اور محفوظ کرنے سے پہلے لائیو پریویو چیک کریں۔ یہ سورہ ویب اور اینڈرائیڈ ایپ پر آفیشل بیج کے ساتھ فوری اپ ڈیٹ ہوگی۔"
              : "Paste one Ayah per line (or use Auto-Split by Ayah markers) and visually verify before saving. Saved Surahs go live immediately on Web & Android."}
          </p>
        </div>
        {editingNumber && (
          <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>
            <X size={14} /> {ur ? "منسوخ" : "Cancel Edit"}
          </button>
        )}
      </div>

      <form onSubmit={handleSave}>
        <div className="form-grid">
          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label>{ur ? "سورہ منتخب کریں (1 سے 114 — نام خودکار بھر جائیں گے)" : "Select Surah (1–114 — auto-fills names & metadata)"}</label>
            <select
              value={surahNumber}
              onChange={(e) => applyPreset(Number(e.target.value))}
            >
              {SURAH_PRESETS.map((p) => {
                const exists = customSurahs.some((s) => s.number === p.number);
                return (
                  <option key={p.number} value={p.number}>
                    {p.number}. {p.en} — {p.ar} ({p.rt}){exists ? " ★ Saved" : ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="field">
            <label>{ur ? "عربی نام *" : "Arabic Name *"}</label>
            <input dir="rtl" value={nameArabic} onChange={(e) => setNameArabic(e.target.value)} required />
          </div>

          <div className="field">
            <label>{ur ? "انگریزی نام *" : "English Name *"}</label>
            <input value={nameEnglish} onChange={(e) => setNameEnglish(e.target.value)} required />
          </div>

          <div className="field">
            <label>{ur ? "مفہوم / ترجمہ نام (اختیاری)" : "Meaning (optional)"}</label>
            <input value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="e.g. The Opening" />
          </div>

          <div className="field">
            <label>{ur ? "نزول (مکی / مدنی)" : "Revelation Type"}</label>
            <select value={revelationType} onChange={(e) => setRevelationType(e.target.value as "Meccan" | "Medinan")}>
              <option value="Meccan">Meccan (مکی)</option>
              <option value="Medinan">Medinan (مدنی)</option>
            </select>
          </div>

          <div className="field">
            <label>{ur ? "پارہ نمبر (Juz)" : "Starting Juz / Para (1–30)"}</label>
            <input
              type="number"
              min={1}
              max={30}
              value={defaultJuz}
              onChange={(e) => setDefaultJuz(Number(e.target.value))}
            />
          </div>

          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
              <label style={{ margin: 0 }}>
                {ur ? `آیات پیسٹ کریں — ہر لائن پر ایک آیت (${parsedAyahs.length} آیات ملیں) *` : `Paste Arabic Ayahs — one Ayah per line (${parsedAyahs.length} detected) *`}
              </label>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setAyahsText((prev) => splitByAyahMarkers(prev))}
                >
                  <Scissors size={13} /> {ur ? "آیت نشانات سے الگ کریں" : "Auto-Split by ۝ / ﴿﴾"}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowPreview((v) => !v)}
                >
                  <Eye size={13} /> {showPreview ? (ur ? "پریویو چھپائیں" : "Hide Preview") : ur ? "لائیو پریویو" : "Preview Ayahs"}
                </button>
              </div>
            </div>
            <textarea
              dir="rtl"
              rows={8}
              value={ayahsText}
              onChange={(e) => setAyahsText(e.target.value)}
              placeholder={"بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\nالْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ\nالرَّحْمَٰنِ الرَّحِيمِ"}
              style={{ fontSize: "1.18rem", lineHeight: 2.0, fontFamily: "Amiri, 'Traditional Arabic', serif" }}
              required
            />
          </div>

          <div className="field" style={{ gridColumn: "1 / -1" }}>
            <label>
              {ur
                ? "اردو / انگریزی ترجمہ (اختیاری — ہر لائن اسی ترتیب سے آیت کے نیچے نظر آئے گی)"
                : "Translation Lines (optional — matched line-by-line beneath each Arabic Ayah)"}
            </label>
            <textarea
              dir={ur ? "rtl" : "auto"}
              rows={4}
              value={translationText}
              onChange={(e) => setTranslationText(e.target.value)}
              placeholder={ur ? "ہر لائن پر متعلقہ آیت کا ترجمہ پیسٹ کریں..." : "Paste matching translation line-by-line (optional)..."}
            />
          </div>
        </div>

        {showPreview && parsedAyahs.length > 0 && (
          <div
            style={{
              maxHeight: 320,
              overflowY: "auto",
              padding: 12,
              marginTop: 10,
              marginBottom: 12,
              borderRadius: 12,
              background: "#faf7f2",
              border: "1px solid var(--border)",
              display: "grid",
              gap: 8,
            }}
          >
            {parsedAyahs.map((a) => (
              <div
                key={a.numberInSurah}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "#fff",
                  border: "1px solid var(--border)",
                }}
              >
                <span className="pill pill-approved" style={{ fontSize: "0.72rem" }}>
                  {surahNumber}:{a.numberInSurah} • Juz {a.juz}
                </span>
                <div dir="rtl" style={{ fontSize: "1.2rem", lineHeight: 1.9, marginTop: 6, color: "var(--emerald-950)" }}>
                  {a.text}
                </div>
                {a.translation && (
                  <div dir="auto" style={{ fontSize: "0.9rem", color: "var(--muted)", marginTop: 4 }}>
                    {a.translation}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="checkbox-row" style={{ marginTop: 8 }}>
          <label className="check-label">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            {ur ? "ویب اور اینڈرائیڈ ایپ پر فوری لائیو دکھائیں" : "Active & Live on Web App & Android App"}
          </label>
        </div>

        <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {editingNumber ? <Save size={16} /> : <Plus size={16} />}
            {saving
              ? ur ? "محفوظ ہو رہا ہے..." : "Saving..."
              : editingNumber
                ? ur ? "سورہ اپ ڈیٹ کریں" : `Update Surah #${surahNumber}`
                : ur ? "سورہ لائیو محفوظ کریں" : `Save Surah #${surahNumber} Live`}
          </button>
        </div>
      </form>

      <hr style={{ margin: "22px 0", border: "none", borderTop: "1px solid var(--border)" }} />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
        <h4 style={{ margin: 0 }}>
          {ur ? `محفوظ شدہ کسٹم سورتیں (${sortedCustomSurahs.length})` : `Saved Copy-Pasted Surahs (${sortedCustomSurahs.length})`}
        </h4>
        <div style={{ position: "relative" }}>
          <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ur ? "سورہ تلاش کریں..." : "Search Surah..."}
            style={{ paddingLeft: 30, minWidth: 190 }}
          />
        </div>
      </div>

      {sortedCustomSurahs.length === 0 ? (
        <div className="empty-state">
          {ur
            ? "ابھی تک کوئی سورہ الگ سے پیسٹ نہیں کی گئی۔ اوپر فارم سے کوئی بھی سورہ (1 تا 114) پیسٹ کرکے محفوظ کریں۔"
            : "No individual Surahs saved yet. Select any Surah above, paste its Ayahs, and save live."}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Surah</th>
                <th>Ayahs</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedCustomSurahs.map((s) => (
                <tr key={s.number}>
                  <td><strong>#{s.number}</strong></td>
                  <td>
                    <strong>{s.nameEnglish}</strong>{" "}
                    <span dir="rtl" style={{ color: "var(--primary)", fontWeight: 700, marginInlineStart: 6 }}>
                      {s.nameArabic}
                    </span>
                    <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                      {s.revelationType}
                      {s.englishNameTranslation ? ` • ${s.englishNameTranslation}` : ""}
                    </div>
                  </td>
                  <td>{s.ayahCount}</td>
                  <td>
                    <span className={`pill ${s.active ? "pill-approved" : "pill-neutral"}`}>
                      {s.active ? (ur ? "لائیو" : "Active") : ur ? "خفیہ" : "Hidden"}
                    </span>
                  </td>
                  <td>
                    <div className="actions-row">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEdit(s)}>
                        <Pencil size={13} /> {ur ? "ایڈٹ" : "Edit"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => void handleToggleActive(s)}
                        title={s.active ? "Hide" : "Show"}
                      >
                        {s.active ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleDelete(s)}>
                        <Trash2 size={13} />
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
  );
}
