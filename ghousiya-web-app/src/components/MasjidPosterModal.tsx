import { useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Download,
  ImagePlus,
  Megaphone,
  Palette,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import type { BrandingSettings, Masjid } from "../types";
import {
  DEFAULT_THEME_ID,
  getThemeTemplate,
  resolvePanelThemeId,
  THEME_TEMPLATES,
} from "../utils/themeTemplates";

export type PosterMode = "timings" | "announcement";
export type AelanBadgeType = "general" | "jummah" | "prayer" | "ramadan" | "taleem";

interface MasjidPosterModalProps {
  masjid: Masjid;
  branding: BrandingSettings;
  ur: boolean;
  initialMode?: PosterMode;
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const AELAN_PRESETS: Record<
  AelanBadgeType,
  { badge: string; sampleTitle: string }
> = {
  general: {
    badge: "MASJID AELAN • مسجد کا اعلان",
    sampleTitle: "اہم اعلان • Masjid Announcement",
  },
  jummah: {
    badge: "JUMMAH BAYAN • جمعہ مبارک و بیان",
    sampleTitle: "خصوصی خطاب و نمازِ جمعہ",
  },
  prayer: {
    badge: "NAMAZ TIMINGS • اوقاتِ نماز تبدیلی",
    sampleTitle: "نماز کے نئے اوقات کا اعلان",
  },
  ramadan: {
    badge: "RAMADAN / EID • رمضان و عید اعلان",
    sampleTitle: "سحری، افطاری و تراویح کا اعلان",
  },
  taleem: {
    badge: "DARS & TALEEM • درسِ قرآن و حدیث",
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
  branding,
  ur,
  initialMode = "timings",
  onClose,
  onNotify,
}: MasjidPosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const resolvedWebThemeId = useMemo(
    () => resolvePanelThemeId(branding || {}, "web_app") || DEFAULT_THEME_ID,
    [branding]
  );

  const [mode, setMode] = useState<PosterMode>(initialMode);
  const [selectedThemeId, setSelectedThemeId] = useState<string>(resolvedWebThemeId);
  const [ready, setReady] = useState(false);

  const [aelanType, setAelanType] = useState<AelanBadgeType>("general");
  const [aelanTitle, setAelanTitle] = useState<string>(`${masjid.name} — اہم اعلان`);
  const [aelanBody, setAelanBody] = useState<string>(
    "تمام اہلِ محلہ کو مطلع کیا جاتا ہے کہ مسجد میں بروقت تشریف لائیں اور باجماعت نماز کی پابندی فرمائیں۔"
  );
  const [aelanSchedule, setAelanSchedule] = useState<string>("");
  const [includeTimingsStrip, setIncludeTimingsStrip] = useState<boolean>(true);
  const [customPhotoPreview, setCustomPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    setSelectedThemeId(resolvedWebThemeId);
  }, [resolvedWebThemeId]);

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

  const hasValidCoords =
    typeof masjid.latitude === "number" &&
    typeof masjid.longitude === "number" &&
    Number.isFinite(masjid.latitude) &&
    Number.isFinite(masjid.longitude) &&
    masjid.latitude >= -90 &&
    masjid.latitude <= 90 &&
    masjid.longitude >= -180 &&
    masjid.longitude <= 180 &&
    (masjid.latitude !== 0 || masjid.longitude !== 0);
  const mapLink = hasValidCoords
    ? `https://www.openstreetmap.org/?mlat=${masjid.latitude}&mlon=${masjid.longitude}#map=16/${masjid.latitude}/${masjid.longitude}`
    : null;

  const handleLocalPosterPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customPhotoPreview && customPhotoPreview.startsWith("blob:")) {
      URL.revokeObjectURL(customPhotoPreview);
    }
    setCustomPhotoPreview(URL.createObjectURL(file));
  };

  const caption = useMemo(() => {
    if (mode === "announcement") {
      return [
        AELAN_PRESETS[aelanType].badge,
        `${masjid.name} (${masjid.areaName})`,
        "",
        aelanTitle.trim(),
        aelanBody.trim(),
        ...(aelanSchedule.trim() ? [`${ur ? "وقت / خطیب:" : "Time / Speaker:"} ${aelanSchedule.trim()}`] : []),
        ...(includeTimingsStrip
          ? [
              "",
              `Fajr: ${fmt12(masjid.fajr)} | Zuhr: ${fmt12(masjid.zuhr)} | Asr: ${fmt12(masjid.asr)} | Maghrib: ${fmt12(masjid.maghrib)} | Isha: ${fmt12(masjid.isha)}${masjid.jummah ? ` | Jummah: ${fmt12(masjid.jummah)}` : ""}`,
            ]
          : []),
        ...(mapLink ? ["", `${ur ? "لوکیشن نقشہ:" : "Location Map:"} ${mapLink}`] : []),
        ...(posterWebUrls.length > 0 ? [`Web: ${posterWebUrls[0]}`] : []),
      ].join("\n");
    }
    return [
      masjid.name,
      `${masjid.areaName} • ${masjid.address}`,
      "",
      `Fajr: ${fmt12(masjid.fajr)}`,
      `Zuhr: ${fmt12(masjid.zuhr)}`,
      `Asr: ${fmt12(masjid.asr)}`,
      `Maghrib: ${fmt12(masjid.maghrib)}`,
      `Isha: ${fmt12(masjid.isha)}`,
      ...(masjid.jummah ? [`Jummah: ${fmt12(masjid.jummah)}`] : []),
      ...(mapLink ? ["", `${ur ? "لوکیشن نقشہ:" : "Location Map:"} ${mapLink}`] : []),
      ...(posterWebUrls.length > 0 ? [`Web: ${posterWebUrls[0]}`] : []),
    ].join("\n");
  }, [mode, aelanType, masjid, aelanTitle, aelanBody, aelanSchedule, includeTimingsStrip, mapLink, ur, posterWebUrls]);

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

      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, v.emerald950);
      grad.addColorStop(0.52, v.emerald900);
      grad.addColorStop(1, v.emerald800);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = hexToRgba(v.gold400, 0.14);
      ctx.beginPath();
      ctx.arc(W / 2, 118, 280, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hexToRgba(v.gold300, 0.08);
      ctx.beginPath();
      ctx.arc(W - 90, H - 140, 210, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = v.gold500;
      ctx.lineWidth = 5;
      drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 36);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(v.gold300, 0.48);
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 28);
      ctx.stroke();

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
      const photoSource = customPhotoPreview || masjid.photoUrl || null;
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

      if (mode === "timings") {
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 50px system-ui, -apple-system, sans-serif";
        const titleLines = wrapLines(ctx, masjid.name, W - 160, 2);
        titleLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, y + 48 + idx * 56);
        });
        y += titleLines.length * 56 + 18;

        const areaLabel = masjid.areaName || "Approved Masjid";
        ctx.font = "bold 25px system-ui, -apple-system, sans-serif";
        const pw = Math.min(640, Math.max(200, ctx.measureText(areaLabel).width + 58));
        ctx.fillStyle = v.gold500;
        drawRoundedRect(ctx, (W - pw) / 2, y, pw, 48, 24);
        ctx.fill();
        ctx.fillStyle = pickContrastText(v.gold500, v.emerald950);
        ctx.fillText(areaLabel, W / 2, y + 32);
        y += 72;

        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.font = "400 26px system-ui, -apple-system, sans-serif";
        const addrLines = wrapLines(ctx, masjid.address, W - 180, 2);
        addrLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, y + 24 + idx * 34);
        });
        y += addrLines.length * 34 + 14;

        ctx.fillStyle = v.gold300;
        ctx.font = "600 22px system-ui, -apple-system, sans-serif";
        ctx.fillText(`GPS: ${masjid.latitude.toFixed(5)}, ${masjid.longitude.toFixed(5)}`, W / 2, y + 20);
        y += 50;

        const rows: [string, string][] = [
          ["Fajr • فجر", fmt12(masjid.fajr)],
          ["Zuhr • ظہر", fmt12(masjid.zuhr)],
          ["Asr • عصر", fmt12(masjid.asr)],
          ["Maghrib • مغرب", fmt12(masjid.maghrib)],
          ["Isha • عشاء", fmt12(masjid.isha)],
        ];
        if (masjid.jummah) rows.push(["Jummah • جمعہ", fmt12(masjid.jummah)]);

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
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 46px system-ui, -apple-system, sans-serif";
        const venueLines = wrapLines(ctx, masjid.name, W - 160, 2);
        venueLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, y + 44 + idx * 52);
        });
        y += venueLines.length * 52 + 14;

        ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
        const areaText = masjid.areaName || "Approved Masjid";
        const pw = Math.min(680, Math.max(220, ctx.measureText(areaText).width + 58));
        ctx.fillStyle = v.gold500;
        drawRoundedRect(ctx, (W - pw) / 2, y, pw, 46, 23);
        ctx.fill();
        ctx.fillStyle = pickContrastText(v.gold500, v.emerald950);
        ctx.fillText(areaText, W / 2, y + 31);
        y += 66;

        if (masjid.address) {
          ctx.fillStyle = "rgba(255,255,255,0.84)";
          ctx.font = "400 23px system-ui, -apple-system, sans-serif";
          const addrLines = wrapLines(ctx, masjid.address, W - 180, 1);
          addrLines.forEach((line) => ctx.fillText(line, W / 2, y + 18));
          y += 38;
        }

        const timingsStripH = includeTimingsStrip ? 128 : 0;
        const footerReserve = posterWebDisplay ? 156 : 122;
        const cardBottomLimit = H - footerReserve - timingsStripH - (timingsStripH > 0 ? 16 : 0);
        const cardH = Math.max(290, cardBottomLimit - y);

        ctx.fillStyle = v.surface;
        drawRoundedRect(ctx, 76, y, W - 152, cardH, 28);
        ctx.fill();
        ctx.strokeStyle = v.gold400;
        ctx.lineWidth = 3;
        drawRoundedRect(ctx, 76, y, W - 152, cardH, 28);
        ctx.stroke();

        ctx.fillStyle = v.emerald100;
        drawRoundedRect(ctx, 108, y + 24, W - 216, 48, 24);
        ctx.fill();
        ctx.fillStyle = v.emerald900;
        ctx.font = "bold 23px system-ui, -apple-system, sans-serif";
        ctx.fillText("ضروری اعلان • MASJID ANNOUNCEMENT", W / 2, y + 56);

        let cy = y + 116;
        ctx.fillStyle = v.emerald950;
        ctx.font = "bold 40px system-ui, -apple-system, sans-serif";
        const headLines = wrapLines(ctx, aelanTitle.trim() || AELAN_PRESETS[aelanType].sampleTitle, W - 200, 2);
        headLines.forEach((line, idx) => {
          ctx.fillText(line, W / 2, cy + idx * 48);
        });
        cy += headLines.length * 48 + 18;

        ctx.strokeStyle = hexToRgba(v.gold500, 0.45);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(220, cy - 8);
        ctx.lineTo(W - 220, cy - 8);
        ctx.stroke();
        cy += 22;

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

        if (includeTimingsStrip) {
          const stripY = y + cardH + 18;
          ctx.fillStyle = hexToRgba(v.emerald950, 0.55);
          drawRoundedRect(ctx, 76, stripY, W - 152, timingsStripH, 22);
          ctx.fill();
          ctx.strokeStyle = hexToRgba(v.gold400, 0.55);
          ctx.lineWidth = 2;
          drawRoundedRect(ctx, 76, stripY, W - 152, timingsStripH, 22);
          ctx.stroke();

          const stripItems: [string, string][] = [
            ["Fajr", fmt12(masjid.fajr)],
            ["Zuhr", fmt12(masjid.zuhr)],
            ["Asr", fmt12(masjid.asr)],
            ["Maghrib", fmt12(masjid.maghrib)],
            ["Isha", fmt12(masjid.isha)],
          ];
          if (masjid.jummah) stripItems.push(["Jummah", fmt12(masjid.jummah)]);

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
      const footerRight = mode === "announcement" ? activeTheme.nameEn : "OpenStreetMap Verified Location";
      ctx.fillText(`${today}  •  ${footerRight}`, W / 2, H - 68);

      if (!cancelled) setReady(true);
    };
    draw();
    return () => {
      cancelled = true;
    };
  }, [
    masjid,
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
  ]);

  const safeFile = `ghousiya_${masjid.name.replace(/[^a-zA-Z0-9]+/g, "_").toLowerCase()}_${mode}.png`;

  const downloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const a = document.createElement("a");
      a.download = safeFile;
      a.href = canvas.toDataURL("image/png");
      a.click();
      onNotify(ur ? "پوسٹر تصویر ڈاؤنلوڈ ہو گئی!" : "Picture poster downloaded!");
    } catch {
      onNotify(ur ? "پوسٹر ڈاؤنلوڈ نہیں ہو سکا۔" : "Could not export PNG.", true);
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
          await navigator.share({ title: masjid.name, text: caption, files: [file] });
          return;
        }
      }
      downloadPoster();
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(caption).catch(() => {});
      }
      onNotify(ur ? "پوسٹر ڈاؤنلوڈ اور تفصیل کاپی ہو گئی!" : "Poster downloaded & caption copied!");
    } catch {
      onNotify(ur ? "شیئر منسوخ یا دستیاب نہیں۔" : "Share cancelled or unavailable.", true);
    }
  };

  const copyCaption = async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(caption);
      onNotify(ur ? "تفصیل کاپی ہو گئی!" : "Caption copied!");
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 90,
        background: "rgba(4,40,29,0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: mode === "announcement" ? 920 : 500,
          maxHeight: "94vh",
          overflowY: "auto",
          display: "grid",
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={18} /> {ur ? "مسجد تصویری پوسٹر" : "Masjid Picture Poster"}
          </h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={14} /> {ur ? "بند کریں" : "Close"}
          </button>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn btn-sm ${mode === "timings" ? "btn-emerald" : "btn-outline"}`}
              onClick={() => setMode("timings")}
            >
              {ur ? "اوقاتِ نماز پوسٹر" : "Prayer Timings Poster"}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === "announcement" ? "btn-emerald" : "btn-outline"}`}
              onClick={() => setMode("announcement")}
            >
              <Megaphone size={14} /> {ur ? "مسجد اعلان پوسٹر" : "Masjid Aelan Poster"}
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Palette size={15} style={{ color: "var(--muted)" }} />
            <select
              className="select"
              style={{ minWidth: 170, padding: "6px 10px", fontSize: "0.82rem" }}
              value={selectedThemeId}
              onChange={(e) => setSelectedThemeId(e.target.value)}
              aria-label="Poster Theme"
            >
              {THEME_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.id === resolvedWebThemeId
                    ? `${ur ? "فعال تھیم:" : "Active:"} ${ur ? tpl.nameUr : tpl.nameEn}`
                    : ur
                      ? tpl.nameUr
                      : tpl.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: mode === "announcement" ? "repeat(auto-fit, minmax(280px, 1fr))" : "1fr",
            gap: 16,
            alignItems: "start",
          }}
        >
          {mode === "announcement" && (
            <div style={{ display: "grid", gap: 10 }}>
              <div>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>
                  {ur ? "اعلان کی قسم" : "Aelan Type"}
                </div>
                <select
                  className="select"
                  style={{ width: "100%", minWidth: 0 }}
                  value={aelanType}
                  onChange={(e) => setAelanType(e.target.value as AelanBadgeType)}
                >
                  <option value="general">{ur ? "عام مسجد اعلان" : "General Masjid Aelan"}</option>
                  <option value="jummah">{ur ? "جمعہ و خصوصی بیان" : "Jummah & Bayan"}</option>
                  <option value="prayer">{ur ? "اوقاتِ نماز تبدیلی" : "Prayer Timings Update"}</option>
                  <option value="ramadan">{ur ? "رمضان و عید اعلان" : "Ramadan / Eid Aelan"}</option>
                  <option value="taleem">{ur ? "درسِ قرآن و محفل" : "Dars & Taleem"}</option>
                </select>
              </div>

              <div>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>
                  {ur ? "اعلان کا عنوان" : "Aelan Headline"}
                </div>
                <input
                  className="input"
                  style={{ width: "100%", minWidth: 0 }}
                  value={aelanTitle}
                  onChange={(e) => setAelanTitle(e.target.value)}
                  maxLength={120}
                />
              </div>

              <div>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>
                  {ur ? "اعلان کی تفصیل" : "Aelan Details"}
                </div>
                <textarea
                  className="input"
                  style={{ width: "100%", minWidth: 0 }}
                  rows={4}
                  value={aelanBody}
                  onChange={(e) => setAelanBody(e.target.value)}
                  maxLength={600}
                />
              </div>

              <div>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>
                  {ur ? "وقت / تاریخ / خطیب (اختیاری)" : "Time / Date / Speaker (Optional)"}
                </div>
                <input
                  className="input"
                  style={{ width: "100%", minWidth: 0 }}
                  value={aelanSchedule}
                  onChange={(e) => setAelanSchedule(e.target.value)}
                  maxLength={90}
                  placeholder={ur ? "مثلاً: جمعہ 1:30 بجے" : "e.g. Friday 1:30 PM"}
                />
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                  <ImagePlus size={14} /> {ur ? "تصویر منتخب کریں" : "Custom Photo"}
                  <input type="file" accept="image/*" hidden onChange={handleLocalPosterPhoto} />
                </label>
                {customPhotoPreview && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setCustomPhotoPreview(null)}
                  >
                    {ur ? "مسجد کی تصویر استعمال کریں" : "Use Masjid Photo"}
                  </button>
                )}
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.84rem", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={includeTimingsStrip}
                  onChange={(e) => setIncludeTimingsStrip(e.target.checked)}
                  style={{ width: 17, height: 17, accentColor: "var(--emerald-800)" }}
                />
                <span>{ur ? "پوسٹر پر نماز کے اوقات شامل کریں" : "Include Prayer Timings strip on poster"}</span>
              </label>
            </div>
          )}

          <div style={{ display: "grid", gap: 12 }}>
            <canvas
              ref={canvasRef}
              style={{
                width: "100%",
                maxWidth: 420,
                justifySelf: "center",
                height: "auto",
                borderRadius: 14,
                boxShadow: activeTheme.vars.shadow,
              }}
            />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-emerald" style={{ flex: 1 }} disabled={!ready} onClick={sharePoster}>
                <Share2 size={15} /> {ur ? "پوسٹر شیئر کریں" : "Share Poster"}
              </button>
              <button type="button" className="btn btn-outline" disabled={!ready} onClick={downloadPoster}>
                <Download size={15} /> {ur ? "ڈاؤنلوڈ" : "Download"}
              </button>
              <button type="button" className="btn btn-outline" onClick={copyCaption}>
                <Copy size={15} /> {ur ? "کاپی" : "Copy Text"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
