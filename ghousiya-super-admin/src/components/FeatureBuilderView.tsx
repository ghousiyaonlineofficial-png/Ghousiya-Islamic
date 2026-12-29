import { FormEvent, useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Layers,
  PlusCircle,
  Power,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Upload,
} from "lucide-react";
import { db } from "../firebase";
import {
  CustomPageItem,
  CustomPageRecord,
  CustomPageTarget,
  CustomPageType,
  DEFAULT_FEATURE_CONTROLS,
  FeatureControlsSettings,
  Language,
} from "../types";
import { uploadImage } from "../utils/imageUpload";

interface Props {
  featureControls: FeatureControlsSettings;
  customPages: CustomPageRecord[];
  actorUid: string;
  actorEmail: string;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}

const FEATURE_TOGGLES: {
  key: keyof typeof DEFAULT_FEATURE_CONTROLS;
  labelEn: string;
  labelUr: string;
  hintEn: string;
}[] = [
  { key: "enableMasjidDirectory", labelEn: "Masjid Directory & Timings", labelUr: "مساجد ڈائریکٹری اور اوقات", hintEn: "Show masjids search & prayer times" },
  { key: "enableMasjidSubmission", labelEn: "Add New Masjid Submission", labelUr: "نئی مسجد شامل کرنے کی سہولت", hintEn: "Allow users to submit new masjids" },
  { key: "enableTimingRequests", labelEn: "Namaz Timing Update Requests", labelUr: "نماز اوقات تبدیلی کی درخواست", hintEn: "Allow users to suggest prayer time changes" },
  { key: "enableQuran", labelEn: "Quran Sharif Module", labelUr: "قرآن مجید سیکشن", hintEn: "Enable Arabic Quran & audio/PDF library" },
  { key: "enableMasnoonDuas", labelEn: "Masnoon Duain Library", labelUr: "مسنون دعائیں", hintEn: "Enable curated Masnoon Duain module" },
  { key: "enableQibla", labelEn: "Qibla Direction Compass", labelUr: "قبلہ رخ کمپاس", hintEn: "Enable live Qibla finder" },
  { key: "enableTasbeeh", labelEn: "Digital Tasbeeh Counter", labelUr: "ڈیجیٹل تسبیح کاؤنٹر", hintEn: "Enable Zikr & Tasbeeh counter" },
  { key: "enableHijriCalendar", labelEn: "Hijri Islamic Calendar", labelUr: "ہجری اسلامی کیلنڈر", hintEn: "Enable Hijri date & monthly calendar" },
  { key: "enableRamadanCalendar", labelEn: "Ramadan Sehri & Iftar", labelUr: "رمضان سحر و افطار کیلنڈر", hintEn: "Enable area Ramadan timetables" },
  { key: "enableCommunity", labelEn: "Community Groups & Chat", labelUr: "کمیونٹی چیٹ اور گروپس", hintEn: "Enable Ghousiya community chat & announcements" },
  { key: "enableWebApkDownload", labelEn: "Web App APK Download Banner", labelUr: "ویب سائٹ پر APK ڈاؤنلوڈ بٹن", hintEn: "Show Android APK install CTA on Web App" },
  { key: "maintenanceMode", labelEn: "Maintenance Notice Mode", labelUr: "مینٹیننس نوٹس موڈ", hintEn: "Show top maintenance banner across user apps" },
];

const ICON_OPTIONS = [
  { value: "sparkles", label: "Sparkles / Feature" },
  { value: "book", label: "Book / Guide" },
  { value: "mosque", label: "Masjid / Worship" },
  { value: "heart", label: "Heart / Dua" },
  { value: "checklist", label: "Checklist / Steps" },
  { value: "calendar", label: "Calendar / Event" },
  { value: "megaphone", label: "Announcement" },
  { value: "link", label: "External Link" },
  { value: "star", label: "Star / Special" },
];

