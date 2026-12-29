import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, ExternalLink, Loader2, Share2, X } from "lucide-react";
import type { BrandingSettings, IslamicLibraryItem } from "../types";
import {
  extractDriveFileId,
  isAudioUrl,
  isImageUrl,
  isPdfUrl,
  shareLibraryItem,
  toDriveDownloadUrl,
  toDrivePreviewUrl,
  toGoogleDocsEmbedUrl,
} from "../utils/driveUrl";

export function resolveBrandingLogo(branding?: BrandingSettings): string | null {
  const candidates = [
    branding?.logoUrl,
    branding?.webAppIconUrl,
    branding?.mobileIconUrl,
    branding?.faviconUrl,
  ];
  return (
    candidates
      .map((c) => c?.trim())
      .find((c): c is string => Boolean(c && (c.startsWith("https://") || c.startsWith("data:image/")))) || null
  );
}

export function resolveBrandingWebUrl(branding?: BrandingSettings): string | null {
  const candidates = [branding?.webAppUrl, branding?.websiteUrl];
  for (const c of candidates) {
    const t = c?.trim();
    if (t && (t.startsWith("https://") || t.startsWith("http://"))) {
      return t.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    }
  }
  return null;
}

export function LibraryViewerModal({
  item,
  branding,
  ur,
  onClose,
  onShareNotice,
}: {
  item: IslamicLibraryItem;
  branding?: BrandingSettings;
  ur: boolean;
  onClose: () => void;
  onShareNotice?: (msg: string) => void;
}) {
  const [useAltViewer, setUseAltViewer] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfAutoFallback, setPdfAutoFallback] = useState(false);

  const directUrl = toDrivePreviewUrl(item.driveUrl);
  const docsEmbedUrl = toGoogleDocsEmbedUrl(item.driveUrl);
  const downloadUrl = toDriveDownloadUrl(item.driveUrl);
  const logoUrl = resolveBrandingLogo(branding);
  const brandName = (branding?.appName || "Ghousiya Islamic").trim();
  const brandWeb = resolveBrandingWebUrl(branding);

  const isImg = isImageUrl(item.driveUrl, item.fileType);
  const isAud = isAudioUrl(item.driveUrl, item.fileType);
  const isPdf = isPdfUrl(item.driveUrl, item.fileType);
  const isDrive = Boolean(extractDriveFileId(item.driveUrl));

  // Lock page background scrolling and allow Escape to close cleanly
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  // Fetch non-Drive PDFs as a proper application/pdf Blob so browsers render inline
  // instead of triggering a download on raw storage hosts (e.g. Cloudinary /raw/upload).
  useEffect(() => {
    if (!isPdf || isDrive || !directUrl) {
      setPdfBlobUrl(null);
      setPdfLoading(false);
      setPdfAutoFallback(false);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setPdfLoading(true);
    setPdfAutoFallback(false);

    fetch(directUrl, { mode: "cors" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const header = new Uint8Array(buf.slice(0, 5));
        const magic = String.fromCharCode(...header);
        if (!magic.startsWith("%PDF-")) {
          throw new Error("Invalid PDF header");
        }
        const blob = new Blob([buf], { type: "application/pdf" });
        createdUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setPdfBlobUrl(createdUrl);
          setPdfLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPdfBlobUrl(null);
          setPdfAutoFallback(true);
          setPdfLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [isPdf, isDrive, directUrl]);

  const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;

  const handleShare = async () => {
    const result = await shareLibraryItem({
      title,
      description: item.description,
      url: item.driveUrl,
      appName: brandName,
    });
    if (result === "copied") {
      onShareNotice?.(ur ? "لنک کاپی کر لیا گیا، اب شیئر کریں!" : "Share link copied to clipboard!");
    } else if (result === "failed") {
      onShareNotice?.(ur ? "شیئر کرنے میں مسئلہ آیا۔" : "Unable to share this file.");
    }
  };

  if (!directUrl || typeof document === "undefined") return null;

  const showDocsViewer = isPdf && !isDrive && (useAltViewer || pdfAutoFallback);
  const activePdfSrc = showDocsViewer
    ? docsEmbedUrl || directUrl
    : pdfBlobUrl
      ? `${pdfBlobUrl}#toolbar=1&navpanes=0`
      : directUrl;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="library-viewer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="library-viewer-shell">
        {/* Branded Header Bar */}
        <div className="library-viewer-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: "1 1 180px" }}>
            {logoUrl && (
              <img
                src={logoUrl}
                alt={brandName}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  objectFit: "cover",
                  border: "1px solid var(--gold-400, #c89b3c)",
                  background: "#fff",
                  flexShrink: 0,
                }}
              />
            )}
            <div style={{ minWidth: 0 }}>
              <strong
                style={{
                  fontSize: "0.96rem",
                  color: "var(--emerald-900)",
                  display: "block",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {title}
              </strong>
              <span style={{ fontSize: "0.73rem", color: "var(--muted)", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {brandName}
                {brandWeb ? ` • ${brandWeb}` : ""}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            {isPdf && !isDrive && docsEmbedUrl && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setPdfAutoFallback(false);
                  setUseAltViewer((v) => !v);
                }}
              >
                {showDocsViewer ? (ur ? "ڈائریکٹ" : "Direct") : ur ? "متبادل" : "Alt"}
              </button>
            )}
            {downloadUrl && (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={item.fileName || undefined}
                className="btn btn-gold btn-sm"
              >
                <Download size={14} /> {ur ? "ڈاؤنلوڈ" : "Download"}
              </a>
            )}
            <button type="button" className="btn btn-emerald btn-sm" onClick={() => void handleShare()}>
              <Share2 size={14} /> {ur ? "شیئر" : "Share"}
            </button>
            <a
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-sm"
              aria-label="Open in new tab"
            >
              <ExternalLink size={14} />
            </a>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              aria-label="Close reader"
              onClick={onClose}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="library-viewer-body">
          {isImg ? (
            <div
              style={{
                position: "relative",
                flex: 1,
                overflow: "auto",
                background: "#0d1613",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 12,
              }}
            >
              <img
                src={directUrl}
                alt={title}
                style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 10 }}
              />
              {logoUrl && !item.logoStamped && (
                <img
                  src={logoUrl}
                  alt={brandName}
                  style={{
                    position: "absolute",
                    top: 14,
                    right: 14,
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background: "#fff",
                    padding: 2,
                    border: "2px solid #c89b3c",
                    opacity: 0.9,
                  }}
                />
              )}
            </div>
          ) : isAud ? (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 18,
                background: "linear-gradient(135deg, rgba(15,81,50,0.08), rgba(200,155,60,0.12))",
                padding: 24,
                textAlign: "center",
              }}
            >
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt={brandName}
                  style={{ width: 88, height: 88, borderRadius: 20, objectFit: "cover", border: "2px solid #c89b3c" }}
                />
              )}
              <strong style={{ color: "var(--emerald-900)", fontSize: "1.1rem" }}>{title}</strong>
              {item.description && <p style={{ color: "var(--muted)", margin: 0, maxWidth: 460 }}>{item.description}</p>}
              <audio controls src={directUrl} style={{ width: "100%", maxWidth: 520 }} />
            </div>
          ) : isPdf && !isDrive ? (
            pdfLoading ? (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12,
                  background: "rgba(15,81,50,0.04)",
                  border: "1px solid var(--border)",
                }}
              >
                <Loader2 size={28} className="spin" style={{ color: "var(--emerald-800)" }} />
                <strong style={{ color: "var(--emerald-900)" }}>
                  {ur ? "آفیشل PDF ریڈر کھل رہا ہے..." : "Loading Official PDF Reader..."}
                </strong>
              </div>
            ) : pdfBlobUrl && !showDocsViewer ? (
              <object
                data={activePdfSrc}
                type="application/pdf"
                style={{ flex: 1, width: "100%", height: "100%", border: "1px solid var(--border)", background: "#fff" }}
              >
                <iframe
                  title={item.titleEn}
                  src={docsEmbedUrl || directUrl}
                  sandbox="allow-scripts allow-same-origin allow-popups"
                  style={{ width: "100%", height: "100%", border: "none", background: "#fff" }}
                />
              </object>
            ) : (
              <iframe
                title={item.titleEn}
                src={docsEmbedUrl || directUrl}
                sandbox="allow-scripts allow-same-origin allow-popups"
                style={{ flex: 1, width: "100%", height: "100%", border: "1px solid var(--border)", background: "#fff" }}
              />
            )
          ) : (
            <iframe
              title={item.titleEn}
              src={directUrl}
              sandbox="allow-scripts allow-same-origin allow-popups"
              style={{ flex: 1, width: "100%", height: "100%", border: "1px solid var(--border)", background: "#fff" }}
            />
          )}
        </div>

        {/* Branded Footer Strip */}
        <div className="library-viewer-footer">
          <span>{brandName}</span>
          {brandWeb ? <span>{brandWeb}</span> : <span>{item.fileType.toUpperCase()}</span>}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
