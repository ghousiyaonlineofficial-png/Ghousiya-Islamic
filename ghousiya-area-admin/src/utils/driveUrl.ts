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

export function toDrivePreviewUrl(rawUrl: string): string | null {
  const safe = safeHttpsUrl(rawUrl);
  if (!safe) return null;
  const docsMatch = safe.match(/^(https:\/\/docs\.google\.com\/(?:document|spreadsheets|presentation)\/d\/[a-zA-Z0-9_-]{10,})/);
  if (docsMatch) return `${docsMatch[1]}/preview`;
  if (isDriveFolderUrl(safe)) return safe;
  const id = extractDriveFileId(safe);
  return id ? `https://drive.google.com/file/d/${id}/preview` : safe;
}

export function toDriveDownloadUrl(rawUrl: string): string | null {
  const safe = safeHttpsUrl(rawUrl);
  if (!safe) return null;
  if (isGoogleDocsUrl(safe) || isDriveFolderUrl(safe)) return null;
  const id = extractDriveFileId(safe);
  return id ? `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t` : safe;
}
