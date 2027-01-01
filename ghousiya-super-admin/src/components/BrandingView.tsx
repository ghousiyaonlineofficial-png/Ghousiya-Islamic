import { FormEvent, useEffect, useState } from "react";
import { addDoc, collection, doc, serverTimestamp, setDoc } from "firebase/firestore";
import {
  AppWindow,
  Copy,
  CopyCheck,
  Download,
  ExternalLink,
  Globe,
  ImagePlus,
  LayoutGrid,
  Palette,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
} from "lucide-react";
import { db } from "../firebase";
import type { BrandingSettings } from "../types";
import { safeIconUrl } from "../utils/brandIcons";
import { extractDriveFileId, toDriveDownloadUrl } from "../utils/driveUrl";
import { uploadImage } from "../utils/imageUpload";
import { AboutUsManager } from "./AboutUsManager";

interface BrandingViewProps {
  branding: BrandingSettings;
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

type IconSlot =
  | "logoUrl"
  | "mobileIconUrl"
  | "webAppIconUrl"
  | "faviconUrl"
  | "homeHeroBannerUrl"
  | "authBackgroundUrl";

const isSafeHttps = (url: string) => !url.trim() || url.trim().startsWith("https://");
const isSafeImageOrEmpty = (url: string | null) =>
  !url || !url.trim() || url.trim().startsWith("https://") || url.trim().startsWith("data:image/");

const normalizeIconInput = (rawInput: string): string | null => {
  const raw = rawInput.trim();
  if (!raw) return null;
  if (extractDriveFileId(raw)) {
    return toDriveDownloadUrl(raw) || raw;
  }
  return raw;
};

interface IconSlotCardProps {
  title: string;
  subtitle: string;
  badgeActive: string;
  badgeFallback: string;
  value: string | null;
  fallbackValue: string | null;
  uploading: boolean;
  onUpload: (file: File) => void;
  onChangeUrl: (next: string | null) => void;
  onClear: () => void;
  onApplyToAll?: () => void;
  previewShape?: "squircle" | "circle" | "favicon";
  note?: string;
}

function IconSlotCard({
  title,
  subtitle,
  badgeActive,
  badgeFallback,
  value,
  fallbackValue,
  uploading,
  onUpload,
  onChangeUrl,
  onClear,
  onApplyToAll,
  previewShape = "squircle",
  note,
}: IconSlotCardProps) {
  const effectivePreview = safeIconUrl(value) || safeIconUrl(fallbackValue);
  const borderRadius = previewShape === "circle" ? "999px" : previewShape === "favicon" ? 8 : 16;
  const previewSize = previewShape === "favicon" ? 40 : 60;

  return (
    <div
      style={{
        padding: 14,
        borderRadius: 12,
        background: "#F8FAFC",
        border: "1px solid rgba(15,23,42,0.09)",
        display: "grid",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#0F172A" }}>{title}</div>
          <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 2 }}>{subtitle}</div>
        </div>
        <span
          style={{
            fontSize: 11,
            padding: "3px 8px",
            borderRadius: 8,
            background: value ? "#DCFCE7" : "#FEF3C7",
            color: value ? "#166534" : "#92400E",
            fontWeight: 700,
          }}
        >
          {value ? badgeActive : badgeFallback}
        </span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 14,
            background: "#fff",
            border: "1px solid rgba(15,23,42,0.1)",
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          {effectivePreview ? (
            <img
              src={effectivePreview}
              alt={title}
              style={{
                width: previewSize,
                height: previewSize,
                borderRadius,
                objectFit: "cover",
                border: "2px solid #D4AF37",
                opacity: value ? 1 : 0.72,
              }}
            />
          ) : (
            <div
              style={{
                width: previewSize,
                height: previewSize,
                borderRadius,
                background: "linear-gradient(135deg, #064E3B, #022C22)",
                color: "#FCD34D",
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                fontSize: previewShape === "favicon" ? 16 : 20,
                border: "2px solid #D4AF37",
              }}
            >
              GI
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 7, flex: 1, minWidth: 220 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <label className="btn btn-primary btn-sm" style={{ cursor: "pointer" }}>
              <ImagePlus size={14} /> {uploading ? "Uploading..." : value ? "Change" : "Upload"}
              <input
                type="file"
                accept="image/*"
                hidden
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUpload(file);
                  e.target.value = "";
                }}
              />
            </label>
            {onApplyToAll && effectivePreview && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={onApplyToAll}
                title="Copy this icon to Android, Web App & Browser Tab"
              >
                <CopyCheck size={14} /> Use on All 3
              </button>
            )}
            {value && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ color: "#DC2626", borderColor: "#FCA5A5" }}
                onClick={onClear}
              >
                <Trash2 size={13} /> Remove
              </button>
            )}
          </div>
          <input
            type="text"
            placeholder="Or paste HTTPS Image URL / Google Drive link"
            value={value || ""}
            onChange={(e) => onChangeUrl(normalizeIconInput(e.target.value))}
            style={{
              fontSize: 12,
              padding: "6px 9px",
              borderRadius: 8,
              border: "1px solid #CBD5E1",
              width: "100%",
              background: "#fff",
            }}
          />
          {note && <span style={{ fontSize: 11, color: "#64748B", lineHeight: 1.4 }}>{note}</span>}
        </div>
      </div>
    </div>
  );
}

