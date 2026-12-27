export function extractDriveFileId(rawUrl: string): string | null {
  const url = rawUrl.trim();
  if (!url) return null;
  const dMatch = url.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (dMatch && dMatch[1]) return dMatch[1];
  const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idMatch && idMatch[1]) return idMatch[1];
  return null;
}

export function toDrivePreviewUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const id = extractDriveFileId(trimmed);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return trimmed;
}

export function toDriveDownloadUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const id = extractDriveFileId(trimmed);
  if (id) return `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
  return trimmed;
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
