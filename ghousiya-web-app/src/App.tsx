import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  Bell,
  BookOpen,
  Building2,
  Calendar,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  Home,
  ImagePlus,
  Info,
  Landmark,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Navigation,
  Pin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AboutTab } from "./components/AboutTab";
import { DuasTab } from "./components/DuasTab";
import { PublicOsmMap } from "./components/PublicOsmMap";
import { QuranTab } from "./components/QuranTab";
import { SubmitMasjidModal } from "./components/SubmitMasjidModal";
import { TermsTab } from "./components/TermsTab";
import { ToolsTab } from "./components/ToolsTab";
import { auth, db, googleProvider, isFirebaseConfigured } from "./firebase";
import { extractDriveFileId, toDriveDownloadUrl } from "./utils/driveUrl";
import type {
  AboutSectionRecord,
  AppUpdateSettings,
  AreaItem,
  BrandingSettings,
  CommunityGroupRecord,
  CommunityMessageRecord,
  CommunityRecord,
  GlobalHijriSettings,
  IslamicLibraryItem,
  Language,
  LiveBannerRecord,
  Masjid,
  RamadanCalendar,
  SystemNotificationRecord,
  WebTab,
} from "./types";
import { playAlertTone } from "./utils/alertSound";
import { trackAnalyticsIncrements, trackWebSessionVisit, trackWebTabViewOnce } from "./utils/analytics";
import { uploadWebImage } from "./utils/cloudinary";
import { applyThemeTemplate } from "./utils/themeTemplates";

const LANG_KEY = "ghousiya_web_lang";
const SOUND_KEY = "ghousiya_web_sound";
const WEB_THEME_KEY = "ghousiya_web_theme_id";

applyThemeTemplate(typeof window !== "undefined" ? localStorage.getItem(WEB_THEME_KEY) : null);

const safeHttps = (val?: string | null): string | null => {
  const t = val?.trim();
  return t && t.startsWith("https://") ? t : null;
};

