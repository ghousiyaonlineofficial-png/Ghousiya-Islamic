import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  ImagePlus,
  MessageCircle,
  Search,
  Send,
  Shield,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { db } from "../firebase";
import type {
  AdminChatContact,
  AdminDirectMessage,
  AdminDirectThread,
  AreaAdminRecord,
  Language,
  SuperAdminRecord,
} from "../types";
import { uploadImage } from "../utils/imageUpload";

interface AdminPersonalChatViewProps {
  actorUid: string;
  actorName: string;
  actorEmail: string;
  superAdmins: SuperAdminRecord[];
  areaAdmins: AreaAdminRecord[];
  contacts: AdminChatContact[];
  threads: AdminDirectThread[];
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}

const makeThreadId = (uidA: string, uidB: string) => [uidA, uidB].sort().join("__");

const fmtTime = (ts?: { seconds: number } | null) => {
  if (!ts?.seconds) return "";
  const d = new Date(ts.seconds * 1000);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
};

const safeImageUrl = (url?: string | null) => {
  if (!url) return null;
  return url.startsWith("https://") || url.startsWith("data:image/") ? url : null;
};

export function AdminPersonalChatView({
  actorUid,
  actorName,
  actorEmail,
  superAdmins,
  areaAdmins,
  contacts,
  threads,
  lang,
  onNotify,
}: AdminPersonalChatViewProps) {
  const isUr = lang === "ur";
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "area_admin" | "super_admin">("all");
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [messages, setMessages] = useState<AdminDirectMessage[]>([]);
  const [msgText, setMsgText] = useState("");
  const [msgImage, setMsgImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Merge active admins from contacts + live superAdmins/areaAdmins lists (excluding self)
  const directory = useMemo(() => {
    const map = new Map<string, AdminChatContact>();
    contacts.forEach((c) => {
      if (c.active && c.userId !== actorUid) map.set(c.userId, c);
    });
    superAdmins.forEach((s) => {
      if ((s.status ?? "active") !== "active") return;
      const uid = s.userId || s.id;
      if (!uid || uid === actorUid) return;
      if (!map.has(uid)) {
        map.set(uid, {
          id: uid,
          userId: uid,
          displayName: s.displayName?.trim() || s.email || "Super Admin",
          email: s.email || null,
          role: "super_admin",
          areaId: null,
          areaName: isUr ? "سپر ایڈمن" : "Super Admin",
          active: true,
        });
      }
    });
    areaAdmins.forEach((a) => {
      if (a.status !== "active" || !a.activated || !a.superAdminApproved) return;
      const uid = a.userId || a.id;
      if (!uid || uid === actorUid) return;
      map.set(uid, {
        id: uid,
        userId: uid,
        displayName: a.displayName?.trim() || a.email || "Area Admin",
        email: a.email || null,
        role: "area_admin",
        areaId: a.areaId || null,
        areaName: a.areaName || null,
        active: true,
      });
    });

    const threadByPeer = new Map<string, AdminDirectThread>();
    threads.forEach((th) => {
      const peer = th.participantUids.find((u) => u !== actorUid);
      if (peer) threadByPeer.set(peer, th);
    });

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((c) => roleFilter === "all" || c.role === roleFilter)
      .filter(
        (c) =>
          !q ||
          c.displayName.toLowerCase().includes(q) ||
          (c.email || "").toLowerCase().includes(q) ||
          (c.areaName || "").toLowerCase().includes(q)
      )
      .map((c) => {
        const thread = threadByPeer.get(c.userId) || null;
        const lastSec = thread?.lastMessageAt?.seconds ?? 0;
        const myReadSec = thread?.lastReadAt?.[actorUid]?.seconds ?? 0;
        const unread =
          Boolean(thread?.lastMessageSenderUid) &&
          thread?.lastMessageSenderUid !== actorUid &&
          lastSec > myReadSec;
        return { contact: c, thread, lastSec, unread };
      })
      .sort((a, b) => {
        if (b.lastSec !== a.lastSec) return b.lastSec - a.lastSec;
        if (a.contact.role !== b.contact.role) return a.contact.role === "super_admin" ? -1 : 1;
        return a.contact.displayName.localeCompare(b.contact.displayName);
      });
  }, [contacts, superAdmins, areaAdmins, threads, actorUid, search, roleFilter, isUr]);

  useEffect(() => {
    if (!selectedUid && directory.length > 0) {
      setSelectedUid(directory[0].contact.userId);
    } else if (selectedUid && directory.length > 0 && !directory.some((d) => d.contact.userId === selectedUid) && !search && roleFilter === "all") {
      setSelectedUid(directory[0].contact.userId);
    }
  }, [directory, selectedUid, search, roleFilter]);

  const activeEntry = useMemo(
    () => directory.find((d) => d.contact.userId === selectedUid) || null,
    [directory, selectedUid]
  );

  const activePeer = activeEntry?.contact || null;
  const activeThreadId = useMemo(
    () => (activePeer ? makeThreadId(actorUid, activePeer.userId) : null),
    [actorUid, activePeer]
  );
  const activeThread = useMemo(
    () => (activeThreadId ? threads.find((t) => t.id === activeThreadId) || null : null),
    [threads, activeThreadId]
  );

  const hasActiveThread = Boolean(activeThread);

  // Listen to messages inside selected thread
  useEffect(() => {
    if (!db || !activeThreadId || !hasActiveThread) {
      setMessages([]);
      return;
    }
    const q = query(collection(db, "admin_direct_threads", activeThreadId, "messages"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminDirectMessage, "id">) }))
          .filter((m) => !m.deleted)
          .sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0));
        setMessages(list);
      },
      () => setMessages([])
    );
    return () => unsub();
  }, [activeThreadId, hasActiveThread]);

  // Mark thread read when opening or receiving a message while open
  useEffect(() => {
    if (!db || !activeThread || !activeThreadId) return;
    const lastSec = activeThread.lastMessageAt?.seconds ?? 0;
    const myReadSec = activeThread.lastReadAt?.[actorUid]?.seconds ?? 0;
    if (activeThread.lastMessageSenderUid && activeThread.lastMessageSenderUid !== actorUid && lastSec > myReadSec) {
      updateDoc(doc(db, "admin_direct_threads", activeThreadId), {
        [`lastReadAt.${actorUid}`]: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, [activeThread, activeThreadId, actorUid]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !activePeer || !activeThreadId) return;
    const cleanText = msgText.trim();
    if (!cleanText && !msgImage) return;
    setSending(true);
    try {
      const sortedUids = [actorUid, activePeer.userId].sort();
      const myDisplay = (actorName || actorEmail || "Super Admin").slice(0, 80);
      const preview = (cleanText || "Photo attachment").slice(0, 180);

      // Ensure parent thread exists first (required by message security rules)
      if (!activeThread) {
        await setDoc(doc(db, "admin_direct_threads", activeThreadId), {
          participantUids: sortedUids,
          participantNames: {
            [actorUid]: myDisplay,
            [activePeer.userId]: activePeer.displayName.slice(0, 80),
          },
          participantRoles: {
            [actorUid]: "super_admin",
            [activePeer.userId]: activePeer.role,
          },
          participantAreas: {
            [actorUid]: "Super Admin",
            [activePeer.userId]: activePeer.areaName || null,
          },
          lastMessageText: preview,
          lastMessageSenderUid: actorUid,
          lastMessageSenderName: myDisplay,
          lastMessageAt: serverTimestamp(),
          lastReadAt: {
            [actorUid]: serverTimestamp(),
          },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, "admin_direct_threads", activeThreadId, "messages"), {
        threadId: activeThreadId,
        senderUid: actorUid,
        senderName: myDisplay,
        senderRole: "super_admin",
        text: cleanText.slice(0, 2000),
        imageUrl: msgImage || null,
        deleted: false,
        createdAt: serverTimestamp(),
      });

      if (activeThread) {
        await updateDoc(doc(db, "admin_direct_threads", activeThreadId), {
          [`participantNames.${actorUid}`]: myDisplay,
          [`participantNames.${activePeer.userId}`]: activePeer.displayName.slice(0, 80),
          lastMessageText: preview,
          lastMessageSenderUid: actorUid,
          lastMessageSenderName: myDisplay,
          lastMessageAt: serverTimestamp(),
          [`lastReadAt.${actorUid}`]: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setMsgText("");
      setMsgImage(null);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to send private message.", true);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (m: AdminDirectMessage) => {
    if (!db || !activeThreadId) return;
    try {
      await updateDoc(doc(db, "admin_direct_threads", activeThreadId, "messages", m.id), {
        deleted: true,
      });
      onNotify(isUr ? "پیغام حذف ہو گیا۔" : "Message deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete message.", true);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="page-header" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h2 style={{ display: "flex", alignItems: "center", gap: 8, margin: 0 }}>
            <MessageCircle size={22} /> {isUr ? "ایڈمن پرسنل چیٹ (1-on-1)" : "Admin Personal Chat (1-on-1)"}
          </h2>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {isUr
              ? "ایریا ایڈمنز اور دیگر سپر ایڈمنز سے براہِ راست نجی پیغامات اور تصاویر شیئر کریں۔"
              : "Private direct messaging between Super Admin and active Area Admins."}
          </p>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "stretch" }}>
        {/* Left pane: Contacts & Threads */}
        <div className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10, maxHeight: 620, overflow: "hidden", flex: "1 1 280px", minWidth: 0, maxWidth: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, border: "1px solid var(--border)", borderRadius: 10, padding: "6px 10px", background: "#fff" }}>
            <Search size={15} color="#64748B" />
            <input
              style={{ border: "none", outline: "none", width: "100%", padding: 0, background: "transparent" }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isUr ? "ایڈمن یا علاقہ تلاش کریں..." : "Search admin or area..."}
            />
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(
              [
                { id: "all", label: isUr ? "سب" : "All" },
                { id: "area_admin", label: isUr ? "ایریا ایڈمنز" : "Area Admins" },
                { id: "super_admin", label: isUr ? "سپر ایڈمنز" : "Super Admins" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={`btn btn-sm ${roleFilter === f.id ? "btn-primary" : "btn-outline"}`}
                onClick={() => setRoleFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, overflowY: "auto", paddingInlineEnd: 2 }}>
            {directory.length === 0 ? (
              <div className="muted" style={{ textAlign: "center", padding: 24, fontSize: 13 }}>
                {isUr ? "کوئی فعال ایڈمن دستیاب نہیں ہے۔" : "No active admins available for personal chat yet."}
              </div>
            ) : (
              directory.map(({ contact, thread, unread }) => {
                const active = selectedUid === contact.userId;
                return (
                  <button
                    key={contact.userId}
                    type="button"
                    onClick={() => setSelectedUid(contact.userId)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      width: "100%",
                      textAlign: "start",
                      padding: "10px 12px",
                      borderRadius: 12,
                      cursor: "pointer",
                      border: active ? "1.5px solid #0B5E42" : "1px solid rgba(15,23,42,0.09)",
                      background: active ? "rgba(11,94,66,0.09)" : unread ? "#FEFCE8" : "#fff",
                    }}
                  >
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 12,
                        background: contact.role === "super_admin" ? "#064E3B" : "#D1FAE5",
                        color: contact.role === "super_admin" ? "#FCD34D" : "#065F46",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      {contact.role === "super_admin" ? <Shield size={18} /> : <ShieldCheck size={18} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                        <span style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#0F172A" }}>
                          {contact.displayName}
                        </span>
                        <span style={{ fontSize: 10.5, color: "#64748B", flexShrink: 0 }}>
                          {fmtTime(thread?.lastMessageAt)}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: contact.role === "super_admin" ? "#B45309" : "#065F46", fontWeight: 600 }}>
                        {contact.role === "super_admin"
                          ? isUr ? "سپر ایڈمن" : "Super Admin"
                          : contact.areaName || (isUr ? "ایریا ایڈمن" : "Area Admin")}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: 2 }}>
                        <span style={{ fontSize: 11.5, color: "#64748B", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {thread?.lastMessageText || (isUr ? "بات چیت شروع کریں" : "Tap to start private chat")}
                        </span>
                        {unread && (
                          <span style={{ width: 9, height: 9, borderRadius: 999, background: "#059669", flexShrink: 0 }} title="Unread" />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right pane: Private conversation */}
        <div className="card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 540, flex: "2 1 360px", minWidth: 0, maxWidth: "100%" }}>
          {!activePeer ? (
            <div style={{ margin: "auto", padding: 48, textAlign: "center" }} className="muted">
              <MessageCircle size={36} style={{ opacity: 0.4, marginBottom: 8 }} />
              <div>
                {isUr ? "نجی چیٹ شروع کرنے کے لیے کسی ایڈمن کا انتخاب کریں۔" : "Select an Area Admin or Super Admin to start a private conversation."}
              </div>
            </div>
          ) : (
            <>
              <div
                style={{
                  background: "linear-gradient(120deg, #064E3B 0%, #0B5E42 100%)",
                  color: "#fff",
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.16)",
                    color: "#FCD34D",
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  {activePeer.role === "super_admin" ? <Shield size={18} /> : <ShieldCheck size={18} />}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15.5 }}>{activePeer.displayName}</div>
                  <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.84)" }}>
                    {activePeer.role === "super_admin"
                      ? isUr ? "سپر ایڈمن • نجی چیٹ" : "Super Admin • Private Chat"
                      : `${activePeer.areaName || "Area Admin"} • ${isUr ? "نجی چیٹ" : "Private Chat"}`}
                  </div>
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  padding: 16,
                  background: "#ECE5DD",
                  overflowY: "auto",
                  maxHeight: 420,
                  minHeight: 340,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                {messages.length === 0 ? (
                  <div style={{ margin: "auto", textAlign: "center", color: "#475569", fontSize: 13 }}>
                    {isUr
                      ? `${activePeer.displayName} کے ساتھ نجی چیٹ شروع کریں۔`
                      : `No private messages yet. Say Assalamu Alaikum to ${activePeer.displayName}!`}
                  </div>
                ) : (
                  messages.map((m) => {
                    const mine = m.senderUid === actorUid;
                    const img = safeImageUrl(m.imageUrl);
                    return (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: mine ? "flex-end" : "flex-start",
                          maxWidth: "78%",
                          background: mine ? "#D9FDD3" : "#FFFFFF",
                          borderRadius: 12,
                          padding: "8px 12px",
                          boxShadow: "0 1px 2px rgba(0,0,0,0.08)",
                        }}
                      >
                        {img && (
                          <img
                            src={img}
                            alt="attachment"
                            style={{ maxWidth: "100%", maxHeight: 240, borderRadius: 8, marginBottom: 6, display: "block" }}
                          />
                        )}
                        {m.text && <div style={{ fontSize: 14, whiteSpace: "pre-wrap", color: "#111827" }}>{m.text}</div>}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 4 }}>
                          <span style={{ fontSize: 10, color: "#64748B" }}>{fmtTime(m.createdAt)}</span>
                          {mine && (
                            <button
                              type="button"
                              title={isUr ? "حذف کریں" : "Delete message"}
                              style={{ border: "none", background: "transparent", cursor: "pointer", padding: 2 }}
                              onClick={() => handleDeleteMessage(m)}
                            >
                              <Trash2 size={12} color="#DC2626" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {msgImage && (
                <div style={{ padding: "8px 14px", background: "#F1F5F9", display: "flex", alignItems: "center", gap: 10 }}>
                  <img src={msgImage} alt="preview" style={{ height: 48, borderRadius: 8 }} />
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setMsgImage(null)}>
                    <X size={13} /> {isUr ? "ہٹائیں" : "Remove"}
                  </button>
                </div>
              )}

              <form onSubmit={handleSend} style={{ padding: 12, background: "#F0F2F5", display: "flex", gap: 8, alignItems: "center" }}>
                <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }} title={isUr ? "تصویر منسلک کریں" : "Attach Photo"}>
                  <ImagePlus size={16} />
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={uploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploading(true);
                      try {
                        setMsgImage(await uploadImage(file, 1080));
                      } catch (err: unknown) {
                        onNotify(err instanceof Error ? err.message : "Image upload failed", true);
                      } finally {
                        setUploading(false);
                      }
                    }}
                  />
                </label>
                <input
                  style={{ flex: 1, borderRadius: 999, padding: "10px 14px", border: "1px solid #CBD5E1" }}
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={isUr ? `${activePeer.displayName} کو نجی پیغام لکھیں...` : `Message ${activePeer.displayName}...`}
                />
                <button type="submit" className="btn btn-primary" disabled={sending || uploading || (!msgText.trim() && !msgImage)}>
                  <Send size={15} /> {isUr ? "بھیجیں" : "Send"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
