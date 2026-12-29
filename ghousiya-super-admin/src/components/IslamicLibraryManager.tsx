import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Heart,
  Image as ImageIcon,
  Library,
  Music,
  Pencil,
  Plus,
  Save,
  Search,
  Share2,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { db } from "../firebase";
import type {
  BrandingSettings,
  IslamicLibraryCategory,
  IslamicLibraryFileType,
  IslamicLibraryItem,
  IslamicLibraryLanguage,
  Language,
} from "../types";
import {
  extractDriveFileId,
  isAudioUrl,
  isImageUrl,
  isPdfUrl,
  isValidHttpsUrl,
  toDriveDownloadUrl,
  toDrivePreviewUrl,
  toGoogleDocsEmbedUrl,
} from "../utils/driveUrl";
import { uploadLibraryFile } from "../utils/libraryUpload";

interface IslamicLibraryManagerProps {
  mode: "quran" | "duas" | "library";
  items: IslamicLibraryItem[];
  branding?: BrandingSettings;
  actorUid: string;
  actorEmail: string;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}

const CATEGORY_LABELS: Record<IslamicLibraryCategory, { en: string; ur: string }> = {
  quran_arabic: { en: "Quran Arabic (PDF / Mushaf)", ur: "قرآن عربی (مصحف)" },
  quran_translation: { en: "Quran with Translation", ur: "قرآن ترجمہ کے ساتھ" },
  masnoon_duain: { en: "Masnoon Duain", ur: "مسنون دعائیں" },
  islamic_books: { en: "Islamic Books", ur: "اسلامی کتب" },
  islamic_images: { en: "Islamic Pictures / Posters", ur: "اسلامی تصاویر و پوسٹرز" },
};

const FILE_TYPE_LABELS: Record<IslamicLibraryFileType, string> = {
  pdf: "PDF Document",
  image: "Picture / Image",
  audio: "Audio / Tilawat",
  doc: "Document / Text",
  link: "Web / Drive Link",
};

