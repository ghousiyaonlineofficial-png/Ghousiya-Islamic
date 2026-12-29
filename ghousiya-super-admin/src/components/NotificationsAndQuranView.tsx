import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Bell, BookOpenCheck, CalendarDays, Download, Edit3, ImagePlus, Megaphone, RefreshCw, Save, Send, ShieldCheck, Trash2, UploadCloud, X } from "lucide-react";
import { db, functions, isFunctionUnavailableError } from "../firebase";
import type { SuperStrings } from "../i18n";
import type {
  AreaItem,
  AuditLogEntry,
  BrandingSettings,
  GlobalHijriSettings,
  GlobalNotificationSettings,
  IslamicLibraryItem,
  Language,
  Masjid,
  QuranSourceSettings,
  QuranSurahRecord,
  SystemNotificationRecord,
} from "../types";
import { uploadImage } from "../utils/imageUpload";
import { normalizeAndUploadSurahsJson } from "../utils/libraryUpload";
import { IslamicLibraryManager } from "./IslamicLibraryManager";
import { MasjidPosterModal } from "./MasjidPosterModal";
import { SurahCopyPasteManager } from "./SurahCopyPasteManager";

const HIJRI_MONTHS_EN = [
  "Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani",
  "Jumada al-Ula", "Jumada al-Thani", "Rajab", "Sha'ban",
  "Ramadan", "Shawwal", "Dhul Qa'dah", "Dhul Hijjah",
];

function computeHijriPreview(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  let y = d.getFullYear();
  let m = d.getMonth() + 1;
  const day = d.getDate();
  if (m < 3) { y -= 1; m += 12; }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
  const z = Math.floor(jd + 0.5);
  let l = z - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const hm = Math.min(12, Math.max(1, Math.floor((24 * l) / 709)));
  const hd = Math.min(30, Math.max(1, l - Math.floor((709 * hm) / 24)));
  const hy = 30 * n + j - 30;
  return `${hd} ${HIJRI_MONTHS_EN[hm - 1]} ${hy} AH`;
}

