import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { BrandingSettings, IslamicLibraryFileType } from "../types";

const CLOUDINARY_CLOUD_NAME =
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "ahhs5h8y";
const CLOUDINARY_UPLOAD_PRESET =
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "ml_default";

const MAX_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_DOC_BYTES = 25 * 1024 * 1024; // 25 MB

export interface LibraryUploadResult {
  url: string;
  fileType: IslamicLibraryFileType;
  fileName: string;
  mimeType: string;
  fileSize: number;
  logoStamped: boolean;
  storageProvider: "cloudinary";
}

function getLogoCandidate(branding?: BrandingSettings | null): string | null {
  const candidates = [
    branding?.logoUrl,
    branding?.webAppIconUrl,
    branding?.mobileIconUrl,
    branding?.faviconUrl,
  ];
  for (const c of candidates) {
    const trimmed = c?.trim();
    if (trimmed && (trimmed.startsWith("https://") || trimmed.startsWith("data:image/"))) {
      return trimmed;
    }
  }
  return null;
}

function getBrandName(branding?: BrandingSettings | null): string {
  return (branding?.appName || "Ghousiya Islamic").trim().slice(0, 60);
}

function getBrandWebUrl(branding?: BrandingSettings | null): string | null {
  const candidates = [branding?.webAppUrl, branding?.websiteUrl];
  for (const c of candidates) {
    const trimmed = c?.trim();
    if (trimmed && (trimmed.startsWith("https://") || trimmed.startsWith("http://"))) {
      return trimmed.replace(/\/+$/, "");
    }
  }
  return null;
}

export function detectLibraryFileType(file: File): IslamicLibraryFileType | null {
  const mime = (file.type || "").toLowerCase();
  const name = file.name.toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (mime.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif)$/i.test(name)) return "image";
  if (mime.startsWith("audio/") || /\.(mp3|m4a|wav|ogg|aac)$/i.test(name)) return "audio";
  if (
    /\.(doc|docx|txt|rtf|ppt|pptx|xls|xlsx)$/i.test(name) ||
    mime.includes("word") ||
    mime.includes("text/") ||
    mime.includes("officedocument")
  ) {
    return "doc";
  }
  return null;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function fetchLogoAsPngBytes(logoUrl: string): Promise<{ bytes: Uint8Array; isPng: boolean } | null> {
  try {
    if (logoUrl.startsWith("data:image/png;base64,")) {
      const bin = atob(logoUrl.split(",")[1]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return { bytes: arr, isPng: true };
    }
    if (logoUrl.startsWith("data:image/jpeg;base64,") || logoUrl.startsWith("data:image/jpg;base64,")) {
      const bin = atob(logoUrl.split(",")[1]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return { bytes: arr, isPng: false };
    }

    // Re-encode via canvas to guarantee clean PNG bytes even for WebP/SVG/remote logos
    const img = await loadImageSafe(logoUrl);
    if (img) {
      const canvas = document.createElement("canvas");
      const size = 160;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, size, size);
        // Circular white backing for clean legibility on dark or busy PDFs
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 8, 0, Math.PI * 2);
        ctx.clip();
        const scale = Math.min((size - 16) / img.width, (size - 16) / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
        ctx.restore();
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
        if (blob) {
          return { bytes: new Uint8Array(await blob.arrayBuffer()), isPng: true };
        }
      }
    }

    // Direct fetch fallback if canvas failed (e.g., non-CORS? will throw cleanly)
    const res = await fetch(logoUrl, { mode: "cors" });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    const buf = new Uint8Array(await res.arrayBuffer());
    if (ct.includes("png")) return { bytes: buf, isPng: true };
    if (ct.includes("jpeg") || ct.includes("jpg")) return { bytes: buf, isPng: false };
    return null;
  } catch {
    return null;
  }
}

/**
 * Stamps the Super Admin app logo, app name, and website URL neatly onto an image file.
 */
