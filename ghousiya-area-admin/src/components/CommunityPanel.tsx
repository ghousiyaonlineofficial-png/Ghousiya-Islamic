import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  ImagePlus,
  Lock,
  Megaphone,
  MessageSquare,
  Pin,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
  X,
} from "lucide-react";
import { db } from "../firebase";
import type {
  AreaAdminProfile,
  CommunityGroupRecord,
  CommunityMessageRecord,
  CommunityRecord,
  Language,
} from "../types";
import { uploadImage } from "../utils/imageUpload";

interface CommunityPanelProps {
  profile: AreaAdminProfile;
  communities: CommunityRecord[];
  groups: CommunityGroupRecord[];
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}

const fmtTime = (ts?: { seconds: number } | null) => {
  if (!ts) return "";
  return new Date(ts.seconds * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export function CommunityPanel({ profile, communities, groups, lang, onNotify }: CommunityPanelProps) {
  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CommunityMessageRecord[]>([]);
  const [msgText, setMsgText] = useState("");
  const [msgImage, setMsgImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupType, setNewGroupType] = useState<"announcement" | "chat">("chat");
  const endRef = useRef<HTMLDivElement | null>(null);

  const selectedCommunity = useMemo(
    () => communities.find((c) => c.id === selectedCommunityId) || communities[0] || null,
    [communities, selectedCommunityId]
  );

  const hasAreaModPerm = Boolean(profile.canModerateCommunity);

  const isCommAdmin = Boolean(
    hasAreaModPerm || (selectedCommunity && (selectedCommunity.adminUids || []).includes(profile.userId))
  );

  const commGroups = useMemo(() => {
    if (!selectedCommunity) return [];
    return groups
      .filter((g) => g.communityId === selectedCommunity.id && g.active)
      .sort((a, b) => {
        if (a.groupType !== b.groupType) return a.groupType === "announcement" ? -1 : 1;
        return (b.lastMessageAt?.seconds ?? b.createdAt?.seconds ?? 0) - (a.lastMessageAt?.seconds ?? a.createdAt?.seconds ?? 0);
      });
  }, [groups, selectedCommunity]);

  const selectedGroup = useMemo(
    () => commGroups.find((g) => g.id === selectedGroupId) || commGroups[0] || null,
    [commGroups, selectedGroupId]
  );

  const isGrpAdmin = Boolean(
    hasAreaModPerm || isCommAdmin || (selectedGroup && (selectedGroup.adminUids || []).includes(profile.userId))
  );

  const canSend = Boolean(
    selectedGroup && (isGrpAdmin || (!selectedGroup.adminsOnly && selectedGroup.groupType === "chat"))
  );

  useEffect(() => {
    if (!selectedCommunity && communities.length > 0) setSelectedCommunityId(communities[0].id);
  }, [communities, selectedCommunity]);

  useEffect(() => {
    if (!selectedCommunity || commGroups.length === 0) {
      if (selectedGroupId !== null) setSelectedGroupId(null);
      return;
    }
    if (!commGroups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(commGroups[0].id);
    }
  }, [selectedCommunity, commGroups, selectedGroupId]);

  const activeGroupId = selectedGroup?.id || null;

  useEffect(() => {
    if (!db || !activeGroupId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, "community_messages"),
      where("groupId", "==", activeGroupId),
      where("deleted", "==", false)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityMessageRecord, "id">) }))
          .filter((m) => !m.deleted)
          .sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0));
        setMessages(list);
      },
      () => setMessages([])
    );
    return () => unsub();
  }, [activeGroupId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !selectedCommunity || !selectedGroup || !canSend) return;
    const text = msgText.trim();
    if (!text && !msgImage) return;
    setSending(true);
    try {
      const senderRole = isGrpAdmin ? "community_admin" : "member";
      const senderName = (profile.displayName || profile.areaName || "Area Admin").slice(0, 80);
      await addDoc(collection(db, "community_messages"), {
        communityId: selectedCommunity.id,
        groupId: selectedGroup.id,
        senderUid: profile.userId,
        senderName,
        senderPhotoUrl: null,
        senderRole,
        text: text.slice(0, 2000),
        imageUrl: msgImage || null,
        pinned: false,
        deleted: false,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, "community_groups", selectedGroup.id), {
        lastMessageText: text ? text.slice(0, 180) : "Photo",
        lastMessageSender: senderName,
        lastMessageAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMsgText("");
      setMsgImage(null);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to send message", true);
    } finally {
      setSending(false);
    }
  };

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !selectedCommunity || !isCommAdmin) return;
    const clean = newGroupName.trim();
    if (clean.length < 2) return;
    try {
      const ref = await addDoc(collection(db, "community_groups"), {
        communityId: selectedCommunity.id,
        name: clean.slice(0, 80),
        description: null,
        iconUrl: null,
        groupType: newGroupType,
        adminUids: selectedCommunity.adminUids,
        adminsOnly: newGroupType === "announcement",
        lastMessageText: null,
        lastMessageSender: null,
        lastMessageAt: null,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedGroupId(ref.id);
      setNewGroupName("");
      setShowNewGroup(false);
      onNotify(lang === "ur" ? "نیا گروپ بن گیا!" : "New group created!");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to create group", true);
    }
  };

  const toggleAdminsOnly = async (g: CommunityGroupRecord) => {
    if (!db || !isGrpAdmin) return;
    try {
      await updateDoc(doc(db, "community_groups", g.id), {
        adminsOnly: !g.adminsOnly,
        updatedAt: serverTimestamp(),
      });
      onNotify(!g.adminsOnly ? "Admins only mode enabled." : "All members can reply now.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update group", true);
    }
  };

  const pinnedMessages = messages.filter((m) => m.pinned);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(250px, 310px) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
      <div className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: "var(--muted)" }}>
          {lang === "ur" ? "کمیونٹیز" : "COMMUNITIES"} ({communities.length})
        </div>
        {communities.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            {lang === "ur" ? "ابھی کوئی کمیونٹی موجود نہیں ہے۔" : "No communities created by Super Admin yet."}
          </p>
        ) : (
          communities.map((c) => {
            const active = selectedCommunity?.id === c.id;
            const adminBadge = (c.adminUids || []).includes(profile.userId);
            return (
              <div
                key={c.id}
                onClick={() => setSelectedCommunityId(c.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "9px 10px",
                  borderRadius: 10,
                  cursor: "pointer",
                  border: active ? "1px solid #0B5E42" : "1px solid rgba(15,23,42,0.08)",
                  background: active ? "rgba(11,94,66,0.08)" : "#fff",
                }}
              >
                <div style={{ width: 34, height: 34, borderRadius: 10, background: "#0B5E42", color: "#FCD34D", display: "grid", placeItems: "center", flexShrink: 0 }}>
                  <Users size={16} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {c.name}
                  </div>
                  {adminBadge && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 700, color: "#065F46" }}>
                      <ShieldCheck size={11} /> {lang === "ur" ? "آپ ایڈمن ہیں" : "Community Admin"}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}

        {selectedCommunity && (
          <>
            <hr style={{ border: 0, borderTop: "1px solid rgba(15,23,42,0.08)", margin: "4px 0" }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontWeight: 700, fontSize: 12, color: "var(--muted)" }}>
                {lang === "ur" ? "گروپس" : "GROUPS"} ({commGroups.length})
              </span>
              {isCommAdmin && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowNewGroup((v) => !v)}>
                  <Plus size={12} /> {lang === "ur" ? "نیا گروپ" : "New"}
                </button>
              )}
            </div>
            {showNewGroup && isCommAdmin && (
              <form onSubmit={handleCreateGroup} style={{ display: "grid", gap: 6 }}>
                <input value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} placeholder="Group name" required />
                <select value={newGroupType} onChange={(e) => setNewGroupType(e.target.value as "announcement" | "chat")}>
                  <option value="chat">Chat Group</option>
                  <option value="announcement">Announcements</option>
                </select>
                <button type="submit" className="btn btn-primary btn-sm">Create</button>
              </form>
            )}
            {commGroups.map((g) => (
              <div
                key={g.id}
                onClick={() => setSelectedGroupId(g.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 10px",
                  borderRadius: 10,
                  cursor: "pointer",
                  background: selectedGroup?.id === g.id ? "#ECFDF5" : "transparent",
                }}
              >
                {g.groupType === "announcement" ? <Megaphone size={15} color="#B45309" /> : <MessageSquare size={15} color="#065F46" />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 4 }}>
                    <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</span>
                    {g.adminsOnly && <Lock size={11} color="#B45309" />}
                  </div>
                  <div className="muted" style={{ fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {g.lastMessageText || ""}
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 500 }}>
        {!selectedGroup ? (
          <div style={{ padding: 40, textAlign: "center" }} className="muted">
            {lang === "ur" ? "چیٹ دیکھنے کے لیے کوئی گروپ منتخب کریں۔" : "Select a community group to view messages."}
          </div>
        ) : (
          <>
            <div style={{ background: "#064E3B", color: "#fff", padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{selectedGroup.name}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.82)" }}>
                  {selectedGroup.adminsOnly
                    ? (lang === "ur" ? "صرف ایڈمنز میسج کر سکتے ہیں" : "Only admins can send messages")
                    : (lang === "ur" ? "سب ممبرز چیٹ کر سکتے ہیں" : "Open community chat")}
                </div>
              </div>
              {isGrpAdmin && (
                <button type="button" className="btn btn-sm" style={{ background: "#F59E0B", color: "#064E3B", border: "none", fontWeight: 700 }} onClick={() => toggleAdminsOnly(selectedGroup)}>
                  {selectedGroup.adminsOnly ? <Unlock size={13} /> : <Lock size={13} />}
                  {selectedGroup.adminsOnly ? "Open Chat" : "Admins Only"}
                </button>
              )}
            </div>

            {pinnedMessages.length > 0 && (
              <div style={{ padding: "7px 14px", background: "#FEF3C7", fontSize: 12, color: "#92400E", display: "flex", alignItems: "center", gap: 6 }}>
                <Pin size={12} /> <strong>Pinned:</strong> {pinnedMessages[pinnedMessages.length - 1].text || "Photo"}
              </div>
            )}

            <div style={{ flex: 1, padding: 14, background: "#ECE5DD", overflowY: "auto", maxHeight: 400, display: "flex", flexDirection: "column", gap: 8 }}>
              {messages.map((m) => {
                const mine = m.senderUid === profile.userId;
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: mine ? "flex-end" : "flex-start",
                      maxWidth: "80%",
                      background: mine ? "#D9FDD3" : "#fff",
                      borderRadius: 12,
                      padding: "8px 11px",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.08)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                      <strong style={{ fontSize: 11, color: "#065F46" }}>{m.senderName}</strong>
                      {m.senderRole !== "member" && (
                        <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 5px", borderRadius: 999, background: m.senderRole === "super_admin" ? "#064E3B" : "#FEF3C7", color: m.senderRole === "super_admin" ? "#FCD34D" : "#92400E" }}>
                          {m.senderRole === "super_admin" ? "SUPER ADMIN" : "ADMIN"}
                        </span>
                      )}
                    </div>
                    {m.imageUrl && <img src={m.imageUrl} alt="attachment" style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 8, marginBottom: 5, display: "block" }} />}
                    {m.text && <div style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{m.text}</div>}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 3 }}>
                      <span style={{ fontSize: 10, color: "#64748B" }}>{fmtTime(m.createdAt)}</span>
                      {(isGrpAdmin || mine) && (
                        <div style={{ display: "flex", gap: 4 }}>
                          {isGrpAdmin && (
                            <button
                              type="button"
                              style={{ border: "none", background: "transparent", cursor: "pointer", padding: 2 }}
                              aria-label={m.pinned ? "Unpin message" : "Pin message"}
                              onClick={() => {
                                updateDoc(doc(db!, "community_messages", m.id), { pinned: !m.pinned })
                                  .then(() => onNotify(!m.pinned ? (lang === "ur" ? "پیغام پن ہو گیا۔" : "Message pinned.") : (lang === "ur" ? "پیغام ان پن ہو گیا۔" : "Message unpinned.")))
                                  .catch((err: unknown) =>
                                    onNotify(err instanceof Error ? err.message : "Failed to update pin status.", true)
                                  );
                              }}
                            >
                              <Pin size={12} color={m.pinned ? "#B45309" : "#64748B"} />
                            </button>
                          )}
                          <button
                            type="button"
                            style={{ border: "none", background: "transparent", cursor: "pointer", padding: 2 }}
                            aria-label="Delete message"
                            onClick={() => {
                              updateDoc(doc(db!, "community_messages", m.id), { deleted: true })
                                .then(() => onNotify(lang === "ur" ? "پیغام حذف ہو گیا۔" : "Message deleted."))
                                .catch((err: unknown) =>
                                  onNotify(err instanceof Error ? err.message : "Failed to delete message.", true)
                                );
                            }}
                          >
                            <Trash2 size={12} color="#DC2626" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            {canSend ? (
              <>
                {msgImage && (
                  <div style={{ padding: "6px 12px", background: "#F1F5F9", display: "flex", alignItems: "center", gap: 8 }}>
                    <img src={msgImage} alt="preview" style={{ height: 40, borderRadius: 6 }} />
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setMsgImage(null)}>
                      <X size={12} /> Remove
                    </button>
                  </div>
                )}
                <form onSubmit={handleSend} style={{ padding: 10, background: "#F0F2F5", display: "flex", gap: 8, alignItems: "center" }}>
                  <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
                    <ImagePlus size={15} />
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
                          onNotify(err instanceof Error ? err.message : "Upload failed", true);
                        } finally {
                          setUploading(false);
                        }
                      }}
                    />
                  </label>
                  <input
                    style={{ flex: 1, borderRadius: 999, padding: "9px 13px", border: "1px solid #CBD5E1" }}
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder={lang === "ur" ? "پیغام لکھیں..." : "Type a message..."}
                  />
                  <button type="submit" className="btn btn-primary" disabled={sending || uploading || (!msgText.trim() && !msgImage)}>
                    <Send size={14} /> {lang === "ur" ? "بھیجیں" : "Send"}
                  </button>
                </form>
              </>
            ) : (
              <div style={{ padding: 12, textAlign: "center", background: "#FEF3C7", color: "#92400E", fontSize: 12, fontWeight: 600 }}>
                <Lock size={13} style={{ verticalAlign: "middle" }} />{" "}
                {lang === "ur" ? "اس گروپ میں صرف کمیونٹی ایڈمنز میسج بھیج سکتے ہیں۔" : "Only Community Admins can send messages in this group."}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
