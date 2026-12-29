function isGoogleDocsUrl(url: string): boolean {
  return /docs\.google\.com\/(document|spreadsheets|presentation|forms)\/d\//i.test(url);
}

function isDriveFolderUrl(url: string): boolean {
  return /drive\.google\.com\/drive\/folders\//i.test(url);
}

export function extractDriveFileId(rawUrl: string): string | null {
  const url = rawUrl.trim();
  if (!url) return null;
  if (isGoogleDocsUrl(url) || isDriveFolderUrl(url)) return null;
  const dMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (dMatch && dMatch[1]) return dMatch[1];
  const idMatch = url.match(/drive\.google\.com\/.*[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idMatch && idMatch[1]) return idMatch[1];
  return null;
}

export function safeHttpsUrl(rawUrl?: string | null): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed || !trimmed.startsWith("https://")) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? trimmed : null;
  } catch {
    return null;
  }
}

export function isPdfUrl(rawUrl?: string | null, fileType?: string): boolean {
  if (fileType === "pdf") return true;
  if (!rawUrl) return false;
  const clean = rawUrl.split("?")[0].split("#")[0].toLowerCase();
  return clean.endsWith(".pdf");
}

export function isImageUrl(rawUrl?: string | null, fileType?: string): boolean {
  if (fileType === "image") return true;
  if (!rawUrl) return false;
  const clean = rawUrl.split("?")[0].split("#")[0].toLowerCase();
  return /\.(jpg|jpeg|png|webp|gif)$/i.test(clean);
}

export function isAudioUrl(rawUrl?: string | null, fileType?: string): boolean {
  if (fileType === "audio") return true;
  if (!rawUrl) return false;
  const clean = rawUrl.split("?")[0].split("#")[0].toLowerCase();
  return /\.(mp3|m4a|wav|ogg|aac)$/i.test(clean);
}

export function toDrivePreviewUrl(rawUrl: string): string | null {
  const safe = safeHttpsUrl(rawUrl);
  if (!safe) return null;
  const docsMatch = safe.match(/^(https:\/\/docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/[a-zA-Z0-9_-]{10,})/);
  if (docsMatch) return `${docsMatch[1]}/preview`;
  if (isDriveFolderUrl(safe)) return safe;
  const id = extractDriveFileId(safe);
  return id ? `https://drive.google.com/file/d/${id}/preview` : safe;
}

export function toGoogleDocsEmbedUrl(rawUrl: string): string | null {
  const safe = safeHttpsUrl(rawUrl);
  if (!safe) return null;
  const id = extractDriveFileId(safe);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(safe)}`;
}

export function toDriveDownloadUrl(rawUrl: string): string | null {
  const safe = safeHttpsUrl(rawUrl);
  if (!safe) return null;
  if (isGoogleDocsUrl(safe) || isDriveFolderUrl(safe)) return null;
  const id = extractDriveFileId(safe);
  if (id) return `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
  if (safe.includes("res.cloudinary.com/") && !safe.includes("/fl_attachment/")) {
    if (safe.includes("/image/upload/")) {
      return safe.replace("/image/upload/", "/image/upload/fl_attachment/");
    }
    if (safe.includes("/video/upload/")) {
      return safe.replace("/video/upload/", "/video/upload/fl_attachment/");
    }
  }
  return safe;
}

export function triggerDirectFileDownload(url: string, fileName?: string | null): void {
  const safe = safeHttpsUrl(url);
  if (!safe) return;
  const a = document.createElement("a");
  a.href = safe;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  if (fileName) a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function shareLibraryItem(params: {
  title: string;
  description?: string | null;
  url: string;
  appName?: string | null;
}): Promise<"shared" | "copied" | "failed"> {
  const safe = safeHttpsUrl(params.url);
  if (!safe) return "failed";
  const label = params.appName?.trim() || "Ghousiya Islamic";
  const shareText = [params.title, params.description?.trim(), `— ${label}`]
    .filter(Boolean)
    .join("\n");

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: params.title,
        text: shareText,
        url: safe,
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "shared";
      }
    }
  }

  try {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(`${shareText}\n${safe}`);
      return "copied";
    }
  } catch {
    // ignore
  }
  return "failed";
}
