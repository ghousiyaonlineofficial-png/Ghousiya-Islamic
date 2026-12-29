import { useMemo, useState } from "react";
import { Download, Eye, FileText, Heart, Image as ImageIcon, Music, Search, Share2 } from "lucide-react";
import type { BrandingSettings, IslamicLibraryItem } from "../types";
import {
  isImageUrl,
  shareLibraryItem,
  toDriveDownloadUrl,
  toDrivePreviewUrl,
} from "../utils/driveUrl";
import { LibraryViewerModal, resolveBrandingLogo } from "./LibraryViewerModal";

export function DuasTab({
  items,
  branding,
  ur,
}: {
  items: IslamicLibraryItem[];
  branding?: BrandingSettings;
  ur: boolean;
}) {
  const [search, setSearch] = useState("");
  const [previewItem, setPreviewItem] = useState<IslamicLibraryItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const logoUrl = resolveBrandingLogo(branding);
  const brandName = (branding?.appName || "Ghousiya Islamic").trim();

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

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

  const handleShare = async (item: IslamicLibraryItem) => {
    const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
    const res = await shareLibraryItem({
      title,
      description: item.description || item.translationText,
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
          <Heart size={20} /> {ur ? "مسنون دعائیں" : "Masnoon Duain Library"}
        </h2>
        <span className="pill" style={{ background: "var(--gold-100)", color: "var(--emerald-900)" }}>
          {filtered.length} {ur ? "دعائیں / کتب" : "Duas & Books"}
        </span>
      </div>

      {notice && (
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
          {notice}
        </div>
      )}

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
            ? "ابھی تک کوئی مسنون دعا شامل نہیں کی گئی۔ سپر ایڈمن پینل سے اپ لوڈ کی گئی دعائیں یہاں لائیو نظر آئیں گی۔"
            : "No Masnoon Duain published yet. Entries uploaded by Super Admin will appear here live."}
        </div>
      ) : (
        <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 16 }}>
          {filtered.map((item) => {
            const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
            const subTitle = ur && item.titleUr?.trim() ? item.titleEn : item.titleUr;
            const itemPreview = toDrivePreviewUrl(item.driveUrl);
            const itemDownload = toDriveDownloadUrl(item.driveUrl);
            const isImg = isImageUrl(item.driveUrl, item.fileType);

            return (
              <article key={item.id} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                <div>
                  {isImg && itemPreview && (
                    <div
                      onClick={() => setPreviewItem(item)}
                      style={{
                        position: "relative",
                        borderRadius: 12,
                        overflow: "hidden",
                        marginBottom: 10,
                        background: "#101815",
                        cursor: "pointer",
                      }}
                    >
                      <img
                        src={itemPreview}
                        alt={title}
                        style={{ width: "100%", height: 190, objectFit: "cover", display: "block" }}
                      />
                      {logoUrl && !item.logoStamped && (
                        <img
                          src={logoUrl}
                          alt={brandName}
                          style={{
                            position: "absolute",
                            top: 8,
                            right: 8,
                            width: 34,
                            height: 34,
                            borderRadius: "50%",
                            background: "#fff",
                            padding: 2,
                            border: "2px solid #c89b3c",
                          }}
                        />
                      )}
                    </div>
                  )}

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <span className="pill" style={{ background: "var(--gold-100)", color: "var(--emerald-900)", fontSize: "0.74rem", display: "inline-flex", alignItems: "center", gap: 4 }}>
                      {item.fileType === "image" ? <ImageIcon size={12} /> : item.fileType === "audio" ? <Music size={12} /> : <FileText size={12} />}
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
                      <Eye size={14} /> {isImg ? (ur ? "دیکھیں" : "View") : ur ? "پڑھیں / کھولیں" : "Open"}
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
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => void handleShare(item)}>
                    <Share2 size={14} /> {ur ? "شیئر" : "Share"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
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
