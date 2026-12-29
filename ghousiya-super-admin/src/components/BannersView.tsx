import { FormEvent, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { ExternalLink, ImagePlus, Megaphone, Pencil, Plus, Power, Trash2, X } from "lucide-react";
import { db } from "../firebase";
import type { BannerTarget, LiveBannerRecord } from "../types";
import { uploadImage } from "../utils/imageUpload";

interface BannersViewProps {
  banners: LiveBannerRecord[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

const TARGET_LABELS: Record<BannerTarget, string> = {
  all: "Users App + Area Admins",
  users: "Users App Only",
  area_admins: "Area Admin Panel Only",
};

export function BannersView({ banners, actorUid, actorEmail, onNotify }: BannersViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [target, setTarget] = useState<BannerTarget>("all");
  const [priority, setPriority] = useState(50);
  const [active, setActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setCtaText("");
    setLinkUrl("");
    setImageUrl(null);
    setTarget("all");
    setPriority(50);
    setActive(true);
  };

  const startEdit = (b: LiveBannerRecord) => {
    setEditingId(b.id);
    setTitle(b.title);
    setSubtitle(b.subtitle || "");
    setCtaText(b.ctaText || "");
    setLinkUrl(b.linkUrl || "");
    setImageUrl(b.imageUrl || null);
    setTarget(b.target);
    setPriority(b.priority ?? 50);
    setActive(b.active);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file, 1280);
      setImageUrl(url);
      onNotify("Banner image uploaded.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to upload banner image", true);
    } finally {
      setUploading(false);
    }
  };

  const logAudit = async (action: string, targetId: string, summary: string) => {
    if (!db) return;
    await addDoc(collection(db, "audit_logs"), {
      actorUid,
      actorRole: "super_admin",
      actorEmail,
      action,
      targetCollection: "banners",
      targetId,
      summary,
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      onNotify("Banner title must be at least 2 characters.", true);
      return;
    }
    const cleanLink = linkUrl.trim();
    if (cleanLink && !cleanLink.startsWith("https://")) {
      onNotify("Banner link URL must start with https://", true);
      return;
    }
    const cleanPriority = Math.min(100, Math.max(0, Math.round(Number(priority) || 0)));

    setBusy(true);
    try {
      const payload = {
        title: cleanTitle.slice(0, 120),
        subtitle: subtitle.trim().slice(0, 240) || null,
        imageUrl: imageUrl || null,
        ctaText: ctaText.trim().slice(0, 40) || null,
        linkUrl: cleanLink.slice(0, 500) || null,
        target,
        active,
        priority: cleanPriority,
        createdBy: actorUid,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, "banners", editingId), payload);
        await logAudit("UPDATE_BANNER", editingId, `Updated live banner "${cleanTitle}" (${target})`);
        onNotify("Live banner updated immediately!");
      } else {
        const ref = await addDoc(collection(db, "banners"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await logAudit("CREATE_BANNER", ref.id, `Posted live banner "${cleanTitle}" (${target})`);
        onNotify("Live advertising banner published!");
      }
      resetForm();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save banner", true);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (b: LiveBannerRecord) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "banners", b.id), {
        active: !b.active,
        updatedAt: serverTimestamp(),
      });
      await logAudit(
        !b.active ? "ENABLE_BANNER" : "PAUSE_BANNER",
        b.id,
        `${!b.active ? "Activated" : "Paused"} banner "${b.title}"`
      );
      onNotify(!b.active ? "Banner is now LIVE." : "Banner paused.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update status", true);
    }
  };

  const handleDelete = async (b: LiveBannerRecord) => {
    if (!db) return;
    if (!window.confirm(`Delete banner "${b.title}"?`)) return;
    try {
      await deleteDoc(doc(db, "banners", b.id));
      await logAudit("DELETE_BANNER", b.id, `Deleted banner "${b.title}"`);
      if (editingId === b.id) resetForm();
      onNotify("Banner deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete banner", true);
    }
  };

  const sortedBanners = [...banners].sort((a, b) => {
    if (b.active !== a.active) return b.active ? 1 : -1;
    if ((b.priority ?? 0) !== (a.priority ?? 0)) return (b.priority ?? 0) - (a.priority ?? 0);
    return (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0);
  });

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Live Advertising Banners</h2>
          <p>Publish instant promotional or announcement banners to the Android User App and Area Admin Panel.</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h3 style={{ display: "flex", alignItems: "center", gap: 8, margin: 0 }}>
            <Megaphone size={18} />
            {editingId ? "Edit Live Banner" : "Post New Live Banner"}
          </h3>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>
              <X size={14} /> Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSave}>
          <div className="grid-2" style={{ gap: 14, marginBottom: 12 }}>
            <div className="field">
              <label>Banner Headline *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Ramadan Charity Drive 2027"
                maxLength={120}
                required
              />
            </div>

            <div className="field">
              <label>Target Audience *</label>
              <select value={target} onChange={(e) => setTarget(e.target.value as BannerTarget)}>
                <option value="all">Both (Users App + Area Admin Panel)</option>
                <option value="users">Users Android App Only</option>
                <option value="area_admins">Area Admin Panel Only</option>
              </select>
            </div>
          </div>

          <div className="field" style={{ marginBottom: 12 }}>
            <label>Subtitle / Short Description</label>
            <textarea
              rows={2}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Optional short message displayed beneath the banner headline."
              maxLength={240}
            />
          </div>

          <div className="grid-2" style={{ gap: 14, marginBottom: 12 }}>
            <div className="field">
              <label>Button Text (CTA)</label>
              <input
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="e.g., Learn More"
                maxLength={40}
              />
            </div>

            <div className="field">
              <label>Click Link URL (https://...)</label>
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com"
                maxLength={500}
              />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
            <div className="field">
              <label>Priority (0–100, higher shows first)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label>Banner Image (Cloudinary HD)</label>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <label className="btn btn-outline btn-sm" style={{ cursor: uploading ? "wait" : "pointer" }}>
                  <ImagePlus size={15} /> {uploading ? "Uploading..." : imageUrl ? "Change Image" : "Upload Banner"}
                  <input type="file" accept="image/*" hidden onChange={handleImagePick} disabled={uploading} />
                </label>
                {imageUrl && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setImageUrl(null)}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Live Preview Card */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>
              LIVE PREVIEW
            </div>
            <div
              style={{
                position: "relative",
                borderRadius: 14,
                overflow: "hidden",
                minHeight: 118,
                background: "linear-gradient(135deg, var(--emerald-950) 0%, var(--emerald-800) 60%, var(--gold-500) 100%)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                border: "1px solid var(--gold-400)",
              }}
            >
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="Preview"
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              )}
              <div
                style={{
                  position: "relative",
                  zIndex: 1,
                  width: "100%",
                  padding: "16px 20px",
                  background: imageUrl
                    ? "linear-gradient(90deg, rgba(15,23,42,0.82) 0%, rgba(15,23,42,0.45) 100%)"
                    : "transparent",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ maxWidth: "70%" }}>
                  <span
                    style={{
                      display: "inline-block",
                      fontSize: "0.68rem",
                      fontWeight: 700,
                      letterSpacing: "0.06em",
                      padding: "2px 8px",
                      borderRadius: 99,
                      background: "rgba(212,175,55,0.28)",
                      border: "1px solid rgba(212,175,55,0.65)",
                      color: "#fde68a",
                      marginBottom: 6,
                    }}
                  >
                    SPONSORED • {TARGET_LABELS[target].toUpperCase()}
                  </span>
                  <div style={{ fontSize: "1.1rem", fontWeight: 700 }}>
                    {title.trim() || "Your Banner Headline"}
                  </div>
                  {(subtitle.trim() || !title.trim()) && (
                    <div style={{ fontSize: "0.86rem", opacity: 0.9, marginTop: 3 }}>
                      {subtitle.trim() || "Short promotional message appears here in real time."}
                    </div>
                  )}
                </div>
                {(ctaText.trim() || linkUrl.trim()) && (
                  <span
                    style={{
                      padding: "8px 14px",
                      borderRadius: 10,
                      background: "#d4af37",
                      color: "#062c22",
                      fontWeight: 700,
                      fontSize: "0.84rem",
                    }}
                  >
                    {ctaText.trim() || "Open"}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontWeight: 600 }}>
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
              Publish live immediately
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy || uploading}>
              <Plus size={16} /> {busy ? "Saving..." : editingId ? "Save Changes" : "Publish Banner"}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3>All Banners ({banners.length})</h3>
        {sortedBanners.length === 0 ? (
          <div className="empty-state">No advertising banners posted yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Banner</th>
                  <th>Audience</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedBanners.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {b.imageUrl && (
                          <img
                            src={b.imageUrl}
                            alt={b.title}
                            style={{ width: 64, height: 38, objectFit: "cover", borderRadius: 6, flexShrink: 0 }}
                          />
                        )}
                        <div>
                          <div style={{ fontWeight: 700 }}>{b.title}</div>
                          {b.subtitle && <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>{b.subtitle}</div>}
                          {b.linkUrl && b.linkUrl.trim().startsWith("https://") && (
                            <a
                              href={b.linkUrl.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: 4, color: "var(--emerald-700)" }}
                            >
                              <ExternalLink size={12} /> {b.ctaText || b.linkUrl}
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td><span className="pill pill-neutral">{TARGET_LABELS[b.target]}</span></td>
                    <td>
                      <span className={`pill ${b.active ? "pill-ok" : "pill-warn"}`}>
                        {b.active ? "LIVE" : "Paused"}
                      </span>
                    </td>
                    <td>{b.priority ?? 0}</td>
                    <td>
                      <div className="actions-row">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleActive(b)} title={b.active ? "Pause" : "Go Live"}>
                          <Power size={14} /> {b.active ? "Pause" : "Live"}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(b)} title="Edit">
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(b)} title="Delete">
                          <Trash2 size={14} />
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
