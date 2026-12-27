import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import {
  BookOpen,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Heart,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { db } from "../firebase";
import type {
  IslamicLibraryCategory,
  IslamicLibraryFileType,
  IslamicLibraryItem,
  IslamicLibraryLanguage,
  Language,
} from "../types";
import { extractDriveFileId, isValidHttpsUrl, toDriveDownloadUrl, toDrivePreviewUrl } from "../utils/driveUrl";

interface IslamicLibraryManagerProps {
  mode: "quran" | "duas";
  items: IslamicLibraryItem[];
  actorUid: string;
  actorEmail: string;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}

const CATEGORY_LABELS: Record<IslamicLibraryCategory, { en: string; ur: string }> = {
  quran_arabic: { en: "Quran Arabic (PDF / Mushaf)", ur: "قرآن عربی (مصحف)" },
  quran_translation: { en: "Quran with Translation", ur: "قرآن ترجمہ کے ساتھ" },
  masnoon_duain: { en: "Masnoon Duain", ur: "مسنون دعائیں" },
};

const FILE_TYPE_LABELS: Record<IslamicLibraryFileType, string> = {
  pdf: "PDF Document",
  audio: "Audio / Tilawat",
  doc: "Google Doc / Text",
  link: "Web / Drive Link",
};

const LANGUAGE_LABELS: Record<IslamicLibraryLanguage, string> = {
  ar: "Arabic (عربی)",
  ur: "Urdu (اردو)",
  en: "English",
  ar_ur: "Arabic + Urdu (عربی و اردو)",
  ar_en: "Arabic + English",
};

export function IslamicLibraryManager({
  mode,
  items,
  actorUid,
  actorEmail,
  lang,
  onNotify,
}: IslamicLibraryManagerProps) {
  const ur = lang === "ur";
  const formRef = useRef<HTMLDivElement | null>(null);

  const defaultCategory: IslamicLibraryCategory = mode === "duas" ? "masnoon_duain" : "quran_arabic";

  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<IslamicLibraryCategory>(defaultCategory);
  const [titleEn, setTitleEn] = useState("");
  const [titleUr, setTitleUr] = useState("");
  const [description, setDescription] = useState("");
  const [arabicText, setArabicText] = useState("");
  const [translationText, setTranslationText] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [fileType, setFileType] = useState<IslamicLibraryFileType>("pdf");
  const [language, setLanguage] = useState<IslamicLibraryLanguage>(mode === "duas" ? "ar_ur" : "ar");
  const [order, setOrder] = useState<number>(items.length + 1);
  const [active, setActive] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | "quran_arabic" | "quran_translation">("all");

  useEffect(() => {
    if (!editingId) {
      setCategory(mode === "duas" ? "masnoon_duain" : "quran_arabic");
      setLanguage(mode === "duas" ? "ar_ur" : "ar");
      setOrder(items.length + 1);
    }
  }, [mode, editingId, items.length]);

  const sortedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .filter((item) => {
        if (mode === "quran" && catFilter !== "all" && item.category !== catFilter) return false;
        if (!q) return true;
        return (
          item.titleEn.toLowerCase().includes(q) ||
          (item.titleUr || "").toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q) ||
          (item.translationText || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
  }, [items, mode, catFilter, search]);

  const detectedDriveId = useMemo(() => extractDriveFileId(driveUrl), [driveUrl]);

  const resetForm = (nextOrder?: number) => {
    setEditingId(null);
    setCategory(mode === "duas" ? "masnoon_duain" : "quran_arabic");
    setTitleEn("");
    setTitleUr("");
    setDescription("");
    setArabicText("");
    setTranslationText("");
    setDriveUrl("");
    setFileType("pdf");
    setLanguage(mode === "duas" ? "ar_ur" : "ar");
    setOrder(nextOrder ?? items.length + 1);
    setActive(true);
  };

  const handleEdit = (item: IslamicLibraryItem) => {
    setEditingId(item.id);
    setCategory(item.category);
    setTitleEn(item.titleEn || "");
    setTitleUr(item.titleUr || "");
    setDescription(item.description || "");
    setArabicText(item.arabicText || "");
    setTranslationText(item.translationText || "");
    setDriveUrl(item.driveUrl || "");
    setFileType(item.fileType || "pdf");
    setLanguage(item.language || (mode === "duas" ? "ar_ur" : "ar"));
    setOrder(typeof item.order === "number" ? item.order : 1);
    setActive(Boolean(item.active));
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;

    const cleanTitleEn = titleEn.trim();
    const cleanUrl = driveUrl.trim();
    if (cleanTitleEn.length < 2) {
      onNotify(ur ? "انگریزی عنوان کم از کم 2 حروف کا ہونا ضروری ہے۔" : "English title must be at least 2 characters.", true);
      return;
    }
    if (!isValidHttpsUrl(cleanUrl)) {
      onNotify(
        ur ? "براہِ کرم درست HTTPS گوگل ڈرائیو لنک درج کریں (https://...)۔" : "Please enter a valid https:// Google Drive link.",
        true
      );
      return;
    }

    const safeOrder = Math.max(0, Math.min(1000, Math.round(Number(order) || 0)));
    const targetCategory: IslamicLibraryCategory = mode === "duas" ? "masnoon_duain" : category;

    setSaving(true);
    try {
      const payload = {
        category: targetCategory,
        titleEn: cleanTitleEn.slice(0, 120),
        titleUr: titleUr.trim().slice(0, 120) || null,
        description: description.trim().slice(0, 600) || null,
        arabicText: arabicText.trim().slice(0, 2500) || null,
        translationText: translationText.trim().slice(0, 2500) || null,
        driveUrl: cleanUrl.slice(0, 500),
        fileType,
        language,
        order: safeOrder,
        active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, "islamic_library", editingId), payload);
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "UPDATE_ISLAMIC_LIBRARY",
          targetCollection: "islamic_library",
          targetId: editingId,
          summary: `Updated ${targetCategory}: ${payload.titleEn}`,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotify(ur ? "لائیو لائبریری کامیابی سے اپ ڈیٹ ہو گئی!" : "Library item updated live for Web & Android App!");
        resetForm(items.length + 1);
      } else {
        const ref = await addDoc(collection(db, "islamic_library"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "CREATE_ISLAMIC_LIBRARY",
          targetCollection: "islamic_library",
          targetId: ref.id,
          summary: `Added ${targetCategory}: ${payload.titleEn}`,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotify(ur ? "گوگل ڈرائیو فائل لائیو شائع کر دی گئی!" : "Google Drive item published live to Web & Android App!");
        resetForm(items.length + 2);
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save Google Drive item.", true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: IslamicLibraryItem) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "islamic_library", item.id), {
        active: !item.active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      onNotify(!item.active ? "Item enabled live." : "Item hidden from public users.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to toggle status.", true);
    }
  };

  const handleDelete = async (item: IslamicLibraryItem) => {
    if (!db) return;
    if (!window.confirm(`Delete "${item.titleEn}"?`)) return;
    try {
      await deleteDoc(doc(db, "islamic_library", item.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_ISLAMIC_LIBRARY",
        targetCollection: "islamic_library",
        targetId: item.id,
        summary: `Deleted ${item.category}: ${item.titleEn}`,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      if (editingId === item.id) resetForm();
      onNotify(ur ? "آئٹم حذف کر دیا گیا۔" : "Deleted from Islamic library.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete item.", true);
    }
  };

  return (
    <>
      {mode === "duas" && (
        <div className="page-header">
          <div>
            <h2>{ur ? "مسنون دعائیں (گوگل ڈرائیو لائبریری)" : "Masnoon Duain (Google Drive Library)"}</h2>
            <p>
              {ur
                ? "گوگل ڈرائیو سے مسنون دعاؤں کی PDF/آڈیو فائلز اور عربی/ترجمہ متن ویب پینل اور اینڈرائیڈ ایپ پر لائیو اپ لوڈ، ایڈٹ اور ڈیلیٹ کریں۔"
                : "Upload, edit, reorder, and delete Masnoon Duain via Google Drive links (with optional Arabic text & translation) live on Public Web & Android App."}
            </p>
          </div>
        </div>
      )}

      <div className="alert alert-ok" style={{ display: "grid", gap: 6, marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
          <UploadCloud size={18} />
          {ur
            ? "گوگل ڈرائیو سے PDF یا آڈیو لنک شامل کرنے کا آسان طریقہ:"
            : "How to share from Google Drive (3 Quick Steps):"}
        </div>
        <div style={{ fontSize: "0.86rem", lineHeight: 1.55 }}>
          {ur ? (
            <>
              1) Google Drive میں اپنی Quran (عربی/ترجمہ) یا مسنون دعاؤں کی PDF/Audio اپ لوڈ کریں۔ &nbsp;
              2) فائل پر <strong>Share → Anyone with the link (Viewer)</strong> سیٹ کریں اور <strong>Copy link</strong> دبائیں۔ &nbsp;
              3) وہ لنک نیچے پیسٹ کریں — ویب اور اینڈرائیڈ ایپ میں خودکار ریڈر اور ڈاؤنلوڈ بٹن بن جائے گا۔
            </>
          ) : (
            <>
              1) Upload your Quran Arabic, Quran Translation, or Masnoon Duain PDF/Audio to Google Drive. &nbsp;
              2) Click <strong>Share → Anyone with the link (Viewer)</strong> and <strong>Copy link</strong>. &nbsp;
              3) Paste the link below — both Web Panel &amp; Android App automatically convert it into an in-app Reader + Download button.
            </>
          )}
        </div>
      </div>

      <div ref={formRef} className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            {mode === "duas" ? <Heart size={18} /> : <BookOpen size={18} />}
            {editingId
              ? ur
                ? "موجودہ فائل ایڈٹ کریں"
                : "Edit Google Drive Entry"
              : mode === "duas"
                ? ur
                  ? "نئی مسنون دعا / کتاب شامل کریں"
                  : "Add Masnoon Duain from Google Drive"
                : ur
                  ? "نیا قرآن عربی یا ترجمہ (گوگل ڈرائیو) شامل کریں"
                  : "Add Quran Arabic or Translation from Google Drive"}
          </h3>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => resetForm()}>
              <X size={14} /> {ur ? "منسوخ" : "Cancel Edit"}
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            {mode === "quran" && (
              <div className="field">
                <label>{ur ? "قسم (Category)" : "Quran Category"}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IslamicLibraryCategory)}
                >
                  <option value="quran_arabic">Quran Arabic (عربی قرآن / مصحف)</option>
                  <option value="quran_translation">Quran with Translation (قرآن مع ترجمہ)</option>
                </select>
              </div>
            )}

            <div className="field">
              <label>{ur ? "فائل کی قسم" : "File Type"}</label>
              <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value as IslamicLibraryFileType)}
              >
                <option value="pdf">PDF Document</option>
                <option value="audio">Audio / Tilawat</option>
                <option value="doc">Google Doc / Text</option>
                <option value="link">Web / Drive Link</option>
              </select>
            </div>

            <div className="field">
              <label>{ur ? "زبان" : "Language"}</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as IslamicLibraryLanguage)}
              >
                <option value="ar">Arabic (عربی)</option>
                <option value="ar_ur">Arabic + Urdu (عربی + اردو)</option>
                <option value="ur">Urdu (اردو)</option>
                <option value="ar_en">Arabic + English</option>
                <option value="en">English</option>
              </select>
            </div>

            <div className="field">
              <label>{ur ? "ترتیب (Display Order)" : "Display Order"}</label>
              <input
                type="number"
                min={0}
                max={1000}
                value={order}
                onChange={(e) => setOrder(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label>{ur ? "عنوان (انگریزی) *" : "Title (English) *"}</label>
              <input
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder={
                  mode === "duas"
                    ? "e.g. Subah Sham ki Masnoon Duain"
                    : "e.g. Quran Kareem Kanz-ul-Iman Urdu Translation"
                }
                required
              />
            </div>

            <div className="field">
              <label>{ur ? "عنوان (اردو / اختیاری)" : "Title (Urdu – optional)"}</label>
              <input
                dir="rtl"
                value={titleUr}
                onChange={(e) => setTitleUr(e.target.value)}
                placeholder={mode === "duas" ? "مثلاً: صبح و شام کی مسنون دعائیں" : "مثلاً: قرآن مجید مع اردو ترجمہ"}
              />
            </div>

            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>{ur ? "گوگل ڈرائیو شیئر لنک (HTTPS) *" : "Google Drive Share Link (https://...) *"}</label>
              <input
                type="url"
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
                required
              />
              {driveUrl.trim() && (
                <div style={{ marginTop: 6, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10, fontSize: "0.82rem" }}>
                  {detectedDriveId ? (
                    <span className="pill pill-approved">Drive File ID detected: {detectedDriveId.slice(0, 14)}…</span>
                  ) : isValidHttpsUrl(driveUrl) ? (
                    <span className="pill pill-neutral">External HTTPS Link</span>
                  ) : (
                    <span className="pill pill-rejected">Must start with https://</span>
                  )}
                  {isValidHttpsUrl(driveUrl) && (
                    <>
                      <a href={toDrivePreviewUrl(driveUrl)} target="_blank" rel="noopener noreferrer" style={{ color: "var(--primary)", fontWeight: 600 }}>
                        Test Preview ↗
                      </a>
                      <a href={toDriveDownloadUrl(driveUrl)} target="_blank" rel="noopener noreferrer" style={{ color: "var(--gold)", fontWeight: 600 }}>
                        Test Download ↗
                      </a>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>{ur ? "تفصیل / نوٹ (اختیاری)" : "Description / Notes (optional)"}</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  mode === "duas"
                    ? "Short summary or kitab reference (e.g. Hisn-ul-Muslim, Morning & Evening Azkar)..."
                    : "e.g. 15-Line Tajweedi Mushaf / Para-wise Urdu translation by Imam Ahmad Raza Khan..."
                }
              />
            </div>

            {mode === "duas" && (
              <>
                <div className="field" style={{ gridColumn: "1 / -1" }}>
                  <label>{ur ? "عربی دعا کا متن (اختیاری — براہِ راست پڑھنے کے لیے)" : "Arabic Dua Text (optional — displays directly on card)"}</label>
                  <textarea
                    dir="rtl"
                    rows={3}
                    value={arabicText}
                    onChange={(e) => setArabicText(e.target.value)}
                    placeholder="بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ..."
                    style={{ fontSize: "1.1rem", lineHeight: 1.9 }}
                  />
                </div>
                <div className="field" style={{ gridColumn: "1 / -1" }}>
                  <label>{ur ? "اردو / انگریزی ترجمہ و حوالہ (اختیاری)" : "Urdu / English Translation & Reference (optional)"}</label>
                  <textarea
                    rows={2}
                    value={translationText}
                    onChange={(e) => setTranslationText(e.target.value)}
                    placeholder="Translation or Hadith reference..."
                  />
                </div>
              </>
            )}
          </div>

          <div className="checkbox-row" style={{ marginTop: 8 }}>
            <label className="check-label">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
              {ur ? "فوری طور پر ویب اور ایپ پر دکھائیں (Active)" : "Active & Visible on Public Web Panel & Android App"}
            </label>
          </div>

          <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {editingId ? <Save size={16} /> : <Plus size={16} />}
              {saving
                ? ur
                  ? "محفوظ ہو رہا ہے..."
                  : "Saving..."
                : editingId
                  ? ur
                    ? "تبدیلیاں محفوظ کریں"
                    : "Update Entry"
                  : ur
                    ? "گوگل ڈرائیو لنک شائع کریں"
                    : "Publish Drive Item"}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>
            <FileText size={17} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
            {mode === "duas"
              ? `${ur ? "اپ لوڈ کی گئی مسنون دعائیں" : "Published Masnoon Duain"} (${sortedItems.length})`
              : `${ur ? "اپ لوڈ کردہ قرآن (عربی و ترجمہ) فائلیں" : "Published Quran Arabic & Translation Drive Files"} (${sortedItems.length})`}
          </h3>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {mode === "quran" && (
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as "all" | "quran_arabic" | "quran_translation")}
                style={{ minWidth: 180 }}
              >
                <option value="all">All Categories</option>
                <option value="quran_arabic">Quran Arabic Only</option>
                <option value="quran_translation">Quran Translation</option>
              </select>
            )}
            <div style={{ position: "relative" }}>
              <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={ur ? "تلاش کریں..." : "Search title..."}
                style={{ paddingLeft: 30, minWidth: 200 }}
              />
            </div>
          </div>
        </div>

        {sortedItems.length === 0 ? (
          <div className="empty-state">
            {mode === "duas"
              ? ur
                ? "ابھی تک کوئی مسنون دعا شامل نہیں کی گئی۔ اوپر فارم سے گوگل ڈرائیو لنک شامل کریں۔"
                : "No Masnoon Duain added yet. Use the form above to publish from Google Drive."
              : ur
                ? "ابھی تک قرآن عربی یا ترجمہ کی کوئی گوگل ڈرائیو فائل شامل نہیں کی گئی۔"
                : "No Quran Arabic or Translation Google Drive files added yet. Use the form above to publish."}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Title</th>
                  <th>Category &amp; Type</th>
                  <th>Google Drive</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((item) => (
                  <tr key={item.id}>
                    <td><strong>#{item.order}</strong></td>
                    <td>
                      <strong>{item.titleEn}</strong>
                      {item.titleUr ? <div dir="rtl" style={{ color: "var(--primary)", fontSize: "0.9rem" }}>{item.titleUr}</div> : null}
                      {item.description ? <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: 2 }}>{item.description}</div> : null}
                      {item.arabicText ? (
                        <div dir="rtl" style={{ fontSize: "0.88rem", color: "var(--text)", marginTop: 4, background: "rgba(0,0,0,0.03)", padding: "4px 8px", borderRadius: 6 }}>
                          {item.arabicText.slice(0, 90)}{item.arabicText.length > 90 ? "…" : ""}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <span className="pill pill-neutral" style={{ display: "inline-block", marginBottom: 4 }}>
                        {ur ? CATEGORY_LABELS[item.category].ur : CATEGORY_LABELS[item.category].en}
                      </span>
                      <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                        {FILE_TYPE_LABELS[item.fileType] || item.fileType}
                        {item.language ? ` • ${LANGUAGE_LABELS[item.language] || item.language}` : ""}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <a
                          href={toDrivePreviewUrl(item.driveUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-sm"
                        >
                          <ExternalLink size={13} /> Open
                        </a>
                        <a
                          href={toDriveDownloadUrl(item.driveUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-sm"
                        >
                          <Download size={13} /> Download
                        </a>
                      </div>
                    </td>
                    <td>
                      <span className={`pill ${item.active ? "pill-approved" : "pill-neutral"}`}>
                        {item.active ? (ur ? "لائیو" : "Active") : ur ? "خفیہ" : "Hidden"}
                      </span>
                    </td>
                    <td>
                      <div className="actions-row">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEdit(item)} title="Edit">
                          <Pencil size={13} /> {ur ? "ایڈٹ" : "Edit"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleToggleActive(item)}
                          title={item.active ? "Hide" : "Show"}
                        >
                          {item.active ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(item)} title="Delete">
                          <Trash2 size={13} />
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