export function BrandingView({ branding, actorUid, actorEmail, onNotify }: BrandingViewProps) {
  const [appName, setAppName] = useState(branding.appName || "Ghousiya Islamic");
  const [tagline, setTagline] = useState(branding.tagline || "Islamic Community & Masjid Management");
  const [logoUrl, setLogoUrl] = useState<string | null>(branding.logoUrl || null);
  const [mobileIconUrl, setMobileIconUrl] = useState<string | null>(branding.mobileIconUrl || null);
  const [webAppIconUrl, setWebAppIconUrl] = useState<string | null>(branding.webAppIconUrl || null);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(branding.faviconUrl || null);
  const [homeHeroBannerUrl, setHomeHeroBannerUrl] = useState<string | null>(branding.homeHeroBannerUrl || null);
  const [authBackgroundUrl, setAuthBackgroundUrl] = useState<string | null>(branding.authBackgroundUrl || null);
  const [supportEmail, setSupportEmail] = useState(branding.supportEmail || "");
  const [supportPhone, setSupportPhone] = useState(branding.supportPhone || "");
  const [websiteUrl, setWebsiteUrl] = useState(branding.websiteUrl || "");
  const [androidApkUrl, setAndroidApkUrl] = useState(branding.androidApkUrl || "");
  const [playStoreUrl, setPlayStoreUrl] = useState(branding.playStoreUrl || "");
  const [webAppUrl, setWebAppUrl] = useState(branding.webAppUrl || "");
  const [superAdminUrl, setSuperAdminUrl] = useState(branding.superAdminUrl || "");
  const [areaAdminUrl, setAreaAdminUrl] = useState(branding.areaAdminUrl || "");
  const [termsUrl, setTermsUrl] = useState(branding.termsUrl || "");
  const [privacyUrl, setPrivacyUrl] = useState(branding.privacyUrl || "");
  const [announcementBarText, setAnnouncementBarText] = useState(branding.announcementBarText || "");
  const [uploadingSlot, setUploadingSlot] = useState<IconSlot | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAppName(branding.appName || "Ghousiya Islamic");
    setTagline(branding.tagline || "Islamic Community & Masjid Management");
    setLogoUrl(branding.logoUrl || null);
    setMobileIconUrl(branding.mobileIconUrl || null);
    setWebAppIconUrl(branding.webAppIconUrl || null);
    setFaviconUrl(branding.faviconUrl || null);
    setHomeHeroBannerUrl(branding.homeHeroBannerUrl || null);
    setAuthBackgroundUrl(branding.authBackgroundUrl || null);
    setSupportEmail(branding.supportEmail || "");
    setSupportPhone(branding.supportPhone || "");
    setWebsiteUrl(branding.websiteUrl || "");
    setAndroidApkUrl(branding.androidApkUrl || "");
    setPlayStoreUrl(branding.playStoreUrl || "");
    setWebAppUrl(branding.webAppUrl || "");
    setSuperAdminUrl(branding.superAdminUrl || "");
    setAreaAdminUrl(branding.areaAdminUrl || "");
    setTermsUrl(branding.termsUrl || "");
    setPrivacyUrl(branding.privacyUrl || "");
    setAnnouncementBarText(branding.announcementBarText || "");
  }, [branding]);

  const handleSlotUpload = async (slot: IconSlot, file: File) => {
    setUploadingSlot(slot);
    try {
      const isFavicon = slot === "faviconUrl";
      const isBackground = slot === "homeHeroBannerUrl" || slot === "authBackgroundUrl";
      const url = await uploadImage(
        file,
        isBackground ? 1280 : isFavicon ? 128 : 384,
        isBackground ? 200000 : isFavicon ? 60000 : 160000
      );
      if (slot === "logoUrl") setLogoUrl(url);
      else if (slot === "mobileIconUrl") setMobileIconUrl(url);
      else if (slot === "webAppIconUrl") setWebAppIconUrl(url);
      else if (slot === "faviconUrl") setFaviconUrl(url);
      else if (slot === "homeHeroBannerUrl") setHomeHeroBannerUrl(url);
      else setAuthBackgroundUrl(url);
      onNotify(
        isBackground
          ? "Background image uploaded! Click Save Branding to apply live."
          : "Icon uploaded! Click Save Branding to apply live."
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to upload image", true);
    } finally {
      setUploadingSlot(null);
    }
  };

  const applyIconToAllThree = (sourceUrl: string | null) => {
    const clean = safeIconUrl(sourceUrl);
    if (!clean) {
      onNotify("Please upload or paste a valid https:// icon first.", true);
      return;
    }
    setMobileIconUrl(clean);
    setWebAppIconUrl(clean);
    setFaviconUrl(clean);
    onNotify("Copied to Android Mobile, Web App & Browser Tab icons! Click Save Branding.");
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    if (
      !isSafeHttps(websiteUrl) ||
      !isSafeHttps(androidApkUrl) ||
      !isSafeHttps(playStoreUrl) ||
      !isSafeHttps(webAppUrl) ||
      !isSafeHttps(superAdminUrl) ||
      !isSafeHttps(areaAdminUrl) ||
      !isSafeHttps(termsUrl) ||
      !isSafeHttps(privacyUrl)
    ) {
      onNotify("All website, admin, download & legal URLs must start with https://", true);
      return;
    }
    if (
      !isSafeImageOrEmpty(logoUrl) ||
      !isSafeImageOrEmpty(mobileIconUrl) ||
      !isSafeImageOrEmpty(webAppIconUrl) ||
      !isSafeImageOrEmpty(faviconUrl) ||
      !isSafeImageOrEmpty(homeHeroBannerUrl) ||
      !isSafeImageOrEmpty(authBackgroundUrl)
    ) {
      onNotify("All icon and background URLs must start with https:// or be an uploaded image.", true);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        appName: appName.trim().slice(0, 80) || "Ghousiya Islamic",
        tagline: tagline.trim().slice(0, 160) || null,
        logoUrl: logoUrl?.trim() || null,
        mobileIconUrl: mobileIconUrl?.trim() || null,
        webAppIconUrl: webAppIconUrl?.trim() || null,
        faviconUrl: faviconUrl?.trim() || null,
        homeHeroBannerUrl: homeHeroBannerUrl?.trim() || null,
        authBackgroundUrl: authBackgroundUrl?.trim() || null,
        supportEmail: supportEmail.trim().slice(0, 160) || null,
        supportPhone: supportPhone.trim().slice(0, 40) || null,
        websiteUrl: websiteUrl.trim().slice(0, 300) || null,
        androidApkUrl: androidApkUrl.trim().slice(0, 500) || null,
        playStoreUrl: playStoreUrl.trim().slice(0, 500) || null,
        webAppUrl: webAppUrl.trim().slice(0, 500) || null,
        superAdminUrl: superAdminUrl.trim().slice(0, 500) || null,
        areaAdminUrl: areaAdminUrl.trim().slice(0, 500) || null,
        termsUrl: termsUrl.trim().slice(0, 500) || null,
        privacyUrl: privacyUrl.trim().slice(0, 500) || null,
        announcementBarText: announcementBarText.trim().slice(0, 200) || null,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, "app_settings", "branding"), payload, { merge: true });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "UPDATE_BRANDING",
        targetCollection: "app_settings",
        targetId: "branding",
        summary: `Updated platform branding & icons (${payload.appName})`,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      onNotify("Branding, mobile icon, web icon & browser tab icon updated live across all platforms!");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save branding", true);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!db) return;
    if (!window.confirm("Reset all branding, icons, and links back to defaults? (Selected themes will be kept.)")) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, "app_settings", "branding"),
        {
          appName: "Ghousiya Islamic",
          tagline: null,
          logoUrl: null,
          mobileIconUrl: null,
          webAppIconUrl: null,
          faviconUrl: null,
          homeHeroBannerUrl: null,
          authBackgroundUrl: null,
          supportEmail: null,
          supportPhone: null,
          websiteUrl: null,
          androidApkUrl: null,
          playStoreUrl: null,
          webAppUrl: null,
          superAdminUrl: null,
          areaAdminUrl: null,
          termsUrl: null,
          privacyUrl: null,
          announcementBarText: null,
          updatedBy: actorUid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      onNotify("Branding & all icons reset to defaults (themes preserved).");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to reset branding", true);
    } finally {
      setSaving(false);
    }
  };

  const copyText = async (val: string, label: string) => {
    if (!val.trim()) return;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(val.trim());
      onNotify(`${label} copied!`);
    }
  };

  const previewMobileIcon = safeIconUrl(mobileIconUrl) || safeIconUrl(logoUrl);
  const previewWebIcon = safeIconUrl(webAppIconUrl) || safeIconUrl(logoUrl);
  const previewFavicon = safeIconUrl(faviconUrl) || safeIconUrl(webAppIconUrl) || safeIconUrl(logoUrl);

  const apkDriveId = extractDriveFileId(androidApkUrl);
  const apkDirectDownloadUrl = apkDriveId ? toDriveDownloadUrl(androidApkUrl) : "";
  const activeDownloadLink =
    (apkDriveId ? apkDirectDownloadUrl : androidApkUrl.trim()) || playStoreUrl.trim();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="page-header">
        <h1 style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Palette size={24} /> Branding, App Icons &amp; Download Links
        </h1>
        <p className="muted">
          Android mobile app icon, Web app icon, Browser tab icon (favicon), app ka naam, tagline, aur download links yahan se live manage karein.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.35fr) minmax(290px, 0.9fr)", gap: 18, alignItems: "start" }}>
        <form onSubmit={handleSave} className="card" style={{ padding: 20, display: "grid", gap: 14 }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <LayoutGrid size={18} /> Platform Icons &amp; Live Backgrounds Manager
          </h3>

          <IconSlotCard
            title="1. Android Mobile App Icon"
            subtitle="Android app ke Home header, Login screen, Profile, Quran aur PDF viewer mein live update hoga."
            badgeActive="✓ Custom Mobile Icon"
            badgeFallback="Uses Master Logo"
            value={mobileIconUrl}
            fallbackValue={logoUrl}
            uploading={uploadingSlot === "mobileIconUrl"}
            onUpload={(f) => handleSlotUpload("mobileIconUrl", f)}
            onChangeUrl={setMobileIconUrl}
            onClear={() => setMobileIconUrl(null)}
            previewShape="circle"
            note="Note: Android OS security ki wajah se mobile home screen wala APK launcher icon app ke chalte waqt remote change nahi hota — usay badalne ke liye APK rebuild zaroori hai, jabke app ke andar tamam icons & backgrounds foran live update hote hain."
          />

          <IconSlotCard
            title="2. Web App & Admin Panels Icon"
            subtitle="Public Web App, Super Admin aur Area Admin ke headers aur About page par show hoga."
            badgeActive="✓ Custom Web Icon"
            badgeFallback="Uses Master Logo"
            value={webAppIconUrl}
            fallbackValue={logoUrl}
            uploading={uploadingSlot === "webAppIconUrl"}
            onUpload={(f) => handleSlotUpload("webAppIconUrl", f)}
            onChangeUrl={setWebAppIconUrl}
            onClear={() => setWebAppIconUrl(null)}
            previewShape="squircle"
          />

          <IconSlotCard
            title="3. Browser Tab Icon (Favicon)"
            subtitle="Chrome / Edge / Safari browser tab aur bookmarks mein app ke naam ke sath show hoga."
            badgeActive="✓ Custom Favicon"
            badgeFallback="Uses Web / Master Icon"
            value={faviconUrl}
            fallbackValue={webAppIconUrl || logoUrl}
            uploading={uploadingSlot === "faviconUrl"}
            onUpload={(f) => handleSlotUpload("faviconUrl", f)}
            onChangeUrl={setFaviconUrl}
            onClear={() => setFaviconUrl(null)}
            previewShape="favicon"
            note="Square PNG/JPG (128x128 recommended) sab se saaf browser tab par nazar aata hai."
          />

          <IconSlotCard
            title="Master Default Logo (Fallback)"
            subtitle="Agar upar wala koi icon khali ho to yeh default logo automatically use hoga."
            badgeActive="✓ Master Logo Set"
            badgeFallback="Standard Emblem"
            value={logoUrl}
            fallbackValue={null}
            uploading={uploadingSlot === "logoUrl"}
            onUpload={(f) => handleSlotUpload("logoUrl", f)}
            onChangeUrl={setLogoUrl}
            onClear={() => setLogoUrl(null)}
            onApplyToAll={() => applyIconToAllThree(logoUrl)}
            previewShape="squircle"
          />

          <IconSlotCard
            title="4. Home Hero Background Banner (Live)"
            subtitle="Android Home screen ke top Hero header aur Web App ke Hero section ka background live tabdeel karega."
            badgeActive="✓ Custom Hero BG"
            badgeFallback="Default Built-in"
            value={homeHeroBannerUrl}
            fallbackValue={null}
            uploading={uploadingSlot === "homeHeroBannerUrl"}
            onUpload={(f) => handleSlotUpload("homeHeroBannerUrl", f)}
            onChangeUrl={setHomeHeroBannerUrl}
            onClear={() => setHomeHeroBannerUrl(null)}
            previewShape="squircle"
            note="Landscape (1280×720 ya wide photo) sab se khoobsurat lagta hai. Khali rakhne par default Islamic background show hoga."
          />

          <IconSlotCard
            title="5. Login / Splash Screen Background (Live)"
            subtitle="Android app ke Sign-In / Welcome screen ka full background live tabdeel karega."
            badgeActive="✓ Custom Login BG"
            badgeFallback="Default Pattern"
            value={authBackgroundUrl}
            fallbackValue={null}
            uploading={uploadingSlot === "authBackgroundUrl"}
            onUpload={(f) => handleSlotUpload("authBackgroundUrl", f)}
            onChangeUrl={setAuthBackgroundUrl}
            onClear={() => setAuthBackgroundUrl(null)}
            previewShape="squircle"
            note="Portrait ya square dark/Islamic background photo best lagti hai."
          />

          <hr style={{ border: 0, borderTop: "1px solid rgba(15,23,42,0.08)", margin: "4px 0" }} />

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label className="field">
              <span>App / Platform Name</span>
              <input value={appName} onChange={(e) => setAppName(e.target.value)} maxLength={80} required />
            </label>
            <label className="field">
              <span>Tagline</span>
              <input value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={160} />
            </label>
            <label className="field">
              <span>Support Email</span>
              <input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} placeholder="support@example.com" />
            </label>
            <label className="field">
              <span>Support Phone / WhatsApp</span>
              <input value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} placeholder="+92 300 0000000" />
            </label>
          </div>

          <label className="field">
            <span>Live Top Announcement Bar Text (Optional)</span>
            <input value={announcementBarText} onChange={(e) => setAnnouncementBarText(e.target.value)} maxLength={200} placeholder="e.g. Ramadan 1448 timings are now live!" />
          </label>

          <hr style={{ border: 0, borderTop: "1px solid rgba(15,23,42,0.08)", margin: "4px 0" }} />
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <Smartphone size={18} /> Android App Download &amp; Web Panel Links
          </h3>

          <label className="field">
            <span>Android APK Download Link (https://...)</span>
            <div style={{ display: "flex", gap: 6 }}>
              <input style={{ flex: 1 }} value={androidApkUrl} onChange={(e) => setAndroidApkUrl(e.target.value)} placeholder="https://your-site.com/ghousiya-app.apk" />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => copyText(androidApkUrl, "APK Link")} disabled={!androidApkUrl.trim()}>
                <Copy size={14} />
              </button>
            </div>
            <small className="muted">
              AI Studio settings menu se APK export kar ke Google Drive / GitHub Release / Cloudinary / server par upload karein aur uska direct https:// link yahan paste karein.
            </small>
            {apkDriveId && (
              <div
                style={{
                  marginTop: 6,
                  padding: "8px 10px",
                  borderRadius: 10,
                  background: "#ECFDF5",
                  border: "1px solid #A7F3D0",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  fontSize: "0.8rem",
                  color: "#065F46",
                }}
              >
                <span>
                  Google Drive File ID: <strong>{apkDriveId}</strong> (Make sure Drive sharing is{" "}
                  <strong>Anyone with the link</strong>)
                </span>
                {androidApkUrl.trim() !== apkDirectDownloadUrl && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setAndroidApkUrl(apkDirectDownloadUrl);
                      onNotify("Converted to direct Google Drive APK download link!");
                    }}
                  >
                    Convert to Direct Download Link
                  </button>
                )}
              </div>
            )}
          </label>

          <label className="field">
            <span>Google Play Store URL (Optional)</span>
            <input value={playStoreUrl} onChange={(e) => setPlayStoreUrl(e.target.value)} placeholder="https://play.google.com/store/apps/details?id=..." />
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label className="field">
              <span>Public Web App URL</span>
              <input value={webAppUrl} onChange={(e) => setWebAppUrl(e.target.value)} placeholder="https://ghousiyaislamic.web.app" />
            </label>
            <label className="field">
              <span>Official Website URL</span>
              <input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://ghousiya.org" />
            </label>
            <label className="field">
              <span>Super Admin Panel URL (https://...)</span>
              <input value={superAdminUrl} onChange={(e) => setSuperAdminUrl(e.target.value)} placeholder="https://gen-lang-client-0636850362.web.app" />
            </label>
            <label className="field">
              <span>Area Admin Panel URL (https://...)</span>
              <input value={areaAdminUrl} onChange={(e) => setAreaAdminUrl(e.target.value)} placeholder="https://ghousiya-area-admin-786.web.app" />
            </label>
            <label className="field">
              <span>Terms &amp; Conditions URL (https://...)</span>
              <input value={termsUrl} onChange={(e) => setTermsUrl(e.target.value)} placeholder="https://ghousiya.org/terms" />
            </label>
            <label className="field">
              <span>Privacy Policy URL (https://...)</span>
              <input value={privacyUrl} onChange={(e) => setPrivacyUrl(e.target.value)} placeholder="https://ghousiya.org/privacy" />
            </label>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="submit" className="btn btn-primary" disabled={saving || uploadingSlot !== null}>
              <Save size={16} /> {saving ? "Saving..." : "Save Branding & All Icons"}
            </button>
            <button type="button" className="btn btn-outline" disabled={saving} onClick={handleReset}>
              <RotateCcw size={15} /> Reset Defaults
            </button>
          </div>
        </form>

        {/* Live Previews */}
        <div style={{ display: "grid", gap: 14 }}>
          {/* Simulated Browser Tab Preview */}
          <div className="card" style={{ padding: 14, display: "grid", gap: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", display: "flex", alignItems: "center", gap: 6 }}>
              <AppWindow size={15} /> Browser Tab Preview (Favicon)
            </div>
            <div style={{ background: "#E2E8F0", padding: "8px 10px 0", borderRadius: 10 }}>
              <div
                style={{
                  background: "#fff",
                  borderRadius: "8px 8px 0 0",
                  padding: "7px 12px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  maxWidth: "100%",
                  boxShadow: "0 -1px 4px rgba(15,23,42,0.08)",
                }}
              >
                {previewFavicon ? (
                  <img src={previewFavicon} alt="Favicon preview" style={{ width: 16, height: 16, borderRadius: 3, objectFit: "cover" }} />
                ) : (
                  <span style={{ width: 16, height: 16, borderRadius: 3, background: "#064E3B", color: "#FCD34D", display: "grid", placeItems: "center", fontSize: 9, fontWeight: 800 }}>
                    G
                  </span>
                )}
                <span style={{ fontSize: 12, fontWeight: 600, color: "#0F172A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {appName || "Ghousiya Islamic"} – Web App
                </span>
              </div>
            </div>
          </div>

          {/* Web Header Preview */}
          <div className="card" style={{ padding: 14, display: "grid", gap: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", display: "flex", alignItems: "center", gap: 6 }}>
              <Globe size={15} /> Web App Header Preview
            </div>
            <div
              style={{
                background: "#064E3B",
                color: "#fff",
                borderRadius: 12,
                padding: "10px 14px",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              {previewWebIcon ? (
                <img src={previewWebIcon} alt="Web icon preview" style={{ width: 34, height: 34, borderRadius: 9, objectFit: "cover", border: "1.5px solid #FCD34D" }} />
              ) : (
                <div style={{ width: 34, height: 34, borderRadius: 9, background: "rgba(252,211,77,0.2)", border: "1.5px solid #FCD34D", display: "grid", placeItems: "center", fontWeight: 800, color: "#FCD34D", fontSize: 12 }}>
                  GI
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.2 }}>{appName || "Ghousiya Islamic"}</div>
                <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.78)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {tagline || "Islamic Community & Masjid Management"}
                </div>
              </div>
            </div>
          </div>

          {/* Android App & Download Card Preview */}
          <div className="card" style={{ padding: 18, display: "grid", gap: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", display: "flex", alignItems: "center", gap: 6 }}>
              <Smartphone size={15} /> Android App Icon &amp; Download Card
            </div>
            <div
              style={{
                position: "relative",
                overflow: "hidden",
                background: "linear-gradient(140deg, #042F24 0%, #064E3B 55%, #0B5E42 100%)",
                color: "#fff",
                borderRadius: 18,
                padding: 20,
                border: "1px solid rgba(212,175,55,0.45)",
              }}
            >
              {safeIconUrl(homeHeroBannerUrl) && (
                <>
                  <img
                    src={safeIconUrl(homeHeroBannerUrl)!}
                    alt=""
                    aria-hidden="true"
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", zIndex: 0 }}
                  />
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: "linear-gradient(140deg, rgba(4,47,36,0.78) 0%, rgba(6,78,59,0.72) 55%, rgba(11,94,66,0.88) 100%)",
                      zIndex: 0,
                    }}
                  />
                </>
              )}
              <div style={{ position: "relative", zIndex: 1, display: "grid", gap: 12, textAlign: "center", justifyItems: "center" }}>
              {previewMobileIcon ? (
                <img src={previewMobileIcon} alt="Mobile icon preview" style={{ width: 74, height: 74, borderRadius: "999px", objectFit: "cover", border: "2px solid #FCD34D" }} />
              ) : (
                <div style={{ width: 74, height: 74, borderRadius: "999px", background: "rgba(252,211,77,0.18)", border: "2px solid #FCD34D", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 24, color: "#FCD34D" }}>
                  GI
                </div>
              )}
              <div>
                <div style={{ fontSize: 20, fontWeight: 800 }}>{appName || "Ghousiya Islamic"}</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.82)", marginTop: 3 }}>
                  {tagline || "Islamic Community & Masjid Management"}
                </div>
              </div>

              {activeDownloadLink ? (
                <>
                  <button
                    type="button"
                    className="btn"
                    style={{ background: "#F59E0B", color: "#042F24", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 6, border: "none", cursor: "pointer" }}
                    onClick={() => {
                      const isPlayStore = activeDownloadLink.includes("play.google.com") && !extractDriveFileId(activeDownloadLink);
                      if (isPlayStore) {
                        window.open(activeDownloadLink, "_blank", "noopener,noreferrer");
                        return;
                      }
                      const a = document.createElement("a");
                      a.href = activeDownloadLink;
                      a.setAttribute("download", "Ghousiya-Islamic.apk");
                      a.rel = "noopener noreferrer";
                      a.style.display = "none";
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      onNotify("Direct Android App download started!");
                    }}
                  >
                    <Download size={16} /> Download Android App
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ color: "#fff", borderColor: "rgba(255,255,255,0.35)" }}
                    onClick={() => copyText(webAppUrl.trim().startsWith("https://") ? `${webAppUrl.trim().replace(/\/+$/, "")}/?download=apk` : activeDownloadLink, "Download Link")}
                  >
                    <Copy size={13} /> Copy Download Link
                  </button>
                </>
              ) : (
                <div style={{ fontSize: 12, color: "#FCD34D" }}>
                  Paste an Android APK or Play Store URL to activate the Download button.
                </div>
              )}

              {webAppUrl.trim().startsWith("https://") && (
                <a
                  href={webAppUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 12, color: "#FCD34D", display: "inline-flex", alignItems: "center", gap: 4, textDecoration: "none" }}
                >
                  <Globe size={13} /> Open Web App <ExternalLink size={12} />
                </a>
              )}
              </div>
            </div>
            {announcementBarText.trim() && (
              <div style={{ padding: "8px 12px", borderRadius: 10, background: "#FEF3C7", color: "#92400E", fontSize: 12, fontWeight: 600 }}>
                Live Bar: {announcementBarText}
              </div>
            )}
          </div>
        </div>
      </div>

      <AboutUsManager actorUid={actorUid} actorEmail={actorEmail} onNotify={onNotify} />

      <AboutUsManager
        actorUid={actorUid}
        actorEmail={actorEmail}
        onNotify={onNotify}
        collectionName="terms_sections"
        heading="Terms & Conditions Page (Add / Edit / Update / Delete)"
        subtitle="Public web panel ke Terms & Conditions page ki tamam shartain aur clauses yahan se live add, edit, hide/publish aur delete karein."
        itemLabel="Terms clause"
        auditActionPrefix="TERMS_SECTION"
        titlePlaceholderEn="e.g. Acceptance of Terms"
        titlePlaceholderUr="مثلاً: شرائط کی قبولیت"
        contentPlaceholderEn="Write full terms & conditions clause text..."
        contentPlaceholderUr="اس شرط کی مکمل تفصیل اردو میں لکھیں..."
        emptyText="Abhi koi Terms & Conditions clause add nahi hui. Oopar form se pehli clause add karein."
      />
    </div>
  );
}
