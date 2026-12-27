import { FormEvent, useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import {
  Copy,
  Download,
  ExternalLink,
  Globe,
  ImagePlus,
  Palette,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
} from "lucide-react";
import { db } from "../firebase";
import type { BrandingSettings } from "../types";
import { extractDriveFileId, toDriveDownloadUrl } from "../utils/driveUrl";
import { uploadImage } from "../utils/imageUpload";
import { AboutUsManager } from "./AboutUsManager";

interface BrandingViewProps {
  branding: BrandingSettings;
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

const isSafeHttps = (url: string) => !url.trim() || url.trim().startsWith("https://");

export function BrandingView({ branding, actorUid, actorEmail, onNotify }: BrandingViewProps) {
  const [appName, setAppName] = useState(branding.appName || "Ghousiya Islamic");
  const [tagline, setTagline] = useState(branding.tagline || "Islamic Community & Masjid Management");
  const [logoUrl, setLogoUrl] = useState<string | null>(branding.logoUrl || null);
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
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAppName(branding.appName || "Ghousiya Islamic");
    setTagline(branding.tagline || "Islamic Community & Masjid Management");
    setLogoUrl(branding.logoUrl || null);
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

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file, 512);
      setLogoUrl(url);
      onNotify("Logo uploaded! Click Save Branding to apply everywhere.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to upload logo", true);
    } finally {
      setUploading(false);
    }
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
    setSaving(true);
    try {
      const payload = {
        appName: appName.trim().slice(0, 80) || "Ghousiya Islamic",
        tagline: tagline.trim().slice(0, 160) || null,
        logoUrl: logoUrl || null,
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
        summary: `Updated platform branding & download links (${payload.appName})`,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      onNotify("Branding, logo, and download links updated live across all apps & panels!");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save branding", true);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!db) return;
    if (!window.confirm("Reset all branding, logo, and links back to defaults?")) return;
    setSaving(true);
    try {
      await deleteDoc(doc(db, "app_settings", "branding"));
      onNotify("Branding reset to default.");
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

  const apkDriveId = extractDriveFileId(androidApkUrl);
  const apkDirectDownloadUrl = apkDriveId ? toDriveDownloadUrl(androidApkUrl) : "";
  const activeDownloadLink =
    (apkDriveId ? apkDirectDownloadUrl : androidApkUrl.trim()) || playStoreUrl.trim();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="page-header">
        <h1 style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Palette size={24} /> Branding, Logo &amp; App Download Links
        </h1>
        <p className="muted">
          App ka naam, logo, tagline, announcement bar, Android APK download link, Play Store link, aur Web App URL yahan se ek jagah control karein.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.35fr) minmax(280px, 0.9fr)", gap: 18, alignItems: "start" }}>
        <form onSubmit={handleSave} className="card" style={{ padding: 20, display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <h3 style={{ margin: 0 }}>Platform Identity &amp; Default App Icon</h3>
            <span style={{ fontSize: 12, padding: "3px 8px", borderRadius: 8, background: logoUrl ? "#DCFCE7" : "#FEF3C7", color: logoUrl ? "#166534" : "#92400E", fontWeight: 700 }}>
              {logoUrl ? "✓ Custom Icon Active (Default)" : "ℹ Standard Default Emblem"}
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16, padding: 14, borderRadius: 12, background: "#F8FAFC", border: "1px solid rgba(15,23,42,0.08)" }}>
            {logoUrl ? (
              <img src={logoUrl} alt="Brand logo" style={{ width: 72, height: 72, borderRadius: 18, objectFit: "cover", border: "2px solid #D4AF37", boxShadow: "0 2px 8px rgba(0,0,0,0.1)" }} />
            ) : (
              <div style={{ width: 72, height: 72, borderRadius: 18, background: "linear-gradient(135deg, #064E3B, #022C22)", color: "#FCD34D", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 24, border: "2px solid #D4AF37" }}>
                🕌
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, minWidth: 240 }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <label className="btn btn-primary btn-sm" style={{ cursor: "pointer" }}>
                  <ImagePlus size={15} /> {uploading ? "Uploading..." : logoUrl ? "Change Icon" : "Upload Icon"}
                  <input type="file" accept="image/*" hidden disabled={uploading} onChange={handleLogoUpload} />
                </label>
                {logoUrl && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ color: "#DC2626", borderColor: "#FCA5A5" }}
                    onClick={() => {
                      setLogoUrl(null);
                      onNotify("Icon removed! Save Branding to restore default platform emblem.");
                    }}
                  >
                    <Trash2 size={14} /> Delete / Reset Icon
                  </button>
                )}
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input
                  type="text"
                  placeholder="Or paste direct Image URL / Drive Link"
                  value={logoUrl || ""}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    if (!raw) {
                      setLogoUrl(null);
                    } else if (extractDriveFileId(raw)) {
                      setLogoUrl(toDriveDownloadUrl(raw) || raw);
                    } else {
                      setLogoUrl(raw);
                    }
                  }}
                  style={{ fontSize: 12, padding: "5px 8px", borderRadius: 8, border: "1px solid #CBD5E1", width: "100%" }}
                />
              </div>
              <span style={{ fontSize: 11, color: "#64748B" }}>
                Yeh icon/logo tamam Android App, Web App aur Admin Panels par default show hoga. Delete karne par default emblem restore ho jaye ga.
              </span>
            </div>
          </div>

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
            <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
              <Save size={16} /> {saving ? "Saving..." : "Save Branding & Links"}
            </button>
            <button type="button" className="btn btn-outline" disabled={saving} onClick={handleReset}>
              <RotateCcw size={15} /> Reset Defaults
            </button>
          </div>
        </form>

        {/* Live Brand & Shareable Download Card Preview */}
        <div className="card" style={{ padding: 18, display: "grid", gap: 14 }}>
          <h3 style={{ margin: 0 }}>Live Preview &amp; Download Card</h3>
          <div
            style={{
              background: "linear-gradient(140deg, #042F24 0%, #064E3B 55%, #0B5E42 100%)",
              color: "#fff",
              borderRadius: 18,
              padding: 20,
              border: "1px solid rgba(212,175,55,0.45)",
              display: "grid",
              gap: 12,
              textAlign: "center",
              justifyItems: "center",
            }}
          >
            {logoUrl ? (
              <img src={logoUrl} alt="Preview logo" style={{ width: 72, height: 72, borderRadius: 18, objectFit: "cover", border: "2px solid #FCD34D" }} />
            ) : (
              <div style={{ width: 72, height: 72, borderRadius: 18, background: "rgba(252,211,77,0.18)", border: "2px solid #FCD34D", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 24, color: "#FCD34D" }}>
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
                rel="noreferrer"
                style={{ fontSize: 12, color: "#FCD34D", display: "inline-flex", alignItems: "center", gap: 4, textDecoration: "none" }}
              >
                <Globe size={13} /> Open Web App <ExternalLink size={12} />
              </a>
            )}
          </div>
          {announcementBarText.trim() && (
            <div style={{ padding: "8px 12px", borderRadius: 10, background: "#FEF3C7", color: "#92400E", fontSize: 12, fontWeight: 600 }}>
              Live Bar: {announcementBarText}
            </div>
          )}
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
