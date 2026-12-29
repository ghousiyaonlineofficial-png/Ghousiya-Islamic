import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bookmark, BookOpen, Download, Eye, FileText, Image as ImageIcon, Minus, Music, Plus, Search, Share2, ShieldCheck, Star } from "lucide-react";
import type { BrandingSettings, IslamicLibraryItem, QuranSourceSettings, QuranSurahRecord } from "../types";
import { isImageUrl, shareLibraryItem, toDriveDownloadUrl, toDrivePreviewUrl } from "../utils/driveUrl";
import { LibraryViewerModal, resolveBrandingLogo } from "./LibraryViewerModal";

interface SurahSummary {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
  isCustomOfficial?: boolean;
}

interface AyahItem {
  number: number;
  numberInSurah: number;
  text: string;
  juz: number;
  translation?: string | null;
}

interface CompactSurahAyah {
  n?: number;
  numberInSurah?: number;
  j?: number;
  juz?: number;
  g?: number;
  number?: number;
  t?: string;
  text?: string;
}

interface CompactSurah {
  n?: number;
  number?: number;
  ar?: string;
  name?: string;
  en?: string;
  englishName?: string;
  tr?: string;
  englishNameTranslation?: string;
  rt?: string;
  revelationType?: string;
  ayahs?: CompactSurahAyah[];
}

interface FullSurahData extends SurahSummary {
  ayahs: AyahItem[];
}

const BOOKMARK_KEY = "ghousiya_web_quran_bookmark";

function parseUploadedSurahsPayload(raw: unknown): FullSurahData[] {
  const root = raw as { surahs?: CompactSurah[]; data?: { surahs?: CompactSurah[] } };
  const list = Array.isArray(root?.surahs)
    ? root.surahs
    : Array.isArray(root?.data?.surahs)
      ? root.data.surahs
      : [];
  return list
    .map((s, idx) => {
      const number = Number(s.n ?? s.number ?? idx + 1);
      const ayahs: AyahItem[] = Array.isArray(s.ayahs)
        ? s.ayahs.map((a, aIdx) => ({
            number: Number(a.g ?? a.number ?? aIdx + 1),
            numberInSurah: Number(a.n ?? a.numberInSurah ?? aIdx + 1),
            text: String(a.t ?? a.text ?? "").replace(/^\uFEFF/, ""),
            juz: Number(a.j ?? a.juz ?? 1),
          }))
        : [];
      return {
        number,
        name: String(s.ar ?? s.name ?? "").trim(),
        englishName: String(s.en ?? s.englishName ?? `Surah ${number}`).trim(),
        englishNameTranslation: String(s.tr ?? s.englishNameTranslation ?? "").trim(),
        numberOfAyahs: ayahs.length,
        revelationType: String(s.rt ?? s.revelationType ?? "Meccan").trim(),
        ayahs,
      };
    })
    .filter((s) => s.number >= 1 && s.number <= 114 && s.ayahs.length > 0)
    .sort((a, b) => a.number - b.number);
}