const safeImage = (val?: string | null): string | null => {
  const t = val?.trim();
  return t && (t.startsWith("https://") || t.startsWith("data:image/")) ? t : null;
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getNextPrayerInfo(m: Masjid, ur: boolean): { key: string; label: string; time: string } {
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const list = [
    { key: "fajr", label: ur ? "فجر" : "Fajr", time: m.fajr },
    { key: "zuhr", label: ur ? "ظہر" : "Zuhr", time: m.zuhr },
    { key: "asr", label: ur ? "عصر" : "Asr", time: m.asr },
    { key: "maghrib", label: ur ? "مغرب" : "Maghrib", time: m.maghrib },
    { key: "isha", label: ur ? "عشاء" : "Isha", time: m.isha },
  ];
  for (const p of list) {
    const parts = (p.time || "").split(":").map(Number);
    if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
      if (parts[0] * 60 + parts[1] >= nowMins) return p;
    }
  }
  return list[0];
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem(LANG_KEY) === "ur" ? "ur" : "en"));
  const ur = lang === "ur";
  const [tab, setTab] = useState<WebTab>("home");
  const [copied, setCopied] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const [branding, setBranding] = useState<BrandingSettings>({});
  const [appUpdate, setAppUpdate] = useState<AppUpdateSettings>({});
  const [homeSections, setHomeSections] = useState<AboutSectionRecord[]>([]);
  const [aboutSections, setAboutSections] = useState<AboutSectionRecord[]>([]);
  const [termsSections, setTermsSections] = useState<AboutSectionRecord[]>([]);
  const [libraryItems, setLibraryItems] = useState<IslamicLibraryItem[]>([]);
  const [globalHijriOffset, setGlobalHijriOffset] = useState<number>(0);
  const [banners, setBanners] = useState<LiveBannerRecord[]>([]);
  const [areas, setAreas] = useState<AreaItem[]>([]);
  const [masjids, setMasjids] = useState<Masjid[]>([]);
  const [ramadanCalendars, setRamadanCalendars] = useState<RamadanCalendar[]>([]);
  const [announcements, setAnnouncements] = useState<SystemNotificationRecord[]>([]);
  const [communities, setCommunities] = useState<CommunityRecord[]>([]);
  const [groups, setGroups] = useState<CommunityGroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CommunityMessageRecord[]>([]);

  const [masjidSearch, setMasjidSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("all");
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
  const [selectedCalendarId, setSelectedCalendarId] = useState<string>("");

  // Community chat composer state
  const [chatText, setChatText] = useState("");
  const [chatImageUrl, setChatImageUrl] = useState<string | null>(null);
  const [chatUploading, setChatUploading] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => localStorage.getItem(SOUND_KEY) !== "off");
  const soundEnabledRef = useRef(soundEnabled);
  const userUidRef = useRef<string | null>(null);
  const annInitRef = useRef(false);
  const lastAnnIdRef = useRef<string | null>(null);
  const appUpdateInitRef = useRef(false);
  const lastAppUpdateVerRef = useRef<number>(0);
  const msgInitGroupRef = useRef<string | null>(null);
  const lastMsgIdRef = useRef<string | null>(null);
  const autoDownloadHandledRef = useRef(false);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    localStorage.setItem(SOUND_KEY, soundEnabled ? "on" : "off");
  }, [soundEnabled]);

  useEffect(() => {
    userUidRef.current = user?.uid || null;
  }, [user]);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = ur ? "rtl" : "ltr";
    localStorage.setItem(LANG_KEY, lang);
  }, [lang, ur]);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (current) => setUser(current));
  }, []);

  const brandName = branding.appName?.trim() || "Ghousiya Islamic";
  const brandTagline =
    branding.tagline?.trim() ||
    (ur ? "اسلامی کمیونٹی اور مسجد مینجمنٹ" : "Islamic Community & Masjid Directory");
  const brandLogo = safeImage(branding.logoUrl);
  const apkUrl = safeHttps(branding.androidApkUrl);
  const playStoreUrl = safeHttps(branding.playStoreUrl);
  const rawUpdateOrApkUrl = safeHttps(appUpdate.updateUrl) || apkUrl || playStoreUrl;
  const liveUpdateUrl =
    rawUpdateOrApkUrl && extractDriveFileId(rawUpdateOrApkUrl)
      ? toDriveDownloadUrl(rawUpdateOrApkUrl) || rawUpdateOrApkUrl
      : rawUpdateOrApkUrl;
  const primaryDownloadUrl = liveUpdateUrl;
  const websiteUrl = safeHttps(branding.websiteUrl);
  const superAdminUrl = safeHttps(branding.superAdminUrl) || "https://gen-lang-client-0636850362.web.app";
  const areaAdminUrl = safeHttps(branding.areaAdminUrl) || "https://ghousiya-area-admin-786.web.app";
  const privacyUrl = safeHttps(branding.privacyUrl);

  useEffect(() => {
    document.title = `${brandName} – Web App`;
  }, [brandName]);

  useEffect(() => {
    const remoteId = branding.webAppThemeId || branding.themeTemplateId;
    const effectiveId = remoteId || localStorage.getItem(WEB_THEME_KEY);
    const applied = applyThemeTemplate(effectiveId);
    if (remoteId) {
      localStorage.setItem(WEB_THEME_KEY, applied.id);
    }
  }, [branding.themeTemplateId, branding.webAppThemeId]);

  useEffect(() => {
    trackWebSessionVisit(db);
  }, []);

  useEffect(() => {
    if (tab === "masjids") trackWebTabViewOnce(db, "masjidViews");
    else if (tab === "quran") trackWebTabViewOnce(db, "quranViews");
    else if (tab === "community") trackWebTabViewOnce(db, "communityViews");
  }, [tab]);

  useEffect(() => {
    if (!db) return;
    const unsubs = [
      onSnapshot(
        doc(db, "app_settings", "branding"),
        (snap) => setBranding(snap.exists() ? (snap.data() as BrandingSettings) : {}),
        () => {}
      ),
      onSnapshot(
        doc(db, "app_settings", "app_update"),
        (snap) => {
          const next = snap.exists() ? (snap.data() as AppUpdateSettings) : {};
          const verCode = next.latestVersionCode ?? 1;
          if (!appUpdateInitRef.current) {
            appUpdateInitRef.current = true;
            lastAppUpdateVerRef.current = next.updateEnabled ? verCode : 0;
          } else if (next.updateEnabled && verCode > 1 && verCode !== lastAppUpdateVerRef.current) {
            lastAppUpdateVerRef.current = verCode;
            if (soundEnabledRef.current) playAlertTone("announcement");
            showToast(`📲 New Android Update v${next.latestVersionName || verCode} available!`);
          }
          setAppUpdate(next);
        },
        () => {}
      ),
      onSnapshot(
        doc(db, "app_settings", "hijri_global"),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as GlobalHijriSettings;
            const off = typeof data.globalOffset === "number" ? Math.max(-3, Math.min(3, data.globalOffset)) : 0;
            setGlobalHijriOffset(off);
          } else {
            setGlobalHijriOffset(0);
          }
        },
        () => {}
      ),
      onSnapshot(
        query(collection(db, "banners"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveBannerRecord, "id">) }))
            .filter((b) => b.target === "all" || b.target === "users")
            .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
          setBanners(rows);
        },
        () => setBanners([])
      ),
      onSnapshot(
        query(collection(db, "areas"), where("active", "==", true)),
        (s) => setAreas(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AreaItem, "id">) }))),
        () => setAreas([])
      ),
      onSnapshot(
        query(collection(db, "masjids"), where("status", "==", "approved")),
        (s) => setMasjids(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Masjid, "id">) }))),
        () => setMasjids([])
      ),
      onSnapshot(
        query(collection(db, "ramadan_calendars"), where("status", "==", "approved")),
        (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RamadanCalendar, "id">) }));
          setRamadanCalendars(rows);
          if (rows.length > 0) setSelectedCalendarId((prev) => prev || rows[0].id);
        },
        () => setRamadanCalendars([])
      ),
      onSnapshot(
        query(collection(db, "system_notifications"), orderBy("createdAt", "desc"), limit(30)),
        (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SystemNotificationRecord, "id">) }));
          const newest = rows[0];
          if (!annInitRef.current) {
            annInitRef.current = true;
            lastAnnIdRef.current = newest?.id || null;
          } else if (newest && newest.id !== lastAnnIdRef.current) {
            lastAnnIdRef.current = newest.id;
            if (soundEnabledRef.current) playAlertTone("announcement");
            showToast(`📢 ${newest.title}`);
          }
          setAnnouncements(rows);
        },
        () => setAnnouncements([])
      ),
      onSnapshot(
        query(collection(db, "communities"), where("active", "==", true)),
        (s) => setCommunities(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityRecord, "id">) }))),
        () => setCommunities([])
      ),
      onSnapshot(
        query(collection(db, "community_groups"), where("active", "==", true)),
        (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityGroupRecord, "id">) }));
          setGroups(rows);
          if (rows.length > 0) setSelectedGroupId((prev) => prev || rows[0].id);
        },
        () => setGroups([])
      ),
      onSnapshot(
        query(collection(db, "home_sections"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AboutSectionRecord, "id">) }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setHomeSections(rows);
        },
        () => setHomeSections([])
      ),
      onSnapshot(
        query(collection(db, "about_sections"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AboutSectionRecord, "id">) }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setAboutSections(rows);
        },
        () => setAboutSections([])
      ),
      onSnapshot(
        query(collection(db, "terms_sections"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AboutSectionRecord, "id">) }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setTermsSections(rows);
        },
        () => setTermsSections([])
      ),
      onSnapshot(
        query(collection(db, "islamic_library"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<IslamicLibraryItem, "id">) }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setLibraryItems(rows);
        },
        () => setLibraryItems([])
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  useEffect(() => {
    if (!db || !selectedGroupId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, "community_messages"),
      where("groupId", "==", selectedGroupId),
      where("deleted", "==", false)
    );
    return onSnapshot(
      q,
      (s) => {
        const rows = s.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityMessageRecord, "id">) }))
          .sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0));
        const newest = rows[rows.length - 1];
        if (msgInitGroupRef.current !== selectedGroupId) {
          msgInitGroupRef.current = selectedGroupId;
          lastMsgIdRef.current = newest?.id || null;
        } else if (newest && newest.id !== lastMsgIdRef.current) {
          lastMsgIdRef.current = newest.id;
          const fromOther = !userUidRef.current || newest.senderUid !== userUidRef.current;
          if (fromOther) {
            if (soundEnabledRef.current) playAlertTone("message");
            showToast(`💬 ${newest.senderName}: ${(newest.text || "Photo").slice(0, 48)}`);
          }
        }
        setMessages(rows);
      },
      () => setMessages([])
    );
  }, [selectedGroupId]);

  const filteredMasjids = useMemo(() => {
    const q = masjidSearch.trim().toLowerCase();
    const list = masjids.filter((m) => {
      const areaOk = areaFilter === "all" || m.areaId === areaFilter;
      const qOk =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.areaName.toLowerCase().includes(q) ||
        m.address.toLowerCase().includes(q);
      return areaOk && qOk;
    });
    if (userCoords) {
      return [...list].sort(
        (a, b) =>
          haversineKm(userCoords[0], userCoords[1], a.latitude, a.longitude) -
          haversineKm(userCoords[0], userCoords[1], b.latitude, b.longitude)
      );
    }
    return list;
  }, [masjids, masjidSearch, areaFilter, userCoords]);

  const highlightedAreas = useMemo(() => {
    if (areaFilter === "all") return areas;
    return areas.filter((a) => a.id === areaFilter);
  }, [areas, areaFilter]);

  const activeCalendar = useMemo(
    () => ramadanCalendars.find((c) => c.id === selectedCalendarId) || ramadanCalendars[0] || null,
    [ramadanCalendars, selectedCalendarId]
  );

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId]
  );

  const canSendInSelectedGroup = Boolean(
    user &&
      selectedGroup &&
      selectedGroup.active &&
      !selectedGroup.adminsOnly &&
      selectedGroup.groupType === "chat"
  );

  const handleGoogleSignIn = async (): Promise<User | null> => {
    if (!auth) return null;
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast(ur ? "خوش آمدید! آپ لاگ ان ہو گئے ہیں۔" : `Welcome, ${cred.user.displayName || "Member"}!`);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign-in failed.";
      if (!msg.includes("popup-closed-by-user")) {
        showToast(ur ? "لاگ ان ناکام ہو گیا۔" : msg, true);
      }
      return null;
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    await signOut(auth);
    showToast(ur ? "آپ لاگ آؤٹ ہو گئے ہیں۔" : "Signed out.");
  };

  const handleOpenAddMasjid = async () => {
    if (!user) {
      const signed = await handleGoogleSignIn();
      if (!signed) return;
    }
    setShowSubmitModal(true);
  };

  const handleChatPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setChatUploading(true);
    try {
      const url = await uploadWebImage(file);
      setChatImageUrl(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Image upload failed.", true);
    } finally {
      setChatUploading(false);
      e.target.value = "";
    }
  };

  const handleSendChatMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!db || !user || !selectedGroup || !canSendInSelectedGroup) return;
    const trimmed = chatText.trim();
    if (!trimmed && !chatImageUrl) return;

    const senderName = (user.displayName || user.email?.split("@")[0] || "Member").slice(0, 80);
    const senderPhotoUrl = safeImage(user.photoURL);
    const preview = (trimmed || "📷 Photo").slice(0, 200);

    setChatSending(true);
    try {
      await addDoc(collection(db, "community_messages"), {
        communityId: selectedGroup.communityId,
        groupId: selectedGroup.id,
        senderUid: user.uid,
        senderName,
        senderPhotoUrl: senderPhotoUrl || null,
        senderRole: "member",
        text: trimmed.slice(0, 2000),
        imageUrl: chatImageUrl || null,
        pinned: false,
        deleted: false,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, "community_groups", selectedGroup.id), {
        lastMessageText: preview,
        lastMessageSender: senderName,
        lastMessageAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setChatText("");
      setChatImageUrl(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not send message.", true);
    } finally {
      setChatSending(false);
    }
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      showToast(ur ? "لوکیشن دستیاب نہیں ہے۔" : "Geolocation is not supported in this browser.", true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords([pos.coords.latitude, pos.coords.longitude]);
        showToast(ur ? "قریبی مساجد ترتیب دے دی گئیں۔" : "Sorted masjids nearest to you.");
      },
      () => showToast(ur ? "لوکیشن تک رسائی نہیں ملی۔" : "Could not access your location.", true)
    );
  };

  const trackDownloadClick = () => {
    void trackAnalyticsIncrements(db, {
      [apkUrl ? "apkDownloads" : "playStoreClicks"]: 1,
    });
  };

  const isPlayStoreOnly = Boolean(
    primaryDownloadUrl &&
      primaryDownloadUrl.includes("play.google.com") &&
      !extractDriveFileId(primaryDownloadUrl)
  );

  const triggerDirectDownload = () => {
    if (!primaryDownloadUrl) return;
    trackDownloadClick();

    if (isPlayStoreOnly) {
      window.open(primaryDownloadUrl, "_blank", "noopener,noreferrer");
      return;
    }

    const safeSlug =
      (brandName || "Ghousiya-Islamic")
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "Ghousiya-Islamic";
    const anchor = document.createElement("a");
    anchor.href = primaryDownloadUrl;
    anchor.setAttribute("download", `${safeSlug}.apk`);
    anchor.rel = "noopener noreferrer";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    showToast(
      ur
        ? "📥 اینڈرائیڈ ایپ ڈاؤنلوڈ شروع ہو گئی ہے..."
        : "📥 Android App download started..."
    );
  };

  useEffect(() => {
    if (autoDownloadHandledRef.current || !primaryDownloadUrl) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("download") === "apk") {
      autoDownloadHandledRef.current = true;
      params.delete("download");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
      triggerDirectDownload();
    }
  }, [primaryDownloadUrl]);

  const copyDownloadLink = () => {
    if (!primaryDownloadUrl) return;
    const shareUrl = `${window.location.origin}/?download=apk`;
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    });
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="main">
        <div className="card empty-state">
          <h2 style={{ marginTop: 0 }}>{brandName}</h2>
          <p>
            Copy <code>.env.example</code> to <code>.env.local</code> and add your Firebase Web App credentials to launch the live web portal.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {branding.announcementBarText?.trim() && (
        <div className="announcement-bar">
          <div className="announcement-inner">
            <Megaphone size={16} />
            <span>{branding.announcementBarText.trim()}</span>
          </div>
        </div>
      )}

      {appUpdate.updateEnabled && (appUpdate.latestVersionCode ?? 1) > 1 && liveUpdateUrl && (
        <div
          className="announcement-bar"
          style={{
            background: "linear-gradient(90deg, var(--primary-dark, #0b3b24), var(--primary, #0f5132))",
            color: "#ffffff",
            borderBottom: "1px solid rgba(255,255,255,0.16)",
          }}
        >
          <div className="announcement-inner" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Smartphone size={16} />
              <strong>
                {ur
                  ? `نیا اینڈرائیڈ اپ ڈیٹ v${appUpdate.latestVersionName || appUpdate.latestVersionCode}`
                  : `New Android Update v${appUpdate.latestVersionName || appUpdate.latestVersionCode}`}
              </strong>
              {appUpdate.updateTitle ? <span>— {appUpdate.updateTitle}</span> : null}
            </span>
            <button
              type="button"
              className="btn btn-gold btn-sm"
              style={{ padding: "5px 12px" }}
              onClick={triggerDirectDownload}
            >
              <Download size={14} />
              {ur ? "ابھی اپ ڈیٹ کریں" : "Get Update"}
            </button>
          </div>
        </div>
      )}

      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            {brandLogo ? (
              <img src={brandLogo} alt={brandName} className="brand-logo" />
            ) : (
              <div className="brand-logo-fallback">
                <Landmark size={22} />
              </div>
            )}
            <div style={{ minWidth: 0 }}>
              <div className="brand-title">{brandName}</div>
              <div className="brand-sub">{brandTagline}</div>
            </div>
          </div>

          <div className="topbar-actions">
            {primaryDownloadUrl && (
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={triggerDirectDownload}
              >
                <Download size={15} />
                {ur ? "اینڈرائیڈ ایپ ڈاؤنلوڈ" : "Download Android App"}
              </button>
            )}
            {user ? (
              <div className="user-chip">
                {safeImage(user.photoURL) && (
                  <img src={safeImage(user.photoURL)!} alt={user.displayName || "User"} />
                )}
                <span>{(user.displayName || user.email?.split("@")[0] || "Member").slice(0, 18)}</span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", display: "grid", placeItems: "center", padding: 2 }}
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-outline-light btn-sm"
                onClick={handleGoogleSignIn}
                disabled={authBusy}
              >
                <LogIn size={15} />
                {authBusy ? (ur ? "..." : "...") : ur ? "گوگل لاگ ان" : "Sign In"}
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline-light btn-sm"
              aria-label={soundEnabled ? "Mute alert sound" : "Enable alert sound"}
              title={soundEnabled ? (ur ? "آواز بند کریں" : "Mute alerts") : ur ? "آواز آن کریں" : "Enable alert sound"}
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playAlertTone("message");
              }}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <button
              type="button"
              className="btn btn-outline-light btn-sm"
              onClick={() => setLang((prev) => (prev === "en" ? "ur" : "en"))}
            >
              <Globe size={15} />
              {ur ? "English" : "اردو"}
            </button>
          </div>
        </div>
      </header>

      <nav className="nav-tabs" aria-label="Primary navigation">
        <div className="nav-tabs-inner">
          {(
            [
              { id: "home", label: ur ? "ہوم" : "Home", icon: <Home size={16} /> },
              { id: "masjids", label: ur ? "مساجد اور اوقات" : "Masjids", icon: <Building2 size={16} /> },
              { id: "quran", label: ur ? "قرآن پاک" : "Quran", icon: <BookOpen size={16} /> },
              { id: "duas", label: ur ? "مسنون دعائیں" : "Masnoon Duain", icon: <Heart size={16} /> },
              { id: "tools", label: ur ? "قبلہ، تسبیح، ہجری" : "Tools", icon: <Compass size={16} /> },
              { id: "ramadan", label: ur ? "رمضان کیلنڈر" : "Ramadan", icon: <Calendar size={16} /> },
              { id: "community", label: ur ? "کمیونٹی" : "Community", icon: <MessageSquare size={16} /> },
              { id: "announcements", label: ur ? "اعلانات" : "Announcements", icon: <Bell size={16} /> },
              { id: "about", label: ur ? "ہمارے بارے میں" : "About Us", icon: <Info size={16} /> },
              { id: "terms", label: ur ? "شرائط" : "Terms", icon: <FileText size={16} /> },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-tab ${tab === item.id ? "active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <main className="main" style={{ flex: 1, width: "100%" }}>
        <div key={tab} className="page-enter">
        {tab === "home" && (
          <>
            <section className="hero">
              <div className="hero-copy">
                <h1>{brandName}</h1>
                <p>{brandTagline}</p>
                <div className="hero-actions">
                  <button type="button" className="btn btn-gold" onClick={() => setTab("masjids")}>
                    <Building2 size={17} /> {ur ? "قریبی مساجد دیکھیں" : "Explore Masjids"}
                  </button>
                  <button type="button" className="btn btn-outline-light" onClick={() => setTab("quran")}>
                    <BookOpen size={17} /> {ur ? "قرآن پاک" : "Read Quran"}
                  </button>
                  <button type="button" className="btn btn-outline-light" onClick={() => setTab("duas")}>
                    <Heart size={17} /> {ur ? "مسنون دعائیں" : "Masnoon Duain"}
                  </button>
                  <button type="button" className="btn btn-outline-light" onClick={() => setTab("community")}>
                    <MessageSquare size={17} /> {ur ? "کمیونٹی" : "Community"}
                  </button>
                </div>
              </div>

              <div className="download-card">
                <h3>
                  <Smartphone size={18} />
                  {ur ? "اینڈرائیڈ ایپ حاصل کریں" : "Get the Android App"}
                </h3>
                <p>
                  {ur
                    ? "نماز کے الرٹس، قبلہ کمپاس، مکمل قرآن اور کمیونٹی گروپس کے لیے آفیشل اینڈرائیڈ ایپ ڈاؤنلوڈ کریں۔"
                    : "Install the official Android app for prayer reminders, Qibla compass, Arabic Quran, and community updates."}
                </p>
                {primaryDownloadUrl ? (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      onClick={triggerDirectDownload}
                    >
                      <Download size={15} /> {!isPlayStoreOnly ? (ur ? "اینڈرائیڈ ایپ ڈاؤنلوڈ" : "Download Android App") : "Google Play"}
                    </button>
                    <button type="button" className="btn btn-outline-light btn-sm" onClick={copyDownloadLink}>
                      <Copy size={14} /> {copied ? (ur ? "کاپی ہو گیا!" : "Copied!") : ur ? "لنک کاپی" : "Copy Link"}
                    </button>
                  </div>
                ) : (
                  <div style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.75)" }}>
                    {ur
                      ? "ڈاؤنلوڈ لنک سپر ایڈمن پینل سے جلد شامل کیا جائے گا۔"
                      : "Official APK link will appear here once published by Super Admin."}
                  </div>
                )}
              </div>
            </section>

            {banners.length > 0 && (
              <section>
                <h2 className="section-title">
                  <Megaphone size={18} /> {ur ? "لائیو اعلانات اور بینرز" : "Live Highlights"}
                </h2>
                <div className="banners-row">
                  {banners.map((b) => {
                    const img = safeImage(b.imageUrl);
                    const href = safeHttps(b.linkUrl);
                    return (
                      <div key={b.id} className="banner-card">
                        {img && <img src={img} alt={b.title} className="banner-bg" />}
                        <div className="banner-content">
                          <span className="pill">{ur ? "لائیو" : "FEATURED"}</span>
                          <h3 style={{ margin: "8px 0 4px", fontSize: "1.1rem" }}>{b.title}</h3>
                          {b.subtitle && <p style={{ margin: "0 0 10px", fontSize: "0.86rem", opacity: 0.9 }}>{b.subtitle}</p>}
                          {href && (
                            <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm">
                              {b.ctaText || (ur ? "مزید دیکھیں" : "Learn More")} <ExternalLink size={14} />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="grid-3">
              <div className="card">
                <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>{ur ? "منظور شدہ مساجد" : "Approved Masjids"}</div>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "var(--emerald-900)" }}>{masjids.length}</div>
              </div>
              <div className="card">
                <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>{ur ? "کمیونٹی گروپس" : "Community Groups"}</div>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "var(--emerald-900)" }}>{groups.length}</div>
              </div>
              <div className="card">
                <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>{ur ? "رمضان کیلنڈرز" : "Ramadan Calendars"}</div>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "var(--emerald-900)" }}>{ramadanCalendars.length}</div>
              </div>
            </section>

            {homeSections.length > 0 && (
              <section style={{ marginTop: 18 }}>
                <div className="home-sections-grid">
                  {homeSections.map((sec) => {
                    const secTitle = ur && sec.titleUr?.trim() ? sec.titleUr : sec.titleEn;
                    const secContent = ur && sec.contentUr?.trim() ? sec.contentUr : sec.contentEn;
                    const secImg = safeImage(sec.imageUrl);
                    return (
                      <article key={sec.id} className="card home-custom-card">
                        {secImg && <img src={secImg} alt={secTitle} className="home-custom-img" />}
                        <div className="home-custom-body">
                          <h3 style={{ margin: "0 0 6px", fontSize: "1.12rem", color: "var(--emerald-900)" }}>{secTitle}</h3>
                          <p style={{ margin: 0, color: "var(--muted)", whiteSpace: "pre-line", fontSize: "0.92rem" }}>
                            {secContent}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="card" style={{ marginTop: 18, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <div>
                <h2 className="section-title" style={{ margin: "0 0 4px" }}>
                  <ShieldCheck size={19} /> {ur ? "ایڈمن لاگ ان پورٹلز" : "Admin Login Portals"}
                </h2>
                <div style={{ fontSize: "0.88rem", color: "var(--muted)" }}>
                  {ur
                    ? "سپر ایڈمن اور ایریا ایڈمن حضرات یہاں سے براہِ راست اپنے پینل میں لاگ ان کریں۔"
                    : "Authorized Super Admins and Area Admins can sign in directly to their management panels."}
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <a
                  href={superAdminUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-emerald btn-sm"
                >
                  <ShieldCheck size={15} /> {ur ? "سپر ایڈمن لاگ ان" : "Super Admin Login"} <ExternalLink size={13} />
                </a>
                <a
                  href={areaAdminUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  <Users size={15} /> {ur ? "ایریا ایڈمن لاگ ان" : "Area Admin Login"} <ExternalLink size={13} />
                </a>
              </div>
            </section>
          </>
        )}

        {tab === "masjids" && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
              <h2 className="section-title" style={{ margin: 0 }}>
                <Building2 size={20} /> {ur ? "مساجد اور نماز کے اوقات" : "Approved Masjids & Prayer Timings"}
              </h2>
              <button type="button" className="btn btn-gold btn-sm" onClick={handleOpenAddMasjid}>
                <Plus size={16} /> {ur ? "نئی مسجد شامل کریں" : "Add Masjid"}
              </button>
            </div>

            {areas.length > 0 && (
              <div className="area-chips" role="tablist" aria-label="Filter by area">
                <button
                  type="button"
                  className={`area-chip ${areaFilter === "all" ? "active" : ""}`}
                  onClick={() => setAreaFilter("all")}
                >
                  {ur ? "تمام علاقے" : "All Areas"}
                </button>
                {areas.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`area-chip ${areaFilter === a.id ? "active" : ""}`}
                    onClick={() => setAreaFilter(a.id)}
                  >
                    {ur ? a.nameUr || a.nameEn : a.nameEn}
                  </button>
                ))}
              </div>
            )}

            <div className="toolbar">
              <div style={{ position: "relative", flex: 2, minWidth: 220, display: "flex", alignItems: "center" }}>
                <Search size={16} style={{ position: "absolute", left: ur ? "auto" : 12, right: ur ? 12 : "auto", color: "var(--muted)" }} />
                <input
                  type="text"
                  className="input"
                  style={{ paddingLeft: ur ? 14 : 36, paddingRight: ur ? 36 : 14, width: "100%" }}
                  placeholder={ur ? "مسجد یا علاقہ تلاش کریں..." : "Search masjid or area..."}
                  value={masjidSearch}
                  onChange={(e) => setMasjidSearch(e.target.value)}
                />
              </div>
              <select className="select" value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)}>
                <option value="all">{ur ? "تمام علاقے" : "All Areas"}</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {ur ? a.nameUr || a.nameEn : a.nameEn}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-emerald" onClick={locateMe}>
                <LocateFixed size={16} /> {ur ? "میری لوکیشن" : "Nearest to Me"}
              </button>
            </div>

            <PublicOsmMap masjids={filteredMasjids} highlightedAreas={highlightedAreas} />

            {filteredMasjids.length === 0 ? (
              <div className="card empty-state">{ur ? "کوئی مسجد نہیں ملی۔" : "No masjids match your search."}</div>
            ) : (
              <div className="masjid-arch-grid">
                {filteredMasjids.map((m) => {
                  const photo = safeImage(m.photoUrl);
                  const dist = userCoords
                    ? haversineKm(userCoords[0], userCoords[1], m.latitude, m.longitude)
                    : null;
                  const nextP = getNextPrayerInfo(m, ur);
                  const prayers = [
                    { key: "fajr", label: ur ? "فجر" : "Fajr", time: m.fajr },
                    { key: "zuhr", label: ur ? "ظہر" : "Zuhr", time: m.zuhr },
                    { key: "asr", label: ur ? "عصر" : "Asr", time: m.asr },
                    { key: "maghrib", label: ur ? "مغرب" : "Maghrib", time: m.maghrib },
                    { key: "isha", label: ur ? "عشاء" : "Isha", time: m.isha },
                  ];
                  const dirUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${m.latitude},${m.longitude}`)}`;
                  return (
                    <article key={m.id} className="masjid-arch-card">
                      <div className="masjid-arch-hero">
                        {photo ? (
                          <img src={photo} alt={m.name} className="masjid-arch-img" />
                        ) : (
                          <div className="masjid-arch-placeholder" aria-hidden="true">
                            <Landmark size={44} />
                          </div>
                        )}
                        <div className="masjid-arch-scrim" />
                        <div className="masjid-float-row">
                          <span className="masjid-float-pill masjid-float-next">
                            {ur ? "اگلی نماز:" : "Next:"} {nextP.label} · {nextP.time}
                          </span>
                          {dist !== null && (
                            <span className="masjid-float-pill masjid-float-dist">
                              {dist.toFixed(1)} km
                            </span>
                          )}
                        </div>
                        <div className="masjid-arch-title-wrap">
                          <span className="masjid-area-tag">{m.areaName}</span>
                          <h3>{m.name}</h3>
                        </div>
                      </div>

                      <div className="masjid-arch-body">
                        <div className="masjid-addr-row">
                          <MapPin size={14} style={{ flexShrink: 0, color: "var(--emerald-800)" }} />
                          <span>{m.address}</span>
                        </div>

                        <div className="masjid-prayer-row">
                          {prayers.map((p) => (
                            <div
                              key={p.key}
                              className={`masjid-prayer-pill ${p.key === nextP.key ? "next" : ""}`}
                            >
                              <span>{p.label}</span>
                              <strong>{p.time}</strong>
                            </div>
                          ))}
                        </div>

                        <div className="masjid-arch-footer">
                          <span className="masjid-jummah-chip">
                            {ur ? "جمعہ:" : "Jummah:"} <strong>{m.jummah || "—"}</strong>
                          </span>
                          <a
                            href={dirUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-emerald btn-sm"
                            onClick={() => void trackAnalyticsIncrements(db, { directionsClicks: 1 })}
                          >
                            <Navigation size={13} /> {ur ? "راستہ دیکھیں" : "Directions"}
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === "quran" && (
          <QuranTab
            ur={ur}
            libraryItems={libraryItems.filter(
              (item) => item.category === "quran_arabic" || item.category === "quran_translation"
            )}
          />
        )}

        {tab === "duas" && (
          <DuasTab
            items={libraryItems.filter((item) => item.category === "masnoon_duain")}
            ur={ur}
          />
        )}

        {tab === "tools" && <ToolsTab ur={ur} globalHijriOffset={globalHijriOffset} />}

        {tab === "ramadan" && (
          <>
            <h2 className="section-title">
              <Calendar size={20} /> {ur ? "رمضان کیلنڈر" : "Approved Ramadan Calendars"}
            </h2>
            {ramadanCalendars.length === 0 ? (
              <div className="card empty-state">
                {ur ? "فی الحال کوئی رمضان کیلنڈر شائع نہیں ہوا۔" : "No approved Ramadan calendars published yet."}
              </div>
            ) : (
              <div className="card">
                <div className="toolbar">
                  <select
                    className="select"
                    value={activeCalendar?.id || ""}
                    onChange={(e) => setSelectedCalendarId(e.target.value)}
                  >
                    {ramadanCalendars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.areaName} — {c.yearHijri}H ({c.yearGregorian})
                      </option>
                    ))}
                  </select>
                </div>
                {activeCalendar && (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>{ur ? "روزہ" : "Roza"}</th>
                          <th>{ur ? "تاریخ" : "Date"}</th>
                          <th>{ur ? "سحری" : "Sehri"}</th>
                          <th>{ur ? "افطاری" : "Iftar"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeCalendar.entries.map((row) => (
                          <tr key={row.day}>
                            <td><strong>{row.day}</strong></td>
                            <td>{row.gregorianDate}</td>
                            <td>{row.sehri}</td>
                            <td>{row.iftar}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {tab === "community" && (
          <>
            <h2 className="section-title">
              <MessageSquare size={20} /> {ur ? "کمیونٹی گروپس" : "Community Groups"}
            </h2>
            {groups.length === 0 ? (
              <div className="card empty-state">
                {ur ? "کوئی فعال کمیونٹی گروپ نہیں ہے۔" : "No active community groups yet."}
              </div>
            ) : (
              <div className="community-shell">
                <div className="card" style={{ padding: 12 }}>
                  <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--muted)", marginBottom: 10 }}>
                    {ur ? "گروپس" : "GROUPS"} ({groups.length})
                  </div>
                  {groups.map((g) => {
                    const comm = communities.find((c) => c.id === g.communityId);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        className={`group-btn ${g.id === selectedGroupId ? "active" : ""}`}
                        onClick={() => setSelectedGroupId(g.id)}
                      >
                        <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>{g.name}</div>
                        <div style={{ fontSize: "0.76rem", opacity: 0.8 }}>
                          {comm?.name || "Community"} • {g.groupType === "announcement" ? (ur ? "اعلانات" : "Announcements") : ur ? "چیٹ" : "Chat"}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="card">
                  <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10, marginBottom: 12 }}>
                    <h3 style={{ margin: 0 }}>{selectedGroup?.name || "Select a group"}</h3>
                    {selectedGroup?.description && (
                      <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>{selectedGroup.description}</div>
                    )}
                  </div>
                  {messages.length === 0 ? (
                    <div className="empty-state">{ur ? "ابھی کوئی پیغام نہیں ہے۔" : "No messages in this group yet."}</div>
                  ) : (
                    <div className="msg-list">
                      {messages.map((msg) => {
                        const img = safeImage(msg.imageUrl);
                        return (
                          <div key={msg.id} className={`msg-bubble ${msg.pinned ? "pinned" : ""}`}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4 }}>
                              <strong style={{ fontSize: "0.88rem" }}>
                                {msg.senderName}{" "}
                                {msg.senderRole !== "member" && (
                                  <span className="pill pill-emerald" style={{ marginInlineStart: 4 }}>
                                    {msg.senderRole === "super_admin" ? "Super Admin" : "Admin"}
                                  </span>
                                )}
                              </strong>
                              {msg.pinned && <Pin size={14} />}
                            </div>
                            {msg.text && <div style={{ whiteSpace: "pre-wrap", fontSize: "0.92rem" }}>{msg.text}</div>}
                            {img && <img src={img} alt="Shared update" className="msg-img" />}
                            {msg.createdAt?.toDate && (
                              <div style={{ fontSize: "0.72rem", color: "var(--muted)", marginTop: 6 }}>
                                {msg.createdAt.toDate().toLocaleString()}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {selectedGroup && (
                    canSendInSelectedGroup ? (
                      <form className="chat-composer" onSubmit={handleSendChatMessage}>
                        {chatImageUrl && (
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <img src={chatImageUrl} alt="Attachment preview" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 10 }} />
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setChatImageUrl(null)}
                              aria-label="Remove image"
                            >
                              <X size={14} /> {ur ? "ہٹائیں" : "Remove"}
                            </button>
                          </div>
                        )}
                        <div className="chat-composer-row">
                          <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }} aria-label="Attach photo">
                            <ImagePlus size={16} />
                            {chatUploading ? "..." : ur ? "تصویر" : "Photo"}
                            <input type="file" accept="image/*" hidden onChange={handleChatPhoto} disabled={chatUploading || chatSending} />
                          </label>
                          <input
                            type="text"
                            className="input"
                            style={{ minWidth: 160 }}
                            placeholder={ur ? "پیغام لکھیں..." : "Type a message..."}
                            value={chatText}
                            onChange={(e) => setChatText(e.target.value)}
                            maxLength={2000}
                            disabled={chatSending}
                          />
                          <button
                            type="submit"
                            className="btn btn-emerald btn-sm"
                            disabled={chatSending || chatUploading || (!chatText.trim() && !chatImageUrl)}
                          >
                            <Send size={15} /> {chatSending ? "..." : ur ? "بھیجیں" : "Send"}
                          </button>
                        </div>
                      </form>
                    ) : selectedGroup.active && !selectedGroup.adminsOnly && selectedGroup.groupType === "chat" ? (
                      <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                        <span style={{ fontSize: "0.84rem", color: "var(--muted)" }}>
                          {ur ? "چیٹ میں حصہ لینے کے لیے گوگل سے لاگ ان کریں۔" : "Sign in with Google to send messages in this group."}
                        </span>
                        <button type="button" className="btn btn-emerald btn-sm" onClick={handleGoogleSignIn} disabled={authBusy}>
                          <LogIn size={14} /> {ur ? "گوگل لاگ ان" : "Sign in with Google"}
                        </button>
                      </div>
                    ) : (
                      <div style={{ marginTop: 12, fontSize: "0.82rem", color: "var(--muted)" }}>
                        {ur
                          ? "اس گروپ میں صرف ایڈمنز پیغام بھیج سکتے ہیں۔"
                          : "Only group admins can post in this announcement group."}
                      </div>
                    )
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {tab === "announcements" && (
          <>
            <h2 className="section-title">
              <Bell size={20} /> {ur ? "آفیشل اعلانات" : "Official Announcements"}
            </h2>
            {announcements.length === 0 ? (
              <div className="card empty-state">{ur ? "کوئی اعلان نہیں ہے۔" : "No official announcements yet."}</div>
            ) : (
              <div className="grid-2">
                {announcements.map((item) => {
                  const img = safeImage(item.imageUrl);
                  return (
                    <article key={item.id} className="card">
                      {img && <img src={img} alt={item.title} className="masjid-photo" />}
                      <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                        <span className="pill pill-emerald">{item.category.toUpperCase()}</span>
                        {item.areaName && <span className="pill pill-emerald">{item.areaName}</span>}
                      </div>
                      <h3 style={{ margin: "0 0 6px" }}>{item.title}</h3>
                      <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.92rem" }}>{item.body}</p>
                      {item.createdAt?.toDate && (
                        <div style={{ fontSize: "0.76rem", color: "var(--muted)", marginTop: 10 }}>
                          {item.createdAt.toDate().toLocaleString()}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === "about" && (
          <AboutTab
            ur={ur}
            brandName={brandName}
            brandTagline={brandTagline}
            branding={branding}
            sections={aboutSections}
          />
        )}

        {tab === "terms" && (
          <TermsTab
            ur={ur}
            brandName={brandName}
            branding={branding}
            sections={termsSections}
          />
        )}
        </div>
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            <strong>{brandName}</strong>
            {branding.supportEmail ? ` • ${branding.supportEmail}` : ""}
            {branding.supportPhone ? ` • ${branding.supportPhone}` : ""}
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => {
                setTab("about");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              style={{ background: "none", border: "none", padding: 0, font: "inherit", color: "inherit", textDecoration: "underline", cursor: "pointer" }}
            >
              {ur ? "ہمارے بارے میں" : "About Us"}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("terms");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              style={{ background: "none", border: "none", padding: 0, font: "inherit", color: "inherit", textDecoration: "underline", cursor: "pointer" }}
            >
              {ur ? "شرائط و ضوابط" : "Terms & Conditions"}
            </button>
            {privacyUrl && (
              <a href={privacyUrl} target="_blank" rel="noopener noreferrer">
                {ur ? "پرائیویسی پالیسی" : "Privacy Policy"}
              </a>
            )}
            {websiteUrl && (
              <a href={websiteUrl} target="_blank" rel="noopener noreferrer">
                {ur ? "ویب سائٹ" : "Website"}
              </a>
            )}
            <a href={superAdminUrl} target="_blank" rel="noopener noreferrer">
              {ur ? "سپر ایڈمن لاگ ان" : "Super Admin Login"}
            </a>
            <a href={areaAdminUrl} target="_blank" rel="noopener noreferrer">
              {ur ? "ایریا ایڈمن لاگ ان" : "Area Admin Login"}
            </a>
            {primaryDownloadUrl && (
              <button
                type="button"
                onClick={triggerDirectDownload}
                style={{ background: "none", border: "none", padding: 0, font: "inherit", color: "inherit", textDecoration: "underline", cursor: "pointer" }}
              >
                {ur ? "اینڈرائیڈ ایپ ڈاؤنلوڈ" : "Download Android App"}
              </button>
            )}
          </div>
        </div>
      </footer>

      {showSubmitModal && user && (
        <SubmitMasjidModal
          userId={user.uid}
          areas={areas}
          ur={ur}
          onClose={() => setShowSubmitModal(false)}
          onSubmitted={(msg) => showToast(msg)}
        />
      )}

      {toast && (
        <div role="status" aria-live="polite" className={`toast ${toast.isError ? "error" : ""}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
