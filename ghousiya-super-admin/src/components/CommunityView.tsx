import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  ImagePlus,
  Lock,
  Megaphone,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { db } from "../firebase";
import type {
  AreaAdminRecord,
  CommunityGroupRecord,
  CommunityMessageRecord,
  CommunityRecord,
  UserProfileRecord,
} from "../types";
import { uploadImage } from "../utils/imageUpload";

interface CommunityViewProps {
  communities: CommunityRecord[];
  groups: CommunityGroupRecord[];
  users: UserProfileRecord[];
  areaAdmins: AreaAdminRecord[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

const fmtTime = (ts?: { seconds: number } | null) => {
  if (!ts) return "";
  return new Date(ts.seconds * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export function CommunityView({
  communities,
  groups,
  users,
  areaAdmins,
  actorUid,
  actorEmail,
  onNotify,
}: CommunityViewProps) {
  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<"chat" | "admins">("chat");

  // Create Community modal/panel
  const [showNewCommunity, setShowNewCommunity] = useState(false);
  const [commName, setCommName] = useState("");
  const [commDesc, setCommDesc] = useState("");
  const [commIcon, setCommIcon] = useState<string | null>(null);
  const [uploadingCommIcon, setUploadingCommIcon] = useState(false);

  // Create Group modal/panel
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [groupType, setGroupType] = useState<"announcement" | "chat">("chat");
  const [groupAdminsOnly, setGroupAdminsOnly] = useState(false);

  // Live Chat messages
  const [messages, setMessages] = useState<CommunityMessageRecord[]>([]);
  const [msgText, setMsgText] = useState("");
  const [msgImage, setMsgImage] = useState<string | null>(null);
  const [uploadingMsgImg, setUploadingMsgImg] = useState(false);
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Admin promotion
  const [adminSearch, setAdminSearch] = useState("");
  const [manualUid, setManualUid] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedCommunity = useMemo(
    () => communities.find((c) => c.id === selectedCommunityId) || communities[0] || null,
    [communities, selectedCommunityId]
  );

  const communityGroups = useMemo(() => {
    if (!selectedCommunity) return [];
    return groups
      .filter((g) => g.communityId === selectedCommunity.id)
      .sort((a, b) => {
        if (a.groupType !== b.groupType) return a.groupType === "announcement" ? -1 : 1;
        return (b.lastMessageAt?.seconds ?? b.createdAt?.seconds ?? 0) - (a.lastMessageAt?.seconds ?? a.createdAt?.seconds ?? 0);
      });
  }, [groups, selectedCommunity]);

  const selectedGroup = useMemo(
    () => communityGroups.find((g) => g.id === selectedGroupId) || communityGroups[0] || null,
    [communityGroups, selectedGroupId]
  );

  useEffect(() => {
    if (!selectedCommunity && communities.length > 0) {
      setSelectedCommunityId(communities[0].id);
    }
  }, [communities, selectedCommunity]);

  useEffect(() => {
    if (!selectedCommunity || communityGroups.length === 0) {
      if (selectedGroupId !== null) setSelectedGroupId(null);
      return;
    }
    if (!communityGroups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(communityGroups[0].id);
    }
  }, [selectedCommunity, communityGroups, selectedGroupId]);

  const activeGroupId = selectedGroup?.id || null;

  // Listen to messages in the active group
  useEffect(() => {
    if (!db || !activeGroupId) {
      setMessages([]);
      return;
    }
    const q = query(collection(db, "community_messages"), where("groupId", "==", activeGroupId));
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
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const logAudit = async (action: string, targetCollection: string, targetId: string, summary: string) => {
    if (!db) return;
    await addDoc(collection(db, "audit_logs"), {
      actorUid,
      actorRole: "super_admin",
      actorEmail,
      action,
      targetCollection,
      targetId,
      summary,
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  const handleCreateCommunity = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanName = commName.trim();
    if (cleanName.length < 2) {
      onNotify("Community name must be at least 2 characters.", true);
      return;
    }
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, "communities"), {
        name: cleanName.slice(0, 100),
        description: commDesc.trim().slice(0, 300) || null,
        iconUrl: commIcon || null,
        adminUids: [actorUid],
        adminEmails: [actorEmail],
        active: true,
        createdBy: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Auto-create WhatsApp-style Announcements channel inside new community!
      await addDoc(collection(db, "community_groups"), {
        communityId: ref.id,
        name: "Announcements",
        description: "Official updates from Super Admin & Community Admins",
        iconUrl: commIcon || null,
        groupType: "announcement",
        adminUids: [actorUid],
        adminsOnly: true,
        lastMessageText: "Welcome to " + cleanName.slice(0, 60) + "!",
        lastMessageSender: "Super Admin",
        lastMessageAt: serverTimestamp(),
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Also create General Discussion chat group
      const chatGroupRef = await addDoc(collection(db, "community_groups"), {
        communityId: ref.id,
        name: "General Chat",
        description: "Community discussion group for all members",
        iconUrl: commIcon || null,
        groupType: "chat",
        adminUids: [actorUid],
        adminsOnly: false,
        lastMessageText: null,
        lastMessageSender: null,
        lastMessageAt: null,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAudit("CREATE_COMMUNITY", "communities", ref.id, `Created community "${cleanName}"`);
      setSelectedCommunityId(ref.id);
      setSelectedGroupId(chatGroupRef.id);
      setCommName("");
      setCommDesc("");
      setCommIcon(null);
      setShowNewCommunity(false);
      onNotify(`Community "${cleanName}" created with Announcements & General Chat!`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to create community", true);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !selectedCommunity) return;
    const cleanName = groupName.trim();
    if (cleanName.length < 2) {
      onNotify("Group name must be at least 2 characters.", true);
      return;
    }
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, "community_groups"), {
        communityId: selectedCommunity.id,
        name: cleanName.slice(0, 80),
        description: groupDesc.trim().slice(0, 240) || null,
        iconUrl: null,
        groupType,
        adminUids: selectedCommunity.adminUids || [actorUid],
        adminsOnly: groupType === "announcement" ? true : groupAdminsOnly,
        lastMessageText: null,
        lastMessageSender: null,
        lastMessageAt: null,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAudit("CREATE_COMMUNITY_GROUP", "community_groups", ref.id, `Created group "${cleanName}" in ${selectedCommunity.name}`);
      setSelectedGroupId(ref.id);
      setGroupName("");
      setGroupDesc("");
      setGroupType("chat");
      setGroupAdminsOnly(false);
      setShowNewGroup(false);
      onNotify(`Group "${cleanName}" created!`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to create group", true);
    } finally {
      setBusy(false);
    }
  };

  const deleteRefsInBatches = async (refs: ReturnType<typeof doc>[]) => {
    if (!db || refs.length === 0) return;
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
  };

  const handleDeleteCommunity = async (comm: CommunityRecord) => {
    if (!db) return;
    if (!window.confirm(`Delete community "${comm.name}" along with all its groups and messages?`)) return;
    setBusy(true);
    try {
      const [grpSnap, msgSnap] = await Promise.all([
        getDocs(query(collection(db, "community_groups"), where("communityId", "==", comm.id))),
        getDocs(query(collection(db, "community_messages"), where("communityId", "==", comm.id))),
      ]);
      const refs = [
        ...msgSnap.docs.map((d) => d.ref),
        ...grpSnap.docs.map((d) => d.ref),
        doc(db, "communities", comm.id),
      ];
      await deleteRefsInBatches(refs);
      await logAudit(
        "DELETE_COMMUNITY",
        "communities",
        comm.id,
        `Deleted community "${comm.name}" (${grpSnap.size} groups, ${msgSnap.size} messages)`
      );
      if (selectedCommunityId === comm.id) setSelectedCommunityId(null);
      if (selectedGroupId && grpSnap.docs.some((d) => d.id === selectedGroupId)) {
        setSelectedGroupId(null);
      }
      onNotify("Community and all its groups deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete community", true);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleGroupAdminsOnly = async (g: CommunityGroupRecord) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "community_groups", g.id), {
        adminsOnly: !g.adminsOnly,
        updatedAt: serverTimestamp(),
      });
      onNotify(!g.adminsOnly ? "Only admins can send messages now." : "All members can send messages now.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update group", true);
    }
  };

  const handleDeleteGroup = async (g: CommunityGroupRecord) => {
    if (!db) return;
    if (!window.confirm(`Delete group "${g.name}" and its messages?`)) return;
    setBusy(true);
    try {
      const msgSnap = await getDocs(query(collection(db, "community_messages"), where("groupId", "==", g.id)));
      await deleteRefsInBatches([...msgSnap.docs.map((d) => d.ref), doc(db, "community_groups", g.id)]);
      await logAudit("DELETE_COMMUNITY_GROUP", "community_groups", g.id, `Deleted group "${g.name}"`);
      if (selectedGroupId === g.id) setSelectedGroupId(null);
      onNotify("Group deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete group", true);
    } finally {
      setBusy(false);
    }
  };

  const orphanedGroups = useMemo(() => {
    const activeIds = new Set(communities.map((c) => c.id));
    return groups.filter((g) => !activeIds.has(g.communityId));
  }, [communities, groups]);

  const handleCleanupOrphanedGroups = async () => {
    if (!db || orphanedGroups.length === 0) return;
    const firestore = db;
    setBusy(true);
    try {
      const msgSnaps = await Promise.all(
        orphanedGroups.map((g) => getDocs(query(collection(firestore, "community_messages"), where("groupId", "==", g.id))))
      );
      const refs = [
        ...msgSnaps.flatMap((snap) => snap.docs.map((d) => d.ref)),
        ...orphanedGroups.map((g) => doc(firestore, "community_groups", g.id)),
      ];
      await deleteRefsInBatches(refs);
      onNotify(`Cleaned up ${orphanedGroups.length} orphaned group(s).`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to clean up orphaned groups", true);
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !selectedCommunity || !selectedGroup) return;
    const cleanText = msgText.trim();
    if (!cleanText && !msgImage) return;
    setSending(true);
    try {
      await addDoc(collection(db, "community_messages"), {
        communityId: selectedCommunity.id,
        groupId: selectedGroup.id,
        senderUid: actorUid,
        senderName: "Super Admin",
        senderPhotoUrl: null,
        senderRole: "super_admin",
        text: cleanText.slice(0, 2000),
        imageUrl: msgImage || null,
        pinned: false,
        deleted: false,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, "community_groups", selectedGroup.id), {
        lastMessageText: cleanText ? cleanText.slice(0, 180) : "Photo attachment",
        lastMessageSender: "Super Admin",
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

  const handleTogglePin = async (m: CommunityMessageRecord) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "community_messages", m.id), { pinned: !m.pinned });
      onNotify(!m.pinned ? "Message pinned." : "Message unpinned.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to pin message", true);
    }
  };

  const handleDeleteMessage = async (m: CommunityMessageRecord) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "community_messages", m.id), { deleted: true });
      onNotify("Message removed.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to remove message", true);
    }
  };

  // Promote / Demote ANY user as Community Admin (syncs adminUids across community & its groups)
  const toggleCommunityAdmin = async (uid: string, email: string | null | undefined, isAlreadyAdmin: boolean) => {
    const firestore = db;
    if (!firestore || !selectedCommunity) return;
    if (uid === actorUid && isAlreadyAdmin) {
      onNotify("Super Admin cannot remove themselves as owner.", true);
      return;
    }
    setBusy(true);
    try {
      const cleanEmail = (email || "").trim().slice(0, 120);
      await updateDoc(doc(firestore, "communities", selectedCommunity.id), {
        adminUids: isAlreadyAdmin ? arrayRemove(uid) : arrayUnion(uid),
        ...(cleanEmail ? { adminEmails: isAlreadyAdmin ? arrayRemove(cleanEmail) : arrayUnion(cleanEmail) } : {}),
        updatedAt: serverTimestamp(),
      });
      // Mirror to all groups inside this community for immediate chat admin privileges
      const syncResults = await Promise.allSettled(
        communityGroups.map((g) =>
          updateDoc(doc(firestore, "community_groups", g.id), {
            adminUids: isAlreadyAdmin ? arrayRemove(uid) : arrayUnion(uid),
            updatedAt: serverTimestamp(),
          })
        )
      );
      const failedSyncs = syncResults.filter((r) => r.status === "rejected").length;
      await logAudit(
        isAlreadyAdmin ? "REMOVE_COMMUNITY_ADMIN" : "ADD_COMMUNITY_ADMIN",
        "communities",
        selectedCommunity.id,
        `${isAlreadyAdmin ? "Removed" : "Promoted"} ${cleanEmail || uid} in "${selectedCommunity.name}"${failedSyncs > 0 ? ` (${failedSyncs} group sync failed)` : ""}`
      );
      if (failedSyncs > 0) {
        onNotify(
          `Community admin updated, but ${failedSyncs} group(s) failed to sync — please retry.`,
          true
        );
      } else {
        onNotify(
          isAlreadyAdmin
            ? `${cleanEmail || uid} removed from Community Admins.`
            : `${cleanEmail || uid} is now a Community Admin!`
        );
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update admin role", true);
    } finally {
      setBusy(false);
    }
  };

  const handleManualPromote = async (e: FormEvent) => {
    e.preventDefault();
    const uid = manualUid.trim();
    if (uid.length < 4) {
      onNotify("Please enter a valid Firebase User UID.", true);
      return;
    }
    await toggleCommunityAdmin(uid, manualEmail.trim() || null, false);
    setManualUid("");
    setManualEmail("");
  };

  // Merge registered app users + area admins into one searchable directory
  const directory = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; email: string; roleLabel: string }>();
    users.forEach((u) => {
      const uid = u.userId || u.id;
      if (uid) {
        map.set(uid, {
          uid,
          name: u.displayName || u.email || "App User",
          email: u.email || "",
          roleLabel: "App User",
        });
      }
    });
    areaAdmins.forEach((a) => {
      const uid = a.userId || a.id;
      if (uid) {
        map.set(uid, {
          uid,
          name: a.displayName || a.email || "Area Admin",
          email: a.email || "",
          roleLabel: `Area Admin (${a.areaName || "—"})`,
        });
      }
    });
    const q = adminSearch.trim().toLowerCase();
    return Array.from(map.values()).filter(
      (item) =>
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.uid.toLowerCase().includes(q)
    );
  }, [users, areaAdmins, adminSearch]);

  const pinnedMessages = useMemo(() => messages.filter((m) => m.pinned), [messages]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="page-header" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h1 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Users size={24} /> WhatsApp-Style Community
          </h1>
          <p className="muted">
            Communities aur Groups banayein, announcements post karein, aur kisi bhi user ya Area Admin ko Community Admin banayein.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowNewCommunity((v) => !v)}>
          <Plus size={16} /> New Community
        </button>
      </div>

      {orphanedGroups.length > 0 && (
        <div
          className="alert"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            background: "#FEF3C7",
            color: "#92400E",
            border: "1px solid #F59E0B",
          }}
        >
          <span>
            {orphanedGroups.length} leftover group(s) from deleted communities were found. They are hidden from users, and you can permanently delete them now.
          </span>
          <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={handleCleanupOrphanedGroups}>
            <Trash2 size={13} /> Clean Up Orphaned Groups
          </button>
        </div>
      )}

      {showNewCommunity && (
        <form onSubmit={handleCreateCommunity} className="card" style={{ padding: 18, display: "grid", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>Create New Community</h3>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowNewCommunity(false)}>
              <X size={14} /> Close
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label className="field">
              <span>Community Name *</span>
              <input value={commName} onChange={(e) => setCommName(e.target.value)} placeholder="e.g. Ghousiya Central Community" required />
            </label>
            <label className="field">
              <span>Description</span>
              <input value={commDesc} onChange={(e) => setCommDesc(e.target.value)} placeholder="Official announcements & area chats" />
            </label>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
            <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <ImagePlus size={15} /> {uploadingCommIcon ? "Uploading..." : commIcon ? "Change Icon" : "Upload Icon"}
              <input
                type="file"
                accept="image/*"
                hidden
                disabled={uploadingCommIcon}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingCommIcon(true);
                  try {
                    setCommIcon(await uploadImage(file, 512));
                    onNotify("Community icon uploaded.");
                  } catch (err: unknown) {
                    onNotify(err instanceof Error ? err.message : "Upload failed", true);
                  } finally {
                    setUploadingCommIcon(false);
                  }
                }}
              />
            </label>
            {commIcon && (
              <img src={commIcon} alt="icon preview" style={{ width: 40, height: 40, borderRadius: 10, objectFit: "cover" }} />
            )}
            <button type="submit" className="btn btn-primary" disabled={busy || uploadingCommIcon}>
              {busy ? "Creating..." : "Create Community"}
            </button>
          </div>
        </form>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(270px, 340px) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        {/* Left Sidebar: Communities + Groups */}
        <div className="card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: "var(--muted)", textTransform: "uppercase", letterSpacing: 0.5 }}>
            Communities ({communities.length})
          </div>
          {communities.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              No communities yet. Click <strong>New Community</strong> to create your first WhatsApp-style community!
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {communities.map((c) => {
                const active = selectedCommunity?.id === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCommunityId(c.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 12,
                      cursor: "pointer",
                      border: active ? "1px solid #0B5E42" : "1px solid rgba(15,23,42,0.08)",
                      background: active ? "rgba(11,94,66,0.09)" : "#fff",
                    }}
                  >
                    {c.iconUrl ? (
                      <img src={c.iconUrl} alt={c.name} style={{ width: 38, height: 38, borderRadius: 10, objectFit: "cover" }} />
                    ) : (
                      <div style={{ width: 38, height: 38, borderRadius: 10, background: "#0B5E42", color: "#FCD34D", display: "grid", placeItems: "center" }}>
                        <Users size={18} />
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {c.name}
                      </div>
                      <div className="muted" style={{ fontSize: 11 }}>
                        {(c.adminUids || []).length} admin(s) • {groups.filter((g) => g.communityId === c.id).length} group(s)
                      </div>
                    </div>
                    <button
                      type="button"
                      title="Delete community"
                      className="btn btn-outline btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteCommunity(c);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {selectedCommunity && (
            <>
              <hr style={{ border: 0, borderTop: "1px solid rgba(15,23,42,0.08)", margin: "4px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 700, fontSize: 13, color: "var(--muted)", textTransform: "uppercase" }}>
                  Groups ({communityGroups.length})
                </span>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowNewGroup((v) => !v)}>
                  <Plus size={13} /> Add Group
                </button>
              </div>

              {showNewGroup && (
                <form onSubmit={handleCreateGroup} style={{ display: "grid", gap: 8, padding: 10, borderRadius: 12, background: "#F8FAFC", border: "1px solid rgba(15,23,42,0.08)" }}>
                  <input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Group name (e.g. Karachi Sector)" required />
                  <input value={groupDesc} onChange={(e) => setGroupDesc(e.target.value)} placeholder="Short description (optional)" />
                  <select value={groupType} onChange={(e) => setGroupType(e.target.value as "announcement" | "chat")}>
                    <option value="chat">Chat Group (Members can reply)</option>
                    <option value="announcement">Announcement Channel (Admins only)</option>
                  </select>
                  {groupType === "chat" && (
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                      <input type="checkbox" checked={groupAdminsOnly} onChange={(e) => setGroupAdminsOnly(e.target.checked)} />
                      Only admins can send messages
                    </label>
                  )}
                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                    Save Group
                  </button>
                </form>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {communityGroups.map((g) => {
                  const active = selectedGroup?.id === g.id;
                  return (
                    <div
                      key={g.id}
                      onClick={() => {
                        setSelectedGroupId(g.id);
                        setRightTab("chat");
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "9px 10px",
                        borderRadius: 10,
                        cursor: "pointer",
                        background: active ? "#ECFDF5" : "transparent",
                        border: active ? "1px solid #059669" : "1px solid transparent",
                      }}
                    >
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          background: g.groupType === "announcement" ? "#FEF3C7" : "#D1FAE5",
                          color: g.groupType === "announcement" ? "#92400E" : "#065F46",
                          display: "grid",
                          placeItems: "center",
                          flexShrink: 0,
                        }}
                      >
                        {g.groupType === "announcement" ? <Megaphone size={16} /> : <MessageSquare size={16} />}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 4 }}>
                          <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.name}</span>
                          {g.adminsOnly && <Lock size={11} color="#B45309" />}
                        </div>
                        <div className="muted" style={{ fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {g.lastMessageText || (g.adminsOnly ? "Admins only" : "Tap to start chatting")}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Right Pane: Chat OR Admins & Members */}
        <div className="card" style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 540 }}>
          {!selectedCommunity ? (
            <div style={{ padding: 48, textAlign: "center" }} className="muted">
              Select or create a Community to start managing groups, chats, and admins.
            </div>
          ) : (
            <>
              <div
                style={{
                  background: "linear-gradient(120deg, #064E3B 0%, #0B5E42 100%)",
                  color: "#fff",
                  padding: "14px 18px",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    {rightTab === "chat" && selectedGroup ? selectedGroup.name : selectedCommunity.name}
                  </div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.82)" }}>
                    {rightTab === "chat" && selectedGroup
                      ? `${selectedCommunity.name} • ${selectedGroup.adminsOnly ? "Only admins can send messages" : "All members can chat"}`
                      : `Manage Community Admins (${(selectedCommunity.adminUids || []).length})`}
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{
                      background: rightTab === "chat" ? "#F59E0B" : "rgba(255,255,255,0.16)",
                      color: rightTab === "chat" ? "#064E3B" : "#fff",
                      border: "none",
                      fontWeight: 700,
                    }}
                    onClick={() => setRightTab("chat")}
                  >
                    <MessageSquare size={14} /> Chat
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{
                      background: rightTab === "admins" ? "#F59E0B" : "rgba(255,255,255,0.16)",
                      color: rightTab === "admins" ? "#064E3B" : "#fff",
                      border: "none",
                      fontWeight: 700,
                    }}
                    onClick={() => setRightTab("admins")}
                  >
                    <ShieldCheck size={14} /> Admins & Members
                  </button>
                </div>
              </div>

              {rightTab === "chat" ? (
                selectedGroup ? (
                  <>
                    <div
                      style={{
                        padding: "8px 14px",
                        background: "#F8FAFC",
                        borderBottom: "1px solid rgba(15,23,42,0.08)",
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <span style={{ fontSize: 12, color: "#334155" }}>
                        Type: <strong>{selectedGroup.groupType === "announcement" ? "Announcement Channel" : "Chat Group"}</strong>
                      </span>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleGroupAdminsOnly(selectedGroup)}>
                          {selectedGroup.adminsOnly ? <Unlock size={13} /> : <Lock size={13} />}
                          {selectedGroup.adminsOnly ? "Allow All Members" : "Admins Only"}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleDeleteGroup(selectedGroup)}>
                          <Trash2 size={13} /> Delete Group
                        </button>
                      </div>
                    </div>

                    {pinnedMessages.length > 0 && (
                      <div style={{ padding: "8px 14px", background: "#FEF3C7", borderBottom: "1px solid #FDE68A", fontSize: 12, color: "#92400E", display: "flex", alignItems: "center", gap: 6 }}>
                        <Pin size={13} /> <strong>Pinned:</strong> {pinnedMessages[pinnedMessages.length - 1].text || "Photo"}
                      </div>
                    )}

                    <div
                      style={{
                        flex: 1,
                        padding: 16,
                        background: "#ECE5DD",
                        overflowY: "auto",
                        maxHeight: 420,
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      {messages.length === 0 ? (
                        <div style={{ margin: "auto", color: "#475569", fontSize: 13 }}>
                          No messages yet. Post the first message or announcement below!
                        </div>
                      ) : (
                        messages.map((m) => {
                          const mine = m.senderUid === actorUid || m.senderRole === "super_admin";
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
                              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                                <strong style={{ fontSize: 12, color: "#065F46" }}>{m.senderName}</strong>
                                {m.senderRole !== "member" && (
                                  <span
                                    style={{
                                      fontSize: 9,
                                      fontWeight: 700,
                                      padding: "1px 6px",
                                      borderRadius: 999,
                                      background: m.senderRole === "super_admin" ? "#064E3B" : "#FEF3C7",
                                      color: m.senderRole === "super_admin" ? "#FCD34D" : "#92400E",
                                    }}
                                  >
                                    {m.senderRole === "super_admin" ? "SUPER ADMIN" : "ADMIN"}
                                  </span>
                                )}
                                {m.pinned && <Pin size={11} color="#B45309" />}
                              </div>
                              {m.imageUrl && (
                                <img
                                  src={m.imageUrl}
                                  alt="attachment"
                                  style={{ maxWidth: "100%", maxHeight: 240, borderRadius: 8, marginBottom: 6, display: "block" }}
                                />
                              )}
                              {m.text && <div style={{ fontSize: 14, whiteSpace: "pre-wrap", color: "#111827" }}>{m.text}</div>}
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 4 }}>
                                <span style={{ fontSize: 10, color: "#64748B" }}>{fmtTime(m.createdAt)}</span>
                                <div style={{ display: "flex", gap: 6 }}>
                                  <button
                                    type="button"
                                    title={m.pinned ? "Unpin" : "Pin"}
                                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: 2 }}
                                    onClick={() => handleTogglePin(m)}
                                  >
                                    <Pin size={12} color={m.pinned ? "#B45309" : "#64748B"} />
                                  </button>
                                  <button
                                    type="button"
                                    title="Delete message"
                                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: 2 }}
                                    onClick={() => handleDeleteMessage(m)}
                                  >
                                    <Trash2 size={12} color="#DC2626" />
                                  </button>
                                </div>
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
                          <X size={13} /> Remove Photo
                        </button>
                      </div>
                    )}

                    <form
                      onSubmit={handleSendMessage}
                      style={{ padding: 12, background: "#F0F2F5", display: "flex", gap: 8, alignItems: "center" }}
                    >
                      <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }} title="Attach Photo">
                        <ImagePlus size={16} />
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          disabled={uploadingMsgImg}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setUploadingMsgImg(true);
                            try {
                              setMsgImage(await uploadImage(file, 1080));
                            } catch (err: unknown) {
                              onNotify(err instanceof Error ? err.message : "Image upload failed", true);
                            } finally {
                              setUploadingMsgImg(false);
                            }
                          }}
                        />
                      </label>
                      <input
                        style={{ flex: 1, borderRadius: 999, padding: "10px 14px", border: "1px solid #CBD5E1" }}
                        value={msgText}
                        onChange={(e) => setMsgText(e.target.value)}
                        placeholder={`Message ${selectedGroup.name}...`}
                      />
                      <button type="submit" className="btn btn-primary" disabled={sending || uploadingMsgImg || (!msgText.trim() && !msgImage)}>
                        <Send size={15} /> Send
                      </button>
                    </form>
                  </>
                ) : (
                  <div style={{ padding: 40, textAlign: "center" }} className="muted">
                    Select or create a group on the left.
                  </div>
                )
              ) : (
                <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 16 }}>
                  <div style={{ background: "#ECFDF5", border: "1px solid #A7F3D0", borderRadius: 12, padding: 12 }}>
                    <strong style={{ fontSize: 13, color: "#065F46" }}>
                      Current Community Admins ({(selectedCommunity.adminUids || []).length})
                    </strong>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                      {(selectedCommunity.adminUids || []).map((uid, idx) => {
                        const label = selectedCommunity.adminEmails?.[idx] || uid;
                        return (
                          <span
                            key={uid}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              background: "#fff",
                              border: "1px solid #6EE7B7",
                              borderRadius: 999,
                              padding: "4px 10px",
                              fontSize: 12,
                            }}
                          >
                            <ShieldCheck size={13} color="#059669" />
                            <span>{uid === actorUid ? "Super Admin (You)" : label}</span>
                            {uid !== actorUid && (
                              <button
                                type="button"
                                style={{ border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                                onClick={() => toggleCommunityAdmin(uid, selectedCommunity.adminEmails?.[idx], true)}
                              >
                                <X size={13} color="#DC2626" />
                              </button>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <form onSubmit={handleManualPromote} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                    <input
                      style={{ flex: "1 1 200px" }}
                      value={manualUid}
                      onChange={(e) => setManualUid(e.target.value)}
                      placeholder="Manual Firebase User UID (optional)"
                    />
                    <input
                      style={{ flex: "1 1 180px" }}
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="Label / Email (optional)"
                    />
                    <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                      <UserPlus size={14} /> Add Admin by UID
                    </button>
                  </form>

                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Search size={16} color="#64748B" />
                    <input
                      style={{ flex: 1 }}
                      value={adminSearch}
                      onChange={(e) => setAdminSearch(e.target.value)}
                      placeholder="Search any App User or Area Admin to make Community Admin..."
                    />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 360, overflowY: "auto" }}>
                    {directory.map((person) => {
                      const isAdmin = (selectedCommunity.adminUids || []).includes(person.uid);
                      return (
                        <div
                          key={person.uid}
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                            padding: "10px 12px",
                            borderRadius: 10,
                            border: "1px solid rgba(15,23,42,0.08)",
                            background: isAdmin ? "#F0FDF4" : "#fff",
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>
                              {person.name}{" "}
                              <span style={{ fontSize: 11, fontWeight: 500, color: "#64748B" }}>({person.roleLabel})</span>
                            </div>
                            <div className="muted" style={{ fontSize: 11 }}>
                              {person.email || person.uid}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy || person.uid === actorUid}
                            className={`btn btn-sm ${isAdmin ? "btn-outline" : "btn-primary"}`}
                            onClick={() => toggleCommunityAdmin(person.uid, person.email, isAdmin)}
                          >
                            {isAdmin ? <UserMinus size={13} /> : <UserPlus size={13} />}
                            {isAdmin ? "Remove Admin" : "Make Admin"}
                          </button>
                        </div>
                      );
                    })}
                    {directory.length === 0 && <p className="muted">No matching users found.</p>}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
