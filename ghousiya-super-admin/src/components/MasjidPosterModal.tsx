import { useEffect, useRef, useState } from "react";
import { Copy, Download, Share2, X } from "lucide-react";
import type { Masjid } from "../types";

interface MasjidPosterModalProps {
  masjid: Masjid;
  onClose: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const fmt12 = (time24: string): string => {
  const parts = time24.split(":");
  if (parts.length !== 2) return time24;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
};

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const wrapLines = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] => {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
};

const loadImageSafe = (url: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

export function MasjidPosterModal({ masjid, onClose, onNotify }: MasjidPosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

  const mapLink = `https://www.openstreetmap.org/?mlat=${masjid.latitude}&mlon=${masjid.longitude}#map=16/${masjid.latitude}/${masjid.longitude}`;
  const caption = [
    masjid.name,
    `${masjid.areaName} • ${masjid.address}`,
    "",
    `Fajr: ${fmt12(masjid.fajr)}`,
    `Zuhr: ${fmt12(masjid.zuhr)}`,
    `Asr: ${fmt12(masjid.asr)}`,
    `Maghrib: ${fmt12(masjid.maghrib)}`,
    `Isha: ${fmt12(masjid.isha)}`,
    ...(masjid.jummah ? [`Jummah: ${fmt12(masjid.jummah)}`] : []),
    "",
    `Location Map: ${mapLink}`,
  ].join("\n");

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = 1080;
      const H = 1350;
      canvas.width = W;
      canvas.height = H;

      // Emerald gradient background
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#042F24");
      grad.addColorStop(0.52, "#064E3B");
      grad.addColorStop(1, "#0B5E42");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle glow
      ctx.fillStyle = "rgba(245, 197, 82, 0.12)";
      ctx.beginPath();
      ctx.arc(W / 2, 110, 260, 0, Math.PI * 2);
      ctx.fill();

      // Gold double borders
      ctx.strokeStyle = "#D4AF37";
      ctx.lineWidth = 5;
      drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 36);
      ctx.stroke();

      ctx.strokeStyle = "rgba(245, 211, 108, 0.5)";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 28);
      ctx.stroke();

      // Header
      ctx.textAlign = "center";
      ctx.fillStyle = "#FCD34D";
      ctx.font = "bold 32px system-ui, -apple-system, sans-serif";
      ctx.fillText("GHOUSIYA ISLAMIC", W / 2, 104);

      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = "500 24px system-ui, -apple-system, sans-serif";
      ctx.fillText("PRAYER TIMINGS & LOCATION • نماز کے اوقات", W / 2, 146);

      let y = 180;
      if (masjid.photoUrl) {
        const photo = await loadImageSafe(masjid.photoUrl);
        if (cancelled) return;
        if (photo) {
          ctx.save();
          drawRoundedRect(ctx, 78, y, W - 156, 300, 24);
          ctx.clip();
          const scale = Math.max((W - 156) / photo.width, 300 / photo.height);
          const sw = photo.width * scale;
          const sh = photo.height * scale;
          ctx.drawImage(photo, W / 2 - sw / 2, y + 150 - sh / 2, sw, sh);
          ctx.restore();

          ctx.strokeStyle = "#D4AF37";
          ctx.lineWidth = 3;
          drawRoundedRect(ctx, 78, y, W - 156, 300, 24);
          ctx.stroke();
          y += 336;
        } else {
          y += 34;
        }
      } else {
        y += 34;
      }

      // Masjid name
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 52px system-ui, -apple-system, sans-serif";
      const titleLines = wrapLines(ctx, masjid.name, W - 160, 2);
      titleLines.forEach((line, idx) => {
        ctx.fillText(line, W / 2, y + 48 + idx * 58);
      });
      y += titleLines.length * 58 + 20;

      // Area pill
      const areaLabel = masjid.areaName || "Approved Masjid";
      ctx.font = "bold 26px system-ui, -apple-system, sans-serif";
      const pw = Math.min(620, Math.max(190, ctx.measureText(areaLabel).width + 58));
      ctx.fillStyle = "#F59E0B";
      drawRoundedRect(ctx, (W - pw) / 2, y, pw, 50, 25);
      ctx.fill();
      ctx.fillStyle = "#042F24";
      ctx.fillText(areaLabel, W / 2, y + 34);
      y += 76;

      // Address
      ctx.fillStyle = "rgba(236, 253, 245, 0.92)";
      ctx.font = "400 27px system-ui, -apple-system, sans-serif";
      const addrLines = wrapLines(ctx, masjid.address, W - 180, 2);
      addrLines.forEach((line, idx) => {
        ctx.fillText(line, W / 2, y + 24 + idx * 34);
      });
      y += addrLines.length * 34 + 14;

      // GPS coords
      ctx.fillStyle = "#FCD34D";
      ctx.font = "600 23px system-ui, -apple-system, sans-serif";
      ctx.fillText(`GPS: ${masjid.latitude.toFixed(5)}, ${masjid.longitude.toFixed(5)}`, W / 2, y + 20);
      y += 52;

      // Timings card
      const rows: [string, string][] = [
        ["Fajr • فجر", fmt12(masjid.fajr)],
        ["Zuhr • ظہر", fmt12(masjid.zuhr)],
        ["Asr • عصر", fmt12(masjid.asr)],
        ["Maghrib • مغرب", fmt12(masjid.maghrib)],
        ["Isha • عشاء", fmt12(masjid.isha)],
      ];
      if (masjid.jummah) rows.push(["Jummah • جمعہ", fmt12(masjid.jummah)]);

      const cardH = Math.max(360, H - 130 - y);
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      drawRoundedRect(ctx, 78, y, W - 156, cardH, 28);
      ctx.fill();

      const rowH = (cardH - 48) / rows.length;
      rows.forEach(([label, t], i) => {
        const top = y + 24 + i * rowH;
        const cy = top + rowH / 2;

        ctx.textAlign = "left";
        ctx.fillStyle = "#064E3B";
        ctx.font = `bold ${rows.length > 5 ? 33 : 36}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(label, 122, cy + 12);

        const pillW = 240;
        const pillH = Math.min(68, Math.max(50, rowH * 0.68));
        ctx.fillStyle = "#D1FAE5";
        drawRoundedRect(ctx, W - 122 - pillW, cy - pillH / 2, pillW, pillH, 16);
        ctx.fill();

        ctx.textAlign = "center";
        ctx.fillStyle = "#042F24";
        ctx.fillText(t, W - 122 - pillW / 2, cy + 12);

        if (i < rows.length - 1) {
          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(118, top + rowH);
          ctx.lineTo(W - 118, top + rowH);
          ctx.stroke();
        }
      });

      // Footer
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,255,255,0.86)";
      ctx.font = "500 22px system-ui, -apple-system, sans-serif";
      const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
      ctx.fillText(`Updated: ${today}  •  OpenStreetMap Verified Location`, W / 2, H - 74);

      if (!cancelled) setReady(true);
    };
    draw();
    return () => {
      cancelled = true;
    };
  }, [masjid]);

  const safeFile = `ghousiya_${masjid.name.replace(/[^a-zA-Z0-9]+/g, "_").toLowerCase()}_timings.png`;

  const downloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const a = document.createElement("a");
      a.download = safeFile;
      a.href = canvas.toDataURL("image/png");
      a.click();
      onNotify("Masjid poster PNG downloaded!");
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
          await navigator.share({ title: masjid.name, text: caption, files: [file] });
          return;
        }
      }
      downloadPoster();
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(caption).catch(() => {});
      }
      onNotify("Poster downloaded & location/timings caption copied!");
    } catch {
      onNotify("Share cancelled or unavailable.", true);
    }
  };

  const copyCaption = async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(caption);
      onNotify("Location & prayer timings caption copied!");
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
        style={{ maxWidth: 460, width: "100%", maxHeight: "94vh", overflowY: "auto", padding: 18, display: "grid", gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>Masjid Picture Post</h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>

        <canvas
          ref={canvasRef}
          style={{ width: "100%", height: "auto", borderRadius: 14, boxShadow: "0 10px 26px rgba(6,78,59,0.22)" }}
        />

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} disabled={!ready} onClick={sharePoster}>
            <Share2 size={15} /> Share Picture
          </button>
          <button type="button" className="btn btn-outline" disabled={!ready} onClick={downloadPoster}>
            <Download size={15} /> Download PNG
          </button>
          <button type="button" className="btn btn-outline" onClick={copyCaption}>
            <Copy size={15} /> Copy Text
          </button>
        </div>
      </div>
    </div>
  );
}
