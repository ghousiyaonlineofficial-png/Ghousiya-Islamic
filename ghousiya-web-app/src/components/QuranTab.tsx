import { useMemo, useState } from "react";
import { BookOpen, Download, ExternalLink, Eye, FileText, Search, X } from "lucide-react";
import type { IslamicLibraryItem } from "../types";
import { toDriveDownloadUrl, toDrivePreviewUrl } from "../utils/driveUrl";

export function QuranTab({
  ur,
  libraryItems = [],
}: {
  ur: boolean;
  libraryItems?: IslamicLibraryItem[];
}) {
  const [driveFilter, setDriveFilter] = useState<"all" | "quran_arabic" | "quran_translation">("all");
  const [driveSearch, setDriveSearch] = useState("");
  const [previewItem, setPreviewItem] = useState<IslamicLibraryItem | null>(null);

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

  const modalPreviewUrl = previewItem ? toDrivePreviewUrl(previewItem.driveUrl) : null;
  const modalDownloadUrl = previewItem ? toDriveDownloadUrl(previewItem.driveUrl) : null;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          <BookOpen size={20} /> {ur ? "القرآن الکریم" : "Al-Quran Library"}
        </h2>
        <span className="pill" style={{ background: "var(--gold-100)", color: "var(--emerald-900)" }}>
          {ur ? `کل فائلیں: ${filteredDriveItems.length}` : `${filteredDriveItems.length} Uploaded`}
        </span>
      </div>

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
            ? "سپر ایڈمن کی جانب سے شامل کردہ قرآن عربی یا ترجمہ کی فائلیں یہاں نظر آئیں گی۔"
            : "Only Quran Arabic & Translation files uploaded by Super Admin will appear here."}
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
  );
}