export function HijriCalendarView({
  hijri,
  auditLogs,
  actorUid,
  actorEmail,
  onNotify,
  t,
}: {
  hijri: GlobalHijriSettings;
  auditLogs: AuditLogEntry[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
  t: SuperStrings;
}) {
  const [offset, setOffset] = useState(hijri.globalOffset);
  const [maxPersonal, setMaxPersonal] = useState(hijri.maxPersonalOffset ?? 2);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setOffset(hijri.globalOffset);
    setMaxPersonal(hijri.maxPersonalOffset ?? 2);
  }, [hijri.globalOffset, hijri.maxPersonalOffset]);

  const history = auditLogs.filter((l) => l.targetId === "hijri_global" || l.action.includes("HIJRI"));

  const handleSave = async () => {
    if (!db) return;
    setBusy(true);
    try {
      const nextGlobal = Math.max(-3, Math.min(3, Math.trunc(offset)));
      const nextMax = Math.max(0, Math.min(3, Math.trunc(maxPersonal)));
      await setDoc(doc(db, "app_settings", "hijri_global"), {
        globalOffset: nextGlobal,
        maxPersonalOffset: nextMax,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "UPDATE_HIJRI_GLOBAL",
        targetCollection: "app_settings",
        targetId: "hijri_global",
        summary: `Updated global Hijri offset to ${nextGlobal} (max personal: ±${nextMax})`,
        previousValues: { globalOffset: hijri.globalOffset, maxPersonalOffset: hijri.maxPersonalOffset ?? 2 },
        newValues: { globalOffset: nextGlobal, maxPersonalOffset: nextMax },
        createdAt: serverTimestamp(),
      });
      onNotify("Global Hijri date settings saved.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save Hijri settings.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{t.hijriTitle}</h2>
          <p>{t.hijriSub}</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card gold">
          <div className="stat-label">{t.currentHijriDate}</div>
          <div className="stat-value" style={{ fontSize: "1.45rem" }}>{computeHijriPreview(offset)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t.globalOffset}</div>
          <div className="stat-value">{offset > 0 ? `+${offset}` : offset} d</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">{t.maxPersonalOffset}</div>
          <div className="stat-value">±{maxPersonal} d</div>
        </div>
      </div>

      <div className="card">
        <h3><CalendarDays size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />{t.hijriTitle}</h3>
        <div className="form-grid">
          <div className="field">
            <label>{t.globalOffset}</label>
            <select value={offset} onChange={(e) => setOffset(Number(e.target.value))}>
              {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
                <option key={v} value={v}>{v > 0 ? `+${v} day(s)` : `${v} day(s)`}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>{t.maxPersonalOffset}</label>
            <select value={maxPersonal} onChange={(e) => setMaxPersonal(Number(e.target.value))}>
              {[0, 1, 2, 3].map((v) => (
                <option key={v} value={v}>±{v} day(s)</option>
              ))}
            </select>
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={handleSave}>
            <Save size={16} /> {t.save}
          </button>
        </div>
      </div>

      <div className="card">
        <h3>{t.hijriHistory}</h3>
        {history.length === 0 ? (
          <div className="empty-state">No Hijri date adjustments recorded yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Action</th><th>Summary</th><th>Prev → New</th><th>Time</th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td><span className="pill pill-neutral">{h.action}</span></td>
                    <td>{h.summary}</td>
                    <td style={{ fontSize: "0.75rem", fontFamily: "ui-monospace, monospace" }}>
                      {h.previousValues ? JSON.stringify(h.previousValues) : "—"} → {h.newValues ? JSON.stringify(h.newValues) : "—"}
                    </td>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.8rem", color: "var(--muted)" }}>
                      {h.createdAt?.toDate ? h.createdAt.toDate().toLocaleString() : "—"}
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

export function NotificationsView({
  notifications,
  sentList,
  areas,
  masjids = [],
  branding,
  actorUid,
  actorEmail,
  onNotify,
  t,
}: {
  notifications: GlobalNotificationSettings;
  sentList: SystemNotificationRecord[];
  areas: AreaItem[];
  masjids?: Masjid[];
  branding?: BrandingSettings;
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
  t: SuperStrings;
}) {
  const [notif, setNotif] = useState<GlobalNotificationSettings>(notifications);
  const [editingNotice, setEditingNotice] = useState<SystemNotificationRecord | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<"general" | "prayer" | "ramadan">("general");
  const [audience, setAudience] = useState<"all" | "area">("all");
  const [areaId, setAreaId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState<"queued" | "published" | "sent" | "failed">("published");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [showPosterStudio, setShowPosterStudio] = useState(false);
  const [busy, setBusy] = useState(false);
  const formCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNotif({ ...notifications, ramadanNotificationsAllowed: notifications.ramadanNotificationsAllowed ?? true });
  }, [
    notifications.notificationsEnabled,
    notifications.fajrAllowed,
    notifications.zuhrAllowed,
    notifications.asrAllowed,
    notifications.maghribAllowed,
    notifications.ishaAllowed,
    notifications.ramadanNotificationsAllowed,
  ]);

  const savePolicies = async () => {
    if (!db) return;
    setBusy(true);
    try {
      await setDoc(doc(db, "app_settings", "notifications_global"), {
        notificationsEnabled: notif.notificationsEnabled,
        fajrAllowed: notif.fajrAllowed,
        zuhrAllowed: notif.zuhrAllowed,
        asrAllowed: notif.asrAllowed,
        maghribAllowed: notif.maghribAllowed,
        ishaAllowed: notif.ishaAllowed,
        ramadanNotificationsAllowed: notif.ramadanNotificationsAllowed ?? true,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "UPDATE_NOTIFICATIONS_GLOBAL",
        targetCollection: "app_settings",
        targetId: "notifications_global",
        summary: `Updated global notifications (master=${notif.notificationsEnabled})`,
        previousValues: { notificationsEnabled: notifications.notificationsEnabled },
        newValues: {
          notificationsEnabled: notif.notificationsEnabled,
          ramadanNotificationsAllowed: notif.ramadanNotificationsAllowed ?? true,
        },
        createdAt: serverTimestamp(),
      });
      onNotify("Global notification policies saved.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save notification settings.", true);
    } finally {
      setBusy(false);
    }
  };

  const resetNoticeForm = () => {
    setEditingNotice(null);
    setTitle("");
    setBody("");
    setCategory("general");
    setAudience("all");
    setAreaId("");
    setImageUrl("");
    setDeliveryStatus("published");
  };

  const startEditNotice = (n: SystemNotificationRecord) => {
    setEditingNotice(n);
    setTitle(n.title);
    setBody(n.body);
    setCategory(n.category);
    setAudience(n.audience);
    setAreaId(n.areaId || "");
    setImageUrl(n.imageUrl || "");
    setDeliveryStatus(n.deliveryStatus || "published");
    window.requestAnimationFrame(() => {
      formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadImage(file, 1280);
      setImageUrl(url);
      onNotify("Notification image uploaded.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Image upload failed.", true);
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const sanitizeImageUrl = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("https://") || trimmed.startsWith("data:image/")) {
      return trimmed.slice(0, 280000);
    }
    throw new Error("Image URL must start with https:// or be uploaded via the image picker.");
  };

  const deleteNotice = async (n: SystemNotificationRecord) => {
    if (!db || !window.confirm(`Delete notification "${n.title}"?`)) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, "system_notifications", n.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_NOTIFICATION",
        targetCollection: "system_notifications",
        targetId: n.id,
        areaId: n.areaId || null,
        summary: `Deleted notification: ${n.title}`,
        previousValues: { title: n.title, audience: n.audience, category: n.category },
        createdAt: serverTimestamp(),
      });
      if (editingNotice?.id === n.id) resetNoticeForm();
      onNotify("Notification deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete notification.", true);
    } finally {
      setBusy(false);
    }
  };

  const publishNotice = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim().slice(0, 120);
    const cleanBody = body.trim().slice(0, 600);
    if (cleanTitle.length < 2 || cleanBody.length < 2) {
      onNotify("Title and message must be at least 2 characters.", true);
      return;
    }
    let cleanImage: string | null = null;
    try {
      cleanImage = sanitizeImageUrl(imageUrl);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Invalid image URL.", true);
      return;
    }
    if (audience === "area" && !areaId.trim()) {
      onNotify("Please select a target area for an area-specific notification.", true);
      return;
    }
    const foundArea = areas.find((a) => a.id === areaId);
    setBusy(true);
    try {
      if (editingNotice && db) {
        await updateDoc(doc(db, "system_notifications", editingNotice.id), {
          title: cleanTitle,
          body: cleanBody,
          audience,
          category,
          areaId: audience === "area" ? areaId : null,
          areaName: audience === "area" ? foundArea?.nameEn || areaId : null,
          imageUrl: cleanImage,
          deliveryStatus,
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "UPDATE_NOTIFICATION",
          targetCollection: "system_notifications",
          targetId: editingNotice.id,
          areaId: audience === "area" ? areaId : null,
          summary: `Updated notification: ${cleanTitle}`,
          previousValues: {
            title: editingNotice.title,
            audience: editingNotice.audience,
            category: editingNotice.category,
            deliveryStatus: editingNotice.deliveryStatus,
          },
          newValues: { title: cleanTitle, audience, category, deliveryStatus },
          createdAt: serverTimestamp(),
        });
        resetNoticeForm();
        onNotify("Notification updated live across Web & Android.");
        return;
      }

      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "publishSystemNotification");
          await fn({
            title: cleanTitle,
            body: cleanBody,
            category,
            audience,
            areaId: audience === "area" ? areaId : null,
            areaName: audience === "area" ? foundArea?.nameEn || areaId : null,
            imageUrl: cleanImage || null,
          });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled && db) {
        const ref = await addDoc(collection(db, "system_notifications"), {
          title: cleanTitle,
          body: cleanBody,
          audience,
          category,
          areaId: audience === "area" ? areaId : null,
          areaName: audience === "area" ? foundArea?.nameEn || areaId : null,
          imageUrl: cleanImage,
          deliveryStatus: "published",
          sentBy: actorUid,
          createdAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "PUBLISH_NOTIFICATION",
          targetCollection: "system_notifications",
          targetId: ref.id,
          areaId: audience === "area" ? areaId : null,
          summary: `Published ${category} notification (${audience}): ${cleanTitle}`,
          newValues: { title: cleanTitle, audience, category },
          createdAt: serverTimestamp(),
        });
      }
      resetNoticeForm();
      onNotify("Notification published.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to publish notification.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{t.notifTitle}</h2>
          <p>{t.notifSub}</p>
        </div>
      </div>

      <div className="card">
        <h3><Bell size={18} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />Global Prayer &amp; Ramadan Controls</h3>
        {[
          { key: "notificationsEnabled", label: "Master Notification System Enabled" },
          { key: "fajrAllowed", label: "Allow Fajr Notifications" },
          { key: "zuhrAllowed", label: "Allow Zuhr Notifications" },
          { key: "asrAllowed", label: "Allow Asr Notifications" },
          { key: "maghribAllowed", label: "Allow Maghrib Notifications" },
          { key: "ishaAllowed", label: "Allow Isha Notifications" },
          { key: "ramadanNotificationsAllowed", label: "Allow Ramadan Sehri / Iftar Alerts" },
        ].map((item) => {
          const k = item.key as keyof Pick<
            GlobalNotificationSettings,
            | "notificationsEnabled"
            | "fajrAllowed"
            | "zuhrAllowed"
            | "asrAllowed"
            | "maghribAllowed"
            | "ishaAllowed"
            | "ramadanNotificationsAllowed"
          >;
          return (
            <div className="switch-row" key={item.key}>
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={Boolean(notif[k] ?? true)}
                onChange={(e) => setNotif((prev) => ({ ...prev, [k]: e.target.checked }))}
                style={{ width: 20, height: 20, accentColor: "var(--emerald-800)" }}
              />
            </div>
          );
        })}
        <p style={{ color: "var(--muted)", fontSize: "0.8rem", marginTop: 12 }}>
          Android notification permissions and device Do-Not-Disturb settings are always respected on user devices.
        </p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={savePolicies}>
          <Save size={16} /> {t.save}
        </button>
      </div>

      <div
        ref={formCardRef}
        className="card"
        style={editingNotice ? { border: "2px solid var(--gold-500, #c89b3c)" } : undefined}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>
            {editingNotice ? `Edit Notification — ${editingNotice.title}` : t.broadcastTitle}
          </h3>
          {editingNotice && <span className="pill pill-warn">Editing Mode</span>}
        </div>
        <form onSubmit={publishNotice}>
          <div className="form-grid">
            <div className="field">
              <label>Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} minLength={2} maxLength={120} required />
            </div>
            <div className="field">
              <label>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as "general" | "prayer" | "ramadan")}>
                <option value="general">General</option>
                <option value="prayer">Prayer Timing</option>
                <option value="ramadan">Ramadan</option>
              </select>
            </div>
            <div className="field">
              <label>Target Audience</label>
              <select value={audience} onChange={(e) => setAudience(e.target.value as "all" | "area")}>
                <option value="all">{t.audienceAll}</option>
                <option value="area">{t.audienceArea}</option>
              </select>
            </div>
            {audience === "area" && (
              <div className="field">
                <label>Area</label>
                <select value={areaId} onChange={(e) => setAreaId(e.target.value)} required>
                  <option value="">-- Select Area --</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>{a.nameEn} ({a.city})</option>
                  ))}
                </select>
              </div>
            )}
            {editingNotice && (
              <div className="field">
                <label>Delivery Status</label>
                <select
                  value={deliveryStatus}
                  onChange={(e) =>
                    setDeliveryStatus(e.target.value as "queued" | "published" | "sent" | "failed")
                  }
                >
                  <option value="published">Published</option>
                  <option value="sent">Sent</option>
                  <option value="queued">Queued</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            )}
            <div className="field" style={{ gridColumn: "span 2" }}>
              <label>Attachment Image URL (optional https:// or upload)</label>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... (optional announcement banner)"
                  style={{ flex: 1, minWidth: 220 }}
                />
                <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                  <ImagePlus size={15} /> {uploadingImg ? "Uploading..." : "Upload Image"}
                  <input type="file" accept="image/*" hidden onChange={handleImageUpload} disabled={uploadingImg || busy} />
                </label>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowPosterStudio(true)}
                  disabled={uploadingImg || busy}
                >
                  <Megaphone size={15} /> Create Masjid Aelan Poster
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
                  alt="Notification attachment preview"
                  style={{ marginTop: 8, maxHeight: 160, borderRadius: 10, objectFit: "contain", border: "1px solid var(--border)", background: "var(--emerald-950)" }}
                />
              )}
            </div>
          </div>
          <div className="field" style={{ marginTop: 12 }}>
            <label>Message</label>
            <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} minLength={2} maxLength={600} required />
          </div>
          <div className="actions-row" style={{ marginTop: 12 }}>
            <button type="submit" className="btn btn-gold" disabled={busy || uploadingImg}>
              {editingNotice ? <Save size={15} /> : <Send size={15} />}
              {editingNotice ? ` ${t.save} Changes` : ` ${t.sendNotification}`}
            </button>
            {editingNotice && (
              <button type="button" className="btn btn-outline" onClick={resetNoticeForm}>
                <X size={15} /> {t.cancel}
              </button>
            )}
          </div>
        </form>
      </div>

      {showPosterStudio && (
        <MasjidPosterModal
          masjid={masjids[0] || null}
          masjids={masjids}
          areas={areas}
          branding={branding}
          initialMode="announcement"
          onUsePosterImage={(payload) => {
            setImageUrl(payload.imageUrl);
            if (!title.trim()) setTitle(payload.title);
            if (!body.trim()) setBody(payload.body);
            setCategory(payload.category);
            if (payload.areaId) {
              setAudience("area");
              setAreaId(payload.areaId);
            }
          }}
          onClose={() => setShowPosterStudio(false)}
          onNotify={onNotify}
        />
      )}

      <div className="card">
        <h3>{t.deliveryHistory} ({sentList.length})</h3>
        {sentList.length === 0 ? (
          <div className="empty-state">No system notifications published yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Title &amp; Message</th><th>Category</th><th>Audience</th><th>Delivery</th><th>Time</th><th>Actions</th></tr></thead>
              <tbody>
                {sentList.map((n) => (
                  <tr key={n.id} style={editingNotice?.id === n.id ? { background: "rgba(200, 155, 60, 0.08)" } : undefined}>
                    <td>
                      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                        {n.imageUrl && (n.imageUrl.startsWith("https://") || n.imageUrl.startsWith("data:image/")) && (
                          <img
                            src={n.imageUrl}
                            alt={n.title}
                            style={{ width: 44, height: 44, borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
                          />
                        )}
                        <div>
                          <strong>{n.title}</strong>
                          <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>{n.body}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className="pill pill-neutral">{n.category}</span></td>
                    <td>{n.audience === "all" ? t.audienceAll : n.areaName || n.areaId}</td>
                    <td>
                      <span className={`pill ${n.deliveryStatus === "failed" ? "pill-danger" : n.deliveryStatus === "queued" ? "pill-warn" : "pill-ok"}`}>
                        {n.deliveryStatus}
                      </span>
                    </td>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.78rem", color: "var(--muted)" }}>
                      <div>{n.createdAt?.toDate ? n.createdAt.toDate().toLocaleString() : "—"}</div>
                      {n.updatedAt?.toDate && (
                        <div style={{ fontSize: "0.72rem", color: "var(--emerald-800)" }}>
                          Updated: {n.updatedAt.toDate().toLocaleDateString()}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="actions-row">
                        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => startEditNotice(n)}>
                          <Edit3 size={13} /> {t.edit}
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => deleteNotice(n)} title={t.delete}>
                          <Trash2 size={13} /> {t.delete}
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

export function QuranManagementView({
  quran,
  libraryItems,
  customSurahs = [],
  branding,
  lang,
  actorUid,
  actorEmail,
  onNotify,
  t,
}: {
  quran: QuranSourceSettings;
  libraryItems: IslamicLibraryItem[];
  customSurahs?: QuranSurahRecord[];
  branding?: BrandingSettings;
  lang: Language;
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
  t: SuperStrings;
}) {
  const [sourceId, setSourceId] = useState(quran.sourceId || "quran-uthmani");
  const [sourceUrl, setSourceUrl] = useState(quran.sourceUrl || "https://api.alquran.cloud/v1/quran/quran-uthmani");
  const [checksum, setChecksum] = useState(quran.checksumSha256 || "");
  const [surahsJsonUrl, setSurahsJsonUrl] = useState(quran.surahsJsonUrl || "");
  const [surahsFileName, setSurahsFileName] = useState(quran.surahsFileName || "");
  const [surahsUploadedAt, setSurahsUploadedAt] = useState(quran.surahsUploadedAt || "");
  const [surahCount, setSurahCount] = useState(quran.surahCount || 114);
  const [paraCount, setParaCount] = useState(quran.paraCount || 30);
  const [ayahCount, setAyahCount] = useState(quran.ayahCount || 6236);
  const [arabicVerified, setArabicVerified] = useState(quran.arabicOnlyVerified ?? true);
  const [published, setPublished] = useState(quran.published ?? true);
  const [busy, setBusy] = useState(false);
  const [uploadingSurahs, setUploadingSurahs] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const surahsFileRef = useRef<HTMLInputElement | null>(null);
  const ur = lang === "ur";

  useEffect(() => {
    setSourceId(quran.sourceId || "quran-uthmani");
    setSourceUrl(quran.sourceUrl || "https://api.alquran.cloud/v1/quran/quran-uthmani");
    setChecksum(quran.checksumSha256 || "");
    setSurahsJsonUrl(quran.surahsJsonUrl || "");
    setSurahsFileName(quran.surahsFileName || "");
    setSurahsUploadedAt(quran.surahsUploadedAt || "");
    setSurahCount(quran.surahCount || 114);
    setParaCount(quran.paraCount || 30);
    setAyahCount(quran.ayahCount || 6236);
    setArabicVerified(quran.arabicOnlyVerified ?? true);
    setPublished(quran.published ?? true);
  }, [quran]);

  const persistQuranSource = async (overrides?: {
    surahsJsonUrl?: string | null;
    surahsFileName?: string | null;
    surahsUploadedAt?: string | null;
    surahCount?: number;
    paraCount?: number;
    ayahCount?: number;
    checksumSha256?: string;
    published?: boolean;
  }) => {
    if (!db) return;
    const nextUrl = overrides?.surahsJsonUrl !== undefined ? (overrides.surahsJsonUrl || "") : surahsJsonUrl;
    const nextFile = overrides?.surahsFileName !== undefined ? (overrides.surahsFileName || "") : surahsFileName;
    const nextUploadedAt = overrides?.surahsUploadedAt !== undefined ? (overrides.surahsUploadedAt || "") : surahsUploadedAt;
    const nextSurahCount = overrides?.surahCount ?? surahCount;
    const nextParaCount = overrides?.paraCount ?? paraCount;
    const nextAyahCount = overrides?.ayahCount ?? ayahCount;
    const nextChecksum = (overrides?.checksumSha256 ?? checksum).trim().slice(0, 128);
    const nextPublished = overrides?.published ?? published;

    await setDoc(doc(db, "app_settings", "quran_source"), {
      sourceId: sourceId.trim().slice(0, 80) || "quran-uthmani",
      sourceUrl: sourceUrl.trim().slice(0, 240),
      surahCount: Math.max(1, Math.min(114, Math.round(nextSurahCount))),
      paraCount: Math.max(1, Math.min(30, Math.round(nextParaCount))),
      ayahCount: Math.max(1, Math.min(7000, Math.round(nextAyahCount))),
      surahsJsonUrl: nextUrl.trim().slice(0, 500) || null,
      surahsFileName: nextFile.trim().slice(0, 180) || null,
      surahsUploadedAt: nextUploadedAt.trim().slice(0, 60) || null,
      arabicOnlyVerified: arabicVerified,
      checksumSha256: nextChecksum,
      published: nextPublished,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });

    await addDoc(collection(db, "audit_logs"), {
      actorUid,
      actorRole: "super_admin",
      actorEmail,
      action: overrides?.surahsJsonUrl ? "UPLOAD_114_SURAHS" : "VERIFY_QURAN_SOURCE",
      targetCollection: "app_settings",
      targetId: "quran_source",
      summary: `${overrides?.surahsJsonUrl ? "Published uploaded 114 Surahs" : "Updated Quran source"} (${nextSurahCount} Surahs, ${nextAyahCount} Ayahs, published=${nextPublished})`,
      newValues: { sourceId, surahCount: nextSurahCount, paraCount: nextParaCount, ayahCount: nextAyahCount, published: nextPublished },
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  const handleUploadSurahsFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".json") && file.type !== "application/json") {
      onNotify(ur ? "براہِ کرم صرف .json فائل منتخب کریں۔" : "Please choose a valid .json Quran file.", true);
      e.target.value = "";
      return;
    }
    setUploadingSurahs(true);
    setUploadStatus(ur ? "فائل پڑھی جا رہی ہے..." : "Reading JSON file...");
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as unknown;
      const result = await normalizeAndUploadSurahsJson(parsed, file.name, (label) => setUploadStatus(label));
      const uploadedAt = new Date().toISOString();
      setSurahsJsonUrl(result.url);
      setSurahsFileName(result.fileName);
      setSurahsUploadedAt(uploadedAt);
      setSurahCount(result.surahCount);
      setParaCount(result.paraCount);
      setAyahCount(result.ayahCount);
      setChecksum(result.checksumSha256);
      await persistQuranSource({
        surahsJsonUrl: result.url,
        surahsFileName: result.fileName,
        surahsUploadedAt: uploadedAt,
        surahCount: result.surahCount,
        paraCount: result.paraCount,
        ayahCount: result.ayahCount,
        checksumSha256: result.checksumSha256,
        published: true,
      });
      setPublished(true);
      setUploadStatus("");
      onNotify(
        ur
          ? `${result.surahCount} سورتیں (${result.ayahCount} آیات) کامیابی سے اپ لوڈ اور لائیو شائع ہو گئیں!`
          : `Uploaded & published ${result.surahCount} Surahs (${result.ayahCount} Ayahs) live for Web & Android!`
      );
    } catch (err: unknown) {
      setUploadStatus("");
      onNotify(err instanceof Error ? err.message : "Failed to upload Surahs JSON.", true);
    } finally {
      setUploadingSurahs(false);
      e.target.value = "";
    }
  };

  const handleFetchAndPublish114 = async () => {
    const targetUrl = sourceUrl.trim() || "https://api.alquran.cloud/v1/quran/quran-uthmani";
    if (!targetUrl.startsWith("https://")) {
      onNotify(ur ? "درست HTTPS لنک درج کریں۔" : "Source URL must start with https://", true);
      return;
    }
    setUploadingSurahs(true);
    setUploadStatus(ur ? "114 سورتیں ڈاؤنلوڈ ہو رہی ہیں..." : "Fetching 114 Surahs...");
    try {
      const res = await fetch(targetUrl);
      if (!res.ok) throw new Error(`Source fetch failed (HTTP ${res.status}).`);
      const parsed = (await res.json()) as unknown;
      const result = await normalizeAndUploadSurahsJson(
        parsed,
        `${(sourceId.trim() || "quran_uthmani").replace(/[^a-zA-Z0-9_-]+/g, "_")}_114_surahs.json`,
        (label) => setUploadStatus(label)
      );
      const uploadedAt = new Date().toISOString();
      setSurahsJsonUrl(result.url);
      setSurahsFileName(result.fileName);
      setSurahsUploadedAt(uploadedAt);
      setSurahCount(result.surahCount);
      setParaCount(result.paraCount);
      setAyahCount(result.ayahCount);
      setChecksum(result.checksumSha256);
      await persistQuranSource({
        surahsJsonUrl: result.url,
        surahsFileName: result.fileName,
        surahsUploadedAt: uploadedAt,
        surahCount: result.surahCount,
        paraCount: result.paraCount,
        ayahCount: result.ayahCount,
        checksumSha256: result.checksumSha256,
        published: true,
      });
      setPublished(true);
      setUploadStatus("");
      onNotify(
        ur
          ? `آفیشل ${result.surahCount} سورتیں (${result.ayahCount} آیات) لائیو اپ لوڈ کر دی گئیں!`
          : `Official ${result.surahCount} Surahs (${result.ayahCount} Ayahs) uploaded & published live!`
      );
    } catch (err: unknown) {
      setUploadStatus("");
      onNotify(err instanceof Error ? err.message : "Failed to fetch & publish 114 Surahs.", true);
    } finally {
      setUploadingSurahs(false);
    }
  };

  const handleClearSurahsFile = async () => {
    if (!window.confirm(ur ? "اپ لوڈ کی گئی 114 سورتوں کی فائل ہٹائیں؟" : "Remove the uploaded 114 Surahs JSON file?")) return;
    setBusy(true);
    try {
      await persistQuranSource({
        surahsJsonUrl: null,
        surahsFileName: null,
        surahsUploadedAt: null,
      });
      setSurahsJsonUrl("");
      setSurahsFileName("");
      setSurahsUploadedAt("");
      onNotify(ur ? "اپ لوڈ فائل ہٹا دی گئی۔" : "Uploaded 114 Surahs file removed.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to remove file.", true);
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    if (published && !arabicVerified) {
      onNotify("Confirm Arabic-only verification before publishing the Quran source.", true);
      return;
    }
    setBusy(true);
    try {
      await persistQuranSource();
      onNotify(ur ? "قرآن 114 سورتوں کی سیٹنگ محفوظ ہو گئی۔" : "Quran 114 Surahs settings saved live.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save Quran source record.", true);
    } finally {
      setBusy(false);
    }
  };

  const quranLibraryCount = libraryItems.filter(
    (item) => item.category === "quran_arabic" || item.category === "quran_translation"
  ).length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{t.quranTitle}</h2>
          <p>{t.quranSub}</p>
        </div>
      </div>

      <div className="alert alert-ok" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <ShieldCheck size={18} />
        <span>
          <strong>Super Admin Controlled Quran:</strong> Android aur Web App ke Quran section mein sirf wahi Arabic &amp; Translation files show hoti hain jo aap neeche add aur activate karte hain ({quranLibraryCount} active/saved items).
        </span>
      </div>

      <IslamicLibraryManager
        mode="quran"
        items={libraryItems}
        branding={branding}
        actorUid={actorUid}
        actorEmail={actorEmail}
        lang={lang}
        onNotify={onNotify}
      />

      <SurahCopyPasteManager
        customSurahs={customSurahs}
        actorUid={actorUid}
        actorEmail={actorEmail}
        lang={lang}
        onNotify={onNotify}
      />

      <div className="stats-grid" style={{ marginTop: 20 }}>
        <div className="stat-card"><div className="stat-label">{t.surahsLabel}</div><div className="stat-value">{surahCount}</div></div>
        <div className="stat-card"><div className="stat-label">{t.parasLabel}</div><div className="stat-value">{paraCount}</div></div>
        <div className="stat-card gold"><div className="stat-label">{t.ayahsLabel}</div><div className="stat-value">{ayahCount.toLocaleString()}</div></div>
      </div>

      <div className="card" style={{ border: "1px solid var(--gold-500, #c89b3c)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
              <BookOpenCheck size={18} />
              {ur ? "مکمل 114 سورتیں اپ لوڈ اور پبلش کریں (Super Admin)" : "Read 114 Surahs — Super Admin Upload"}
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: "0.84rem", color: "var(--muted)" }}>
              {ur
                ? "اپنی 114 سورتوں کی JSON فائل اپ لوڈ کریں یا ایک کلک پر آفیشل عثمانی عربی 114 سورتیں ویب اور اینڈرائیڈ ایپ پر لائیو شائع کریں۔"
                : "Upload your own 114 Surahs JSON file, or fetch & publish the verified Arabic Uthmani edition live to both Web & Android."}
            </p>
          </div>
          <span className={`pill ${surahsJsonUrl && published ? "pill-approved" : published ? "pill-warn" : "pill-neutral"}`}>
            {surahsJsonUrl && published
              ? ur ? "لائیو اپ لوڈ شدہ ✓" : "Published Live ✓"
              : !published
                ? ur ? "خفیہ (Unpublished)" : "Unpublished / Hidden"
                : ur ? "ڈیفالٹ فعال" : "Using Default Fallback"}
          </span>
        </div>

        <div
          style={{
            border: "2px dashed var(--emerald-800)",
            background: "rgba(15, 81, 50, 0.04)",
            borderRadius: 14,
            padding: 16,
            marginBottom: 16,
            display: "grid",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <label className="btn btn-primary" style={{ cursor: uploadingSurahs ? "wait" : "pointer" }}>
              <UploadCloud size={16} />
              {uploadingSurahs
                ? uploadStatus || (ur ? "اپ لوڈ ہو رہا ہے..." : "Uploading...")
                : ur
                  ? "114 سورتیں JSON اپ لوڈ کریں"
                  : "Upload 114 Surahs JSON"}
              <input
                ref={surahsFileRef}
                type="file"
                accept=".json,application/json"
                hidden
                disabled={uploadingSurahs || busy}
                onChange={handleUploadSurahsFile}
              />
            </label>

            <button
              type="button"
              className="btn btn-gold"
              disabled={uploadingSurahs || busy}
              onClick={() => void handleFetchAndPublish114()}
            >
              <RefreshCw size={15} />
              {ur ? "آفیشل 114 سورتیں خودکار اپ لوڈ کریں" : "Fetch & Publish Official 114 Surahs"}
            </button>

            {surahsJsonUrl && (
              <>
                <a
                  href={surahsJsonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  <Download size={14} /> {ur ? "JSON ڈاؤنلوڈ" : "Download JSON"}
                </a>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={busy || uploadingSurahs}
                  onClick={() => void handleClearSurahsFile()}
                >
                  <Trash2 size={14} /> {ur ? "ہٹائیں" : "Remove"}
                </button>
              </>
            )}
          </div>

          {surahsJsonUrl && (
            <div style={{ fontSize: "0.82rem", color: "var(--muted)", display: "flex", flexWrap: "wrap", gap: 10 }}>
              <strong style={{ color: "var(--emerald-900)" }}>
                {surahsFileName || "quran_114_surahs.json"}
              </strong>
              <span>• {surahCount} Surahs, {paraCount} Paras, {ayahCount.toLocaleString()} Ayahs</span>
              {surahsUploadedAt && (
                <span>• {new Date(surahsUploadedAt).toLocaleString()}</span>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSave}>
          <div className="form-grid">
            <div className="field">
              <label>Edition / Source ID</label>
              <input value={sourceId} onChange={(e) => setSourceId(e.target.value)} required />
            </div>
            <div className="field">
              <label>Verified Source URL</label>
              <input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} required />
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <label>Asset Integrity SHA-256 Checksum (auto-computed on upload)</label>
              <input value={checksum} onChange={(e) => setChecksum(e.target.value)} placeholder="SHA-256 hash of 114 Surahs JSON" />
            </div>
          </div>
          <div className="checkbox-row">
            <label className="check-label">
              <input type="checkbox" checked={arabicVerified} onChange={(e) => setArabicVerified(e.target.checked)} />
              Arabic-Only Text Verified (no alterations)
            </label>
            <label className="check-label">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              {ur ? "ویب اور اینڈرائیڈ ایپ پر 114 سورتیں دکھائیں (Published)" : "Published & Visible on Web App & Android App"}
            </label>
          </div>
          <div style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy || uploadingSurahs}>
              <Save size={16} /> {t.verifyPublish}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
