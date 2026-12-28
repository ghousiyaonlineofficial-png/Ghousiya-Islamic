import { FormEvent, useEffect, useState } from "react";
import { addDoc, collection, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  AlertTriangle,
  ArrowUpCircle,
  BellRing,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Save,
  ShieldAlert,
  Smartphone,
} from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type { AppUpdateSettings, BrandingSettings, Language } from "../types";
import { extractDriveFileId, toDriveDownloadUrl } from "../utils/driveUrl";

interface AppUpdateViewProps {
  settings: AppUpdateSettings;
  branding: BrandingSettings;
  actorUid: string;
  actorEmail: string;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}

const isSafeHttps = (url: string) => !url.trim() || url.trim().startsWith("https://");

export function AppUpdateView({
  settings,
  branding,
  actorUid,
  actorEmail,
  lang,
  onNotify,
}: AppUpdateViewProps) {
  const ur = lang === "ur";

  const [updateEnabled, setUpdateEnabled] = useState(Boolean(settings.updateEnabled));
  const [latestVersionCode, setLatestVersionCode] = useState(String(settings.latestVersionCode ?? 1));
  const [latestVersionName, setLatestVersionName] = useState(settings.latestVersionName || "1.0");
  const [minSupportedVersionCode, setMinSupportedVersionCode] = useState(
    String(settings.minSupportedVersionCode ?? 1)
  );
  const [forceUpdate, setForceUpdate] = useState(Boolean(settings.forceUpdate));
  const [updateTitle, setUpdateTitle] = useState(
    settings.updateTitle || (ur ? "نیا ورژن دستیاب ہے" : "New Update Available")
  );
  const [updateMessage, setUpdateMessage] = useState(
    settings.updateMessage ||
      (ur
        ? "بہتر کارکردگی اور نئے فیچرز کے لیے براہ کرم Ghousiya Islamic ایپ اپ ڈیٹ کریں۔"
        : "Please update Ghousiya Islamic to get the latest features, layouts, and improvements.")
  );
  const [updateNotesEn, setUpdateNotesEn] = useState(settings.updateNotesEn || "");
  const [updateNotesUr, setUpdateNotesUr] = useState(settings.updateNotesUr || "");
  const [updateUrl, setUpdateUrl] = useState(
    settings.updateUrl || branding.playStoreUrl || branding.androidApkUrl || ""
  );
  const [sendPushNotification, setSendPushNotification] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUpdateEnabled(Boolean(settings.updateEnabled));
    setLatestVersionCode(String(settings.latestVersionCode ?? 1));
    setLatestVersionName(settings.latestVersionName || "1.0");
    setMinSupportedVersionCode(String(settings.minSupportedVersionCode ?? 1));
    setForceUpdate(Boolean(settings.forceUpdate));
    setUpdateTitle(settings.updateTitle || "New Update Available");
    setUpdateMessage(
      settings.updateMessage ||
        "Please update Ghousiya Islamic to get the latest features, layouts, and improvements."
    );
    setUpdateNotesEn(settings.updateNotesEn || "");
    setUpdateNotesUr(settings.updateNotesUr || "");
    setUpdateUrl(settings.updateUrl || branding.playStoreUrl || branding.androidApkUrl || "");
  }, [settings, branding.playStoreUrl, branding.androidApkUrl]);

  const parsedLatest = Math.max(1, Math.min(100000, Math.floor(Number(latestVersionCode) || 1)));
  const parsedMin = Math.max(
    1,
    Math.min(parsedLatest, Math.floor(Number(minSupportedVersionCode) || 1))
  );
  const updateDriveId = extractDriveFileId(updateUrl);
  const updateDriveDirectUrl = updateDriveId ? toDriveDownloadUrl(updateUrl) : "";

  const handleToggleUpdateEnabled = (checked: boolean) => {
    setUpdateEnabled(checked);
    if (checked && parsedLatest < 2) {
      setLatestVersionCode("2");
      if (!latestVersionName.trim() || latestVersionName.trim() === "1.0") {
        setLatestVersionName("1.1");
      }
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;

    const cleanUrl =
      updateUrl.trim() ||
      branding.playStoreUrl?.trim() ||
      branding.androidApkUrl?.trim() ||
      "";
    if (!isSafeHttps(cleanUrl)) {
      onNotify(
        ur
          ? "اپ ڈیٹ لنک https:// سے شروع ہونا ضروری ہے۔"
          : "Update URL must start with https://",
        true
      );
      return;
    }

    if (updateEnabled && parsedLatest < 2) {
      onNotify(
        ur
          ? "پرانے Build 1 یوزرز کو اپ ڈیٹ دکھانے کے لیے Latest Build Number کم از کم 2 رکھیں (یا Build 2 یوزرز کے لیے 3+)۔"
          : "Set Latest Build Number to 2 or higher to prompt Build 1 users (or 3+ for Build 2 devices).",
        true
      );
      return;
    }

    if (updateEnabled && !cleanUrl) {
      onNotify(
        ur
          ? "اپ ڈیٹ آن کرنے سے پہلے Play Store یا آفیشل https:// ڈاؤن لوڈ لنک درج کریں۔"
          : "Enter a Play Store or official https:// download link before enabling live updates.",
        true
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        updateEnabled,
        latestVersionCode: parsedLatest,
        latestVersionName: latestVersionName.trim().slice(0, 40) || `${parsedLatest}.0`,
        minSupportedVersionCode: parsedMin,
        forceUpdate,
        updateTitle: updateTitle.trim().slice(0, 120) || "New Update Available",
        updateMessage: updateMessage.trim().slice(0, 600) || null,
        updateNotesEn: updateNotesEn.trim().slice(0, 1000) || null,
        updateNotesUr: updateNotesUr.trim().slice(0, 1000) || null,
        updateUrl: cleanUrl.slice(0, 500) || null,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, "app_settings", "app_update"), payload, { merge: true });

      let pushSent = false;
      if (updateEnabled && sendPushNotification && parsedLatest >= 2) {
        const notifTitle = `App Update v${payload.latestVersionName}: ${payload.updateTitle}`.slice(0, 120);
        const rawNotes = (ur ? payload.updateNotesUr || payload.updateNotesEn : payload.updateNotesEn || payload.updateNotesUr) || "";
        const notifBody = [
          payload.updateMessage || "New version is available.",
          rawNotes ? rawNotes : "",
          cleanUrl ? `Download: ${cleanUrl}` : "",
        ]
          .filter(Boolean)
          .join("\n")
          .slice(0, 600);

        let handledByFn = false;
        if (functions) {
          try {
            const fn = httpsCallable(functions, "publishSystemNotification");
            await fn({
              title: notifTitle,
              body: notifBody,
              category: "general",
              audience: "all",
              areaId: null,
              areaName: null,
            });
            handledByFn = true;
            pushSent = true;
          } catch (fnErr) {
            if (!isFunctionUnavailableError(fnErr)) {
              // Fallback below if callable errors unexpectedly
              handledByFn = false;
            }
          }
        }
        if (!handledByFn) {
          await addDoc(collection(db, "system_notifications"), {
            title: notifTitle,
            body: notifBody,
            audience: "all",
            category: "general",
            areaId: null,
            areaName: null,
            imageUrl: null,
            deliveryStatus: "published",
            sentBy: actorUid,
            createdAt: serverTimestamp(),
          });
          pushSent = true;
        }
      }

      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "UPDATE_APP_VERSION",
        targetCollection: "app_settings",
        targetId: "app_update",
        summary: `App update v${payload.latestVersionName} (build ${payload.latestVersionCode}) • ${payload.updateEnabled ? (payload.forceUpdate ? "FORCE" : "OPTIONAL") : "DISABLED"}${pushSent ? " + PUSH" : ""}`,
        createdAt: serverTimestamp(),
      }).catch(() => {});

      onNotify(
        pushSent
          ? ur
            ? "ایپ اپ ڈیٹ سیٹنگز محفوظ ہو گئیں اور تمام یوزرز کو نوٹیفکیشن بھیج دیا گیا!"
            : "App update saved & notification sent to all users!"
          : ur
            ? "ایپ اپ ڈیٹ سیٹنگز لائیو محفوظ ہو گئیں!"
            : "App update settings saved live! All connected users see it immediately."
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save app update settings", true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="page-header">
        <div>
          <h2>
            {ur
              ? "لائیو ایپ اپ ڈیٹ کنٹرول (App Update)"
              : "Live App Update Control"}
          </h2>
          <p>
            {ur
              ? "جب بھی نیا APK یا Play Store ورژن جاری کریں، یہاں سے ورژن نمبر اور لنک اپ ڈیٹ کریں۔ پرانے ورژن والے تمام یوزرز کو ایپ میں فوراً اپ ڈیٹ پاپ اپ نظر آئے گا۔"
              : "Whenever you publish a new APK or Play Store release, bump the version here. All users on older builds will immediately receive a live update popup."}
          </p>
        </div>
        <div
          className={`pill ${updateEnabled ? (parsedLatest < 2 || forceUpdate ? "pill-warn" : "pill-ok") : "pill-neutral"}`}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px" }}
        >
          {updateEnabled ? (
            parsedLatest < 2 || forceUpdate ? (
              <ShieldAlert size={15} />
            ) : (
              <ArrowUpCircle size={15} />
            )
          ) : (
            <CheckCircle2 size={15} />
          )}
          <span>
            {updateEnabled
              ? parsedLatest < 2
                ? ur
                  ? "انتباہ: نئے پاپ اپ کے لیے Build 2+ ضروری ہے"
                  : "Set Build >= 2 to trigger popup"
                : forceUpdate
                  ? ur
                    ? `لازمی اپ ڈیٹ فعال (Build ${parsedLatest})`
                    : `Force Update Active (Build ${parsedLatest})`
                  : ur
                    ? `اختیاری اپ ڈیٹ فعال (Build ${parsedLatest})`
                    : `Optional Update Active (Build ${parsedLatest})`
              : ur
                ? "اپ ڈیٹ نوٹس بند ہے"
                : "Update Prompt Disabled"}
          </span>
        </div>
      </div>

      <div className="grid-2" style={{ gap: 18, alignItems: "start" }}>
        <form onSubmit={handleSave} className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <RefreshCw size={18} />
            {ur ? "ورژن اور نوٹس سیٹنگز" : "Version & Release Settings"}
          </h3>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              padding: "12px 14px",
              borderRadius: 12,
              background: "var(--surface-2, rgba(0,0,0,0.03))",
              border: "1px solid var(--border)",
              cursor: "pointer",
            }}
          >
            <div>
              <strong style={{ display: "block", fontSize: "0.95rem" }}>
                {ur ? "اپ ڈیٹ پاپ اپ آن کریں" : "Enable Live Update Prompt"}
              </strong>
              <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                {ur
                  ? "جن یوزرز کا ورژن کم ہوگا انہیں فوراً نیا اپ ڈیٹ پیغام ملے گا۔"
                  : "Shows popup to Android users whose installed build is older than Latest Build."}
              </span>
            </div>
            <input
              type="checkbox"
              checked={updateEnabled}
              onChange={(e) => handleToggleUpdateEnabled(e.target.checked)}
              style={{ width: 20, height: 20 }}
            />
          </label>

          {updateEnabled && parsedLatest < 2 && (
            <div className="alert alert-error" style={{ margin: 0 }}>
              {ur
                ? "پرانے Build 1 یوزرز کو اپ ڈیٹ دکھانے کے لیے Latest Build نمبر کم از کم 2 رکھیں (یا Build 2 کے لیے 3+)۔"
                : "Set Latest Build Number to 2 or higher to prompt Build 1 users (or 3+ for Build 2 devices)."}
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="field">
              <label htmlFor="upd-version-name">
                {ur ? "ورژن نام (مثلاً 1.2)" : "Latest Version Name"}
              </label>
              <input
                id="upd-version-name"
                type="text"
                value={latestVersionName}
                onChange={(e) => setLatestVersionName(e.target.value)}
                placeholder="1.2"
                maxLength={40}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="upd-version-code">
                {ur ? "لیٹسٹ Build نمبر (versionCode)" : "Latest Build Number (versionCode)"}
              </label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  id="upd-version-code"
                  type="number"
                  min={1}
                  max={100000}
                  value={latestVersionCode}
                  onChange={(e) => setLatestVersionCode(e.target.value)}
                  required
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setLatestVersionCode(String(parsedLatest + 1))}
                  title="Increment build number by 1"
                >
                  +1
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="field">
              <label htmlFor="upd-min-code">
                {ur ? "کم از کم لازمی Build نمبر" : "Minimum Supported Build"}
              </label>
              <input
                id="upd-min-code"
                type="number"
                min={1}
                max={parsedLatest}
                value={minSupportedVersionCode}
                onChange={(e) => setMinSupportedVersionCode(e.target.value)}
                required
              />
            </div>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                marginTop: 22,
                borderRadius: 10,
                border: "1px solid var(--border)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={forceUpdate}
                onChange={(e) => setForceUpdate(e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              <span style={{ fontSize: "0.86rem", fontWeight: 600 }}>
                {ur ? "لازمی اپ ڈیٹ (Skip نہ ہو سکے)" : "Force Update (No Skip)"}
              </span>
            </label>
          </div>

          <div className="field">
            <label htmlFor="upd-url">
              {ur ? "Play Store یا آفیشل HTTPS اپ ڈیٹ لنک" : "Play Store / Official HTTPS Update Link"}
            </label>
            <input
              id="upd-url"
              type="url"
              value={updateUrl}
              onChange={(e) => setUpdateUrl(e.target.value)}
              placeholder="https://play.google.com/store/apps/details?id=com.ghousiya.islamic"
            />
            {(branding.playStoreUrl || branding.androidApkUrl) && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                {branding.playStoreUrl && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setUpdateUrl(branding.playStoreUrl || "")}
                  >
                    Use Play Store Link
                  </button>
                )}
                {branding.androidApkUrl && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setUpdateUrl(branding.androidApkUrl || "")}
                  >
                    Use Branding APK/Release Link
                  </button>
                )}
              </div>
            )}
            {updateDriveId && (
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
                  Drive File ID: <strong>{updateDriveId}</strong> •{" "}
                  {ur
                    ? "ڈرائیو شیئرنگ 'Anyone with the link' پر رکھیں"
                    : "Ensure Drive sharing is Anyone with the link"}
                </span>
                {updateUrl.trim() !== updateDriveDirectUrl && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setUpdateUrl(updateDriveDirectUrl);
                      onNotify(
                        ur
                          ? "ڈائریکٹ ڈاؤن لوڈ لنک بن گیا!"
                          : "Converted to direct Google Drive download link!"
                      );
                    }}
                  >
                    {ur ? "ڈائریکٹ ڈاؤن لوڈ لنک بنائیں" : "Convert to Direct Download"}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="upd-title">{ur ? "پاپ اپ ہیڈنگ" : "Popup Title"}</label>
            <input
              id="upd-title"
              type="text"
              value={updateTitle}
              onChange={(e) => setUpdateTitle(e.target.value)}
              maxLength={120}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="upd-msg">{ur ? "مختصر پیغام" : "Short Message"}</label>
            <textarea
              id="upd-msg"
              rows={2}
              value={updateMessage}
              onChange={(e) => setUpdateMessage(e.target.value)}
              maxLength={600}
            />
          </div>

          <div className="field">
            <label htmlFor="upd-notes-en">
              {ur ? "نئے فیچرز / تبدیلیوں کی تفصیل (English)" : "What's New (English)"}
            </label>
            <textarea
              id="upd-notes-en"
              rows={3}
              value={updateNotesEn}
              onChange={(e) => setUpdateNotesEn(e.target.value)}
              placeholder={"• Unique Nearby Masjid arch cards\n• Smooth animations & 12 themes\n• Hijri & Gregorian date picker"}
              maxLength={1000}
            />
          </div>

          <div className="field">
            <label htmlFor="upd-notes-ur">
              {ur ? "نئے فیچرز / تبدیلیوں کی تفصیل (اردو)" : "What's New (Urdu)"}
            </label>
            <textarea
              id="upd-notes-ur"
              rows={3}
              dir="rtl"
              value={updateNotesUr}
              onChange={(e) => setUpdateNotesUr(e.target.value)}
              placeholder={"• قریبی مسجد کا نیا خوبصورت ڈیزائن\n• 12 نئے تھیمز اور اینیمیشنز\n• ہجری اور عیسوی کیلنڈر انتخاب"}
              maxLength={1000}
            />
          </div>

          {updateEnabled && (
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 10,
                background: "rgba(15, 81, 50, 0.06)",
                border: "1px solid rgba(15, 81, 50, 0.25)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={sendPushNotification}
                onChange={(e) => setSendPushNotification(e.target.checked)}
                style={{ width: 18, height: 18 }}
              />
              <BellRing size={16} style={{ color: "var(--primary)", flexShrink: 0 }} />
              <span style={{ fontSize: "0.86rem", fontWeight: 600 }}>
                {ur
                  ? "تمام یوزرز کو ایپ اپ ڈیٹ کا نوٹیفکیشن بھیجیں (Push & Announcement)"
                  : "Send Push & Announcement Notification to All Users"}
              </span>
            </label>
          )}

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} />
              {saving
                ? ur
                  ? "محفوظ ہو رہا ہے..."
                  : "Saving..."
                : ur
                  ? "لائیو اپ ڈیٹ محفوظ کریں"
                  : "Save Live Update"}
            </button>
          </div>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <h3 style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <Smartphone size={18} />
              {ur ? "اینڈرائیڈ ایپ پاپ اپ پری ویو" : "Live Android Popup Preview"}
            </h3>

            <div
              style={{
                borderRadius: 20,
                padding: 20,
                background: "var(--surface)",
                border: "2px solid var(--primary)",
                boxShadow: "0 16px 36px rgba(0,0,0,0.12)",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    background: forceUpdate
                      ? "rgba(217, 119, 6, 0.14)"
                      : "rgba(15, 81, 50, 0.12)",
                    color: forceUpdate ? "#b45309" : "var(--primary)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {forceUpdate ? <AlertTriangle size={24} /> : <ArrowUpCircle size={24} />}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>
                    {updateTitle || "New Update Available"}
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                    v{latestVersionName || "1.1"} (Build {parsedLatest}) • Latest APK: v1.1 (Build 2)
                  </div>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.5, color: "var(--text)" }}>
                {updateMessage || "Update to the latest version for new features."}
              </p>

              {(ur ? updateNotesUr || updateNotesEn : updateNotesEn || updateNotesUr) && (
                <div
                  style={{
                    background: "rgba(0,0,0,0.03)",
                    borderRadius: 12,
                    padding: "10px 12px",
                    fontSize: "0.84rem",
                    whiteSpace: "pre-line",
                    direction: ur && updateNotesUr ? "rtl" : "ltr",
                    border: "1px solid var(--border)",
                  }}
                >
                  <strong style={{ display: "block", marginBottom: 4 }}>
                    {ur ? "نیا کیا ہے:" : "What's New:"}
                  </strong>
                  {ur ? updateNotesUr || updateNotesEn : updateNotesEn || updateNotesUr}
                </div>
              )}

              <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
                {!forceUpdate && (
                  <div
                    className="btn btn-outline"
                    style={{ flex: 1, justifyContent: "center", pointerEvents: "none" }}
                  >
                    {ur ? "بعد میں" : "Later"}
                  </div>
                )}
                <div
                  className="btn btn-primary"
                  style={{ flex: 1, justifyContent: "center", pointerEvents: "none" }}
                >
                  <ExternalLink size={15} />
                  {ur ? "ابھی اپ ڈیٹ کریں" : "Update Now"}
                </div>
              </div>
            </div>
          </div>

          <div className="card" style={{ fontSize: "0.86rem", lineHeight: 1.55, color: "var(--muted)" }}>
            <strong style={{ color: "var(--text)", display: "block", marginBottom: 6 }}>
              {ur ? "استعمال کا طریقہ:" : "How this works:"}
            </strong>
            <ul style={{ margin: 0, paddingInlineStart: 18, display: "flex", flexDirection: "column", gap: 6 }}>
              <li>
                {ur
                  ? "تازہ ایپ کا build نمبر 2 (v1.1) ہے۔ Build 1 یوزرز کو پاپ اپ دکھانے کے لیے 2 رکھیں، یا پاپ اپ بند کرنے کے لیے اوپر سوئچ آف کر دیں (یا اگلی اپ ڈیٹ کے لیے 3 لکھیں)۔"
                  : "Latest project APK is Build 2 (v1.1). Keep Latest Build at 2 to prompt older Build 1 users while stopping the popup on updated Build 2 devices—or switch off the toggle above."}
              </li>
              <li>
                {ur
                  ? "Content، Home Page اور 12 Themes بغیر کسی اپ ڈیٹ کے فوراً لائیو بدلتے ہیں۔"
                  : "Content, Home Page sections, timings, and all 12 themes update live instantly without needing a new APK."}
              </li>
              <li>
                {ur
                  ? "نئے ڈیزائن یا کوڈ کے لیے نیا APK / Play Store ورژن اپ لوڈ کر کے یہاں لنک اور build نمبر بڑھا دیں۔"
                  : "For new code or UI layouts, publish the new APK / Play Store build, then update the build number and link here."}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