export function QuranTab({
  ur,
  libraryItems = [],
  branding,
  quranSource,
  customSurahs = [],
}: {
  ur: boolean;
  libraryItems?: IslamicLibraryItem[];
  branding?: BrandingSettings;
  quranSource?: QuranSourceSettings | null;
  customSurahs?: QuranSurahRecord[];
}) {
  const [section, setSection] = useState<"library" | "surahs">("library");
  const [driveFilter, setDriveFilter] = useState<"all" | "quran_arabic" | "quran_translation">("all");
  const [driveSearch, setDriveSearch] = useState("");
  const [previewItem, setPreviewItem] = useState<IslamicLibraryItem | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  const logoUrl = resolveBrandingLogo(branding);
  const brandName = (branding?.appName || "Ghousiya Islamic").trim();
  const showNotice = (msg: string) => {
    setShareNotice(msg);
    window.setTimeout(() => setShareNotice(null), 2600);
  };

  const remoteSurahsUrl = quranSource?.surahsJsonUrl?.trim() || "";
  const isSurahsPublished = quranSource?.published !== false;
  const [loadedFromAdmin, setLoadedFromAdmin] = useState<boolean>(false);
  const [adminSurahMap, setAdminSurahMap] = useState<Record<number, AyahItem[]>>({});

  // Built-in / Super Admin-uploaded 114 Surah Quran Reader state
  const [surahs, setSurahs] = useState<SurahSummary[]>(() => {
    try {
      const cached = localStorage.getItem("ghousiya_web_surahs_list");
      return cached ? (JSON.parse(cached) as SurahSummary[]) : [];
    } catch {
      return [];
    }
  });
  const [surahSearch, setSurahSearch] = useState("");
  const [selectedSurah, setSelectedSurah] = useState<SurahSummary | null>(null);
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loadingSurahs, setLoadingSurahs] = useState(false);
  const [loadingAyahs, setLoadingAyahs] = useState(false);
  const [pendingScrollAyah, setPendingScrollAyah] = useState<number | null>(null);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<number>(26);
  const [bookmark, setBookmark] = useState<{ surahNumber: number; surahName: string; ayah: number } | null>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARK_KEY);
      return raw ? (JSON.parse(raw) as { surahNumber: number; surahName: string; ayah: number }) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (section !== "surahs" || !isSurahsPublished) return;

    // Prioritize Super Admin's uploaded 114 Surahs JSON when provided
    if (remoteSurahsUrl.startsWith("https://")) {
      let cancelled = false;
      setLoadingSurahs(true);
      setReaderError(null);
      fetch(remoteSurahsUrl)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((json: unknown) => {
          if (cancelled) return;
          const parsed = parseUploadedSurahsPayload(json);
          if (parsed.length === 0) throw new Error("Uploaded Quran JSON has no valid Surahs.");
          const map: Record<number, AyahItem[]> = {};
          const summaries: SurahSummary[] = parsed.map((s) => {
            map[s.number] = s.ayahs;
            return {
              number: s.number,
              name: s.name,
              englishName: s.englishName,
              englishNameTranslation: s.englishNameTranslation,
              numberOfAyahs: s.numberOfAyahs,
              revelationType: s.revelationType,
            };
          });
          setAdminSurahMap(map);
          setSurahs(summaries);
          setLoadedFromAdmin(true);
          try {
            localStorage.setItem("ghousiya_web_surahs_list", JSON.stringify(summaries));
          } catch {
            // ignore quota errors
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setReaderError(err instanceof Error ? err.message : "Failed to load Super Admin Quran JSON.");
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingSurahs(false);
        });
      return () => {
        cancelled = true;
      };
    }

    setLoadedFromAdmin(false);
    setAdminSurahMap({});

    if (surahs.length > 0) return;
    let cancelled = false;
    setLoadingSurahs(true);
    setReaderError(null);
    fetch("https://api.alquran.cloud/v1/surah")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load Surah list.");
        return res.json();
      })
      .then((json: { data?: SurahSummary[] }) => {
        if (cancelled) return;
        const list = Array.isArray(json.data) ? json.data : [];
        setSurahs(list);
        setLoadedFromAdmin(false);
        try {
          localStorage.setItem("ghousiya_web_surahs_list", JSON.stringify(list));
        } catch {
          // ignore storage quota errors
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setReaderError(err instanceof Error ? err.message : "Failed to load Quran.");
      })
      .finally(() => {
        if (!cancelled) setLoadingSurahs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [section, remoteSurahsUrl, isSurahsPublished]);

  useEffect(() => {
    if (loadingAyahs || pendingScrollAyah == null || ayahs.length === 0) return;
    const targetEl = document.getElementById(`ayah-${pendingScrollAyah}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      setPendingScrollAyah(null);
    }
  }, [loadingAyahs, ayahs, pendingScrollAyah]);

  const customSurahMap = useMemo(() => {
    const map: Record<number, QuranSurahRecord> = {};
    for (const s of customSurahs) {
      if (s.active && s.number >= 1 && s.number <= 114 && Array.isArray(s.ayahs) && s.ayahs.length > 0) {
        map[s.number] = s;
      }
    }
    return map;
  }, [customSurahs]);

  const mergedSurahs = useMemo(() => {
    const byNum = new Map<number, SurahSummary>();
    for (const s of surahs) {
      byNum.set(s.number, s);
    }
    for (const c of Object.values(customSurahMap)) {
      byNum.set(c.number, {
        number: c.number,
        name: c.nameArabic,
        englishName: c.nameEnglish,
        englishNameTranslation: c.englishNameTranslation || "",
        numberOfAyahs: c.ayahs.length,
        revelationType: c.revelationType,
        isCustomOfficial: true,
      });
    }
    return Array.from(byNum.values()).sort((a, b) => a.number - b.number);
  }, [surahs, customSurahMap]);

  const openSurah = async (surah: SurahSummary, targetAyah?: number) => {
    setSelectedSurah(surah);
    setPendingScrollAyah(targetAyah && targetAyah > 1 ? targetAyah : null);
    setReaderError(null);
    const customMatch = customSurahMap[surah.number];
    if (customMatch?.ayahs?.length) {
      setAyahs(
        customMatch.ayahs.map((a, idx) => ({
          number: customMatch.number * 1000 + (a.numberInSurah || idx + 1),
          numberInSurah: a.numberInSurah || idx + 1,
          text: a.text,
          juz: a.juz || 1,
          translation: a.translation ?? null,
        }))
      );
      return;
    }
    if (loadedFromAdmin && adminSurahMap[surah.number]?.length) {
      setAyahs(adminSurahMap[surah.number]);
      return;
    }
    const edition = quranSource?.sourceId?.trim() || "quran-uthmani";
    const cacheKey = `ghousiya_web_surah_${edition}_${surah.number}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        setAyahs(JSON.parse(cached) as AyahItem[]);
        return;
      }
    } catch {
      // ignore cache errors
    }
    setLoadingAyahs(true);
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surah.number}/${encodeURIComponent(edition)}`);
      if (!res.ok) throw new Error("Failed to load Surah text.");
      const json = (await res.json()) as { data?: { ayahs?: AyahItem[] } };
      const list = Array.isArray(json.data?.ayahs) ? json.data.ayahs : [];
      setAyahs(list);
      try {
        localStorage.setItem(cacheKey, JSON.stringify(list));
      } catch {
        // ignore storage quota errors
      }
    } catch (err: unknown) {
      setReaderError(err instanceof Error ? err.message : "Could not load Surah text.");
    } finally {
      setLoadingAyahs(false);
    }
  };

  const saveBookmark = (surah: SurahSummary, ayahNumber: number) => {
    const next = { surahNumber: surah.number, surahName: surah.englishName, ayah: ayahNumber };
    setBookmark(next);
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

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
      .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0));
  }, [libraryItems, driveFilter, driveSearch]);

  const defaultQuranItem = useMemo(() => {
    const allQuran = libraryItems.filter(
      (item) => item.category === "quran_arabic" || item.category === "quran_translation"
    );
    return (
      allQuran.find((i) => i.isDefault) ||
      filteredDriveItems[0] ||
      allQuran.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))[0] ||
      null
    );
  }, [libraryItems, filteredDriveItems]);

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().replace(/^#/, "").toLowerCase();
    if (!q) return mergedSurahs;
    return mergedSurahs.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        s.name.includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        String(s.number) === q
    );
  }, [mergedSurahs, surahSearch]);

  const handleShareLibrary = async (item: IslamicLibraryItem) => {
    const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
    const res = await shareLibraryItem({
      title,
      description: item.description,
      url: item.driveUrl,
      appName: brandName,
    });
    if (res === "copied") showNotice(ur ? "لنک کاپی کر لیا گیا، اب شیئر کریں!" : "Share link copied!");
    else if (res === "failed") showNotice(ur ? "شیئر نہیں ہو سکا۔" : "Unable to share link.");
  };

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          <BookOpen size={20} /> {ur ? "القرآن الکریم" : "Al-Quran"}
        </h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`btn btn-sm ${section === "library" ? "btn-emerald" : "btn-outline"}`}
            onClick={() => setSection("library")}
          >
            {ur ? `آفیشل قرآن (${filteredDriveItems.length})` : `Official Quran (${filteredDriveItems.length})`}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${section === "surahs" ? "btn-emerald" : "btn-outline"}`}
            onClick={() => setSection("surahs")}
          >
            {ur ? "مکمل قرآن (114 سورتیں)" : "Read 114 Surahs"}
          </button>
        </div>
      </div>

      {section === "surahs" ? (
        !isSurahsPublished ? (
          <div className="card empty-state">
            {ur
              ? "سپر ایڈمن کی جانب سے 114 سورتیں عارضی طور پر بند ہیں۔"
              : "Read 114 Surahs is currently unpublished by Super Admin."}
          </div>
        ) : selectedSurah ? (
          <div className="card" style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSelectedSurah(null);
                  setAyahs([]);
                }}
              >
                <ArrowLeft size={14} /> {ur ? "سورتوں کی فہرست" : "All Surahs"}
              </button>
              <div style={{ textAlign: "center" }}>
                <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "1.15rem", color: "var(--emerald-900)" }}>
                    {selectedSurah.name} — {selectedSurah.englishName}
                  </strong>
                  {selectedSurah.isCustomOfficial && (
                    <span
                      className="pill"
                      style={{
                        background: "var(--gold-500, #c89b3c)",
                        color: "#10281d",
                        fontWeight: 700,
                        fontSize: "0.7rem",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                      }}
                    >
                      <ShieldCheck size={11} /> {ur ? "آفیشل" : "Official"}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                  {selectedSurah.numberOfAyahs} Ayahs • {selectedSurah.revelationType}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setFontSize((f) => Math.max(18, f - 2))}
                  aria-label="Decrease Arabic font size"
                >
                  <Minus size={14} />
                </button>
                <span style={{ fontSize: "0.8rem", minWidth: 36, textAlign: "center" }}>{fontSize}px</span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setFontSize((f) => Math.min(40, f + 2))}
                  aria-label="Increase Arabic font size"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {readerError && <div style={{ color: "#b91c1c" }}>{readerError}</div>}
            {loadingAyahs ? (
              <div className="empty-state">{ur ? "سورہ لوڈ ہو رہی ہے..." : "Loading Surah..."}</div>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {ayahs.map((ayah) => {
                  const isBookmarked =
                    bookmark?.surahNumber === selectedSurah.number && bookmark?.ayah === ayah.numberInSurah;
                  return (
                    <div
                      key={`${selectedSurah.number}-${ayah.numberInSurah}`}
                      id={`ayah-${ayah.numberInSurah}`}
                      style={{
                        padding: "14px 16px",
                        borderRadius: 12,
                        border: "1px solid var(--border)",
                        background: isBookmarked ? "var(--gold-100)" : "var(--bg)",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <span className="pill pill-emerald" style={{ fontSize: "0.74rem" }}>
                          {selectedSurah.number}:{ayah.numberInSurah} • Juz {ayah.juz}
                        </span>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => saveBookmark(selectedSurah, ayah.numberInSurah)}
                        >
                          <Bookmark size={13} /> {isBookmarked ? (ur ? "محفوظ" : "Saved") : ur ? "بک مارک" : "Bookmark"}
                        </button>
                      </div>
                      <div
                        dir="rtl"
                        style={{
                          fontSize: `${fontSize}px`,
                          lineHeight: 1.9,
                          textAlign: "right",
                          color: "var(--emerald-950)",
                        }}
                      >
                        {ayah.text}
                      </div>
                      {ayah.translation && ayah.translation.trim() && (
                        <div
                          dir="auto"
                          style={{
                            marginTop: 10,
                            paddingTop: 10,
                            borderTop: "1px dashed var(--border)",
                            fontSize: "0.95rem",
                            lineHeight: 1.75,
                            color: "var(--muted)",
                          }}
                        >
                          {ayah.translation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            {bookmark && (
              <div
                className="card"
                style={{
                  marginBottom: 14,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  background: "var(--gold-100)",
                }}
              >
                <div>
                  <Bookmark size={15} style={{ verticalAlign: "middle", marginInlineEnd: 6 }} />
                  <strong>{ur ? "آخری تلاوت:" : "Last Bookmark:"}</strong> {bookmark.surahName} — Ayah {bookmark.ayah}
                </div>
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={() => {
                    const match = mergedSurahs.find((s) => s.number === bookmark.surahNumber);
                    if (match) void openSurah(match, bookmark.ayah);
                  }}
                >
                  {ur ? "تلاوت جاری رکھیں" : "Resume"}
                </button>
              </div>
            )}

            {(loadedFromAdmin || remoteSurahsUrl) && (
              <div
                className="card"
                style={{
                  marginBottom: 12,
                  padding: "10px 14px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  background: "rgba(15, 81, 50, 0.06)",
                  border: "1px solid var(--gold-400, #c89b3c)",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.85rem", fontWeight: 600, color: "var(--emerald-900)" }}>
                  <ShieldCheck size={16} />
                  {ur
                    ? `آفیشل ${surahs.length || quranSource?.surahCount || 114} سورتیں — سپر ایڈمن (${quranSource?.sourceId || "official"})`
                    : `Official ${surahs.length || quranSource?.surahCount || 114} Surahs uploaded by Super Admin (${quranSource?.sourceId || "official"})`}
                </span>
                {remoteSurahsUrl && (
                  <a href={remoteSurahsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                    <Download size={13} /> {ur ? "ڈاؤنلوڈ" : "Download JSON"}
                  </a>
                )}
              </div>
            )}

            <div className="toolbar">
              <div style={{ position: "relative", flex: 1, minWidth: 220, display: "flex", alignItems: "center" }}>
                <Search size={16} style={{ position: "absolute", left: ur ? "auto" : 12, right: ur ? 12 : "auto", color: "var(--muted)" }} />
                <input
                  type="text"
                  className="input"
                  style={{ paddingLeft: ur ? 14 : 36, paddingRight: ur ? 36 : 14, width: "100%" }}
                  placeholder={ur ? "سورہ تلاش کریں (نام یا نمبر)..." : "Search Surah by name or number..."}
                  value={surahSearch}
                  onChange={(e) => setSurahSearch(e.target.value)}
                />
              </div>
            </div>

            {readerError && <div className="card" style={{ color: "#b91c1c" }}>{readerError}</div>}
            {loadingSurahs ? (
              <div className="card empty-state">{ur ? "قرآن فہرست لوڈ ہو رہی ہے..." : "Loading 114 Surahs..."}</div>
            ) : (
              <div className="grid-3">
                {filteredSurahs.map((s) => (
                  <button
                    key={s.number}
                    type="button"
                    className="card"
                    onClick={() => void openSurah(s, bookmark?.surahNumber === s.number ? bookmark.ayah : undefined)}
                    style={{ textAlign: "left", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: "0.74rem", color: "var(--muted)" }}>
                        <span>#{s.number} • {s.numberOfAyahs} Ayahs</span>
                        {s.isCustomOfficial && (
                          <span
                            className="pill"
                            style={{
                              background: "var(--gold-500, #c89b3c)",
                              color: "#10281d",
                              fontWeight: 700,
                              fontSize: "0.66rem",
                              padding: "1px 6px",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 2,
                            }}
                          >
                            <ShieldCheck size={10} /> {ur ? "آفیشل" : "Official"}
                          </span>
                        )}
                      </div>
                      <strong style={{ color: "var(--emerald-900)" }}>{s.englishName}</strong>
                      <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{s.englishNameTranslation}</div>
                    </div>
                    <span dir="rtl" style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--emerald-800)" }}>
                      {s.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        )
      ) : (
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

          {shareNotice && (
            <div
              className="card"
              style={{
                marginBottom: 12,
                padding: "10px 14px",
                background: "var(--emerald-900)",
                color: "#fff",
                fontSize: "0.86rem",
              }}
            >
              {shareNotice}
            </div>
          )}

          {filteredDriveItems.length === 0 ? (
            <div className="card empty-state">
              {ur
                ? "سپر ایڈمن کی جانب سے شامل کردہ آفیشل قرآن عربی یا ترجمہ کی فائلیں یہاں نظر آئیں گی۔ آپ اوپر 'مکمل قرآن (114 سورتیں)' بھی کھول سکتے ہیں۔"
                : "Official Quran Arabic & Translation files uploaded by Super Admin will appear here. You can also switch to 'Read 114 Surahs' above."}
            </div>
          ) : (
            <>
              {defaultQuranItem && (
                <div
                  className="card"
                  onClick={() => setPreviewItem(defaultQuranItem)}
                  style={{
                    marginBottom: 16,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 14,
                    background: "linear-gradient(135deg, var(--emerald-900), var(--emerald-800))",
                    color: "#fff",
                    border: "1px solid var(--gold-400, #c89b3c)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                    {logoUrl && (
                      <img
                        src={logoUrl}
                        alt={brandName}
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 12,
                          objectFit: "cover",
                          background: "#fff",
                          border: "2px solid var(--gold-400, #c89b3c)",
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: "0.75rem", color: "#f2d68a", fontWeight: 700, letterSpacing: "0.02em", display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <Star size={13} fill="currentColor" />
                        {defaultQuranItem.isDefault
                          ? ur ? "ڈیفالٹ قرآن — سپر ایڈمن" : `DEFAULT QURAN — ${brandName.toUpperCase()}`
                          : ur ? "آفیشل قرآن — سپر ایڈمن" : `OFFICIAL QURAN — ${brandName.toUpperCase()}`}
                      </div>
                      <strong style={{ fontSize: "1.1rem", display: "block", marginTop: 2 }}>
                        {ur && defaultQuranItem.titleUr?.trim()
                          ? defaultQuranItem.titleUr
                          : defaultQuranItem.titleEn}
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewItem(defaultQuranItem);
                    }}
                  >
                    <Eye size={15} /> {ur ? "ابھی پڑھیں" : "Read Now"}
                  </button>
                </div>
              )}
              <div className="grid-3">
              {filteredDriveItems.map((item) => {
                const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
                const subTitle = ur && item.titleUr?.trim() ? item.titleEn : item.titleUr;
                const itemPreview = toDrivePreviewUrl(item.driveUrl);
                const itemDownload = toDriveDownloadUrl(item.driveUrl);
                const isImg = isImageUrl(item.driveUrl, item.fileType);
                const catLabel =
                  item.category === "quran_arabic"
                    ? ur ? "آفیشل • قرآن عربی" : "Official • Arabic"
                    : ur ? "آفیشل • مع ترجمہ" : "Official • Translation";

                return (
                  <article
                    key={item.id}
                    className="card"
                    onClick={() => {
                      if (itemPreview) setPreviewItem(item);
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 12,
                      cursor: itemPreview ? "pointer" : "default",
                    }}
                  >
                    <div>
                      {isImg && itemPreview && (
                        <div
                          style={{ position: "relative", borderRadius: 12, overflow: "hidden", marginBottom: 10, background: "#101815" }}
                        >
                          <img src={itemPreview} alt={title} style={{ width: "100%", height: 180, objectFit: "cover", display: "block" }} />
                          {logoUrl && !item.logoStamped && (
                            <img
                              src={logoUrl}
                              alt={brandName}
                              style={{ position: "absolute", top: 8, right: 8, width: 32, height: 32, borderRadius: "50%", background: "#fff", padding: 2, border: "2px solid #c89b3c" }}
                            />
                          )}
                        </div>
                      )}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          {item.isDefault && (
                            <span
                              className="pill"
                              style={{
                                background: "var(--gold-500, #c89b3c)",
                                color: "#10281d",
                                fontWeight: 700,
                                fontSize: "0.72rem",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 3,
                              }}
                            >
                              <Star size={11} fill="currentColor" /> {ur ? "ڈیفالٹ" : "Default"}
                            </span>
                          )}
                          <span className="pill" style={{ background: "var(--gold-100)", color: "var(--emerald-900)", fontSize: "0.74rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
                            {item.fileType === "image" ? <ImageIcon size={12} /> : item.fileType === "audio" ? <Music size={12} /> : <FileText size={12} />}
                            {catLabel}
                          </span>
                        </div>
                        <span style={{ fontSize: "0.74rem", color: "var(--muted)" }}>{item.fileType.toUpperCase()}</span>
                      </div>
                      <h3 style={{ margin: "4px 0", color: "var(--emerald-900)", fontSize: "1.05rem" }}>{title}</h3>
                      {subTitle ? <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>{subTitle}</div> : null}
                      {item.description ? <p style={{ margin: "6px 0 0", fontSize: "0.86rem", color: "var(--muted)" }}>{item.description}</p> : null}
                    </div>
                    <div
                      style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 8, borderTop: "1px solid var(--border)" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {itemPreview && (
                        <button type="button" className="btn btn-emerald btn-sm" onClick={() => setPreviewItem(item)}>
                          <Eye size={14} /> {ur ? "پڑھیں" : "Open"}
                        </button>
                      )}
                      {itemDownload && (
                        <a
                          href={itemDownload}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={item.fileName || undefined}
                          className="btn btn-gold btn-sm"
                        >
                          <Download size={14} /> {ur ? "ڈاؤنلوڈ" : "Download"}
                        </a>
                      )}
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => void handleShareLibrary(item)}>
                        <Share2 size={14} /> {ur ? "شیئر" : "Share"}
                      </button>
                    </div>
                  </article>
                );
              })}
              </div>
            </>
          )}
        </>
      )}

      {previewItem && (
        <LibraryViewerModal
          item={previewItem}
          branding={branding}
          ur={ur}
          onClose={() => setPreviewItem(null)}
          onShareNotice={showNotice}
        />
      )}
    </>
  );
}