export function FeatureBuilderView({
  featureControls,
  customPages,
  actorUid,
  actorEmail,
  lang,
  onNotify,
}: Props) {
  const isUr = lang === "ur";
  const [toggles, setToggles] = useState({
    ...DEFAULT_FEATURE_CONTROLS,
    ...featureControls,
    maintenanceMessageEn: featureControls.maintenanceMessageEn || "",
    maintenanceMessageUr: featureControls.maintenanceMessageUr || "",
  });
  const [savingToggles, setSavingToggles] = useState(false);

  useEffect(() => {
    setToggles({
      ...DEFAULT_FEATURE_CONTROLS,
      ...featureControls,
      maintenanceMessageEn: featureControls.maintenanceMessageEn || "",
      maintenanceMessageUr: featureControls.maintenanceMessageUr || "",
    });
  }, [featureControls]);

  const [editing, setEditing] = useState<CustomPageRecord | null>(null);
  const [slugId, setSlugId] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [titleUr, setTitleUr] = useState("");
  const [subtitleEn, setSubtitleEn] = useState("");
  const [subtitleUr, setSubtitleUr] = useState("");
  const [contentEn, setContentEn] = useState("");
  const [contentUr, setContentUr] = useState("");
  const [pageType, setPageType] = useState<CustomPageType>("info_page");
  const [icon, setIcon] = useState("sparkles");
  const [target, setTarget] = useState<CustomPageTarget>("all");
  const [showInQuickServices, setShowInQuickServices] = useState(true);
  const [requiresAdminControl, setRequiresAdminControl] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [actionLabelEn, setActionLabelEn] = useState("");
  const [actionLabelUr, setActionLabelUr] = useState("");
  const [items, setItems] = useState<CustomPageItem[]>([]);
  const [order, setOrder] = useState<number>(customPages.length + 1);
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const resetPageForm = () => {
    setEditing(null);
    setSlugId("");
    setTitleEn("");
    setTitleUr("");
    setSubtitleEn("");
    setSubtitleUr("");
    setContentEn("");
    setContentUr("");
    setPageType("info_page");
    setIcon("sparkles");
    setTarget("all");
    setShowInQuickServices(true);
    setRequiresAdminControl(false);
    setImageUrl("");
    setActionUrl("");
    setActionLabelEn("");
    setActionLabelUr("");
    setItems([]);
    setOrder(customPages.length + 1);
    setActive(true);
  };

  const handleSaveToggles = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    setSavingToggles(true);
    try {
      await setDoc(doc(db, "app_settings", "feature_controls"), {
        enableMasjidDirectory: Boolean(toggles.enableMasjidDirectory),
        enableMasjidSubmission: Boolean(toggles.enableMasjidSubmission),
        enableTimingRequests: Boolean(toggles.enableTimingRequests),
        enableQuran: Boolean(toggles.enableQuran),
        enableMasnoonDuas: Boolean(toggles.enableMasnoonDuas),
        enableQibla: Boolean(toggles.enableQibla),
        enableTasbeeh: Boolean(toggles.enableTasbeeh),
        enableHijriCalendar: Boolean(toggles.enableHijriCalendar),
        enableRamadanCalendar: Boolean(toggles.enableRamadanCalendar),
        enableCommunity: Boolean(toggles.enableCommunity),
        enableWebApkDownload: Boolean(toggles.enableWebApkDownload),
        maintenanceMode: Boolean(toggles.maintenanceMode),
        maintenanceMessageEn: toggles.maintenanceMessageEn.trim().slice(0, 300),
        maintenanceMessageUr: toggles.maintenanceMessageUr.trim().slice(0, 300),
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "UPDATE_FEATURE_CONTROLS",
        targetCollection: "app_settings",
        targetId: "feature_controls",
        summary: `Updated live platform feature toggles (maintenance=${Boolean(toggles.maintenanceMode)})`,
        createdAt: serverTimestamp(),
      });
      onNotify(isUr ? "فیچر کنٹرولز لائیو محفوظ ہو گئے۔" : "Live feature controls updated across Android & Web!");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save feature controls.", true);
    } finally {
      setSavingToggles(false);
    }
  };

  const applyTemplate = (preset: "wuzu" | "jummah" | "admin_sop") => {
    if (preset === "wuzu") {
      setEditing(null);
      setSlugId("wuzu_sunnah_guide");
      setTitleEn("Step-by-Step Wuzu Guide");
      setTitleUr("مکمل سنتِ وضو گائیڈ");
      setSubtitleEn("Verify each step of ablution daily");
      setSubtitleUr("وضو کے مسنون مراحل مرحلہ وار دیکھیں");
      setContentEn("Perform Wuzu calmly in sequence without wasting water.");
      setContentUr("اطمینان اور ترتیب کے ساتھ وضو کریں اور پانی ضائع نہ کریں۔");
      setPageType("checklist");
      setIcon("checklist");
      setTarget("all");
      setShowInQuickServices(true);
      setRequiresAdminControl(false);
      setItems([
        { titleEn: "Niyyah & Bismillah", titleUr: "نیت اور بسم اللہ", bodyEn: "Make intention for purification and recite Bismillah." },
        { titleEn: "Wash Hands Three Times", titleUr: "دونوں ہاتھ تین بار دھونا", bodyEn: "Wash both hands up to the wrists including between fingers." },
        { titleEn: "Rinse Mouth & Nose (3x)", titleUr: "کلی کرنا اور ناک میں پانی ڈالنا", bodyEn: "Rinse mouth thoroughly and clean nose gently three times." },
        { titleEn: "Wash Face, Arms & Masah", titleUr: "چہرہ، بازو دھونا اور مسح کرنا", bodyEn: "Wash face, wash arms up to elbows (3x), perform Masah of head & ears, then wash feet." },
      ]);
    } else if (preset === "jummah") {
      setEditing(null);
      setSlugId("jummah_sunnah_checklist");
      setTitleEn("Jummah Mubarak Checklist");
      setTitleUr("جمعہ مبارک سنت چیک لسٹ");
      setSubtitleEn("Weekly Sunnah checklist for every Muslim");
      setSubtitleUr("ہر جمعہ کے مسنون اعمال");
      setContentEn("Prepare early for Jummah prayer and increase Durood Shareef.");
      setContentUr("جمعہ کی تیاری جلدی کریں اور کثرت سے درود شریف پڑھیں۔");
      setPageType("checklist");
      setIcon("mosque");
      setTarget("users");
      setShowInQuickServices(true);
      setRequiresAdminControl(false);
      setItems([
        { titleEn: "Ghusl & Clean Clothes", titleUr: "غسل اور صاف لباس", bodyEn: "Take a bath, wear clean clothes, and apply Itr." },
        { titleEn: "Recite Surah Al-Kahf", titleUr: "سورۃ الکہف کی تلاوت", bodyEn: "Recite Surah Al-Kahf for spiritual light between two Fridays." },
        { titleEn: "Send Abundant Durood Shareef", titleUr: "کثرت سے درود پاک", bodyEn: "Recite Durood upon the Beloved Prophet ﷺ throughout the day." },
      ]);
    } else {
      setEditing(null);
      setSlugId("area_admin_guidelines");
      setTitleEn("Area Admin Guidelines & SOP");
      setTitleUr("ایریا ایڈمن ہدایات اور ضابطہ کار");
      setSubtitleEn("Official responsibilities assigned by Super Admin");
      setSubtitleUr("سپر ایڈمن کی جانب سے مقرر کردہ رہنما اصول");
      setContentEn("Verify masjid locations, jamat timings, and Ramadan schedules carefully before publishing.");
      setContentUr("کسی بھی مسجد یا نماز کے وقت کی منظوری سے پہلے مقام اور اوقات کی مکمل تصدیق کریں۔");
      setPageType("feature_cards");
      setIcon("book");
      setTarget("area_admins");
      setShowInQuickServices(false);
      setRequiresAdminControl(true);
      setItems([
        { titleEn: "Verify Masjid Coordinates", titleUr: "مسجد کے کوآرڈینیٹس کی تصدیق", bodyEn: "Confirm pin matches the exact neighborhood street." },
        { titleEn: "Zero Unauthorized Edits", titleUr: "غلط معلومات سے بچاؤ", bodyEn: "Always verify timings with the masjid Imam or Muazzin." },
      ]);
    }
    onNotify("Template loaded — customize and save below.");
  };

  const handleUploadBanner = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadImage(file, 1280, 200000);
      setImageUrl(url);
      onNotify("Page image ready.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Image upload failed.", true);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveCustomPage = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const rawId = (editing?.id || slugId || titleEn)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 64);

    if (!rawId || titleEn.trim().length < 2 || contentEn.trim().length < 1) {
      onNotify("Page ID, English title (min 2 chars), and content are required.", true);
      return;
    }
    if (actionUrl.trim() && !actionUrl.trim().startsWith("https://")) {
      onNotify("Action URL must start with https://", true);
      return;
    }

    const cleanItems = items
      .filter((it) => it.titleEn.trim().length > 0)
      .slice(0, 40)
      .map((it) => ({
        titleEn: it.titleEn.trim().slice(0, 120),
        titleUr: (it.titleUr || "").trim().slice(0, 120),
        bodyEn: (it.bodyEn || "").trim().slice(0, 600),
        bodyUr: (it.bodyUr || "").trim().slice(0, 600),
        ...(it.linkUrl && it.linkUrl.trim().startsWith("https://") ? { linkUrl: it.linkUrl.trim().slice(0, 400) } : {}),
      }));

    setBusy(true);
    try {
      const payload = {
        titleEn: titleEn.trim().slice(0, 100),
        titleUr: titleUr.trim().slice(0, 100) || null,
        subtitleEn: subtitleEn.trim().slice(0, 180) || null,
        subtitleUr: subtitleUr.trim().slice(0, 180) || null,
        contentEn: contentEn.trim().slice(0, 5000),
        contentUr: contentUr.trim().slice(0, 5000) || null,
        pageType,
        icon,
        target,
        showInQuickServices,
        requiresAdminControl,
        imageUrl: imageUrl.trim() || null,
        actionUrl: actionUrl.trim() || null,
        actionLabelEn: actionLabelEn.trim().slice(0, 60) || null,
        actionLabelUr: actionLabelUr.trim().slice(0, 60) || null,
        items: cleanItems,
        order: Math.max(0, Math.min(999, Number(order) || 0)),
        active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };

      if (editing) {
        await updateDoc(doc(db, "custom_pages", editing.id), payload);
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "UPDATE_CUSTOM_PAGE",
          targetCollection: "custom_pages",
          targetId: editing.id,
          summary: `Updated custom page/feature: ${payload.titleEn}`,
          createdAt: serverTimestamp(),
        });
        onNotify(`Updated feature/page "${payload.titleEn}".`);
      } else {
        await setDoc(doc(db, "custom_pages", rawId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "CREATE_CUSTOM_PAGE",
          targetCollection: "custom_pages",
          targetId: rawId,
          summary: `Created custom page/feature: ${payload.titleEn} (target=${target})`,
          createdAt: serverTimestamp(),
        });
        onNotify(`Created custom feature/page "${payload.titleEn}".`);
      }
      resetPageForm();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save custom page.", true);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (page: CustomPageRecord) => {
    setEditing(page);
    setSlugId(page.id);
    setTitleEn(page.titleEn || "");
    setTitleUr(page.titleUr || "");
    setSubtitleEn(page.subtitleEn || "");
    setSubtitleUr(page.subtitleUr || "");
    setContentEn(page.contentEn || "");
    setContentUr(page.contentUr || "");
    setPageType(page.pageType || "info_page");
    setIcon(page.icon || "sparkles");
    setTarget(page.target || "all");
    setShowInQuickServices(page.showInQuickServices !== false);
    setRequiresAdminControl(page.requiresAdminControl === true);
    setImageUrl(page.imageUrl || "");
    setActionUrl(page.actionUrl || "");
    setActionLabelEn(page.actionLabelEn || "");
    setActionLabelUr(page.actionLabelUr || "");
    setItems(Array.isArray(page.items) ? page.items : []);
    setOrder(page.order ?? 1);
    setActive(page.active !== false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleActive = async (page: CustomPageRecord) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "custom_pages", page.id), {
        active: !page.active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      onNotify(`Page "${page.titleEn}" ${!page.active ? "activated" : "paused"}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Status toggle failed.", true);
    }
  };

  const handleDeletePage = async (page: CustomPageRecord) => {
    if (!db || !window.confirm(`Delete custom feature/page "${page.titleEn}" permanently?`)) return;
    try {
      await deleteDoc(doc(db, "custom_pages", page.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_CUSTOM_PAGE",
        targetCollection: "custom_pages",
        targetId: page.id,
        summary: `Deleted custom page/feature: ${page.titleEn}`,
        createdAt: serverTimestamp(),
      });
      onNotify(`Deleted "${page.titleEn}".`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Delete failed.", true);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{isUr ? "فیچرز اور کسٹم پیجز اسٹوڈیو" : "Dynamic Features & Custom Pages Studio"}</h2>
          <p>
            {isUr
              ? "یوزر ایپ اور ایریا ایڈمن پینل کے لیے نئے صفحات/فیچرز بنائیں یا موجودہ فیچرز کو لائیو آن/آف کریں۔"
              : "Toggle core user modules ON/OFF live and build new custom pages, checklists, guides, or Area Admin control modules."}
          </p>
        </div>
      </div>

      {/* 1. Live User Feature Controls */}
      <div className="card">
        <h3>
          <Power size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {isUr ? "لائیو ایپ اور ویب فیچر سوئچز" : "Live Feature Controls (Android App & Public Web)"}
        </h3>
        <form onSubmit={handleSaveToggles}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 10 }}>
            {FEATURE_TOGGLES.map((item) => {
              const checked = Boolean(toggles[item.key]);
              return (
                <label
                  key={item.key}
                  className="check-label"
                  style={{
                    padding: "10px 12px",
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    background:
                      item.key === "maintenanceMode"
                        ? checked
                          ? "#fef2f2"
                          : "#fff"
                        : checked
                        ? "var(--emerald-50)"
                        : "#f8fafc",
                    alignItems: "flex-start",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setToggles((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                    style={{ marginTop: 3 }}
                  />
                  <span>
                    <strong style={{ display: "block", fontSize: "0.86rem" }}>
                      {isUr ? item.labelUr : item.labelEn}
                    </strong>
                    <span style={{ color: "var(--muted)", fontSize: "0.76rem" }}>{item.hintEn}</span>
                  </span>
                </label>
              );
            })}
          </div>

          {toggles.maintenanceMode && (
            <div className="form-grid" style={{ marginTop: 14 }}>
              <div className="field">
                <label>Maintenance Banner Message (English)</label>
                <input
                  value={toggles.maintenanceMessageEn}
                  onChange={(e) => setToggles((prev) => ({ ...prev, maintenanceMessageEn: e.target.value }))}
                  placeholder="Scheduled maintenance in progress — timings remain viewable."
                  maxLength={300}
                />
              </div>
              <div className="field">
                <label>Maintenance Banner Message (Urdu)</label>
                <input
                  dir="rtl"
                  value={toggles.maintenanceMessageUr}
                  onChange={(e) => setToggles((prev) => ({ ...prev, maintenanceMessageUr: e.target.value }))}
                  placeholder="سسٹم اپ ڈیٹ جاری ہے — نماز کے اوقات معمول کے مطابق دستیاب ہیں۔"
                  maxLength={300}
                />
              </div>
            </div>
          )}

          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={savingToggles}>
              <CheckCircle2 size={16} />
              {savingToggles ? "Saving..." : isUr ? "فیچر کنٹرولز محفوظ کریں" : "Save Live Feature Controls"}
            </button>
          </div>
        </form>
      </div>

      {/* 2. Custom Page & Feature Builder */}
      <div className="card">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>
            <Sparkles size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
            {editing
              ? `Edit Custom Page / Feature — ${editing.titleEn}`
              : isUr
              ? "نیا فیچر یا کسٹم پیج بنائیں"
              : "Create New Feature / Custom Page"}
          </h3>
          {!editing && (
            <div className="actions-row">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => applyTemplate("wuzu")}>
                Template: Wuzu Guide
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => applyTemplate("jummah")}>
                Template: Jummah Checklist
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => applyTemplate("admin_sop")}>
                Template: Area Admin SOP
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSaveCustomPage}>
          <div className="form-grid">
            <div className="field">
              <label>Page / Feature ID (slug)</label>
              <input
                value={slugId}
                onChange={(e) => setSlugId(e.target.value)}
                placeholder="e.g. wuzu_guide or eid_tips"
                disabled={Boolean(editing)}
              />
            </div>
            <div className="field">
              <label>Page Type</label>
              <select value={pageType} onChange={(e) => setPageType(e.target.value as CustomPageType)}>
                <option value="info_page">Information / Article Page</option>
                <option value="feature_cards">Feature Cards Grid</option>
                <option value="checklist">Interactive Checklist / Steps</option>
                <option value="external_link">External Resource / Portal</option>
              </select>
            </div>
            <div className="field">
              <label>Audience Target</label>
              <select value={target} onChange={(e) => setTarget(e.target.value as CustomPageTarget)}>
                <option value="all">All Platforms (Users + Web + Android + Area Admins)</option>
                <option value="users">Users Only (Android + Web App)</option>
                <option value="web">Public Web App Only</option>
                <option value="android">Android App Only</option>
                <option value="area_admins">Area Admin Panel Only</option>
              </select>
            </div>
            <div className="field">
              <label>Icon Style</label>
              <select value={icon} onChange={(e) => setIcon(e.target.value)}>
                {ICON_OPTIONS.map((ic) => (
                  <option key={ic.value} value={ic.value}>
                    {ic.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Title (English)</label>
              <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} maxLength={100} required />
            </div>
            <div className="field">
              <label>Title (Urdu)</label>
              <input dir="rtl" value={titleUr} onChange={(e) => setTitleUr(e.target.value)} maxLength={100} />
            </div>
            <div className="field">
              <label>Subtitle (English)</label>
              <input value={subtitleEn} onChange={(e) => setSubtitleEn(e.target.value)} maxLength={180} />
            </div>
            <div className="field">
              <label>Subtitle (Urdu)</label>
              <input dir="rtl" value={subtitleUr} onChange={(e) => setSubtitleUr(e.target.value)} maxLength={180} />
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Main Content (English)</label>
              <textarea rows={3} value={contentEn} onChange={(e) => setContentEn(e.target.value)} maxLength={5000} required />
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Main Content (Urdu)</label>
              <textarea dir="rtl" rows={3} value={contentUr} onChange={(e) => setContentUr(e.target.value)} maxLength={5000} />
            </div>
            <div className="field">
              <label>Action Button Link (https:// optional)</label>
              <input value={actionUrl} onChange={(e) => setActionUrl(e.target.value)} placeholder="https://..." maxLength={500} />
            </div>
            <div className="field">
              <label>Action Button Label (English / Urdu)</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <input value={actionLabelEn} onChange={(e) => setActionLabelEn(e.target.value)} placeholder="Open Resource" maxLength={60} />
                <input dir="rtl" value={actionLabelUr} onChange={(e) => setActionLabelUr(e.target.value)} placeholder="کھولیں" maxLength={60} />
              </div>
            </div>
            <div className="field">
              <label>Hero Image URL or Upload</label>
              <div className="actions-row">
                <input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... or upload below"
                  style={{ flex: 1 }}
                />
                <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                  <Upload size={14} /> {uploadingImg ? "Uploading..." : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => handleUploadBanner(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
            <div className="field">
              <label>Sort Order</label>
              <input type="number" min={0} max={999} value={order} onChange={(e) => setOrder(Number(e.target.value) || 0)} />
            </div>
          </div>

          <div className="actions-row" style={{ marginTop: 12, flexWrap: "wrap" }}>
            <label className="check-label">
              <input
                type="checkbox"
                checked={showInQuickServices}
                onChange={(e) => setShowInQuickServices(e.target.checked)}
              />
              Show in User Home Quick Services / Navigation
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                checked={requiresAdminControl}
                onChange={(e) => setRequiresAdminControl(e.target.checked)}
              />
              Require explicit Custom Control grant for Area Admins (assign in Area Admins tab)
            </label>
            <label className="check-label">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
              Published &amp; Active
            </label>
          </div>

          {/* Dynamic Section Cards / Checklist Items Editor */}
          <div style={{ marginTop: 18, padding: 14, borderRadius: 12, border: "1px solid var(--border)", background: "#fafdfb" }}>
            <div className="page-header" style={{ marginBottom: 10 }}>
              <strong style={{ fontSize: "0.9rem" }}>
                <Layers size={15} style={{ verticalAlign: "middle", marginRight: 6 }} />
                Page Items / Cards / Checklist Steps ({items.length})
              </strong>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setItems((prev) => [...prev, { titleEn: "", titleUr: "", bodyEn: "", bodyUr: "", linkUrl: "" }])}
              >
                <PlusCircle size={14} /> Add Item
              </button>
            </div>
            {items.length === 0 ? (
              <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                Optional: Add cards or interactive checklist steps for this page.
              </div>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {items.map((it, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "#fff",
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr auto",
                      gap: 8,
                    }}
                  >
                    <input
                      value={it.titleEn}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, titleEn: e.target.value } : x)))
                      }
                      placeholder={`Item #${idx + 1} Title (EN)`}
                    />
                    <input
                      dir="rtl"
                      value={it.titleUr || ""}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, titleUr: e.target.value } : x)))
                      }
                      placeholder="عنوان (اردو)"
                    />
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 size={13} />
                    </button>
                    <input
                      value={it.bodyEn || ""}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, bodyEn: e.target.value } : x)))
                      }
                      placeholder="Details (English)"
                    />
                    <input
                      dir="rtl"
                      value={it.bodyUr || ""}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, bodyUr: e.target.value } : x)))
                      }
                      placeholder="تفصیل (اردو)"
                    />
                    <input
                      value={it.linkUrl || ""}
                      onChange={(e) =>
                        setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, linkUrl: e.target.value } : x)))
                      }
                      placeholder="https://... (optional)"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Sparkles size={16} />
              {busy ? "Saving..." : editing ? "Update Feature / Page" : "Publish Custom Feature / Page"}
            </button>
            {editing && (
              <button type="button" className="btn btn-outline" onClick={resetPageForm}>
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      {/* 3. Published Custom Pages List */}
      <div className="card">
        <h3>Published Custom Features &amp; Pages ({customPages.length})</h3>
        {customPages.length === 0 ? (
          <div className="empty-state">No custom pages created yet. Use the builder or starter templates above!</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title &amp; ID</th>
                  <th>Type &amp; Target</th>
                  <th>Items</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customPages.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.titleEn}</strong>
                      {p.titleUr && <div dir="rtl" style={{ color: "var(--muted)", fontSize: "0.82rem" }}>{p.titleUr}</div>}
                      <code style={{ fontSize: "0.75rem" }}>{p.id}</code>
                    </td>
                    <td>
                      <span className="pill pill-neutral">{p.pageType}</span>{" "}
                      <span className="pill pill-ok">{p.target}</span>
                      {p.requiresAdminControl && (
                        <div style={{ fontSize: "0.74rem", color: "#92400e", marginTop: 4 }}>
                          Requires Area Admin Control grant
                        </div>
                      )}
                      {p.actionUrl && p.actionUrl.trim().startsWith("https://") && (
                        <div style={{ fontSize: "0.75rem", marginTop: 4 }}>
                          <ExternalLink size={11} style={{ marginRight: 4 }} />
                          <a href={p.actionUrl.trim()} target="_blank" rel="noopener noreferrer">Link</a>
                        </div>
                      )}
                    </td>
                    <td>{Array.isArray(p.items) ? p.items.length : 0}</td>
                    <td>
                      <span className={p.active ? "pill pill-ok" : "pill pill-danger"}>
                        {p.active ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td>
                      <div className="actions-row">
                        <button className="btn btn-outline btn-sm" onClick={() => startEdit(p)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        <button className="btn btn-outline btn-sm" onClick={() => toggleActive(p)}>
                          {p.active ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                          {p.active ? "Pause" : "Activate"}
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeletePage(p)}>
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