async function stampLogoOnImage(
  file: File,
  branding?: BrandingSettings | null
): Promise<{ blob: Blob; stamped: boolean }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const baseImg = await loadImageSafe(objectUrl);
    if (!baseImg) throw new Error("Unable to decode image file.");

    const maxDim = 1800;
    let w = baseImg.width;
    let h = baseImg.height;
    if (w > maxDim || h > maxDim) {
      const ratio = Math.min(maxDim / w, maxDim / h);
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));
    }

    const brandName = getBrandName(branding);
    const webUrl = getBrandWebUrl(branding);
    const logoUrl = getLogoCandidate(branding);
    const logoImg = logoUrl ? await loadImageSafe(logoUrl) : null;

    // Add a clean slim branded footer strip below the image so original content is never covered!
    const stripHeight = Math.max(54, Math.min(92, Math.round(w * 0.068)));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h + stripHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(baseImg, 0, 0, w, h);

    // Emerald & gold branded footer strip
    const grad = ctx.createLinearGradient(0, h, w, h + stripHeight);
    grad.addColorStop(0, "#0b3b24");
    grad.addColorStop(1, "#0f5132");
    ctx.fillStyle = grad;
    ctx.fillRect(0, h, w, stripHeight);

    // Subtle gold top divider line
    ctx.fillStyle = "#c89b3c";
    ctx.fillRect(0, h, w, 3);

    const padX = Math.max(16, Math.round(stripHeight * 0.3));
    let textX = padX;

    if (logoImg) {
      const logoSize = Math.round(stripHeight * 0.72);
      const ly = h + Math.round((stripHeight - logoSize) / 2) + 1;
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(padX + logoSize / 2, ly + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(padX + logoSize / 2, ly + logoSize / 2, logoSize / 2 - 2, 0, Math.PI * 2);
      ctx.clip();
      const s = Math.min((logoSize - 4) / logoImg.width, (logoSize - 4) / logoImg.height);
      const dw = logoImg.width * s;
      const dh = logoImg.height * s;
      ctx.drawImage(logoImg, padX + (logoSize - dw) / 2, ly + (logoSize - dh) / 2, dw, dh);
      ctx.restore();
      textX = padX + logoSize + Math.max(12, Math.round(stripHeight * 0.2));
    }

    const nameFontSize = Math.max(14, Math.min(28, Math.round(stripHeight * 0.33)));
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${nameFontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textBaseline = "middle";
    const centerY = h + stripHeight / 2 + 1;
    ctx.fillText(brandName, textX, webUrl ? centerY - nameFontSize * 0.34 : centerY);

    if (webUrl) {
      const urlFontSize = Math.max(11, Math.min(18, Math.round(stripHeight * 0.22)));
      ctx.fillStyle = "#f2d68a";
      ctx.font = `500 ${urlFontSize}px system-ui, -apple-system, sans-serif`;
      const cleanDisplay = webUrl.replace(/^https?:\/\//i, "");
      ctx.fillText(cleanDisplay, textX, centerY + nameFontSize * 0.42);
    }

    // Subtle floating corner watermark badge on top-right if logo exists
    if (logoImg) {
      const badgeSize = Math.max(36, Math.min(68, Math.round(Math.min(w, h) * 0.085)));
      const bx = w - badgeSize - Math.max(14, Math.round(w * 0.02));
      const by = Math.max(14, Math.round(h * 0.02));
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath();
      ctx.arc(bx + badgeSize / 2, by + badgeSize / 2, badgeSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#c89b3c";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx + badgeSize / 2, by + badgeSize / 2, badgeSize / 2 - 4, 0, Math.PI * 2);
      ctx.clip();
      const bs = Math.min((badgeSize - 8) / logoImg.width, (badgeSize - 8) / logoImg.height);
      const bdw = logoImg.width * bs;
      const bdh = logoImg.height * bs;
      ctx.drawImage(logoImg, bx + (badgeSize - bdw) / 2, by + (badgeSize - bdh) / 2, bdw, bdh);
      ctx.restore();
    }

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9)
    );
    if (!blob) throw new Error("Failed to encode watermarked image.");
    return { blob, stamped: true };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Stamps the Super Admin app logo, app name, and website URL directly into PDF pages.
 * Safely skips stamping if the PDF is encrypted or cannot be modified.
 */
async function stampLogoOnPdf(
  file: File,
  branding?: BrandingSettings | null
): Promise<{ blob: Blob; stamped: boolean }> {
  try {
    const rawBytes = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(rawBytes, { ignoreEncryption: false });
    const pages = pdfDoc.getPages();
    if (pages.length === 0) return { blob: file, stamped: false };

    const brandName = getBrandName(branding);
    const webUrl = getBrandWebUrl(branding);
    const logoUrl = getLogoCandidate(branding);
    const logoPayload = logoUrl ? await fetchLogoAsPngBytes(logoUrl) : null;

    let embeddedLogo = null;
    if (logoPayload) {
      try {
        embeddedLogo = logoPayload.isPng
          ? await pdfDoc.embedPng(logoPayload.bytes)
          : await pdfDoc.embedJpg(logoPayload.bytes);
      } catch {
        embeddedLogo = null;
      }
    }

    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const safeBrand = brandName.replace(/[^\x20-\x7E]/g, "").trim() || "Ghousiya Islamic";
    const safeWeb = webUrl ? webUrl.replace(/^https?:\/\//i, "").replace(/[^\x20-\x7E]/g, "") : "";
    const maxStampPages = Math.min(pages.length, 400);

    for (let i = 0; i < maxStampPages; i++) {
      const page = pages[i];
      const { width, height } = page.getSize();
      const pad = 14;
      const badgeH = 22;

      // Subtle footer bar background
      page.drawRectangle({
        x: 0,
        y: 0,
        width,
        height: badgeH,
        color: rgb(0.043, 0.231, 0.141),
        opacity: 0.9,
      });
      page.drawRectangle({
        x: 0,
        y: badgeH,
        width,
        height: 1.5,
        color: rgb(0.784, 0.608, 0.235),
        opacity: 0.95,
      });

      let textX = pad;
      if (embeddedLogo) {
        const ls = 16;
        page.drawImage(embeddedLogo, {
          x: pad,
          y: 3,
          width: ls,
          height: ls,
        });
        textX = pad + ls + 6;
      }

      page.drawText(safeBrand, {
        x: textX,
        y: 7,
        size: 8.5,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      if (safeWeb) {
        const wText = fontRegular.widthOfTextAtSize(safeWeb, 7.5);
        if (width - pad - wText > textX + 80) {
          page.drawText(safeWeb, {
            x: width - pad - wText,
            y: 7.5,
            size: 7.5,
            font: fontRegular,
            color: rgb(0.95, 0.84, 0.54),
          });
        }
      }

      // Corner logo stamp on top-right of the cover/first page
      if (i === 0 && embeddedLogo) {
        const coverLogoSize = Math.min(44, Math.max(28, width * 0.075));
        page.drawImage(embeddedLogo, {
          x: width - coverLogoSize - 14,
          y: height - coverLogoSize - 14,
          width: coverLogoSize,
          height: coverLogoSize,
          opacity: 0.92,
        });
      }
    }

    const outBytes = await pdfDoc.save();
    return {
      blob: new Blob([outBytes.buffer as ArrayBuffer], { type: "application/pdf" }),
      stamped: true,
    };
  } catch (err) {
    console.warn("PDF logo stamp skipped:", err);
    return { blob: file, stamped: false };
  }
}

function sanitizeFileName(raw: string, fallbackExt: string): string {
  const base = raw
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120);
  if (!base) return `ghousiya_${Date.now()}.${fallbackExt}`;
  return base;
}

/**
 * Directly uploads a Quran PDF, Masnoon Dua, Islamic Book, Picture, Audio, or Doc
 * to Cloudinary with optional automatic Super Admin app logo stamping.
 */
export async function uploadLibraryFile(
  file: File,
  branding?: BrandingSettings | null,
  options?: { stampLogo?: boolean; onProgress?: (label: string) => void }
): Promise<LibraryUploadResult> {
  const fileType = detectLibraryFileType(file);
  if (!fileType) {
    throw new Error(
      "Unsupported file type. Allowed: PDF, Images (JPG/PNG/WebP/GIF), Audio (MP3/M4A/WAV/OGG), or Documents."
    );
  }

  const maxAllowed = fileType === "image" ? MAX_IMAGE_BYTES : MAX_DOC_BYTES;
  if (file.size > maxAllowed) {
    const mb = Math.round(maxAllowed / (1024 * 1024));
    throw new Error(`File too large. Maximum allowed size is ${mb} MB.`);
  }

  const stampLogo = options?.stampLogo !== false;
  let uploadBlob: Blob = file;
  let logoStamped = false;
  let safeName = sanitizeFileName(file.name, fileType === "image" ? "jpg" : fileType);

  if (stampLogo && fileType === "image") {
    options?.onProgress?.("Stamping app logo onto picture...");
    const result = await stampLogoOnImage(file, branding);
    uploadBlob = result.blob;
    logoStamped = result.stamped;
    safeName = sanitizeFileName(file.name.replace(/\.[^.]+$/, "") + ".jpg", "jpg");
  } else if (fileType === "pdf") {
    const basePdf = file.name.replace(/\.pdf$/i, "");
    safeName = sanitizeFileName(`${basePdf}.pdf`, "pdf");
    if (stampLogo) {
      options?.onProgress?.("Embedding app logo into PDF pages...");
      const result = await stampLogoOnPdf(file, branding);
      uploadBlob = result.blob;
      logoStamped = result.stamped;
    }
  }

  options?.onProgress?.("Uploading file securely...");

  const resourcePath =
    fileType === "image" ? "image" : fileType === "audio" ? "video" : "raw";
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourcePath}/upload`;

  const formData = new FormData();
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("file", uploadBlob, safeName);

  const response = await fetch(endpoint, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`File upload failed (HTTP ${response.status}). ${errText.slice(0, 140)}`);
  }

  const data = (await response.json()) as { secure_url?: string; bytes?: number };
  if (!data.secure_url || !data.secure_url.startsWith("https://")) {
    throw new Error("Upload succeeded but did not return a valid HTTPS URL.");
  }

  return {
    url: data.secure_url,
    fileType,
    fileName: file.name.slice(0, 180),
    mimeType: (file.type || (fileType === "pdf" ? "application/pdf" : "application/octet-stream")).slice(0, 100),
    fileSize: Math.max(0, Math.round(data.bytes ?? uploadBlob.size)),
    logoStamped,
    storageProvider: "cloudinary",
  };
}

export interface SurahsUploadResult {
  url: string;
  fileName: string;
  fileSize: number;
  surahCount: number;
  paraCount: number;
  ayahCount: number;
  checksumSha256: string;
}

interface RawAyahInput {
  n?: number;
  numberInSurah?: number;
  g?: number;
  number?: number;
  j?: number;
  juz?: number;
  p?: number;
  page?: number;
  t?: string;
  text?: string;
}

interface RawSurahInput {
  n?: number;
  number?: number;
  ar?: string;
  name?: string;
  nameArabic?: string;
  en?: string;
  englishName?: string;
  nameEnglish?: string;
  tr?: string;
  englishNameTranslation?: string;
  rt?: string;
  revelationType?: string;
  ayahs?: RawAyahInput[];
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const digest = await crypto.subtle.digest("SHA-256", ab);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return "";
}

/**
 * Validates and normalizes a complete Quran JSON (supports both compact app format
 * `{ surahs: [{ n, ar, en, rt, ayahs: [{ n, g, j, p, t }] }] }` and standard
 * api.alquran.cloud `{ data: { surahs: [...] } }` format), computes SHA-256, and
 * uploads it directly to Cloudinary raw storage so Web & Android load Super Admin's
 * official 114 Surahs in one cached request.
 */
export async function normalizeAndUploadSurahsJson(
  parsedJson: unknown,
  originalFileName: string,
  onProgress?: (label: string) => void
): Promise<SurahsUploadResult> {
  onProgress?.("Validating Surahs JSON...");
  const root = parsedJson as { surahs?: RawSurahInput[]; data?: { surahs?: RawSurahInput[] } };
  const rawSurahs = Array.isArray(root?.surahs)
    ? root.surahs
    : Array.isArray(root?.data?.surahs)
      ? root.data.surahs
      : [];

  if (rawSurahs.length === 0) {
    throw new Error("Invalid Quran JSON: could not find a 'surahs' array.");
  }

  const juzSet = new Set<number>();
  let ayahCount = 0;

  const compactSurahs = rawSurahs
    .map((s, sIdx) => {
      const n = Number(s.n ?? s.number ?? sIdx + 1);
      const ar = String(s.ar ?? s.name ?? s.nameArabic ?? "").trim();
      const en = String(s.en ?? s.englishName ?? s.nameEnglish ?? `Surah ${n}`).trim();
      const tr = String(s.tr ?? s.englishNameTranslation ?? "").trim();
      const rt = String(s.rt ?? s.revelationType ?? "Meccan").trim();
      const rawAyahs = Array.isArray(s.ayahs) ? s.ayahs : [];
      const ayahs = rawAyahs.map((a, aIdx) => {
        const ayahNum = Number(a.n ?? a.numberInSurah ?? aIdx + 1);
        const globalNum = Number(a.g ?? a.number ?? ayahCount + 1);
        const juz = Math.max(1, Math.min(30, Number(a.j ?? a.juz ?? 1)));
        const page = Number(a.p ?? a.page ?? 1);
        const text = String(a.t ?? a.text ?? "").replace(/^\uFEFF/, "");
        juzSet.add(juz);
        ayahCount += 1;
        return { n: ayahNum, g: globalNum, j: juz, p: page, t: text };
      });
      return { n, ar, en, ...(tr ? { tr } : {}), rt, ayahs };
    })
    .filter((s) => s.n >= 1 && s.n <= 114 && s.ayahs.length > 0)
    .sort((a, b) => a.n - b.n);

  if (compactSurahs.length === 0 || ayahCount === 0) {
    throw new Error("Invalid Quran JSON: no valid Surahs or Ayahs found.");
  }

  const serialized = JSON.stringify({ surahs: compactSurahs });
  const bytes = new TextEncoder().encode(serialized);
  if (bytes.byteLength > MAX_DOC_BYTES) {
    throw new Error("Quran JSON file is too large (max 25 MB).");
  }

  onProgress?.("Computing SHA-256 checksum...");
  const checksumSha256 = await computeSha256Hex(bytes);

  onProgress?.("Uploading 114 Surahs to live storage...");
  const safeName = sanitizeFileName(
    originalFileName.toLowerCase().endsWith(".json") ? originalFileName : "quran_114_surahs.json",
    "json"
  );
  const blob = new Blob([bytes], { type: "application/json" });
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/raw/upload`;
  const formData = new FormData();
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
  formData.append("file", blob, safeName);

  const response = await fetch(endpoint, { method: "POST", body: formData });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Upload failed (HTTP ${response.status}). ${errText.slice(0, 140)}`);
  }

  const data = (await response.json()) as { secure_url?: string; bytes?: number };
  if (!data.secure_url || !data.secure_url.startsWith("https://")) {
    throw new Error("Upload succeeded but returned an invalid URL.");
  }

  return {
    url: data.secure_url,
    fileName: originalFileName.slice(0, 180),
    fileSize: Math.max(0, Math.round(data.bytes ?? bytes.byteLength)),
    surahCount: Math.min(114, compactSurahs.length),
    paraCount: Math.min(30, Math.max(1, juzSet.size)),
    ayahCount: Math.min(7000, ayahCount),
    checksumSha256,
  };
}

