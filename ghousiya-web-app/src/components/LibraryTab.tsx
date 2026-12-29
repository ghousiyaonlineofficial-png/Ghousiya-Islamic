import { useMemo, useState } from "react";
import { Download, Eye, FileText, Image as ImageIcon, Library, Music, Search, Share2 } from "lucide-react";
import type { BrandingSettings, IslamicLibraryItem } from "../types";
import {
  isImageUrl,
  shareLibraryItem,
  toDriveDownloadUrl,
  toDrivePreviewUrl,
} from "../utils/driveUrl";
import { LibraryViewerModal, resolveBrandingLogo } from "./LibraryViewerModal";

export function LibraryTab({
  items,
  branding,
  ur,
}: {
  items: IslamicLibraryItem[];
  branding?: BrandingSettings;
  ur: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "islamic_books" | "islamic_images">("all");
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
      .filter((item) => {
        if (filter !== "all" && item.category !== filter) return false;
        if (!q) return true;
        return (
          item.titleEn.toLowerCase().includes(q) ||
          (item.titleUr || "").toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [items, filter, search]);

  const handleShare = async (item: IslamicLibraryItem) => {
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
          <Library size={20} /> {ur ? "اسلامی کتب، تصاویر اور میڈیا" : "Islamic Books & Pictures"}
        </h2>
        <span className="pill" style={{ background: "var(--gold-100)", color: "var(--emerald-900)" }}>
          {filtered.length} {ur ? "فائلیں" : "Files"}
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
        <div style={{ position: "relative", flex: 2, minWidth: 220, display: "flex", alignItems: "center" }}>
          <Search size={16} style={{ position: "absolute", left: ur ? "auto" : 12, right: ur ? 12 : "auto", color: "var(--muted)" }} />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: ur ? 14 : 36, paddingRight: ur ? 36 : 14, width: "100%" }}
            placeholder={ur ? "کتاب یا تصویر تلاش کریں..." : "Search books, PDFs, or pictures..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select"
          value={filter}
          onChange={(e) => setFilter(e.target.value as "all" | "islamic_books" | "islamic_images")}
        >
          <option value="all">{ur ? "سب (کتب اور تصاویر)" : "All (Books & Pictures)"}</option>
          <option value="islamic_books">{ur ? "اسلامی کتب / PDF" : "Islamic Books / PDF"}</option>
          <option value="islamic_images">{ur ? "تصاویر اور پوسٹرز" : "Pictures & Posters"}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state">
          {ur
            ? "سپر ایڈمن کی جانب سے اپ لوڈ کردہ اسلامی کتب اور تصاویر یہاں نظر آئیں گی۔"
            : "Islamic books, PDFs, and pictures uploaded by Super Admin will appear here live."}
        </div>
      ) : (
        <div className="grid-3">
          {filtered.map((item) => {
            const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
            const subTitle = ur && item.titleUr?.trim() ? item.titleEn : item.titleUr;
            const itemPreview = toDrivePreviewUrl(item.driveUrl);
            const itemDownload = toDriveDownloadUrl(item.driveUrl);
            const isImg = isImageUrl(item.driveUrl, item.fileType);
            const catLabel =
              item.category === "islamic_images"
                ? ur ? "تصویر / پوسٹر" : "Picture"
                : ur ? "اسلامی کتاب" : "Islamic Book";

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
                        style={{ width: "100%", height: 200, objectFit: "cover", display: "block" }}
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
                      {catLabel}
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
                      <Eye size={14} /> {isImg ? (ur ? "دیکھیں" : "View") : ur ? "کھولیں" : "Open"}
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
