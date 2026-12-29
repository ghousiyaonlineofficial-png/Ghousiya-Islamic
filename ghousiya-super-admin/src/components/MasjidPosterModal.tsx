import { useEffect, useMemo, useRef, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  Copy,
  Download,
  ImagePlus,
  Megaphone,
  Palette,
  Send,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type { AreaItem, BrandingSettings, Masjid } from "../types";
import { uploadCanvasImage } from "../utils/imageUpload";
import {
  DEFAULT_THEME_ID,
  getThemeTemplate,
  resolvePanelThemeId,
  THEME_TEMPLATES,
} from "../utils/themeTemplates";

export type PosterMode = "timings" | "announcement";
export type AelanBadgeType = "general" | "jummah" | "prayer" | "ramadan" | "taleem";

export interface PosterAelanPayload {
  imageUrl: string;
  title: string;
  body: string;
  category: "general" | "prayer" | "ramadan";
  areaId?: string | null;
  masjidName?: string;
}

interface MasjidPosterModalProps {
  masjid?: Masjid | null;
  masjids?: Masjid[];
  areas?: AreaItem[];
  branding?: BrandingSettings;
  activeThemeId?: string;
  initialMode?: PosterMode;
  actorUid?: string;
  actorEmail?: string;
  onUsePosterImage?: (payload: PosterAelanPayload) => void;
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const AELAN_PRESETS: Record<
  AelanBadgeType,
  { badge: string; category: "general" | "prayer" | "ramadan"; sampleTitle: string }
> = {
  general: {
    badge: "MASJID AELAN • مسجد کا اعلان",
    category: "general",
    sampleTitle: "اہم اعلان • Masjid Announcement",
  },
  jummah: {
    badge: "JUMMAH BAYAN • جمعہ مبارک و بیان",
    category: "prayer",
    sampleTitle: "خصوصی خطاب و نمازِ جمعہ",
  },
  prayer: {
    badge: "NAMAZ TIMINGS • اوقاتِ نماز تبدیلی",
    category: "prayer",
    sampleTitle: "نماز کے نئے اوقات کا اعلان",
  },
  ramadan: {
    badge: "RAMADAN / EID • رمضان و عید اعلان",
    category: "ramadan",
    sampleTitle: "سحری، افطاری و تراویح کا اعلان",
  },
  taleem: {
    badge: "DARS & TALEEM • درسِ قرآن و حدیث",
    category: "general",
    sampleTitle: "محفلِ ذکر و درسِ قرآن",
  },
};

const fmt12 = (time24: string): string => {
  const parts = (time24 || "").split(":");
  if (parts.length !== 2) return time24 || "--:--";
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
};

const hexToRgba = (hex: string, alpha: number): string => {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(212, 175, 55, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const pickContrastText = (hex: string, darkFallback: string): string => {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return darkFallback;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.56 ? darkFallback : "#FFFFFF";
};

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const wrapLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] => {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = w;
        if (lines.length >= maxLines) break;
      } else {
        line = test;
      }
    }
    if (line && lines.length < maxLines) {
      lines.push(line);
    }
    if (lines.length >= maxLines) break;
  }
  return lines.slice(0, maxLines);
};