const LANGUAGE_LABELS: Record<IslamicLibraryLanguage, string> = {
  ar: "Arabic (عربی)",
  ur: "Urdu (اردو)",
  en: "English",
  ar_ur: "Arabic + Urdu (عربی و اردو)",
  ar_en: "Arabic + English",
};

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function IslamicLibraryManager({
  mode,
  items,
  branding,
  actorUid,
  actorEmail,
  lang,
  onNotify,
}: IslamicLibraryManagerProps) {
  const ur = lang === "ur";
  const formRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultCategory: IslamicLibraryCategory =
    mode === "duas" ? "masnoon_duain" : mode === "library" ? "islamic_books" : "quran_arabic";

  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<IslamicLibraryCategory>(defaultCategory);
  const [titleEn, setTitleEn] = useState("");
  const [titleUr, setTitleUr] = useState("");
  const [description, setDescription] = useState("");
  const [arabicText, setArabicText] = useState("");
  const [translationText, setTranslationText] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [fileType, setFileType] = useState<IslamicLibraryFileType>("pdf");
  const [language, setLanguage] = useState<IslamicLibraryLanguage>(
    mode === "duas" || mode === "library" ? "ar_ur" : "ar"
  );
  const [fileName, setFileName] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [logoStamped, setLogoStamped] = useState<boolean>(false);
  const [storageProvider, setStorageProvider] = useState<"cloudinary" | "drive" | "external" | null>(null);
  const [stampLogoOnUpload, setStampLogoOnUpload] = useState<boolean>(true);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadStatus, setUploadStatus] = useState<string>("");

  const [order, setOrder] = useState<number>(items.length + 1);
  const [active, setActive] = useState<boolean>(true);
  const [isDefault, setIsDefault] = useState<boolean>(mode === "quran" && !items.some((i) => i.isDefault));
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");
  const [previewItem, setPreviewItem] = useState<IslamicLibraryItem | null>(null);
  const [useDocsFallback, setUseDocsFallback] = useState<boolean>(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState<boolean>(false);
  const [pdfAutoFallback, setPdfAutoFallback] = useState<boolean>(false);

  const brandLogo = useMemo(() => {
    const candidates = [branding?.logoUrl, branding?.webAppIconUrl, branding?.mobileIconUrl, branding?.faviconUrl];
    return (
      candidates
        .map((c) => c?.trim())
        .find((c): c is string => Boolean(c && (c.startsWith("https://") || c.startsWith("data:image/")))) || null
    );
  }, [branding?.logoUrl, branding?.webAppIconUrl, branding?.mobileIconUrl, branding?.faviconUrl]);

  const brandName = (branding?.appName || "Ghousiya Islamic").trim();

  useEffect(() => {
    if (!editingId) {
      setCategory(defaultCategory);
      setLanguage(mode === "duas" || mode === "library" ? "ar_ur" : "ar");
      setOrder(items.length + 1);
    }
  }, [mode, defaultCategory, editingId, items.length]);

  const currentDefaultQuran = useMemo(
    () => (mode === "quran" ? items.find((i) => i.isDefault && i.active) || items.find((i) => i.isDefault) || null : null),
    [mode, items]
  );

  const sortedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .filter((item) => {
        if (catFilter !== "all" && item.category !== catFilter) return false;
        if (!q) return true;
        return (
          item.titleEn.toLowerCase().includes(q) ||
          (item.titleUr || "").toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q) ||
          (item.translationText || "").toLowerCase().includes(q) ||
          (item.fileName || "").toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) ||
          (a.order ?? 0) - (b.order ?? 0) ||
          (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
      );
  }, [items, catFilter, search]);

  const detectedDriveId = useMemo(() => extractDriveFileId(driveUrl), [driveUrl]);

  const resetForm = (nextOrder?: number) => {
    setEditingId(null);
    setCategory(defaultCategory);
    setTitleEn("");
    setTitleUr("");
    setDescription("");
    setArabicText("");
    setTranslationText("");
    setDriveUrl("");
    setFileType("pdf");
    setLanguage(mode === "duas" || mode === "library" ? "ar_ur" : "ar");
    setFileName(null);
    setMimeType(null);
    setFileSize(null);
    setLogoStamped(false);
    setStorageProvider(null);
    setUploadStatus("");
    setOrder(nextOrder ?? items.length + 1);
    setActive(true);
    setIsDefault(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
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
    setLanguage(item.language || (mode === "duas" || mode === "library" ? "ar_ur" : "ar"));
    setFileName(item.fileName || null);
    setMimeType(item.mimeType || null);
    setFileSize(item.fileSize ?? null);
    setLogoStamped(Boolean(item.logoStamped));
    setStorageProvider(item.storageProvider || null);
    setOrder(typeof item.order === "number" ? item.order : 1);
    setActive(Boolean(item.active));
    setIsDefault(Boolean(item.isDefault));
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadStatus(ur ? "فائل تیار کی جا رہی ہے..." : "Preparing file...");
    try {
      const result = await uploadLibraryFile(file, branding, {
        stampLogo: stampLogoOnUpload,
        onProgress: (msg) => setUploadStatus(msg),
      });
      setDriveUrl(result.url);
      setFileType(result.fileType);
      setFileName(result.fileName);
      setMimeType(result.mimeType);
      setFileSize(result.fileSize);
      setLogoStamped(result.logoStamped);
      setStorageProvider(result.storageProvider);
      if (mode === "library" && result.fileType === "image") {
        setCategory("islamic_images");
      } else if (mode === "library" && result.fileType === "pdf") {
        setCategory("islamic_books");
      }
      if (!titleEn.trim()) {
        const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
        setTitleEn(cleanTitle.slice(0, 100));
      }
      setUploadStatus("");
      onNotify(
        result.logoStamped
          ? ur
            ? "فائل لوگو کے ساتھ کامیابی سے اپ لوڈ ہو گئی!"
            : "File uploaded with app logo stamped automatically!"
          : ur
            ? "فائل کامیابی سے اپ لوڈ ہو گئی!"
            : "File uploaded successfully!"
      );
    } catch (err: unknown) {
      setUploadStatus("");
      onNotify(err instanceof Error ? err.message : "File upload failed.", true);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleShare = async (item: IslamicLibraryItem) => {
    const url = item.driveUrl;
    const title = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
    if (!isValidHttpsUrl(url)) return;
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `${title} — ${brandName}`, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${title}\n${url}`);
      onNotify(ur ? "لنک کاپی کر لیا گیا ہے، اب شیئر کریں!" : "Share link copied to clipboard!");
    } catch {
      onNotify(ur ? "لنک شیئر نہیں ہو سکا۔" : "Unable to copy share link.", true);
    }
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
        ur ? "براہِ کرم فائل اپ لوڈ کریں یا درست HTTPS لنک درج کریں۔" : "Please upload a file or enter a valid https:// URL.",
        true
      );
      return;
    }

    const safeOrder = Math.max(0, Math.min(1000, Math.round(Number(order) || 0)));
    const targetCategory: IslamicLibraryCategory = mode === "duas" ? "masnoon_duain" : category;
    const inferredProvider: "cloudinary" | "drive" | "external" =
      storageProvider ||
      (cleanUrl.includes("res.cloudinary.com")
        ? "cloudinary"
        : extractDriveFileId(cleanUrl)
          ? "drive"
          : "external");

    const shouldBeDefault = mode === "quran" && isDefault;
    const effectiveActive = shouldBeDefault ? true : active;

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
        fileName: fileName ? fileName.slice(0, 180) : null,
        mimeType: mimeType ? mimeType.slice(0, 100) : null,
        fileSize: typeof fileSize === "number" && fileSize >= 0 ? Math.round(fileSize) : null,
        logoStamped,
        storageProvider: inferredProvider,
        ...(mode === "quran" ? { isDefault: shouldBeDefault } : {}),
        order: safeOrder,
        active: effectiveActive,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };

      if (shouldBeDefault) {
        const prevDefaults = items.filter((other) => other.isDefault && other.id !== editingId);
        await Promise.all(
          prevDefaults.map((other) =>
            updateDoc(doc(db!, "islamic_library", other.id), {
              isDefault: false,
              updatedBy: actorUid,
              updatedAt: serverTimestamp(),
            })
          )
        );
      }

      if (editingId) {
        await updateDoc(doc(db, "islamic_library", editingId), payload);
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "UPDATE_ISLAMIC_LIBRARY",
          targetCollection: "islamic_library",
          targetId: editingId,
          summary: `Updated ${targetCategory}: ${payload.titleEn}${shouldBeDefault ? " (Default Quran)" : ""}`,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotify(
          shouldBeDefault
            ? ur
              ? "ڈیفالٹ قرآن کامیابی سے اپ ڈیٹ اور لائیو ہو گیا!"
              : "Default Quran updated live for Web & Android App!"
            : ur
              ? "لائیو لائبریری کامیابی سے اپ ڈیٹ ہو گئی!"
              : "Library item updated live for Web & Android App!"
        );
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
          summary: `Added ${targetCategory}: ${payload.titleEn}${shouldBeDefault ? " (Default Quran)" : ""}`,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotify(
          shouldBeDefault
            ? ur
              ? "ڈیفالٹ قرآن لائیو شائع کر دیا گیا!"
              : "Default Quran published live to Web & Android App!"
            : ur
              ? "فائل لائیو شائع کر دی گئی!"
              : "File published live to Web & Android App!"
        );
        resetForm(items.length + 2);
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save library item.", true);
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (item: IslamicLibraryItem) => {
    if (!db || mode !== "quran") return;
    try {
      const others = items.filter((other) => other.isDefault && other.id !== item.id);
      await Promise.all(
        others.map((other) =>
          updateDoc(doc(db!, "islamic_library", other.id), {
            isDefault: false,
            updatedBy: actorUid,
            updatedAt: serverTimestamp(),
          })
        )
      );
      await updateDoc(doc(db, "islamic_library", item.id), {
        isDefault: true,
        active: true,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "SET_DEFAULT_QURAN",
        targetCollection: "islamic_library",
        targetId: item.id,
        summary: `Set Default Quran: ${item.titleEn}`,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      onNotify(
        ur
          ? `"${item.titleUr || item.titleEn}" کو ڈیفالٹ قرآن سیٹ کر دیا گیا۔`
          : `"${item.titleEn}" is now the Default Quran for all users!`
      );
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to set Default Quran.", true);
    }
  };

  const handleToggleActive = async (item: IslamicLibraryItem) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "islamic_library", item.id), {
        active: !item.active,
        ...(item.active && item.isDefault ? { isDefault: false } : {}),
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

  const modalDirectUrl = previewItem ? toDrivePreviewUrl(previewItem.driveUrl) : "";
  const modalDocsUrl = previewItem ? toGoogleDocsEmbedUrl(previewItem.driveUrl) : "";
  const modalDownloadUrl = previewItem ? toDriveDownloadUrl(previewItem.driveUrl) : "";

  const isPreviewImage = previewItem ? isImageUrl(previewItem.driveUrl, previewItem.fileType) : false;
  const isPreviewAudio = previewItem ? isAudioUrl(previewItem.driveUrl, previewItem.fileType) : false;
  const isPreviewPdf = previewItem ? isPdfUrl(previewItem.driveUrl, previewItem.fileType) : false;
  const isPreviewDrive = previewItem ? Boolean(extractDriveFileId(previewItem.driveUrl)) : false;

  useEffect(() => {
    if (!previewItem || !isPreviewPdf || isPreviewDrive || !modalDirectUrl) {
      setPdfBlobUrl(null);
      setPdfLoading(false);
      setPdfAutoFallback(false);
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    setPdfLoading(true);
    setPdfAutoFallback(false);
    fetch(modalDirectUrl, { mode: "cors" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.arrayBuffer();
        const header = new Uint8Array(buf.slice(0, 5));
        if (!String.fromCharCode(...header).startsWith("%PDF-")) {
          throw new Error("Invalid PDF header");
        }
        createdUrl = URL.createObjectURL(new Blob([buf], { type: "application/pdf" }));
        if (!cancelled) {
          setPdfBlobUrl(createdUrl);
          setPdfLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPdfBlobUrl(null);
          setPdfAutoFallback(true);
          setPdfLoading(false);
        }
      });
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [previewItem, isPreviewPdf, isPreviewDrive, modalDirectUrl]);

  const typeIcon = (ft: IslamicLibraryFileType) => {
    if (ft === "image") return <ImageIcon size={14} />;
    if (ft === "audio") return <Music size={14} />;
    return <FileText size={14} />;
  };

  return (
    <>
      {mode === "duas" && (
        <div className="page-header">
          <div>
            <h2>{ur ? "مسنون دعائیں (ڈائریکٹ اپ لوڈ و ڈرائیو لائبریری)" : "Masnoon Duain (Direct Upload & Library)"}</h2>
            <p>
              {ur
                ? "مسنون دعاؤں کی PDF، تصاویر یا آڈیو فائلیں براہِ راست اپ لوڈ کریں — ایپ لوگو خودکار لگے گا اور صارفین ڈائریکٹ پڑھ، ڈاؤنلوڈ اور شیئر کر سکیں گے۔"
                : "Upload Masnoon Duain PDFs, pictures, or audio directly with automatic app logo branding. Users can view inline, download, and share."}
            </p>
          </div>
        </div>
      )}

      {mode === "library" && (
        <div className="page-header">
          <div>
            <h2>{ur ? "اسلامی کتب، تصاویر اور میڈیا لائبریری" : "Islamic Books, Pictures & Media Library"}</h2>
            <p>
              {ur
                ? "قرآن کے علاوہ دیگر اسلامی کتب، PDF، تصاویر، پوسٹرز اور آڈیو براہِ راست اپ لوڈ کریں — ایپ کا لوگو اور ویب لنک خودکار شامل ہوگا۔"
                : "Upload Islamic books (PDF), pictures/posters, audio, and documents directly with your app logo and website URL auto-stamped."}
            </p>
          </div>
        </div>
      )}

      {mode === "quran" && (
        <div
          className="card"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            border: "1px solid var(--gold-500, #c89b3c)",
            background: currentDefaultQuran
              ? "linear-gradient(135deg, rgba(15,81,50,0.08), rgba(200,155,60,0.16))"
              : "rgba(200,155,60,0.08)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: currentDefaultQuran ? "var(--gold-500, #c89b3c)" : "var(--emerald-900)",
                color: currentDefaultQuran ? "#10281d" : "#fff",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <Star size={20} fill={currentDefaultQuran ? "currentColor" : "none"} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#7a5b14", textTransform: "uppercase" }}>
                {ur ? "موجودہ ڈیفالٹ قرآن (تمام صارفین کے لیے)" : "Current Default Quran (All Users)"}
              </div>
              <strong style={{ fontSize: "1rem", color: "var(--emerald-900)", display: "block" }}>
                {currentDefaultQuran
                  ? ur && currentDefaultQuran.titleUr?.trim()
                    ? currentDefaultQuran.titleUr
                    : currentDefaultQuran.titleEn
                  : ur
                    ? "ابھی کوئی ڈیفالٹ قرآن منتخب نہیں — نیچے کسی قرآن کو ڈیفالٹ سیٹ کریں"
                    : "No Default Quran selected yet — check 'Set as Default Quran' or click Set Default below."}
              </strong>
            </div>
          </div>
          {currentDefaultQuran && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setUseDocsFallback(false);
                setPreviewItem(currentDefaultQuran);
              }}
            >
              <Eye size={14} /> {ur ? "کھولیں" : "Open Default"}
            </button>
          )}
        </div>
      )}

      <div ref={formRef} className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            {mode === "duas" ? <Heart size={18} /> : mode === "library" ? <Library size={18} /> : <BookOpen size={18} />}
            {editingId
              ? ur
                ? "موجودہ فائل ایڈٹ کریں"
                : "Edit Library Entry"
              : mode === "duas"
                ? ur
                  ? "نئی مسنون دعا / تصویر / PDF اپ لوڈ کریں"
                  : "Upload Masnoon Dua (PDF / Picture / Audio)"
                : mode === "library"
                  ? ur
                    ? "نئی اسلامی کتاب / تصویر اپ لوڈ کریں"
                    : "Upload Islamic Book or Picture"
                  : ur
                    ? "نیا قرآن عربی یا ترجمہ اپ لوڈ کریں"
                    : "Upload Quran Arabic or Translation"}
          </h3>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => resetForm()}>
              <X size={14} /> {ur ? "منسوخ" : "Cancel Edit"}
            </button>
          )}
        </div>

        {/* Direct File Upload Box */}
        <div
          style={{
            border: "2px dashed var(--emerald-800)",
            background: "rgba(15, 81, 50, 0.04)",
            borderRadius: 14,
            padding: 16,
            marginBottom: 18,
            display: "grid",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {brandLogo ? (
                <img
                  src={brandLogo}
                  alt={brandName}
                  style={{ width: 42, height: 42, borderRadius: 10, objectFit: "cover", border: "1px solid var(--border)", background: "#fff" }}
                />
              ) : (
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    background: "var(--emerald-900)",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <UploadCloud size={22} />
                </div>
              )}
              <div>
                <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                  {ur ? "براہِ راست فائل اپ لوڈ کریں (PDF / تصویر / آڈیو / ڈاکومنٹ)" : "Direct File Upload (PDF / Picture / Audio / Doc)"}
                </div>
                <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                  {ur
                    ? "PDF ≤ 25MB • تصاویر ≤ 12MB — اپ لوڈ ہوتے ہی آپ کا ایپ لوگو خودکار فائل پر لگ جائے گا"
                    : "PDF/Audio/Docs ≤ 25 MB • Pictures ≤ 12 MB — auto-stamps your app logo & website URL"}
                </div>
              </div>
            </div>

            <label className="btn btn-primary" style={{ cursor: uploading ? "wait" : "pointer" }}>
              <UploadCloud size={16} />
              {uploading
                ? uploadStatus || (ur ? "اپ لوڈ ہو رہا ہے..." : "Uploading...")
                : ur
                  ? "فائل منتخب کریں"
                  : "Choose File to Upload"}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/*,audio/*,.doc,.docx,.txt,.ppt,.pptx"
                hidden
                disabled={uploading || saving}
                onChange={handleFileSelected}
              />
            </label>
          </div>

          <label className="check-label" style={{ fontSize: "0.84rem" }}>
            <input
              type="checkbox"
              checked={stampLogoOnUpload}
              onChange={(e) => setStampLogoOnUpload(e.target.checked)}
            />
            {ur
              ? `اپ لوڈ ہونے والی PDF اور تصاویر پر خودکار "${brandName}" کا لوگو اور ویب لنک لگائیں`
              : `Auto-stamp "${brandName}" app logo & website URL on uploaded PDFs and pictures`}
          </label>

          {fileName && driveUrl && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: "0.82rem" }}>
              <span className="pill pill-approved" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <CheckCircle2 size={13} /> {fileName} {fileSize ? `(${formatFileSize(fileSize)})` : ""}
              </span>
              {logoStamped && (
                <span className="pill" style={{ background: "rgba(200,155,60,0.18)", color: "#7a5b14" }}>
                  {ur ? "ایپ لوگو شامل ✓" : "App Logo Stamped ✓"}
                </span>
              )}
            </div>
          )}

          {driveUrl && isImageUrl(driveUrl, fileType) && isValidHttpsUrl(driveUrl) && (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <img
                src={driveUrl}
                alt="Uploaded preview"
                style={{ maxHeight: 150, borderRadius: 10, border: "1px solid var(--border)", objectFit: "contain", background: "#fff" }}
              />
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            {mode !== "duas" && (
              <div className="field">
                <label>{ur ? "قسم (Category)" : "Category"}</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IslamicLibraryCategory)}
                >
                  {mode === "quran" ? (
                    <>
                      <option value="quran_arabic">Quran Arabic (عربی قرآن / مصحف)</option>
                      <option value="quran_translation">Quran with Translation (قرآن مع ترجمہ)</option>
                    </>
                  ) : (
                    <>
                      <option value="islamic_books">Islamic Books (اسلامی کتب)</option>
                      <option value="islamic_images">Islamic Pictures / Posters (تصاویر و پوسٹرز)</option>
                    </>
                  )}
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
                <option value="image">Picture / Image</option>
                <option value="audio">Audio / Tilawat</option>
                <option value="doc">Document / Text</option>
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
                    : mode === "library"
                      ? "e.g. Bahar-e-Shariat / Friday Poster"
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
                placeholder={
                  mode === "duas"
                    ? "مثلاً: صبح و شام کی مسنون دعائیں"
                    : mode === "library"
                      ? "مثلاً: اسلامی کتاب یا پوسٹر"
                      : "مثلاً: قرآن مجید مع اردو ترجمہ"
                }
              />
            </div>

            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>
                {ur
                  ? "فائل کا لنک (اوپر اپ لوڈ سے خودکار بھر جائے گا یا Google Drive لنک پیسٹ کریں) *"
                  : "File URL (auto-filled after upload, or paste Google Drive / HTTPS link) *"}
              </label>
              <input
                type="url"
                value={driveUrl}
                onChange={(e) => {
                  setDriveUrl(e.target.value);
                  setStorageProvider(null);
                }}
                placeholder="https://... (auto-filled after upload or Google Drive share link)"
                required
              />
              {driveUrl.trim() && (
                <div style={{ marginTop: 6, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10, fontSize: "0.82rem" }}>
                  {detectedDriveId ? (
                    <span className="pill pill-approved">Drive File ID: {detectedDriveId.slice(0, 14)}…</span>
                  ) : driveUrl.includes("res.cloudinary.com") ? (
                    <span className="pill pill-approved">Direct Hosted File</span>
                  ) : isValidHttpsUrl(driveUrl) ? (
                    <span className="pill pill-neutral">External HTTPS Link</span>
                  ) : (
                    <span className="pill pill-rejected">Must start with https://</span>
                  )}
                  {isValidHttpsUrl(driveUrl) && (
                    <>
                      <a href={toDrivePreviewUrl(driveUrl)} target="_blank" rel="noopener noreferrer" style={{ color: "var(--primary)", fontWeight: 600 }}>
                        Test Open ↗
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
                    ? "Short summary or kitab reference..."
                    : mode === "library"
                      ? "Author, publisher, or brief description..."
                      : "e.g. 15-Line Tajweedi Mushaf / Para-wise Urdu translation..."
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

          <div className="checkbox-row" style={{ marginTop: 8, display: "flex", gap: 18, flexWrap: "wrap" }}>
            <label className="check-label">
              <input
                type="checkbox"
                checked={isDefault ? true : active}
                disabled={mode === "quran" && isDefault}
                onChange={(e) => setActive(e.target.checked)}
              />
              {ur ? "فوری طور پر ویب اور ایپ پر دکھائیں (Active)" : "Active & Visible on Public Web Panel & Android App"}
            </label>
            {mode === "quran" && (
              <label className="check-label" style={{ fontWeight: 600, color: "#7a5b14" }}>
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => {
                    setIsDefault(e.target.checked);
                    if (e.target.checked) setActive(true);
                  }}
                />
                {ur
                  ? "بطور ڈیفالٹ قرآن سیٹ کریں (تمام صارفین کے لیے سب سے پہلے کھلے گا)"
                  : "Set as Default Quran (Opens first for all users)"}
              </label>
            )}
          </div>

          <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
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
                    ? "لائبریری میں شائع کریں"
                    : "Publish to Library"}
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
              : mode === "library"
                ? `${ur ? "اسلامی کتب اور تصاویر" : "Published Books & Pictures"} (${sortedItems.length})`
                : `${ur ? "اپ لوڈ کردہ قرآن (عربی و ترجمہ) فائلیں" : "Published Quran Arabic & Translation"} (${sortedItems.length})`}
          </h3>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {mode === "quran" && (
              <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} style={{ minWidth: 180 }}>
                <option value="all">All Categories</option>
                <option value="quran_arabic">Quran Arabic Only</option>
                <option value="quran_translation">Quran Translation</option>
              </select>
            )}
            {mode === "library" && (
              <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} style={{ minWidth: 180 }}>
                <option value="all">All Books & Pictures</option>
                <option value="islamic_books">Islamic Books</option>
                <option value="islamic_images">Pictures / Posters</option>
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
            {ur ? "ابھی تک کوئی فائل شامل نہیں کی گئی۔ اوپر فارم سے اپ لوڈ کریں۔" : "No files uploaded yet. Use the upload form above to publish."}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Title</th>
                  <th>Category &amp; Type</th>
                  <th>Open / Download / Share</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((item) => (
                  <tr key={item.id}>
                    <td><strong>#{item.order}</strong></td>
                    <td>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                        {isImageUrl(item.driveUrl, item.fileType) && isValidHttpsUrl(item.driveUrl) && (
                          <img
                            src={item.driveUrl}
                            alt={item.titleEn}
                            style={{ width: 46, height: 46, borderRadius: 8, objectFit: "cover", border: "1px solid var(--border)", flexShrink: 0 }}
                          />
                        )}
                        <div>
                          <strong>{item.titleEn}</strong>
                          {item.titleUr ? <div dir="rtl" style={{ color: "var(--primary)", fontSize: "0.9rem" }}>{item.titleUr}</div> : null}
                          {item.description ? <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: 2 }}>{item.description}</div> : null}
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
                            {mode === "quran" && item.isDefault && (
                              <span
                                className="pill"
                                style={{
                                  background: "var(--gold-500, #c89b3c)",
                                  color: "#10281d",
                                  fontWeight: 700,
                                  fontSize: "0.7rem",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 3,
                                }}
                              >
                                <Star size={11} fill="currentColor" /> {ur ? "ڈیفالٹ قرآن" : "Default Quran"}
                              </span>
                            )}
                            {item.logoStamped && (
                              <span className="pill" style={{ background: "rgba(200,155,60,0.16)", color: "#7a5b14", fontSize: "0.7rem" }}>
                                Logo ✓
                              </span>
                            )}
                            {item.fileSize ? (
                              <span style={{ fontSize: "0.72rem", color: "var(--muted)" }}>{formatFileSize(item.fileSize)}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="pill pill-neutral" style={{ display: "inline-flex", alignItems: "center", gap: 4, marginBottom: 4 }}>
                        {typeIcon(item.fileType)}
                        {ur ? CATEGORY_LABELS[item.category].ur : CATEGORY_LABELS[item.category].en}
                      </span>
                      <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                        {FILE_TYPE_LABELS[item.fileType] || item.fileType}
                        {item.language ? ` • ${LANGUAGE_LABELS[item.language] || item.language}` : ""}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            setUseDocsFallback(false);
                            setPreviewItem(item);
                          }}
                        >
                          <Eye size={13} /> Open
                        </button>
                        <a
                          href={toDriveDownloadUrl(item.driveUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-sm"
                        >
                          <Download size={13} /> Download
                        </a>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => void handleShare(item)}
                        >
                          <Share2 size={13} /> Share
                        </button>
                      </div>
                    </td>
                    <td>
                      <span className={`pill ${item.active ? "pill-approved" : "pill-neutral"}`}>
                        {item.active ? (ur ? "لائیو" : "Active") : ur ? "خفیہ" : "Hidden"}
                      </span>
                    </td>
                    <td>
                      <div className="actions-row">
                        {mode === "quran" && !item.isDefault && (
                          <button
                            type="button"
                            className="btn btn-gold btn-sm"
                            onClick={() => void handleSetDefault(item)}
                            title={ur ? "بطور ڈیفالٹ قرآن سیٹ کریں" : "Set as Default Quran"}
                          >
                            <Star size={13} /> {ur ? "ڈیفالٹ" : "Set Default"}
                          </button>
                        )}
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

      {/* Direct Branded Inline Preview Modal */}
      {previewItem && typeof document !== "undefined" && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewItem(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            width: "100vw",
            height: "100dvh",
            background: "rgba(0,0,0,0.78)",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 12,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 980,
              height: "100%",
              maxHeight: "calc(100dvh - 24px)",
              background: "#ffffff",
              borderRadius: 16,
              border: "1px solid var(--border)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              gap: 10,
              padding: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                {brandLogo && (
                  <img
                    src={brandLogo}
                    alt={brandName}
                    style={{ width: 32, height: 32, borderRadius: 8, objectFit: "cover", border: "1px solid var(--border)" }}
                  />
                )}
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: "1rem", color: "var(--emerald-900)" }}>
                    {ur && previewItem.titleUr?.trim() ? previewItem.titleUr : previewItem.titleEn}
                  </strong>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>{brandName}</div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                {isPreviewPdf && !isPreviewDrive && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setUseDocsFallback((v) => !v)}
                  >
                    {useDocsFallback ? "Direct Viewer" : "Alt Viewer"}
                  </button>
                )}
                {modalDownloadUrl && (
                  <a href={modalDownloadUrl} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm">
                    <Download size={14} /> Download
                  </a>
                )}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => void handleShare(previewItem)}>
                  <Share2 size={14} /> Share
                </button>
                <a href={modalDirectUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                  <ExternalLink size={14} />
                </a>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreviewItem(null)}>
                  <X size={16} /> Close
                </button>
              </div>
            </div>

            {isPreviewImage ? (
              <div
                style={{
                  position: "relative",
                  flex: 1,
                  overflow: "auto",
                  background: "#101815",
                  borderRadius: 12,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 16,
                }}
              >
                <img
                  src={modalDirectUrl}
                  alt={previewItem.titleEn}
                  style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 10, objectFit: "contain" }}
                />
                {brandLogo && !previewItem.logoStamped && (
                  <img
                    src={brandLogo}
                    alt={brandName}
                    style={{
                      position: "absolute",
                      top: 14,
                      right: 14,
                      width: 44,
                      height: 44,
                      borderRadius: "50%",
                      background: "#fff",
                      padding: 2,
                      border: "2px solid #c89b3c",
                      opacity: 0.9,
                    }}
                  />
                )}
              </div>
            ) : isPreviewAudio ? (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 18,
                  background: "rgba(15,81,50,0.05)",
                  borderRadius: 12,
                  padding: 24,
                }}
              >
                {brandLogo && (
                  <img src={brandLogo} alt={brandName} style={{ width: 84, height: 84, borderRadius: 18, objectFit: "cover" }} />
                )}
                <audio controls src={modalDirectUrl} style={{ width: "100%", maxWidth: 520 }} />
              </div>
            ) : isPreviewPdf && !isPreviewDrive ? (
              pdfLoading ? (
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(15,81,50,0.04)",
                    borderRadius: 12,
                    border: "1px solid var(--border)",
                  }}
                >
                  <strong>{ur ? "آفیشل PDF کھل رہا ہے..." : "Loading Official PDF Reader..."}</strong>
                </div>
              ) : pdfBlobUrl && !useDocsFallback && !pdfAutoFallback ? (
                <object
                  data={`${pdfBlobUrl}#toolbar=1&navpanes=0`}
                  type="application/pdf"
                  style={{ flex: 1, width: "100%", border: "1px solid var(--border)", borderRadius: 12, background: "#fff" }}
                >
                  <iframe
                    title={previewItem.titleEn}
                    src={modalDocsUrl}
                    sandbox="allow-scripts allow-same-origin allow-popups"
                    style={{ width: "100%", height: "100%", border: "none", borderRadius: 12, background: "#fff" }}
                  />
                </object>
              ) : (
                <iframe
                  title={previewItem.titleEn}
                  src={modalDocsUrl}
                  sandbox="allow-scripts allow-same-origin allow-popups"
                  style={{ flex: 1, width: "100%", border: "1px solid var(--border)", borderRadius: 12, background: "#fff" }}
                />
              )
            ) : (
              <iframe
                title={previewItem.titleEn}
                src={useDocsFallback ? modalDocsUrl : modalDirectUrl}
                sandbox="allow-scripts allow-same-origin allow-popups"
                style={{ flex: 1, width: "100%", border: "1px solid var(--border)", borderRadius: 12, background: "#fff" }}
              />
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
