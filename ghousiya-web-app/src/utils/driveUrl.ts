export function extractDriveFileId(rawUrl: string): string | null {
  const url = rawUrl.trim();
  if (!url) return null;
  const dMatch = url.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (dMatch && dMatch[1]) return dMatch[1];
  const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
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
  const id = extractDriveFileId(safe);
  return id ? `https://drive.google.com/file/d/${id}/preview` : safe;
}

export function toDriveDownloadUrl(rawUrl: string): string | null {
  const safe = safeHttpsUrl(rawUrl);
  if (!safe) return null;
  const id = extractDriveFileId(safe);
  return id ? `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t` : safe;
}