const loadImageSafe = (url: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith("data:") && !url.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

export function MasjidPosterModal({
  masjid,
  masjids = [],
  areas = [],
  branding,
  activeThemeId,
  initialMode = "timings",
  actorUid,
  actorEmail,
  onUsePosterImage,
  onClose,
  onNotify,
}: MasjidPosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const resolvedPlatformThemeId = useMemo(
    () => activeThemeId || resolvePanelThemeId(branding || {}, "super_admin") || DEFAULT_THEME_ID,
    [activeThemeId, branding]
  );

  const [mode, setMode] = useState<PosterMode>(initialMode);
  const [selectedThemeId, setSelectedThemeId] = useState<string>(resolvedPlatformThemeId);
  const [selectedMasjidId, setSelectedMasjidId] = useState<string>(masjid?.id || masjids[0]?.id || "");
  const [ready, setReady] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Announcement mode fields
  const [aelanType, setAelanType] = useState<AelanBadgeType>("general");
  const [aelanTitle, setAelanTitle] = useState<string>(() =>
    masjid ? `${masjid.name} — اہم اعلان` : "اہم مسجد اعلان"
  );
  const [aelanBody, setAelanBody] = useState<string>(
    "تمام اہلِ محلہ کو مطلع کیا جاتا ہے کہ مسجد میں بروقت تشریف لائیں اور باجماعت نماز کی پابندی فرمائیں۔"
  );
  const [aelanSchedule, setAelanSchedule] = useState<string>("");
  const [customVenueName, setCustomVenueName] = useState<string>(masjid?.name || "");
  const [customAreaLabel, setCustomAreaLabel] = useState<string>(masjid?.areaName || "");
  const [includeTimingsStrip, setIncludeTimingsStrip] = useState<boolean>(Boolean(masjid || masjids.length > 0));
  const [customPhotoPreview, setCustomPhotoPreview] = useState<string | null>(null);
  const [publishAudience, setPublishAudience] = useState<"all" | "area">(
    masjid?.areaId ? "area" : "all"
  );
  const [publishAreaId, setPublishAreaId] = useState<string>(masjid?.areaId || areas[0]?.id || "");

  useEffect(() => {
    setSelectedThemeId(resolvedPlatformThemeId);
  }, [resolvedPlatformThemeId]);

  const activeMasjid = useMemo(() => {
    if (masjid && (!selectedMasjidId || selectedMasjidId === masjid.id)) return masjid;
    return masjids.find((m) => m.id === selectedMasjidId) || masjid || null;
  }, [masjid, masjids, selectedMasjidId]);

  useEffect(() => {
    if (activeMasjid) {
      setCustomVenueName(activeMasjid.name);
      setCustomAreaLabel(activeMasjid.areaName || "");
      if (activeMasjid.areaId) setPublishAreaId(activeMasjid.areaId);
    }
  }, [activeMasjid?.id]);

  useEffect(() => {
    return () => {
      if (customPhotoPreview && customPhotoPreview.startsWith("blob:")) {
        URL.revokeObjectURL(customPhotoPreview);
      }
    };
  }, [customPhotoPreview]);

  const activeTheme = useMemo(() => getThemeTemplate(selectedThemeId), [selectedThemeId]);
  const brandTitle = (branding?.appName || "GHOUSIYA ISLAMIC").trim().toUpperCase();
  const posterLogoUrl = useMemo(() => {
    const candidates = [branding?.logoUrl, branding?.webAppIconUrl, branding?.mobileIconUrl, branding?.faviconUrl];
    return candidates
      .map((u) => u?.trim())
      .find((u): u is string => Boolean(u && (u.startsWith("https://") || u.startsWith("data:image/")))) || null;
  }, [branding?.logoUrl, branding?.webAppIconUrl, branding?.mobileIconUrl, branding?.faviconUrl]);

  const { posterWebUrls, posterWebDisplay } = useMemo(() => {
    const raw = [branding?.webAppUrl, branding?.websiteUrl]
      .map((u) => u?.trim())
      .filter((u): u is string => Boolean(u && (u.startsWith("https://") || u.startsWith("http://"))));
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const u of raw) {
      const key = u.replace(/\/+$/, "").toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(u);
      }
    }
    const fmtDisplay = (u: string) => u.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    const displays = unique.map(fmtDisplay);
    const combined = displays.join("  •  ");
    const displayText = displays.length === 0 ? "" : combined.length <= 62 ? combined : displays[0];
    return { posterWebUrls: unique, posterWebDisplay: displayText };
  }, [branding?.webAppUrl, branding?.websiteUrl]);

  const handleLocalPosterPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customPhotoPreview && customPhotoPreview.startsWith("blob:")) {
      URL.revokeObjectURL(customPhotoPreview);
    }
    setCustomPhotoPreview(URL.createObjectURL(file));
  };

  const venueName = (customVenueName.trim() || activeMasjid?.name || brandTitle).trim();
  const venueArea = (customAreaLabel.trim() || activeMasjid?.areaName || "Official Masjid Notice").trim();
  const hasValidCoords = Boolean(
    activeMasjid &&
      typeof activeMasjid.latitude === "number" &&
      typeof activeMasjid.longitude === "number" &&
      Number.isFinite(activeMasjid.latitude) &&
      Number.isFinite(activeMasjid.longitude) &&
      activeMasjid.latitude >= -90 &&
      activeMasjid.latitude <= 90 &&
      activeMasjid.longitude >= -180 &&
      activeMasjid.longitude <= 180 &&
      (activeMasjid.latitude !== 0 || activeMasjid.longitude !== 0)
  );
  const mapLink = activeMasjid && hasValidCoords
    ? `https://www.openstreetmap.org/?mlat=${activeMasjid.latitude}&mlon=${activeMasjid.longitude}#map=16/${activeMasjid.latitude}/${activeMasjid.longitude}`
    : null;

  const caption = useMemo(() => {
    if (mode === "announcement") {
      return [
        `${AELAN_PRESETS[aelanType].badge}`,
        `${venueName}${venueArea ? ` (${venueArea})` : ""}`,
        "",
        aelanTitle.trim(),
        aelanBody.trim(),
        ...(aelanSchedule.trim() ? [`Time / Speaker: ${aelanSchedule.trim()}`] : []),
        ...(includeTimingsStrip && activeMasjid
          ? [
              "",
              `Fajr: ${fmt12(activeMasjid.fajr)} | Zuhr: ${fmt12(activeMasjid.zuhr)} | Asr: ${fmt12(activeMasjid.asr)} | Maghrib: ${fmt12(activeMasjid.maghrib)} | Isha: ${fmt12(activeMasjid.isha)}${activeMasjid.jummah ? ` | Jummah: ${fmt12(activeMasjid.jummah)}` : ""}`,
            ]
          : []),
        ...(mapLink ? ["", `Location Map: ${mapLink}`] : []),
        ...(posterWebUrls.length > 0 ? [`Web: ${posterWebUrls[0]}`] : []),
      ].join("\n");
    }
    if (!activeMasjid) return venueName;
    return [
      activeMasjid.name,
      `${activeMasjid.areaName} • ${activeMasjid.address}`,
      "",
      `Fajr: ${fmt12(activeMasjid.fajr)}`,
      `Zuhr: ${fmt12(activeMasjid.zuhr)}`,
      `Asr: ${fmt12(activeMasjid.asr)}`,
      `Maghrib: ${fmt12(activeMasjid.maghrib)}`,
      `Isha: ${fmt12(activeMasjid.isha)}`,
      ...(activeMasjid.jummah ? [`Jummah: ${fmt12(activeMasjid.jummah)}`] : []),
      ...(mapLink ? ["", `Location Map: ${mapLink}`] : []),
      ...(posterWebUrls.length > 0 ? [`Web: ${posterWebUrls[0]}`] : []),
    ].join("\n");
  }, [mode, aelanType, venueName, venueArea, aelanTitle, aelanBody, aelanSchedule, includeTimingsStrip, activeMasjid, mapLink, posterWebUrls]);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    const draw = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const v = activeTheme.vars;
      const W = 1080;
      const H = 1350;
      canvas.width = W;
      canvas.height = H;

      // Theme-aligned gradient background
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, v.emerald950);
      grad.addColorStop(0.52, v.emerald900);
      grad.addColorStop(1, v.emerald800);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle atmospheric theme glow
      ctx.fillStyle = hexToRgba(v.gold400, 0.14);
      ctx.beginPath();
      ctx.arc(W / 2, 118, 280, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hexToRgba(v.gold300, 0.08);
      ctx.beginPath();
      ctx.arc(W - 90, H - 140, 210, 0, Math.PI * 2);
      ctx.fill();

      // Theme accent double borders
      ctx.strokeStyle = v.gold500;
      ctx.lineWidth = 5;
      drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 36);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(v.gold300, 0.48);
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 28);
      ctx.stroke();

      // Corner accent diamonds
      const drawDiamond = (cx: number, cy: number, size: number) => {
        ctx.fillStyle = hexToRgba(v.gold400, 0.55);
        ctx.beginPath();
        ctx.moveTo(cx, cy - size);
        ctx.lineTo(cx + size, cy);
        ctx.lineTo(cx, cy + size);
        ctx.lineTo(cx - size, cy);
        ctx.closePath();
        ctx.fill();
      };
      drawDiamond(66, 66, 10);
      drawDiamond(W - 66, 66, 10);
      drawDiamond(66, H - 66, 10);
      drawDiamond(W - 66, H - 66, 10);

      // Header with prominent App Logo Crest + title
      const logoImg = posterLogoUrl ? await loadImageSafe(posterLogoUrl) : null;
      if (cancelled) return;

      const logoRadius = 38;
      const logoCy = 98;
      ctx.textAlign = "center";
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, logoCy, logoRadius, 0, Math.PI * 2);
      ctx.fillStyle = logoImg ? v.surface : v.emerald950;
      ctx.fill();
      ctx.clip();
      if (logoImg) {
        const box = logoRadius * 2 - 8;
        const scale = Math.min(box / logoImg.width, box / logoImg.height);
        const lw = logoImg.width * scale;
        const lh = logoImg.height * scale;
        ctx.drawImage(logoImg, W / 2 - lw / 2, logoCy - lh / 2, lw, lh);
      } else {
        // Fallback crescent emblem when Super Admin hasn't uploaded a logo yet
        ctx.fillStyle = v.gold400;
        ctx.beginPath();
        ctx.arc(W / 2 - 3, logoCy, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = v.emerald950;
        ctx.beginPath();
        ctx.arc(W / 2 + 5, logoCy - 4, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = v.gold400;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, logoCy, logoRadius, 0, Math.PI * 2);
      ctx.stroke();

      const headerTitleY = 172;
      ctx.fillStyle = v.gold300;
      ctx.font = "bold 31px system-ui, -apple-system, sans-serif";
      ctx.fillText(brandTitle, W / 2, headerTitleY);

      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = "600 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        mode === "announcement"
          ? AELAN_PRESETS[aelanType].badge
          : "PRAYER TIMINGS & LOCATION • نماز کے اوقات",
        W / 2,
        headerTitleY + 36
      );

      let y = headerTitleY + 62;
      const photoSource = customPhotoPreview || activeMasjid?.photoUrl || null;
      const photoH = mode === "announcement" ? 215 : 255;
      if (photoSource) {
        const photo = await loadImageSafe(photoSource);
        if (cancelled) return;
        if (photo) {
          ctx.save();
          drawRoundedRect(ctx, 78, y, W - 156, photoH, 24);
          ctx.clip();
          const scale = Math.max((W - 156) / photo.width, photoH / photo.height);
          const sw = photo.width * scale;
          const sh = photo.height * scale;
          ctx.drawImage(photo, W / 2 - sw / 2, y + photoH / 2 - sh / 2, sw, sh);
          ctx.restore();

          ctx.strokeStyle = v.gold500;
          ctx.lineWidth = 3;
          drawRoundedRect(ctx, 78, y, W - 156, photoH, 24);
          ctx.stroke();
          y += photoH + 28;
        } else {
          y += 18;
        }
      } else {
        y += 18;
      }

      if (mode === "timings" && activeMasjid) {
        // Masjid name
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 50px system-ui, -apple-system, sans-serif";
        const titleLines = wrapLines(ctx, activeMasjid.name, W - 160, 2);
        titleLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, y + 48 + idx * 56);
        });
        y += titleLines.length * 56 + 18;

        // Area pill
        const areaLabel = activeMasjid.areaName || "Approved Masjid";
        ctx.font = "bold 25px system-ui, -apple-system, sans-serif";
        const pw = Math.min(640, Math.max(200, ctx.measureText(areaLabel).width + 58));
        ctx.fillStyle = v.gold500;
        drawRoundedRect(ctx, (W - pw) / 2, y, pw, 48, 24);
        ctx.fill();
        ctx.fillStyle = pickContrastText(v.gold500, v.emerald950);
        ctx.fillText(areaLabel, W / 2, y + 32);
        y += 72;

        // Address
        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.font = "400 26px system-ui, -apple-system, sans-serif";
        const addrLines = wrapLines(ctx, activeMasjid.address, W - 180, 2);
        addrLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, y + 24 + idx * 34);
        });
        y += addrLines.length * 34 + 14;

        // GPS coords
        ctx.fillStyle = v.gold300;
        ctx.font = "600 22px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          `GPS: ${activeMasjid.latitude.toFixed(5)}, ${activeMasjid.longitude.toFixed(5)}`,
          W / 2,
          y + 20
        );
        y += 50;

        // Prayer Timings Card
        const rows: [string, string][] = [
          ["Fajr • فجر", fmt12(activeMasjid.fajr)],
          ["Zuhr • ظہر", fmt12(activeMasjid.zuhr)],
          ["Asr • عصر", fmt12(activeMasjid.asr)],
          ["Maghrib • مغرب", fmt12(activeMasjid.maghrib)],
          ["Isha • عشاء", fmt12(activeMasjid.isha)],
        ];
        if (activeMasjid.jummah) rows.push(["Jummah • جمعہ", fmt12(activeMasjid.jummah)]);

        const footerReserve = posterWebDisplay ? 158 : 124;
        const cardH = Math.max(330, H - footerReserve - y);
        ctx.fillStyle = v.surface;
        drawRoundedRect(ctx, 78, y, W - 156, cardH, 28);
        ctx.fill();

        ctx.strokeStyle = hexToRgba(v.gold400, 0.45);
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, 78, y, W - 156, cardH, 28);
        ctx.stroke();

        const rowH = (cardH - 44) / rows.length;
        rows.forEach(([label, t], i) => {
          const top = y + 22 + i * rowH;
          const cy = top + rowH / 2;

          ctx.textAlign = "left";
          ctx.fillStyle = v.emerald900;
          ctx.font = `bold ${rows.length > 5 ? 32 : 35}px system-ui, -apple-system, sans-serif`;
          ctx.fillText(label, 122, cy + 11);

          const pillW = 240;
          const pillH = Math.min(66, Math.max(48, rowH * 0.68));
          ctx.fillStyle = v.emerald100;
          drawRoundedRect(ctx, W - 122 - pillW, cy - pillH / 2, pillW, pillH, 16);
          ctx.fill();

          ctx.textAlign = "center";
          ctx.fillStyle = v.emerald950;
          ctx.fillText(t, W - 122 - pillW / 2, cy + 11);

          if (i < rows.length - 1) {
            ctx.strokeStyle = v.border;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(118, top + rowH);
            ctx.lineTo(W - 118, top + rowH);
            ctx.stroke();
          }
        });
      } else {
        // MASJID AELAN / ANNOUNCEMENT POSTER MODE
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 46px system-ui, -apple-system, sans-serif";
        const venueLines = wrapLines(ctx, venueName, W - 160, 2);
        venueLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, y + 44 + idx * 52);
        });
        y += venueLines.length * 52 + 14;

        // Area / Badge Pill
        ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
        const pw = Math.min(680, Math.max(220, ctx.measureText(venueArea).width + 58));
        ctx.fillStyle = v.gold500;
        drawRoundedRect(ctx, (W - pw) / 2, y, pw, 46, 23);
        ctx.fill();
        ctx.fillStyle = pickContrastText(v.gold500, v.emerald950);
        ctx.fillText(venueArea, W / 2, y + 31);
        y += 66;

        if (activeMasjid?.address) {
          ctx.fillStyle = "rgba(255,255,255,0.84)";
          ctx.font = "400 23px system-ui, -apple-system, sans-serif";
          const addrLines = wrapLines(ctx, activeMasjid.address, W - 180, 1);
          addrLines.forEach((line) => ctx.fillText(line, W / 2, y + 18));
          y += 38;
        }

        const timingsStripH = includeTimingsStrip && activeMasjid ? 128 : 0;
        const footerReserve = posterWebDisplay ? 156 : 122;
        const cardBottomLimit = H - footerReserve - timingsStripH - (timingsStripH > 0 ? 16 : 0);
        const cardH = Math.max(290, cardBottomLimit - y);

        // Announcement surface card
        ctx.fillStyle = v.surface;
        drawRoundedRect(ctx, 76, y, W - 152, cardH, 28);
        ctx.fill();
        ctx.strokeStyle = v.gold400;
        ctx.lineWidth = 3;
        drawRoundedRect(ctx, 76, y, W - 152, cardH, 28);
        ctx.stroke();

        // Decorative top accent bar inside card
        ctx.fillStyle = v.emerald100;
        drawRoundedRect(ctx, 108, y + 24, W - 216, 48, 24);
        ctx.fill();
        ctx.fillStyle = v.emerald900;
        ctx.font = "bold 23px system-ui, -apple-system, sans-serif";
        ctx.fillText("ضروری اعلان • OFFICIAL ANNOUNCEMENT", W / 2, y + 56);

        let cy = y + 116;
        // Aelan Title
        ctx.fillStyle = v.emerald950;
        ctx.font = "bold 40px system-ui, -apple-system, sans-serif";
        const headLines = wrapLines(ctx, aelanTitle.trim() || AELAN_PRESETS[aelanType].sampleTitle, W - 200, 2);
        headLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, cy + idx * 48);
        });
        cy += headLines.length * 48 + 18;

        // Divider
        ctx.strokeStyle = hexToRgba(v.gold500, 0.45);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(220, cy - 8);
        ctx.lineTo(W - 220, cy - 8);
        ctx.stroke();
        cy += 22;

        // Aelan Body
        ctx.fillStyle = v.text;
        ctx.font = "500 30px system-ui, -apple-system, sans-serif";
        const maxBodyLines = timingsStripH > 0 ? 5 : 7;
        const bodyLines = wrapLines(
          ctx,
          aelanBody.trim() || "تفصیلات جلد شامل کی جائیں گی۔",
          W - 200,
          maxBodyLines
        );
        bodyLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, cy + idx * 44);
        });
        cy += bodyLines.length * 44 + 18;

        // Optional schedule / speaker badge
        if (aelanSchedule.trim() && cy + 44 < y + cardH - 14) {
          const sched = aelanSchedule.trim();
          ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
          const sw = Math.min(W - 220, Math.max(260, ctx.measureText(sched).width + 56));
          ctx.fillStyle = v.gold100;
          drawRoundedRect(ctx, (W - sw) / 2, y + cardH - 72, sw, 48, 24);
          ctx.fill();
          ctx.strokeStyle = v.gold500;
          ctx.lineWidth = 2;
          drawRoundedRect(ctx, (W - sw) / 2, y + cardH - 72, sw, 48, 24);
          ctx.stroke();
          ctx.fillStyle = v.emerald950;
          ctx.fillText(sched, W / 2, y + cardH - 40);
        }

        // Optional prayer timings strip
        if (includeTimingsStrip && activeMasjid) {
          const stripY = y + cardH + 18;
          ctx.fillStyle = hexToRgba(v.emerald950, 0.55);
          drawRoundedRect(ctx, 76, stripY, W - 152, timingsStripH, 22);
          ctx.fill();
          ctx.strokeStyle = hexToRgba(v.gold400, 0.55);
          ctx.lineWidth = 2;
          drawRoundedRect(ctx, 76, stripY, W - 152, timingsStripH, 22);
          ctx.stroke();

          const stripItems: [string, string][] = [
            ["Fajr", fmt12(activeMasjid.fajr)],
            ["Zuhr", fmt12(activeMasjid.zuhr)],
            ["Asr", fmt12(activeMasjid.asr)],
            ["Maghrib", fmt12(activeMasjid.maghrib)],
            ["Isha", fmt12(activeMasjid.isha)],
          ];
          if (activeMasjid.jummah) stripItems.push(["Jummah", fmt12(activeMasjid.jummah)]);

          const colW = (W - 180) / stripItems.length;
          stripItems.forEach(([lbl, tm], i) => {
            const cx = 90 + colW * i + colW / 2;
            ctx.fillStyle = v.gold300;
            ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
            ctx.fillText(lbl, cx, stripY + 46);
            ctx.fillStyle = "#FFFFFF";
            ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
            ctx.fillText(tm, cx, stripY + 86);
          });
        }
      }

      // Footer (Super Admin Web URL pill + Date/Theme line)
      ctx.textAlign = "center";
      if (posterWebDisplay) {
        ctx.font = "bold 21px system-ui, -apple-system, sans-serif";
        const webText = `🌐 ${posterWebDisplay}`;
        const webPillW = Math.min(W - 152, Math.max(280, ctx.measureText(webText).width + 54));
        const webPillY = H - 140;
        ctx.fillStyle = hexToRgba(v.gold400, 0.22);
        drawRoundedRect(ctx, (W - webPillW) / 2, webPillY, webPillW, 40, 20);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(v.gold400, 0.72);
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, (W - webPillW) / 2, webPillY, webPillW, 40, 20);
        ctx.stroke();
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(webText, W / 2, webPillY + 27);
      }

      ctx.fillStyle = "rgba(255,255,255,0.86)";
      ctx.font = "500 21px system-ui, -apple-system, sans-serif";
      const today = new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const footerLeft = mode === "announcement" ? `${activeTheme.nameEn} Theme` : "OpenStreetMap Verified Location";
      ctx.fillText(`${today}  •  ${footerLeft}`, W / 2, H - 68);

      if (!cancelled) setReady(true);
    };
    draw();
    return () => {
      cancelled = true;
    };
  }, [
    activeMasjid,
    activeTheme,
    aelanBody,
    aelanSchedule,
    aelanTitle,
    aelanType,
    brandTitle,
    posterLogoUrl,
    posterWebDisplay,
    customPhotoPreview,
    includeTimingsStrip,
    mode,
    venueArea,
    venueName,
  ]);

  const safeFile = `ghousiya_${venueName.replace(/[^a-zA-Z0-9]+/g, "_").toLowerCase()}_${mode}.png`;

  const downloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const a = document.createElement("a");
      a.download = safeFile;
      a.href = canvas.toDataURL("image/png");
      a.click();
      onNotify("Picture poster PNG downloaded!");
    } catch {
      onNotify("Could not export PNG (external image CORS restriction).", true);
    }
  };

  const sharePoster = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob && navigator.share) {
        const file = new File([blob], safeFile, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: venueName, text: caption, files: [file] });
          return;
        }
      }
      downloadPoster();
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(caption).catch(() => {});
      }
      onNotify("Poster downloaded & caption copied!");
    } catch {
      onNotify("Share cancelled or unavailable.", true);
    }
  };

  const copyCaption = async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(caption);
      onNotify("Poster text caption copied!");
    }
  };

  const handleAttachToNotice = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !onUsePosterImage) return;
    setPublishing(true);
    try {
      const uploadedUrl = await uploadCanvasImage(canvas, 1080);
      const cleanTitle = (aelanTitle.trim() || `${venueName} — اعلان`).slice(0, 120);
      const cleanBody = (aelanBody.trim() || caption).slice(0, 600);
      onUsePosterImage({
        imageUrl: uploadedUrl,
        title: cleanTitle,
        body: cleanBody,
        category: AELAN_PRESETS[aelanType].category,
        areaId: activeMasjid?.areaId || publishAreaId || null,
        masjidName: venueName,
      });
      onNotify("Themed Masjid Aelan Poster attached to announcement!");
      onClose();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to generate poster image.", true);
    } finally {
      setPublishing(false);
    }
  };

  const handlePublishAnnouncementLive = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !db) return;
    const cleanTitle = (aelanTitle.trim() || `${venueName} — اعلان`).slice(0, 120);
    const cleanBody = (aelanBody.trim() || caption).slice(0, 600);
    if (cleanTitle.length < 2 || cleanBody.length < 2) {
      onNotify("Announcement title and message must be at least 2 characters.", true);
      return;
    }
    const targetAreaId = publishAudience === "area" ? publishAreaId || activeMasjid?.areaId || "" : "";
    if (publishAudience === "area" && !targetAreaId) {
      onNotify("Please select a target area for area-scoped announcement.", true);
      return;
    }
    const foundArea = areas.find((a) => a.id === targetAreaId);
    const targetAreaName = foundArea?.nameEn || activeMasjid?.areaName || targetAreaId || null;

    setPublishing(true);
    try {
      const posterImageUrl = await uploadCanvasImage(canvas, 1080);
      const category = AELAN_PRESETS[aelanType].category;

      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "publishSystemNotification");
          await fn({
            title: cleanTitle,
            body: cleanBody,
            category,
            audience: publishAudience,
            areaId: publishAudience === "area" ? targetAreaId : null,
            areaName: publishAudience === "area" ? targetAreaName : null,
            imageUrl: posterImageUrl,
          });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }

      if (!handled) {
        const ref = await addDoc(collection(db, "system_notifications"), {
          title: cleanTitle,
          body: cleanBody,
          audience: publishAudience,
          category,
          areaId: publishAudience === "area" ? targetAreaId : null,
          areaName: publishAudience === "area" ? targetAreaName : null,
          imageUrl: posterImageUrl,
          deliveryStatus: "published",
          sentBy: actorUid || "super_admin",
          createdAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid: actorUid || "super_admin",
          actorRole: "super_admin",
          actorEmail: actorEmail || null,
          action: "PUBLISH_NOTIFICATION",
          targetCollection: "system_notifications",
          targetId: ref.id,
          areaId: publishAudience === "area" ? targetAreaId : null,
          summary: `Published Masjid Aelan poster (${publishAudience}): ${cleanTitle}`,
          newValues: { title: cleanTitle, audience: publishAudience, category, hasPoster: true },
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }

      onNotify("Masjid Aelan & Picture Poster published live to Users App & Web!");
      onClose();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to publish announcement poster.", true);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(15, 23, 42, 0.72)",
        display: "grid",
        placeItems: "center",
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          maxWidth: mode === "announcement" ? 960 : 520,
          width: "100%",
          maxHeight: "94vh",
          overflowY: "auto",
          padding: 18,
          display: "grid",
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={18} /> Masjid Picture Poster Studio
          </h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>

        {/* Mode Switcher + Theme Picker */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {activeMasjid && (
              <button
                type="button"
                className={`btn btn-sm ${mode === "timings" ? "btn-primary" : "btn-outline"}`}
                onClick={() => setMode("timings")}
              >
                Prayer Timings Poster
              </button>
            )}
            <button
              type="button"
              className={`btn btn-sm ${mode === "announcement" ? "btn-primary" : "btn-outline"}`}
              onClick={() => setMode("announcement")}
            >
              <Megaphone size={14} /> Masjid Aelan Poster
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Palette size={15} style={{ color: "var(--muted)" }} />
            <select
              value={selectedThemeId}
              onChange={(e) => setSelectedThemeId(e.target.value)}
              style={{ fontSize: "0.82rem", padding: "6px 10px", borderRadius: 8 }}
              aria-label="Poster Theme"
            >
              {THEME_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.id === resolvedPlatformThemeId ? `Active Theme: ${tpl.nameEn}` : tpl.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: mode === "announcement" ? "repeat(auto-fit, minmax(290px, 1fr))" : "1fr",
            gap: 16,
            alignItems: "start",
          }}
        >
          {mode === "announcement" && (
            <div style={{ display: "grid", gap: 10 }}>
              {masjids.length > 0 && (
                <div className="field">
                  <label>Select Masjid (Optional)</label>
                  <select
                    value={selectedMasjidId}
                    onChange={(e) => setSelectedMasjidId(e.target.value)}
                  >
                    <option value="">-- Custom / General Masjid --</option>
                    {masjids.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.areaName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid-2" style={{ gap: 10 }}>
                <div className="field">
                  <label>Masjid / Place Name</label>
                  <input
                    value={customVenueName}
                    onChange={(e) => setCustomVenueName(e.target.value)}
                    placeholder="e.g. Jamia Masjid Ghousiya"
                    maxLength={100}
                  />
                </div>
                <div className="field">
                  <label>Area / Location Label</label>
                  <input
                    value={customAreaLabel}
                    onChange={(e) => setCustomAreaLabel(e.target.value)}
                    placeholder="e.g. Gulshan-e-Iqbal"
                    maxLength={80}
                  />
                </div>
              </div>

              <div className="field">
                <label>Aelan Type / Badge</label>
                <select
                  value={aelanType}
                  onChange={(e) => setAelanType(e.target.value as AelanBadgeType)}
                >
                  <option value="general">General Aelan (عام اعلان)</option>
                  <option value="jummah">Jummah &amp; Bayan (جمعہ و بیان)</option>
                  <option value="prayer">Namaz Timings Update (اوقاتِ نماز)</option>
                  <option value="ramadan">Ramadan / Eid (رمضان و عید)</option>
                  <option value="taleem">Dars &amp; Taleem (درس و تدریس)</option>
                </select>
              </div>

              <div className="field">
                <label>Aelan Headline (اعلان کا عنوان)</label>
                <input
                  value={aelanTitle}
                  onChange={(e) => setAelanTitle(e.target.value)}
                  maxLength={120}
                  placeholder="Write announcement headline..."
                />
              </div>

              <div className="field">
                <label>Aelan Message (اعلان کی تفصیل)</label>
                <textarea
                  rows={4}
                  value={aelanBody}
                  onChange={(e) => setAelanBody(e.target.value)}
                  maxLength={600}
                  placeholder="Write full masjid announcement details..."
                />
              </div>

              <div className="field">
                <label>Date / Time / Speaker (Optional)</label>
                <input
                  value={aelanSchedule}
                  onChange={(e) => setAelanSchedule(e.target.value)}
                  maxLength={90}
                  placeholder="e.g. Friday 1:30 PM • After Namaz-e-Maghrib"
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                  <ImagePlus size={14} /> Custom Poster Photo
                  <input type="file" accept="image/*" hidden onChange={handleLocalPosterPhoto} />
                </label>
                {customPhotoPreview && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setCustomPhotoPreview(null)}
                  >
                    Use Masjid Photo
                  </button>
                )}
              </div>

              {activeMasjid && (
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={includeTimingsStrip}
                    onChange={(e) => setIncludeTimingsStrip(e.target.checked)}
                    style={{ width: 17, height: 17, accentColor: "var(--emerald-800)" }}
                  />
                  <span>Include Masjid Prayer Timings strip on poster</span>
                </label>
              )}

              {!onUsePosterImage && actorUid && (
                <div className="grid-2" style={{ gap: 10, paddingTop: 4, borderTop: "1px solid var(--border)" }}>
                  <div className="field">
                    <label>Live Publish Audience</label>
                    <select
                      value={publishAudience}
                      onChange={(e) => setPublishAudience(e.target.value as "all" | "area")}
                    >
                      <option value="all">All Users</option>
                      <option value="area">Selected Area Only</option>
                    </select>
                  </div>
                  {publishAudience === "area" && (
                    <div className="field">
                      <label>Target Area</label>
                      <select
                        value={publishAreaId}
                        onChange={(e) => setPublishAreaId(e.target.value)}
                      >
                        <option value="">-- Select Area --</option>
                        {areas.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div style={{ display: "grid", gap: 12 }}>
            <canvas
              ref={canvasRef}
              style={{
                width: "100%",
                maxWidth: 440,
                justifySelf: "center",
                height: "auto",
                borderRadius: 14,
                boxShadow: activeTheme.vars.shadow,
              }}
            />

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {mode === "announcement" && onUsePosterImage && (
                <button
                  type="button"
                  className="btn btn-gold"
                  style={{ flex: "1 1 100%" }}
                  disabled={!ready || publishing}
                  onClick={handleAttachToNotice}
                >
                  <ImagePlus size={15} /> {publishing ? "Preparing Poster..." : "Attach Poster to Aelan Form"}
                </button>
              )}
              {mode === "announcement" && !onUsePosterImage && actorUid && (
                <button
                  type="button"
                  className="btn btn-gold"
                  style={{ flex: "1 1 100%" }}
                  disabled={!ready || publishing}
                  onClick={handlePublishAnnouncementLive}
                >
                  <Send size={15} /> {publishing ? "Publishing Aelan..." : "Publish Aelan + Poster Live"}
                </button>
              )}
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} disabled={!ready || publishing} onClick={sharePoster}>
                <Share2 size={15} /> Share Picture
              </button>
              <button type="button" className="btn btn-outline" disabled={!ready || publishing} onClick={downloadPoster}>
                <Download size={15} /> Download PNG
              </button>
              <button type="button" className="btn btn-outline" onClick={copyCaption}>
                <Copy size={15} /> Copy Text
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
