import { useMemo, useState } from "react";
import { Download, ExternalLink, Eye, FileText, Heart, Search, X } from "lucide-react";
import type { IslamicLibraryItem } from "../types";
import { toDriveDownloadUrl, toDrivePreviewUrl } from "../utils/driveUrl";

export function DuasTab({ items, ur }: { items: IslamicLibraryItem[]; ur: boolean }) {
  const [search, setSearch] = useState("");
  const [previewItem, setPreviewItem] = useState<IslamicLibraryItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .filter((item) => {
        if (!q) return true;
        return (
          item.titleEn.toLowerCase().includes(q) ||
          (item.titleUr || "").toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q) ||
          (item.translationText || "").toLowerCase().includes(q)
        );
      });
  }, [items, search]);

  const previewUrl = previewItem ? toDrivePreviewUrl(previewItem.driveUrl) : null;
  const downloadUrl = previewItem ? toDriveDownloadUrl(previewItem.driveUrl) : null;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
        <h2 className="section-title" style={{ margin: 0 }}>
          <Heart size={20} /> {ur ? "مسنون دعائیں" : "Masnoon Duain Library"}
        </h2>
        <span className="pill" style={{ background: "var(--gold-100)", color: "var(--emerald-900)" }}>
          {filtered.length} {ur ? "دعائیں / کتب" : "Duas & Books"}
        </span>
      </div>

      <div className="toolbar">
        <div style={{ position: "relative", flex: 1, minWidth: 220, display: "flex", alignItems: "center" }}>
          <Search size={16} style={{ position: "absolute", left: ur ? "auto" : 12, right: ur ? 12 : "auto", color: "var(--muted)" }} />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: ur ? 14 : 36, paddingRight: ur ? 36 : 14, width: "100%" }}
            placeholder={ur ? "مسنون دعا تلاش کریں..." : "Search Masnoon Duain..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          {ur
            ? "ابھی تک کوئی مسنون دعا شامل نہیں کی گئی۔ سپر ایڈمن پینل سے گوگل ڈرائیو کے ذریعے اپ لوڈ کی گئی دعائیں یہاں لائیو نظر آئیں گی۔"
            : "No Masnoon Duain published yet. Entries uploaded from Google Drive by Super Admin will appear here live."}
        </div>
      ) : (
        <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 16 }}>
          {filtered.map((item) => {
            const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
            const subTitle = ur && item.titleUr?.trim() ? item.titleEn : item.titleUr;
            const itemPreview = toDrivePreviewUrl(item.driveUrl);
            const itemDownload = toDriveDownloadUrl(item.driveUrl);

            return (
              <article key={item.id} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <span className="pill" style={{ background: "var(--gold-100)", color: "var(--emerald-900)", fontSize: "0.74rem" }}>
                      <FileText size={12} style={{ marginInlineEnd: 4 }} />
                      {item.fileType.toUpperCase()}
                    </span>
                    <span style={{ fontSize: "0.76rem", color: "var(--muted)" }}>#{item.order}</span>
                  </div>

                  <h3 style={{ margin: "4px 0", color: "var(--emerald-900)", fontSize: "1.08rem" }}>{title}</h3>
                  {subTitle ? <div style={{ fontSize: "0.84rem", color: "var(--muted)", marginBottom: 6 }}>{subTitle}</div> : null}

                  {item.description ? (
                    <p style={{ margin: "6px 0", fontSize: "0.88rem", color: "var(--muted)" }}>{item.description}</p>
                  ) : null}

                  {item.arabicText ? (
                    <div
                      dir="rtl"
                      style={{
                        marginTop: 8,
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "var(--bg)",
                        border: "1px solid var(--border)",
                        fontSize: "1.32rem",
                        lineHeight: 2.0,
                        fontFamily: "'Amiri', 'Noto Naskh Arabic', serif",
                        color: "var(--emerald-900)",
                      }}
                    >
                      {item.arabicText}
                    </div>
                  ) : null}

                  {item.translationText ? (
                    <div
                      style={{
                        marginTop: 8,
                        fontSize: "0.88rem",
                        lineHeight: 1.6,
                        color: "var(--text)",
                        whiteSpace: "pre-line",
                      }}
                    >
                      {item.translationText}
                    </div>
                  ) : null}
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 8, borderTop: "1px solid var(--border)" }}>
                  {itemPreview && (
                    <button type="button" className="btn btn-emerald btn-sm" onClick={() => setPreviewItem(item)}>
                      <Eye size={14} /> {ur ? "پڑھیں / دیکھیں" : "Read / Preview"}
                    </button>
                  )}
                  {itemDownload && (
                    <a href={itemDownload} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm">
                      <Download size={14} /> {ur ? "ڈاؤنلوڈ" : "Download"}
                    </a>
                  )}
                  {itemPreview && (
                    <a href={itemPreview} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                      <ExternalLink size={13} /> {ur ? "ڈرائیو" : "Drive"}
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewItem && previewUrl && (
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
                {downloadUrl && (
                  <a href={downloadUrl} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm">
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
              src={previewUrl}
              sandbox="allow-scripts allow-same-origin allow-popups"
              style={{ flex: 1, width: "100%", border: "1px solid var(--border)", borderRadius: 12, background: "#fff" }}
            />
          </div>
        </div>
      )}
    </>
  );
}
