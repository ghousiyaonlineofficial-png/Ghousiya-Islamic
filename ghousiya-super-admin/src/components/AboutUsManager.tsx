import { FormEvent, useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { Eye, EyeOff, FileText, ImagePlus, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { db } from "../firebase";
import type { AboutSectionRecord } from "../types";
import { uploadImage } from "../utils/imageUpload";

interface AboutUsManagerProps {
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
  collectionName?: "about_sections" | "terms_sections" | "home_sections";
  heading?: string;
  subtitle?: string;
  itemLabel?: string;
  auditActionPrefix?: string;
  titlePlaceholderEn?: string;
  titlePlaceholderUr?: string;
  contentPlaceholderEn?: string;
  contentPlaceholderUr?: string;
  emptyText?: string;
}

export function AboutUsManager({
  actorUid,
  actorEmail,
  onNotify,
  collectionName = "about_sections",
  heading = "About Us Sections (Add / Edit / Update / Delete)",
  subtitle = "Public web panel ke About Us tab par mission, history, services ya introduction sections live add, edit aur delete karein.",
  itemLabel = "About Us section",
  auditActionPrefix = "ABOUT_SECTION",
  titlePlaceholderEn = "e.g. Our Mission",
  titlePlaceholderUr = "مثلاً: ہمارا مشن",
  contentPlaceholderEn = "Write full details for this About Us section...",
  contentPlaceholderUr = "اس سیکشن کی تفصیل اردو میں لکھیں...",
  emptyText = "Abhi koi About Us section add nahi hua. Oopar form se pehla section add karein.",
}: AboutUsManagerProps) {
  const [sections, setSections] = useState<AboutSectionRecord[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleEn, setTitleEn] = useState("");
  const [titleUr, setTitleUr] = useState("");
  const [contentEn, setContentEn] = useState("");
  const [contentUr, setContentUr] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [order, setOrder] = useState<number>(1);
  const [active, setActive] = useState<boolean>(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      collection(db, collectionName),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AboutSectionRecord, "id">) }))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0));
        setSections(rows);
      },
      () => setSections([])
    );
  }, [collectionName]);

  const resetForm = (nextOrder?: number) => {
    setEditingId(null);
    setTitleEn("");
    setTitleUr("");
    setContentEn("");
    setContentUr("");
    setImageUrl(null);
    setOrder(nextOrder ?? sections.length + 1);
    setActive(true);
  };

  const handleEdit = (item: AboutSectionRecord) => {
    setEditingId(item.id);
    setTitleEn(item.titleEn || "");
    setTitleUr(item.titleUr || "");
    setContentEn(item.contentEn || "");
    setContentUr(item.contentUr || "");
    setImageUrl(item.imageUrl || null);
    setOrder(typeof item.order === "number" ? item.order : 1);
    setActive(Boolean(item.active));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file, 1024);
      setImageUrl(url);
      onNotify("Image uploaded! Click Save to publish.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Image upload failed", true);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanTitleEn = titleEn.trim();
    const cleanContentEn = contentEn.trim();
    if (cleanTitleEn.length < 2 || cleanContentEn.length < 2) {
      onNotify("English Title and Content are required (min 2 characters).", true);
      return;
    }

    const safeOrder = Math.max(0, Math.min(999, Math.round(Number(order) || 0)));
    setSaving(true);
    try {
      const basePayload = {
        titleEn: cleanTitleEn.slice(0, 120),
        titleUr: titleUr.trim().slice(0, 120) || null,
        contentEn: cleanContentEn.slice(0, 4000),
        contentUr: contentUr.trim().slice(0, 4000) || null,
        imageUrl: imageUrl || null,
        order: safeOrder,
        active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, collectionName, editingId), basePayload);
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: `UPDATE_${auditActionPrefix}`,
          targetCollection: collectionName,
          targetId: editingId,
          summary: `Updated ${itemLabel}: ${basePayload.titleEn}`,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotify(`Updated ${itemLabel} live on the public web panel!`);
        resetForm(sections.length + 1);
      } else {
        const ref = await addDoc(collection(db, collectionName), {
          ...basePayload,
          createdAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: `CREATE_${auditActionPrefix}`,
          targetCollection: collectionName,
          targetId: ref.id,
          summary: `Added ${itemLabel}: ${basePayload.titleEn}`,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        onNotify(`New ${itemLabel} added live!`);
        resetForm(sections.length + 2);
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : `Failed to save ${itemLabel}`, true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: AboutSectionRecord) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, collectionName, item.id), {
        active: !item.active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      onNotify(!item.active ? "Section published live." : "Section hidden from public web panel.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to toggle visibility", true);
    }
  };

  const handleDelete = async (item: AboutSectionRecord) => {
    if (!db) return;
    if (!window.confirm(`Delete "${item.titleEn}"?`)) return;
    try {
      await deleteDoc(doc(db, collectionName, item.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: `DELETE_${auditActionPrefix}`,
        targetCollection: collectionName,
        targetId: item.id,
        summary: `Deleted ${itemLabel}: ${item.titleEn}`,
        createdAt: serverTimestamp(),
      }).catch(() => {});
      if (editingId === item.id) resetForm();
      onNotify(`Deleted ${itemLabel}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : `Failed to delete ${itemLabel}`, true);
    }
  };

  return (
    <div className="card" style={{ padding: 20, display: "grid", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <FileText size={19} /> {heading}
          </h3>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            {subtitle}
          </p>
        </div>
        {editingId && (
          <button type="button" className="btn btn-outline btn-sm" onClick={() => resetForm()}>
            <X size={14} /> Cancel Edit
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12, padding: 14, borderRadius: 12, background: "#F8FAFC", border: "1px solid rgba(15,23,42,0.08)" }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: "#064E3B" }}>
          {editingId ? `Edit ${itemLabel}` : `Add New ${itemLabel}`}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <label className="field">
            <span>Title (English) *</span>
            <input
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder={titlePlaceholderEn}
              maxLength={120}
              required
            />
          </label>
          <label className="field">
            <span>Title (Urdu - Optional)</span>
            <input
              dir="rtl"
              value={titleUr}
              onChange={(e) => setTitleUr(e.target.value)}
              placeholder={titlePlaceholderUr}
              maxLength={120}
            />
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
          <label className="field">
            <span>Content (English) *</span>
            <textarea
              rows={4}
              value={contentEn}
              onChange={(e) => setContentEn(e.target.value)}
              placeholder={contentPlaceholderEn}
              maxLength={4000}
              required
              style={{ resize: "vertical" }}
            />
          </label>
          <label className="field">
            <span>Content (Urdu - Optional)</span>
            <textarea
              dir="rtl"
              rows={4}
              value={contentUr}
              onChange={(e) => setContentUr(e.target.value)}
              placeholder={contentPlaceholderUr}
              maxLength={4000}
              style={{ resize: "vertical" }}
            />
          </label>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
          <label className="field" style={{ maxWidth: 110 }}>
            <span>Order</span>
            <input
              type="number"
              min={0}
              max={999}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
            />
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, cursor: "pointer", marginTop: 18 }}>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Published (Visible on Web)
          </label>

          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 18 }}>
            <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <ImagePlus size={14} /> {uploading ? "Uploading..." : imageUrl ? "Change Image" : "Optional Image"}
              <input type="file" accept="image/*" hidden disabled={uploading} onChange={handleImageUpload} />
            </label>
            {imageUrl && (
              <>
                <img src={imageUrl} alt="Section preview" style={{ width: 40, height: 40, borderRadius: 8, objectFit: "cover", border: "1px solid rgba(15,23,42,0.12)" }} />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setImageUrl(null)} aria-label="Remove section image">
                  <Trash2 size={13} />
                </button>
              </>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
            {editingId ? <Save size={15} /> : <Plus size={15} />}
            {saving ? "Saving..." : editingId ? "Update Section" : `Add ${itemLabel}`}
          </button>
          {editingId && (
            <button type="button" className="btn btn-outline" onClick={() => resetForm()}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {sections.length === 0 ? (
        <div className="muted" style={{ textAlign: "center", padding: "18px 12px", fontSize: 13 }}>
          {emptyText}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {sections.map((item) => (
            <div
              key={item.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                flexWrap: "wrap",
                padding: 14,
                borderRadius: 12,
                border: editingId === item.id ? "2px solid #064E3B" : "1px solid rgba(15,23,42,0.1)",
                background: item.active ? "#FFFFFF" : "#F8FAFC",
              }}
            >
              <div style={{ display: "flex", gap: 12, flex: 1, minWidth: 240 }}>
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.titleEn}
                    style={{ width: 64, height: 64, borderRadius: 10, objectFit: "cover", flexShrink: 0 }}
                  />
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 15 }}>{item.titleEn}</strong>
                    {item.titleUr && <span style={{ fontSize: 13, color: "#475569" }}>({item.titleUr})</span>}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 9px",
                        borderRadius: 999,
                        background: item.active ? "#DCFCE7" : "#FEF3C7",
                        color: item.active ? "#166534" : "#92400E",
                      }}
                    >
                      {item.active ? "Live" : "Hidden"}
                    </span>
                    <span style={{ fontSize: 11, color: "#64748B" }}>Order: {item.order}</span>
                  </div>
                  <p style={{ margin: "6px 0 0", fontSize: 13, color: "#475569", whiteSpace: "pre-line", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {item.contentEn}
                  </p>
                </div>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleActive(item)} title={item.active ? "Hide section" : "Publish section"}>
                  {item.active ? <EyeOff size={14} /> : <Eye size={14} />}
                  {item.active ? "Hide" : "Publish"}
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEdit(item)}>
                  <Pencil size={14} /> Edit
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(item)}>
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
