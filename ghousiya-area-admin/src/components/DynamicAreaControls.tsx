import { ChangeEvent, FormEvent, useState } from "react";
import { addDoc, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Bell, BookOpenCheck, CheckSquare, Edit3, ExternalLink, ImagePlus, Layers, Megaphone, Send, Sparkles, Square, X } from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type {
  AreaAdminProfile,
  BrandingSettings,
  CustomPageRecord,
  IslamicLibraryItem,
  Language,
  Masjid,
  SystemNotificationRecord,
} from "../types";
import { uploadImage } from "../utils/imageUpload";
import { MasjidPosterModal } from "./MasjidPosterModal";

const sanitizeNoticeImageUrl = (raw: string): string | null => {
  const clean = raw.trim();
  if (!clean) return null;
  if (clean.startsWith("https://") || clean.startsWith("data:image/")) {
    return clean.slice(0, 275000);
  }
  throw new Error("Poster/Image URL must start with https:// or be an uploaded image.");
};

export function AreaNoticesModule({
  profile,
  notices,
  masjids = [],
  branding,
  lang,
  onNotify,
}: {
  profile: AreaAdminProfile;
  notices: SystemNotificationRecord[];
  masjids?: Masjid[];
  branding?: BrandingSettings;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const isUr = lang === "ur";
  const [editing, setEditing] = useState<SystemNotificationRecord | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<"general" | "prayer" | "ramadan">("general");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [showPosterStudio, setShowPosterStudio] = useState(false);
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditing(null);
    setTitle("");
    setBody("");
    setCategory("general");
    setImageUrl("");
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadImage(file, 1080);
      setImageUrl(url);
      onNotify(isUr ? "پوسٹر تصویر اپ لوڈ ہو گئی۔" : "Notice image uploaded.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to upload image.", true);
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanTitle = title.trim().slice(0, 120);
    const cleanBody = body.trim().slice(0, 600);
    if (cleanTitle.length < 2 || cleanBody.length < 2) {
      onNotify("Title and message must be at least 2 characters.", true);
      return;
    }
    let cleanImage: string | null = null;
    try {
      cleanImage = sanitizeNoticeImageUrl(imageUrl);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Invalid image URL.", true);
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await updateDoc(doc(db, "system_notifications", editing.id), {
          title: cleanTitle,
          body: cleanBody,
          category,
          audience: "area",
          areaId: profile.areaId,
          areaName: profile.areaName,
          imageUrl: cleanImage,
          deliveryStatus: editing.deliveryStatus || "published",
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid: profile.userId,
          actorRole: "area_admin",
          actorEmail: profile.email,
          action: "AREA_UPDATE_NOTICE",
          targetCollection: "system_notifications",
          targetId: editing.id,
          areaId: profile.areaId,
          summary: `Updated area notice "${cleanTitle}"`,
          createdAt: serverTimestamp(),
        });
        onNotify(isUr ? "علاقائی نوٹس اپ ڈیٹ ہو گیا۔" : "Area notice updated.");
      } else {
        let handled = false;
        if (functions) {
          try {
            const fn = httpsCallable(functions, "publishSystemNotification");
            await fn({
              title: cleanTitle,
              body: cleanBody,
              audience: "area",
              category,
              areaId: profile.areaId,
              areaName: profile.areaName,
              imageUrl: cleanImage || null,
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
            audience: "area",
            category,
            areaId: profile.areaId,
            areaName: profile.areaName,
            imageUrl: cleanImage,
            deliveryStatus: "published",
            sentBy: profile.userId,
            createdAt: serverTimestamp(),
          });
          await addDoc(collection(db, "audit_logs"), {
            actorUid: profile.userId,
            actorRole: "area_admin",
            actorEmail: profile.email,
            action: "AREA_PUBLISH_NOTICE",
            targetCollection: "system_notifications",
            targetId: ref.id,
            areaId: profile.areaId,
            summary: `Published area notice "${cleanTitle}" for ${profile.areaName}`,
            createdAt: serverTimestamp(),
          });
        }
        onNotify(isUr ? "علاقے کے تمام صارفین کو نوٹس بھیج دیا گیا۔" : `Notice published for ${profile.areaName}!`);
      }
      resetForm();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to publish notice.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="card">
        <h3>
          <Bell size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {editing
            ? `Edit Area Notice — ${editing.title}`
            : isUr
            ? `${profile.areaName} کے لیے نوٹس / اعلان شائع کریں`
            : `Publish Notice for ${profile.areaName}`}
        </h3>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label>{isUr ? "عنوان" : "Notice Title"}</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
            </div>
            <div className="field">
              <label>{isUr ? "قسم" : "Category"}</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as "general" | "prayer" | "ramadan")}>
                <option value="general">General Area Notice</option>
                <option value="prayer">Prayer Timing Announcement</option>
                <option value="ramadan">Ramadan / Sehri / Iftar Notice</option>
              </select>
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>{isUr ? "اعلان کا پوسٹر / تصویر (اختیاری)" : "Announcement Poster / Image (Optional)"}</label>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... (or create a themed Masjid Aelan poster)"
                  style={{ flex: 1, minWidth: 220 }}
                />
                <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                  <ImagePlus size={15} /> {uploadingImg ? "Uploading..." : "Upload Image"}
                  <input type="file" accept="image/*" hidden onChange={handleImageUpload} disabled={uploadingImg || busy} />
                </label>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  onClick={() => setShowPosterStudio(true)}
                  disabled={uploadingImg || busy}
                >
                  <Megaphone size={15} /> {isUr ? "مسجد اعلان پوسٹر بنائیں" : "Create Masjid Aelan Poster"}
                </button>
                {imageUrl && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setImageUrl("")}>
                    <X size={14} /> Clear
                  </button>
                )}
              </div>
              {imageUrl && (imageUrl.startsWith("https://") || imageUrl.startsWith("data:image/")) && (
                <img
                  src={imageUrl}
                  alt="Notice poster preview"
                  style={{ marginTop: 8, maxHeight: 160, borderRadius: 10, objectFit: "contain", border: "1px solid var(--border)", background: "var(--emerald-950)" }}
                />
              )}
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>{isUr ? "تفصیلی پیغام" : "Message Body"}</label>
              <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={600} required />
            </div>
          </div>
          <div className="actions-row" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary" disabled={busy || uploadingImg}>
              <Send size={15} /> {busy ? "Sending..." : editing ? "Update Notice" : "Publish to Area Users"}
            </button>
            {editing && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {showPosterStudio && (
        <MasjidPosterModal
          masjid={masjids[0] || null}
          masjids={masjids}
          branding={branding}
          profile={profile}
          initialMode="announcement"
          onUsePosterImage={(payload) => {
            setImageUrl(payload.imageUrl);
            if (!title.trim()) setTitle(payload.title);
            if (!body.trim()) setBody(payload.body);
            setCategory(payload.category);
          }}
          onClose={() => setShowPosterStudio(false)}
          onNotify={onNotify}
        />
      )}

      <div className="card">
        <h3>Area Notices History ({notices.length})</h3>
        {notices.length === 0 ? (
          <div className="empty-state">No area notices published yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Notice</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {notices.map((n) => (
                  <tr key={n.id}>
                    <td>
                      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                        {n.imageUrl && (n.imageUrl.startsWith("https://") || n.imageUrl.startsWith("data:image/")) && (
                          <img
                            src={n.imageUrl}
                            alt={n.title}
                            style={{ width: 46, height: 56, borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
                          />
                        )}
                        <div>
                          <strong>{n.title}</strong>
                          <div style={{ color: "var(--muted)", fontSize: "0.84rem", marginTop: 2 }}>{n.body}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="pill pill-neutral">{n.category}</span>
                    </td>
                    <td>
                      <span className="pill pill-ok">{n.deliveryStatus}</span>
                    </td>
                    <td>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setEditing(n);
                          setTitle(n.title);
                          setBody(n.body);
                          setCategory(n.category || "general");
                          setImageUrl(n.imageUrl || "");
                        }}
                      >
                        <Edit3 size={13} /> Edit
                      </button>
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

export function AreaLibraryModule({
  profile,
  items,
  lang,
  onNotify,
}: {
  profile: AreaAdminProfile;
  items: IslamicLibraryItem[];
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const isUr = lang === "ur";
  const [editing, setEditing] = useState<IslamicLibraryItem | null>(null);
  const [category, setCategory] = useState<
    "quran_arabic" | "quran_translation" | "masnoon_duain" | "islamic_books" | "islamic_images"
  >("masnoon_duain");
  const [titleEn, setTitleEn] = useState("");
  const [titleUr, setTitleUr] = useState("");
  const [arabicText, setArabicText] = useState("");
  const [translationText, setTranslationText] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [fileType, setFileType] = useState<"pdf" | "image" | "audio" | "doc" | "link">("link");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditing(null);
    setTitleEn("");
    setTitleUr("");
    setArabicText("");
    setTranslationText("");
    setDriveUrl("");
    setFileType("link");
    setActive(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    if (titleEn.trim().length < 2 || !driveUrl.trim().startsWith("https://")) {
      onNotify("Valid title and https:// link are required.", true);
      return;
    }
    setBusy(true);
    try {
      const payload = {
        category,
        titleEn: titleEn.trim().slice(0, 120),
        titleUr: titleUr.trim().slice(0, 120) || null,
        arabicText: arabicText.trim().slice(0, 2500) || null,
        translationText: translationText.trim().slice(0, 2500) || null,
        driveUrl: driveUrl.trim().slice(0, 500),
        fileType,
        order: editing ? editing.order : items.length + 1,
        active,
        updatedBy: profile.userId,
        updatedAt: serverTimestamp(),
      };
      if (editing) {
        await updateDoc(doc(db, "islamic_library", editing.id), payload);
        onNotify("Library item updated.");
      } else {
        await addDoc(collection(db, "islamic_library"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotify("Library item added.");
      }
      resetForm();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save library item.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="card">
        <h3>
          <BookOpenCheck size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {editing
            ? `Edit Item — ${editing.titleEn}`
            : isUr
            ? "دعائیں اور اسلامی لائبریری شامل کریں"
            : "Add Masnoon Duas & Islamic Library Resource"}
        </h3>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field">
              <label>Category</label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as
                      | "quran_arabic"
                      | "quran_translation"
                      | "masnoon_duain"
                      | "islamic_books"
                      | "islamic_images"
                  )
                }
              >
                <option value="masnoon_duain">Masnoon Duain</option>
                <option value="quran_arabic">Quran (Arabic)</option>
                <option value="quran_translation">Quran Translation</option>
                <option value="islamic_books">Islamic Books</option>
                <option value="islamic_images">Pictures / Posters</option>
              </select>
            </div>
            <div className="field">
              <label>Resource Type</label>
              <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value as "pdf" | "image" | "audio" | "doc" | "link")}
              >
                <option value="link">Web / Text Link</option>
                <option value="pdf">PDF</option>
                <option value="image">Picture / Image</option>
                <option value="audio">Audio</option>
                <option value="doc">Document</option>
              </select>
            </div>
            <div className="field">
              <label>Title (English)</label>
              <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} maxLength={120} required />
            </div>
            <div className="field">
              <label>Title (Urdu)</label>
              <input dir="rtl" value={titleUr} onChange={(e) => setTitleUr(e.target.value)} maxLength={120} />
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Resource HTTPS URL (Google Drive or Official Page)</label>
              <input value={driveUrl} onChange={(e) => setDriveUrl(e.target.value)} placeholder="https://..." required />
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Arabic Text (optional)</label>
              <textarea dir="rtl" rows={2} value={arabicText} onChange={(e) => setArabicText(e.target.value)} maxLength={2500} />
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Translation / Note (optional)</label>
              <textarea rows={2} value={translationText} onChange={(e) => setTranslationText(e.target.value)} maxLength={2500} />
            </div>
            <label className="check-label" style={{ gridColumn: "1 / -1" }}>
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
              Active (visible to users)
            </label>
          </div>
          <div className="actions-row" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving..." : editing ? "Save Changes" : "Add to Library"}
            </button>
            {editing && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h3>Islamic Library Items ({items.length})</h3>
        {items.length === 0 ? (
          <div className="empty-state">No library items available yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.titleEn}</strong>
                      {item.titleUr && <div dir="rtl" style={{ color: "var(--muted)", fontSize: "0.82rem" }}>{item.titleUr}</div>}
                    </td>
                    <td><span className="pill pill-neutral">{item.category}</span></td>
                    <td><span className={item.active ? "pill pill-ok" : "pill pill-danger"}>{item.active ? "Active" : "Paused"}</span></td>
                    <td>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setEditing(item);
                          setCategory(item.category);
                          setTitleEn(item.titleEn);
                          setTitleUr(item.titleUr || "");
                          setArabicText(item.arabicText || "");
                          setTranslationText(item.translationText || "");
                          setDriveUrl(item.driveUrl);
                          setFileType(item.fileType);
                          setActive(item.active !== false);
                        }}
                      >
                        <Edit3 size={13} /> Edit
                      </button>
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

export function AreaCustomModuleView({
  page,
  lang,
}: {
  page: CustomPageRecord;
  lang: Language;
}) {
  const isUr = lang === "ur";
  const storageKey = `ghousiya_aa_chk_${page.id}`;
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as Record<number, boolean>) : {};
    } catch {
      return {};
    }
  });

  const toggleCheck = (idx: number) => {
    setCheckedMap((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  };

  const title = isUr && page.titleUr ? page.titleUr : page.titleEn;
  const subtitle = isUr && page.subtitleUr ? page.subtitleUr : page.subtitleEn;
  const content = isUr && page.contentUr ? page.contentUr : page.contentEn;
  const actionLabel = isUr && page.actionLabelUr ? page.actionLabelUr : page.actionLabelEn;
  const items = Array.isArray(page.items) ? page.items : [];

  return (
    <div className="card">
      <div className="page-header" style={{ marginBottom: 14 }}>
        <div>
          <h3 style={{ margin: 0 }}>
            <Sparkles size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
            {title}
          </h3>
          {subtitle && <p style={{ color: "var(--muted)", marginTop: 4 }}>{subtitle}</p>}
        </div>
        {page.actionUrl && page.actionUrl.startsWith("https://") && (
          <a href={page.actionUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
            {actionLabel || (isUr ? "کھولیں" : "Open Link")} <ExternalLink size={14} />
          </a>
        )}
      </div>

      {page.imageUrl && (
        <img
          src={page.imageUrl}
          alt={title}
          style={{ width: "100%", maxHeight: 260, objectFit: "cover", borderRadius: 12, marginBottom: 16 }}
        />
      )}

      <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.7, fontSize: "0.95rem", marginBottom: 18 }}>
        {content}
      </div>

      {items.length > 0 && (
        <div style={{ display: "grid", gap: 10 }}>
          <h4 style={{ margin: 0, color: "var(--emerald-900)" }}>
            <Layers size={15} style={{ verticalAlign: "middle", marginRight: 6 }} />
            {page.pageType === "checklist" ? "Checklist" : "Details"}
          </h4>
          {items.map((it, idx) => {
            const itTitle = isUr && it.titleUr ? it.titleUr : it.titleEn;
            const itBody = isUr && it.bodyUr ? it.bodyUr : it.bodyEn;
            const isChecked = Boolean(checkedMap[idx]);
            return (
              <div
                key={idx}
                onClick={page.pageType === "checklist" ? () => toggleCheck(idx) : undefined}
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: "1px solid var(--border)",
                  background: isChecked ? "var(--emerald-50)" : "#fafdfb",
                  cursor: page.pageType === "checklist" ? "pointer" : "default",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                }}
              >
                {page.pageType === "checklist" && (
                  <span style={{ color: "var(--emerald-700)", marginTop: 2 }}>
                    {isChecked ? <CheckSquare size={18} /> : <Square size={18} />}
                  </span>
                )}
                <div style={{ flex: 1 }}>
                  <strong style={{ display: "block", textDecoration: page.pageType === "checklist" && isChecked ? "line-through" : "none" }}>
                    {itTitle}
                  </strong>
                  {itBody && <div style={{ color: "var(--muted)", fontSize: "0.86rem", marginTop: 4 }}>{itBody}</div>}
                </div>
                {it.linkUrl && it.linkUrl.startsWith("https://") && (
                  <a
                    href={it.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline btn-sm"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
