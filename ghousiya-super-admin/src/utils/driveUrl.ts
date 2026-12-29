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

export function isValidHttpsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("https://")) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isPdfUrl(rawUrl: string, fileType?: string): boolean {
  if (fileType === "pdf") return true;
  const clean = rawUrl.split("?")[0].split("#")[0].toLowerCase();
  return clean.endsWith(".pdf");
}

export function isImageUrl(rawUrl: string, fileType?: string): boolean {
  if (fileType === "image") return true;
  const clean = rawUrl.split("?")[0].split("#")[0].toLowerCase();
  return /\.(jpg|jpeg|png|webp|gif)$/i.test(clean);
}

export function isAudioUrl(rawUrl: string, fileType?: string): boolean {
  if (fileType === "audio") return true;
  const clean = rawUrl.split("?")[0].split("#")[0].toLowerCase();
  return /\.(mp3|m4a|wav|ogg|aac)$/i.test(clean);
}

export function toDrivePreviewUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!isValidHttpsUrl(trimmed)) return "";
  const docsMatch = trimmed.match(/^(https:\/\/docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/[a-zA-Z0-9_-]{10,})/);
  if (docsMatch) return `${docsMatch[1]}/preview`;
  if (isDriveFolderUrl(trimmed)) return trimmed;
  const id = extractDriveFileId(trimmed);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return trimmed;
}

export function toGoogleDocsEmbedUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!isValidHttpsUrl(trimmed)) return "";
  const id = extractDriveFileId(trimmed);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(trimmed)}`;
}

export function toDriveDownloadUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!isValidHttpsUrl(trimmed)) return "";
  const id = extractDriveFileId(trimmed);
  if (id) return `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
  // Cloudinary forced download for images/videos/docs (safe transformation segment)
  if (trimmed.includes("res.cloudinary.com/") && !trimmed.includes("/fl_attachment/")) {
    if (trimmed.includes("/image/upload/")) {
      return trimmed.replace("/image/upload/", "/image/upload/fl_attachment/");
    }
    if (trimmed.includes("/video/upload/")) {
      return trimmed.replace("/video/upload/", "/video/upload/fl_attachment/");
    }
  }
  return trimmed;
}
