import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bookmark, BookOpen, Download, ExternalLink, Eye, FileText, Minus, Plus, Search, X } from "lucide-react";
import type { IslamicLibraryItem } from "../types";
import { toDriveDownloadUrl, toDrivePreviewUrl } from "../utils/driveUrl";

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
const BISMILLAH_UTHMANI = "\u0628\u0650\u0633\u0652\u0645\u0650 \u0671\u0644\u0644\u0651\u064e\u0647\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0652\u0645\u064e\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650";
const BISMILLAH_PREFIX_1 = `${BISMILLAH_UTHMANI} `;
const BISMILLAH_PREFIX_2 = "\u0628\u0651\u0650\u0633\u0652\u0645\u0650 \u0671\u0644\u0644\u0651\u064e\u0647\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0652\u0645\u064e\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650 ";

function formatAyahText(rawText: string, surahNumber: number, ayahNumber: number): string {
  const clean = rawText.replace(/^\uFEFF/, "");
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) return clean;
  if (clean.startsWith(BISMILLAH_PREFIX_1)) return clean.slice(BISMILLAH_PREFIX_1.length).trimStart();
  if (clean.startsWith(BISMILLAH_PREFIX_2)) return clean.slice(BISMILLAH_PREFIX_2.length).trimStart();
  return clean;
}

function toArabicDigits(num: number): string {
  const digits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  return String(num).replace(/\d/g, (d) => digits[Number(d)] || d);
}

