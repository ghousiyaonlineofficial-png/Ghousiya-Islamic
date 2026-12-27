import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bookmark, BookOpen, Minus, Plus, Search } from "lucide-react";

interface SurahSummary {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
  revelationType: string;
}

interface AyahItem {
  numberInSurah: number;
  text: string;
}

const BOOKMARK_KEY = "ghousiya_web_quran_bookmark";

export function QuranTab({ ur }: { ur: boolean }) {
  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedSurah, setSelectedSurah] = useState<SurahSummary | null>(null);
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loadingAyahs, setLoadingAyahs] = useState(false);
  const [fontSize, setFontSize] = useState(26);
  const [bookmark, setBookmark] = useState<number>(() => Number(localStorage.getItem(BOOKMARK_KEY) || 0));

  useEffect(() => {
    fetch("https://api.alquran.cloud/v1/surah")
      .then((r) => r.json())
      .then((json: { data?: SurahSummary[] }) => {
        setSurahs(Array.isArray(json.data) ? json.data : []);
        setError(null);
      })
      .catch(() => setError(ur ? "قرآن لسٹ لوڈ نہیں ہو سکی۔" : "Failed to load Surah list. Please check your internet connection."))
      .finally(() => setLoadingList(false));
  }, [ur]);

  const openSurah = async (surah: SurahSummary) => {
    setSelectedSurah(surah);
    setAyahs([]);
    setLoadingAyahs(true);
    setError(null);
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surah.number}/quran-uthmani`);
      const json = (await res.json()) as { data?: { ayahs?: AyahItem[] } };
      setAyahs(json.data?.ayahs || []);
      setBookmark(surah.number);
      localStorage.setItem(BOOKMARK_KEY, String(surah.number));
    } catch {
      setError(ur ? "آیات لوڈ کرنے میں مسئلہ آیا۔" : "Failed to load Surah text.");
    } finally {
      setLoadingAyahs(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return surahs.filter(
      (s) =>
        !q ||
        s.englishName.toLowerCase().includes(q) ||
        s.name.includes(q) ||
        String(s.number) === q
    );
  }, [surahs, search]);

  if (selectedSurah) {
    return (
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", borderBottom: "1px solid var(--border)", paddingBottom: 12, marginBottom: 16 }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedSurah(null)}>
            <ArrowLeft size={15} /> {ur ? "تمام سورتیں" : "All Surahs"}
          </button>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "var(--emerald-900)" }}>{selectedSurah.name}</div>
            <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
              {selectedSurah.englishName} • {selectedSurah.numberOfAyahs} {ur ? "آیات" : "Ayahs"}
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button type="button" className="btn btn-outline btn-sm" aria-label="Decrease font size" onClick={() => setFontSize((f) => Math.max(18, f - 2))}>
              <Minus size={14} />
            </button>
            <button type="button" className="btn btn-outline btn-sm" aria-label="Increase font size" onClick={() => setFontSize((f) => Math.min(40, f + 2))}>
              <Plus size={14} />
            </button>
          </div>
        </div>

        {selectedSurah.number !== 1 && selectedSurah.number !== 9 && (
          <div style={{ textAlign: "center", fontSize: fontSize + 2, color: "var(--emerald-900)", marginBottom: 18, fontWeight: 700 }}>
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </div>
        )}

        {error && <div className="empty-state">{error}</div>}
        {loadingAyahs ? (
          <div className="empty-state">{ur ? "سورت لوڈ ہو رہی ہے..." : "Loading Surah..."}</div>
        ) : (
          <div dir="rtl" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {ayahs.map((ayah) => (
              <div
                key={ayah.numberInSurah}
                style={{
                  fontSize,
                  lineHeight: 2.1,
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "var(--bg)",
                  border: "1px solid var(--border)",
                  fontFamily: "'Amiri', 'Noto Naskh Arabic', serif",
                }}
              >
                {ayah.text}{" "}
                <span
                  style={{
                    fontSize: "0.62em",
                    color: "var(--emerald-900)",
                    border: "1px solid var(--gold-500)",
                    borderRadius: "999px",
                    padding: "2px 8px",
                    background: "var(--gold-100)",
                    verticalAlign: "middle",
                  }}
                >
                  {ayah.numberInSurah}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <h2 className="section-title">
        <BookOpen size={20} /> {ur ? "القرآن الکریم (عربی)" : "Al-Quran (Arabic Uthmani)"}
      </h2>

      <div className="toolbar">
        <div style={{ position: "relative", flex: 1, minWidth: 220, display: "flex", alignItems: "center" }}>
          <Search size={16} style={{ position: "absolute", left: ur ? "auto" : 12, right: ur ? 12 : "auto", color: "var(--muted)" }} />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: ur ? 14 : 36, paddingRight: ur ? 36 : 14, width: "100%" }}
            placeholder={ur ? "سورت نمبر یا نام تلاش کریں..." : "Search Surah number or name..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {bookmark > 0 && surahs.find((s) => s.number === bookmark) && (
          <button
            type="button"
            className="btn btn-gold btn-sm"
            onClick={() => {
              const found = surahs.find((s) => s.number === bookmark);
              if (found) void openSurah(found);
            }}
          >
            <Bookmark size={14} /> {ur ? "آخری تلاوت جاری رکھیں" : `Resume Surah ${bookmark}`}
          </button>
        )}
      </div>

      {error && <div className="card empty-state">{error}</div>}
      {loadingList ? (
        <div className="card empty-state">{ur ? "سورتوں کی فہرست لوڈ ہو رہی ہے..." : "Loading 114 Surahs..."}</div>
      ) : (
        <div className="grid-3">
          {filtered.map((s) => (
            <button
              key={s.number}
              type="button"
              className="card"
              onClick={() => void openSurah(s)}
              style={{ textAlign: "start", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}
            >
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--emerald-800)" }}>
                  #{s.number} • {s.revelationType}
                </div>
                <strong style={{ fontSize: "0.96rem" }}>{s.englishName}</strong>
                <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                  {s.numberOfAyahs} {ur ? "آیات" : "Ayahs"}
                </div>
              </div>
              <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--emerald-900)" }}>{s.name}</div>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