export function QuranTab({
  ur,
  libraryItems = [],
}: {
  ur: boolean;
  libraryItems?: IslamicLibraryItem[];
}) {
  const quranLibraryCount = useMemo(
    () => libraryItems.filter((i) => i.category === "quran_arabic" || i.category === "quran_translation").length,
    [libraryItems]
  );
  const [userPickedSection, setUserPickedSection] = useState(false);
  const [section, setSection] = useState<"surahs" | "drive">(() =>
    quranLibraryCount > 0 ? "drive" : "surahs"
  );
  useEffect(() => {
    if (quranLibraryCount > 0 && !userPickedSection) {
      setSection("drive");
    }
  }, [quranLibraryCount, userPickedSection]);
  const [driveFilter, setDriveFilter] = useState<"all" | "quran_arabic" | "quran_translation">("all");
  const [driveSearch, setDriveSearch] = useState("");
  const [previewItem, setPreviewItem] = useState<IslamicLibraryItem | null>(null);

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

  const filteredDriveItems = useMemo(() => {
    const q = driveSearch.trim().toLowerCase();
    return [...libraryItems]
      .filter((item) => item.category === "quran_arabic" || item.category === "quran_translation")
      .filter((item) => driveFilter === "all" || item.category === driveFilter)
      .filter((item) => {
        if (!q) return true;
        return (
          item.titleEn.toLowerCase().includes(q) ||
          (item.titleUr || "").toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [libraryItems, driveFilter, driveSearch]);

  if (selectedSurah && section === "surahs") {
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
          <div
            dir="rtl"
            lang="ar"
            style={{
              textAlign: "center",
              fontSize: fontSize + 3,
              lineHeight: 2.1,
              color: "var(--emerald-900)",
              marginBottom: 18,
              fontFamily: "'Amiri Quran', 'Amiri', 'Noto Naskh Arabic', serif",
            }}
          >
            {BISMILLAH_UTHMANI}
          </div>
        )}

        {error && <div className="empty-state">{error}</div>}
        {loadingAyahs ? (
          <div className="empty-state">{ur ? "سورت لوڈ ہو رہی ہے..." : "Loading Surah..."}</div>
        ) : (
          <div dir="rtl" lang="ar" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {ayahs.map((ayah) => (
              <div
                key={ayah.numberInSurah}
                style={{
                  fontSize,
                  lineHeight: 2.25,
                  padding: "12px 16px",
                  borderRadius: 12,
                  background: "var(--bg)",
                  border: "1px solid var(--border)",
                  fontFamily: "'Amiri Quran', 'Amiri', 'Noto Naskh Arabic', serif",
                }}
              >
                {formatAyahText(ayah.text, selectedSurah.number, ayah.numberInSurah)}{" "}
                <span
                  style={{
                    fontSize: "0.86em",
                    color: "var(--emerald-900)",
                    marginInlineStart: 4,
                  }}
                >
                  ﴿{toArabicDigits(ayah.numberInSurah)}﴾
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const modalPreviewUrl = previewItem ? toDrivePreviewUrl(previewItem.driveUrl) : null;
  const modalDownloadUrl = previewItem ? toDriveDownloadUrl(previewItem.driveUrl) : null;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          <BookOpen size={20} /> {ur ? "القرآن الکریم" : "Al-Quran Library"}
        </h2>
        <div className="area-chips" style={{ margin: 0 }}>
          <button
            type="button"
            className={`area-chip ${section === "drive" ? "active" : ""}`}
            onClick={() => {
              setUserPickedSection(true);
              setSection("drive");
            }}
          >
            {ur
              ? `قرآن عربی و ترجمہ (${quranLibraryCount})`
              : `Admin Quran & Translation (${quranLibraryCount})`}
          </button>
          <button
            type="button"
            className={`area-chip ${section === "surahs" ? "active" : ""}`}
            onClick={() => {
              setUserPickedSection(true);
              setSection("surahs");
            }}
          >
            {ur ? "114 سورتیں (عربی)" : "114 Surahs (Arabic)"}
          </button>
        </div>
      </div>

      {section === "drive" ? (
        <>
          <div className="toolbar">
            <div style={{ position: "relative", flex: 2, minWidth: 220, display: "flex", alignItems: "center" }}>
              <Search size={16} style={{ position: "absolute", left: ur ? "auto" : 12, right: ur ? 12 : "auto", color: "var(--muted)" }} />
              <input
                type="text"
                className="input"
                style={{ paddingLeft: ur ? 14 : 36, paddingRight: ur ? 36 : 14, width: "100%" }}
                placeholder={ur ? "قرآن فائل یا ترجمہ تلاش کریں..." : "Search Quran Arabic or Translation..."}
                value={driveSearch}
                onChange={(e) => setDriveSearch(e.target.value)}
              />
            </div>
            <select
              className="select"
              value={driveFilter}
              onChange={(e) => setDriveFilter(e.target.value as "all" | "quran_arabic" | "quran_translation")}
            >
              <option value="all">{ur ? "سب (عربی اور ترجمہ)" : "All (Arabic & Translation)"}</option>
              <option value="quran_arabic">{ur ? "صرف عربی قرآن" : "Quran Arabic Only"}</option>
              <option value="quran_translation">{ur ? "قرآن مع ترجمہ" : "Quran with Translation"}</option>
            </select>
          </div>

          {filteredDriveItems.length === 0 ? (
            <div className="card empty-state">
              {ur
                ? "سپر ایڈمن کی جانب سے گوگل ڈرائیو پر قرآن عربی یا ترجمہ کی فائلیں شامل کرنے کے بعد یہاں نظر آئیں گی۔"
                : "No Quran Arabic or Translation Drive files uploaded yet by Super Admin."}
            </div>
          ) : (
            <div className="grid-3">
              {filteredDriveItems.map((item) => {
                const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
                const subTitle = ur && item.titleUr?.trim() ? item.titleEn : item.titleUr;
                const itemPreview = toDrivePreviewUrl(item.driveUrl);
                const itemDownload = toDriveDownloadUrl(item.driveUrl);
                const catLabel =
                  item.category === "quran_arabic"
                    ? ur ? "قرآن عربی" : "Quran Arabic"
                    : ur ? "قرآن مع ترجمہ" : "Quran Translation";

                return (
                  <article key={item.id} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <span className="pill" style={{ background: "var(--gold-100)", color: "var(--emerald-900)", fontSize: "0.74rem" }}>
                          <FileText size={12} style={{ marginInlineEnd: 4 }} /> {catLabel}
                        </span>
                        <span style={{ fontSize: "0.74rem", color: "var(--muted)" }}>{item.fileType.toUpperCase()}</span>
                      </div>
                      <h3 style={{ margin: "4px 0", color: "var(--emerald-900)", fontSize: "1.05rem" }}>{title}</h3>
                      {subTitle ? <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>{subTitle}</div> : null}
                      {item.description ? <p style={{ margin: "6px 0 0", fontSize: "0.86rem", color: "var(--muted)" }}>{item.description}</p> : null}
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 8, borderTop: "1px solid var(--border)" }}>
                      {itemPreview && (
                        <button type="button" className="btn btn-emerald btn-sm" onClick={() => setPreviewItem(item)}>
                          <Eye size={14} /> {ur ? "پڑھیں" : "Read"}
                        </button>
                      )}
                      {itemDownload && (
                        <a href={itemDownload} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm">
                          <Download size={14} /> {ur ? "ڈاؤنلوڈ" : "Download"}
                        </a>
                      )}
                      {itemPreview && (
                        <a href={itemPreview} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                          <ExternalLink size={13} /> Drive
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {previewItem && modalPreviewUrl && (
            <div
              role="dialog"
              aria-modal="true"
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.68)",
                zIndex: 1200,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
              }}
            >
              <div
                className="card"
                style={{
                  width: "100%",
                  maxWidth: 920,
                  height: "86vh",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: 16,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <strong style={{ fontSize: "1rem", color: "var(--emerald-900)" }}>
                    {ur && previewItem.titleUr?.trim() ? previewItem.titleUr : previewItem.titleEn}
                  </strong>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    {modalDownloadUrl && (
                      <a href={modalDownloadUrl} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm">
                        <Download size={14} /> {ur ? "ڈاؤنلوڈ" : "Download"}
                      </a>
                    )}
                    <button type="button" className="btn btn-outline btn-sm" aria-label="Close reader" onClick={() => setPreviewItem(null)}>
                      <X size={16} /> {ur ? "بند کریں" : "Close"}
                    </button>
                  </div>
                </div>
                <iframe
                  title={previewItem.titleEn}
                  src={modalPreviewUrl}
                  sandbox="allow-scripts allow-same-origin allow-popups"
                  style={{ flex: 1, width: "100%", border: "1px solid var(--border)", borderRadius: 12, background: "#fff" }}
                />
              </div>
            </div>
          )}
        </>
      ) : (
        <>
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
      )}
    </>
  );
}
