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
  AlertTriangle,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarDays,
  CircleDot,
  Clock,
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
  Library,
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
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AboutTab } from "./components/AboutTab";
import { CustomPageTab } from "./components/CustomPageTab";
import { DuasTab } from "./components/DuasTab";
import { LibraryTab } from "./components/LibraryTab";
import { MasjidPosterModal, type PosterMode } from "./components/MasjidPosterModal";
import { PublicOsmMap } from "./components/PublicOsmMap";
import { QuranTab } from "./components/QuranTab";
import { HijriCalendarTab } from "./components/HijriCalendarTab";
import { QiblaTab } from "./components/QiblaTab";
import { SubmitMasjidModal } from "./components/SubmitMasjidModal";
import { TasbeehTab } from "./components/TasbeehTab";
import { TermsTab } from "./components/TermsTab";
import { TimingRequestModal } from "./components/TimingRequestModal";
import { auth, db, googleProvider, isFirebaseConfigured } from "./firebase";
import { extractDriveFileId, toDriveDownloadUrl } from "./utils/driveUrl";
import {
  DEFAULT_FEATURE_CONTROLS,
  type AboutSectionRecord,
  type AppUpdateSettings,
  type AreaItem,
  type BrandingSettings,
  type CommunityGroupRecord,
  type CommunityMessageRecord,
  type CommunityRecord,
  type CustomPageRecord,
  type DefaultPrayerSchedule,
  type FeatureControlsSettings,
  type GlobalHijriSettings,
  type IslamicLibraryItem,
  type Language,
  type LiveBannerRecord,
  type Masjid,
  type QuranSourceSettings,
  type QuranSurahRecord,
  type RamadanCalendar,
  type SystemNotificationRecord,
  type TasbeehZikrItem,
  type WebTab,
} from "./types";
import { playAlertTone } from "./utils/alertSound";
import { trackAnalyticsIncrements, trackWebSessionVisit, trackWebTabViewOnce } from "./utils/analytics";
import { uploadWebImage } from "./utils/cloudinary";
import { applyCachedBrowserIcons, cacheAndApplyBrowserIcons, resolveWebAppIcon } from "./utils/brandIcons";
import { applyThemeTemplate } from "./utils/themeTemplates";

const LANG_KEY = "ghousiya_web_lang";
const SOUND_KEY = "ghousiya_web_sound";
const WEB_THEME_KEY = "ghousiya_web_theme_id";
const ICON_CACHE_PREFIX = "ghousiya_web";

applyThemeTemplate(typeof window !== "undefined" ? localStorage.getItem(WEB_THEME_KEY) : null);
applyCachedBrowserIcons(ICON_CACHE_PREFIX);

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

const VALID_TABS: readonly WebTab[] = [
  "home",
  "masjids",
  "quran",
  "duas",
  "library",
  "qibla",
  "tasbeeh",
  "hijri",
  "ramadan",
  "community",
  "announcements",
  "about",
  "terms",
  "custom_page",
];

function readRouteFromHash(): { tab: WebTab; customPageId: string | null } {
  if (typeof window === "undefined") return { tab: "home", customPageId: null };
  const rawHash = window.location.hash.replace(/^#\/?/, "").trim();
  const lower = rawHash.toLowerCase();
  if (lower.startsWith("page_")) {
    const pid = rawHash.slice(5).trim();
    if (pid) return { tab: "custom_page", customPageId: pid };
  }
  if (lower === "tools") return { tab: "qibla", customPageId: null };
  return (VALID_TABS as readonly string[]).includes(lower) && lower !== "custom_page"
    ? { tab: lower as WebTab, customPageId: null }
    : { tab: "home", customPageId: null };
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem(LANG_KEY) === "ur" ? "ur" : "en"));
  const ur = lang === "ur";
  const initialRoute = readRouteFromHash();
  const [tab, setTab] = useState<WebTab>(initialRoute.tab);
  const [selectedCustomPageId, setSelectedCustomPageId] = useState<string | null>(initialRoute.customPageId);
  const [copied, setCopied] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [isSuperAdminClaim, setIsSuperAdminClaim] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [timingRequestMasjid, setTimingRequestMasjid] = useState<Masjid | null>(null);
  const [posterState, setPosterState] = useState<{ masjid: Masjid; mode: PosterMode } | null>(null);
  const [zoomPosterItem, setZoomPosterItem] = useState<SystemNotificationRecord | null>(null);
  const [pendingDownloadPrompt, setPendingDownloadPrompt] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const [branding, setBranding] = useState<BrandingSettings>({});
  const [featureControls, setFeatureControls] = useState<FeatureControlsSettings>(DEFAULT_FEATURE_CONTROLS);
  const [customPages, setCustomPages] = useState<CustomPageRecord[]>([]);
  const [appUpdate, setAppUpdate] = useState<AppUpdateSettings>({});
  const [homeSections, setHomeSections] = useState<AboutSectionRecord[]>([]);
  const [aboutSections, setAboutSections] = useState<AboutSectionRecord[]>([]);
  const [termsSections, setTermsSections] = useState<AboutSectionRecord[]>([]);
  const [libraryItems, setLibraryItems] = useState<IslamicLibraryItem[]>([]);
  const [quranSource, setQuranSource] = useState<QuranSourceSettings | null>(null);
  const [customSurahs, setCustomSurahs] = useState<QuranSurahRecord[]>([]);
  const [defaultSchedules, setDefaultSchedules] = useState<DefaultPrayerSchedule[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("");
  const [tasbeehZikrs, setTasbeehZikrs] = useState<TasbeehZikrItem[]>([]);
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
  const [userCenterVersion, setUserCenterVersion] = useState(0);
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
    const nextHash =
      tab === "custom_page" && selectedCustomPageId ? `#page_${selectedCustomPageId}` : `#${tab}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, "", nextHash);
    }
  }, [tab, selectedCustomPageId]);

  useEffect(() => {
    const onHashChange = () => {
      const next = readRouteFromHash();
      setTab(next.tab);
      setSelectedCustomPageId(next.customPageId);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (current) => {
      setUser(current);
      if (current) {
        current
          .getIdTokenResult()
          .then((res) => setIsSuperAdminClaim(res.claims.role === "super_admin"))
          .catch(() => setIsSuperAdminClaim(false));
      } else {
        setIsSuperAdminClaim(false);
      }
    });
  }, []);

  const brandName = branding.appName?.trim() || "Ghousiya Islamic";
  const brandTagline =
    branding.tagline?.trim() ||
    (ur ? "اسلامی کمیونٹی اور مسجد مینجمنٹ" : "Islamic Community & Masjid Directory");
  const brandLogo = resolveWebAppIcon(branding);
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
    cacheAndApplyBrowserIcons(ICON_CACHE_PREFIX, branding);
  }, [branding.faviconUrl, branding.webAppIconUrl, branding.logoUrl]);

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
        doc(db, "app_settings", "feature_controls"),
        (snap) => {
          setFeatureControls(
            snap.exists()
              ? { ...DEFAULT_FEATURE_CONTROLS, ...(snap.data() as FeatureControlsSettings) }
              : DEFAULT_FEATURE_CONTROLS
          );
        },
        () => setFeatureControls(DEFAULT_FEATURE_CONTROLS)
      ),
      onSnapshot(
        query(collection(db, "custom_pages"), where("active", "==", true), where("requiresAdminControl", "==", false)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CustomPageRecord, "id">) }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setCustomPages(rows);
        },
        () => setCustomPages([])
      ),
      onSnapshot(
        doc(db, "app_settings", "app_update"),
        (snap) => {
          const next = snap.exists() ? (snap.data() as AppUpdateSettings) : {};
          const verCode = next.latestVersionCode ?? 1;
          if (!appUpdateInitRef.current) {
            appUpdateInitRef.current = true;
            lastAppUpdateVerRef.current = next.updateEnabled ? verCode : 0;
          } else if (next.updateEnabled && verCode >= 2 && verCode !== lastAppUpdateVerRef.current) {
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
            .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0));
          setLibraryItems(rows);
        },
        () => setLibraryItems([])
      ),
      onSnapshot(
        doc(db, "app_settings", "quran_source"),
        (snap) => setQuranSource(snap.exists() ? (snap.data() as QuranSourceSettings) : null),
        () => setQuranSource(null)
      ),
      onSnapshot(
        query(collection(db, "quran_surahs"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<QuranSurahRecord, "id">) }))
            .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
          setCustomSurahs(rows);
        },
        () => setCustomSurahs([])
      ),
      onSnapshot(
        query(collection(db, "default_prayer_times"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<DefaultPrayerSchedule, "id">) }))
            .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0));
          setDefaultSchedules(rows);
          if (rows.length > 0) {
            setSelectedScheduleId((prev) =>
              rows.some((r) => r.id === prev) ? prev : rows[0].id
            );
          }
        },
        () => setDefaultSchedules([])
      ),
      onSnapshot(
        query(collection(db, "tasbeeh_zikrs"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<TasbeehZikrItem, "id">) }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setTasbeehZikrs(rows);
        },
        () => setTasbeehZikrs([])
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const primaryDefaultSchedule = useMemo(
    () =>
      defaultSchedules.find((s) => s.active && s.isDefault) ||
      defaultSchedules[0] ||
      null,
    [defaultSchedules]
  );

  const displayedDefaultSchedule = useMemo(
    () =>
      defaultSchedules.find((s) => s.id === selectedScheduleId) ||
      primaryDefaultSchedule,
    [defaultSchedules, selectedScheduleId, primaryDefaultSchedule]
  );

  const fc = useMemo(
    () => ({ ...DEFAULT_FEATURE_CONTROLS, ...featureControls }),
    [featureControls]
  );

  const visibleCustomPages = useMemo(
    () =>
      customPages.filter(
        (p) => p.active !== false && (p.target === "all" || p.target === "users" || p.target === "web")
      ),
    [customPages]
  );

  const activeCustomPage = useMemo(
    () => visibleCustomPages.find((p) => p.id === selectedCustomPageId) || null,
    [visibleCustomPages, selectedCustomPageId]
  );

  const openCustomPage = (pageId: string) => {
    setSelectedCustomPageId(pageId);
    setTab("custom_page");
  };

  const isTabEnabled = (tabId: WebTab): boolean => {
    switch (tabId) {
      case "masjids":
        return fc.enableMasjidDirectory;
      case "quran":
        return fc.enableQuran;
      case "duas":
        return fc.enableMasnoonDuas;
      case "qibla":
        return fc.enableQibla;
      case "tasbeeh":
        return fc.enableTasbeeh;
      case "hijri":
        return fc.enableHijriCalendar;
      case "ramadan":
        return fc.enableRamadanCalendar;
      case "community":
        return fc.enableCommunity;
      default:
        return true;
    }
  };

  const visibleGroups = useMemo(() => {
    const activeCommIds = new Set(communities.filter((c) => c.active !== false).map((c) => c.id));
    return groups.filter((g) => activeCommIds.has(g.communityId));
  }, [communities, groups]);

  useEffect(() => {
    if (visibleGroups.length === 0) {
      setSelectedGroupId(null);
      return;
    }
    setSelectedGroupId((prev) => (prev && visibleGroups.some((g) => g.id === prev) ? prev : visibleGroups[0].id));
  }, [visibleGroups]);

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
    () => visibleGroups.find((g) => g.id === selectedGroupId) || visibleGroups[0] || null,
    [visibleGroups, selectedGroupId]
  );

  const selectedCommunity = useMemo(
    () => (selectedGroup ? communities.find((c) => c.id === selectedGroup.communityId) || null : null),
    [communities, selectedGroup]
  );

  const senderRoleForSelectedGroup: "super_admin" | "community_admin" | "member" = useMemo(() => {
    if (!user) return "member";
    if (
      isSuperAdminClaim ||
      (user.email?.toLowerCase() === "ghousiyaonlineofficial@gmail.com" && user.emailVerified)
    ) {
      return "super_admin";
    }
    const inGroupAdmins = Boolean(selectedGroup?.adminUids?.includes(user.uid));
    const inCommunityAdmins = Boolean(selectedCommunity?.adminUids?.includes(user.uid));
    if (inGroupAdmins || inCommunityAdmins) {
      return "community_admin";
    }
    return "member";
  }, [user, isSuperAdminClaim, selectedGroup, selectedCommunity]);

  const canSendInSelectedGroup = Boolean(
    !fc.maintenanceMode &&
      user &&
      selectedGroup &&
      (senderRoleForSelectedGroup !== "member" ||
        (selectedGroup.active && !selectedGroup.adminsOnly && selectedGroup.groupType === "chat"))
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
    if (fc.maintenanceMode) {
      showToast(ur ? "مینٹیننس موڈ کے دوران نئی مسجد شامل کرنا عارضی طور پر بند ہے۔" : "Submissions are paused during maintenance.", true);
      return;
    }
    if (!user) {
      const signed = await handleGoogleSignIn();
      if (!signed) return;
    }
    setShowSubmitModal(true);
  };

  const handleOpenTimingRequest = async (masjid: Masjid) => {
    if (fc.maintenanceMode) {
      showToast(ur ? "مینٹیننس موڈ کے دوران اوقات تبدیلی کی درخواست بند ہے۔" : "Timing requests are paused during maintenance.", true);
      return;
    }
    if (!user) {
      const signed = await handleGoogleSignIn();
      if (!signed) return;
    }
    setTimingRequestMasjid(masjid);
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
        senderRole: senderRoleForSelectedGroup,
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
        setUserCenterVersion((v) => v + 1);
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

    const isCrossOrigin = (() => {
      try {
        return new URL(primaryDownloadUrl, window.location.href).origin !== window.location.origin;
      } catch {
        return true;
      }
    })();

    if (isPlayStoreOnly || isCrossOrigin) {
      window.open(primaryDownloadUrl, "_blank", "noopener,noreferrer");
      showToast(
        ur
          ? "📥 ڈاؤنلوڈ لنک نئے ٹیب میں کھل رہا ہے..."
          : "📥 Opening Android app download link..."
      );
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
      setPendingDownloadPrompt(true);
    }
  }, [primaryDownloadUrl]);

  const copyDownloadLink = () => {
    if (!primaryDownloadUrl) return;
    const shareUrl = `${window.location.origin}/?download=apk`;
    if (!navigator.clipboard?.writeText) {
      showToast(ur ? "لنک کاپی کرنے کی سہولت دستیاب نہیں ہے۔" : "Clipboard copy is unavailable in this browser.", true);
      return;
    }
    navigator.clipboard
      .writeText(shareUrl)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
      })
      .catch(() => {
        showToast(ur ? "لنک کاپی نہیں ہو سکا۔" : "Could not copy link to clipboard.", true);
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

      {fc.maintenanceMode && (
        <div
          className="announcement-bar"
          style={{
            background: "#991b1b",
            color: "#ffffff",
            borderBottom: "1px solid rgba(255,255,255,0.22)",
          }}
        >
          <div className="announcement-inner">
            <AlertTriangle size={16} />
            <span>
              {ur
                ? fc.maintenanceMessageUr?.trim() ||
                  fc.maintenanceMessageEn?.trim() ||
                  "سسٹم مینٹیننس جاری ہے۔ کچھ فیچرز عارضی طور پر محدود ہیں۔"
                : fc.maintenanceMessageEn?.trim() ||
                  "System maintenance is underway. Some features may be temporarily unavailable."}
            </span>
          </div>
        </div>
      )}

      {pendingDownloadPrompt && primaryDownloadUrl && (
        <div
          className="announcement-bar"
          style={{
            background: "linear-gradient(90deg, #065f46, #047857)",
            color: "#ffffff",
            borderBottom: "1px solid rgba(255,255,255,0.2)",
          }}
        >
          <div className="announcement-inner" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Download size={16} />
              <strong>
                {ur ? "اینڈرائیڈ ایپ ڈاؤنلوڈ تیار ہے:" : "Android App download is ready:"}
              </strong>
            </span>
            <div style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => {
                  triggerDirectDownload();
                  setPendingDownloadPrompt(false);
                }}
              >
                <Download size={14} />
                {ur ? "ابھی ڈاؤنلوڈ کریں" : "Download Now"}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ color: "#fff", borderColor: "rgba(255,255,255,0.4)" }}
                onClick={() => setPendingDownloadPrompt(false)}
              >
                {ur ? "بند کریں" : "Dismiss"}
              </button>
            </div>
          </div>
        </div>
      )}

      {appUpdate.updateEnabled && (appUpdate.latestVersionCode ?? 1) >= 2 && liveUpdateUrl && (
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
            {fc.enableWebApkDownload && primaryDownloadUrl && (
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
              { id: "library", label: ur ? "کتب و تصاویر" : "Books & Pictures", icon: <Library size={16} /> },
              { id: "qibla", label: ur ? "قبلہ کمپاس" : "Qibla", icon: <Compass size={16} /> },
              { id: "tasbeeh", label: ur ? "تسبیح" : "Tasbeeh", icon: <CircleDot size={16} /> },
              { id: "hijri", label: ur ? "ہجری کیلنڈر" : "Hijri Calendar", icon: <CalendarDays size={16} /> },
              { id: "ramadan", label: ur ? "رمضان کیلنڈر" : "Ramadan", icon: <Calendar size={16} /> },
              { id: "community", label: ur ? "کمیونٹی" : "Community", icon: <MessageSquare size={16} /> },
              { id: "announcements", label: ur ? "اعلانات" : "Announcements", icon: <Bell size={16} /> },
              { id: "about", label: ur ? "ہمارے بارے میں" : "About Us", icon: <Info size={16} /> },
              { id: "terms", label: ur ? "شرائط" : "Terms", icon: <FileText size={16} /> },
            ] as const
          )
            .filter((item) => isTabEnabled(item.id))
            .map((item) => (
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
          {visibleCustomPages
            .filter((p) => p.showInQuickServices !== false)
            .map((p) => (
              <button
                key={p.id}
                type="button"
                className={`nav-tab ${tab === "custom_page" && selectedCustomPageId === p.id ? "active" : ""}`}
                onClick={() => openCustomPage(p.id)}
              >
                <Sparkles size={16} />
                <span>{ur && p.titleUr?.trim() ? p.titleUr : p.titleEn}</span>
              </button>
            ))}
        </div>
      </nav>

      <main className="main" style={{ flex: 1, width: "100%" }}>
        <div key={`${tab}_${selectedCustomPageId || ""}`} className="page-enter">
        {tab === "home" && (
          <>
            <section
              className="hero"
              style={
                safeImage(branding.homeHeroBannerUrl)
                  ? {
                      backgroundImage: `linear-gradient(135deg, rgba(4,47,36,0.82) 0%, rgba(6,78,59,0.72) 58%, rgba(11,94,66,0.88) 100%), url("${safeImage(branding.homeHeroBannerUrl)}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }
                  : undefined
              }
            >
              <div className="hero-copy">
                <h1>{brandName}</h1>
                <p>{brandTagline}</p>
                <div className="hero-actions">
                  {fc.enableMasjidDirectory && (
                    <button type="button" className="btn btn-gold" onClick={() => setTab("masjids")}>
                      <Building2 size={17} /> {ur ? "قریبی مساجد دیکھیں" : "Explore Masjids"}
                    </button>
                  )}
                  {fc.enableQuran && (
                    <button type="button" className="btn btn-outline-light" onClick={() => setTab("quran")}>
                      <BookOpen size={17} /> {ur ? "قرآن پاک" : "Read Quran"}
                    </button>
                  )}
                  {fc.enableMasnoonDuas && (
                    <button type="button" className="btn btn-outline-light" onClick={() => setTab("duas")}>
                      <Heart size={17} /> {ur ? "مسنون دعائیں" : "Masnoon Duain"}
                    </button>
                  )}
                  {fc.enableCommunity && (
                    <button type="button" className="btn btn-outline-light" onClick={() => setTab("community")}>
                      <MessageSquare size={17} /> {ur ? "کمیونٹی" : "Community"}
                    </button>
                  )}
                </div>
              </div>

              {fc.enableWebApkDownload && (
                <div className="download-card" style={{ position: "relative", zIndex: 1 }}>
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
              )}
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
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "var(--emerald-900)" }}>{visibleGroups.length}</div>
              </div>
              <div className="card">
                <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>{ur ? "رمضان کیلنڈرز" : "Ramadan Calendars"}</div>
                <div style={{ fontSize: "2rem", fontWeight: 700, color: "var(--emerald-900)" }}>{ramadanCalendars.length}</div>
              </div>
            </section>

            {displayedDefaultSchedule && (
              <section className="card" style={{ marginTop: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                  <h2 className="section-title" style={{ margin: 0 }}>
                    <Clock size={18} />{" "}
                    {ur
                      ? displayedDefaultSchedule.titleUr?.trim() || displayedDefaultSchedule.titleEn
                      : displayedDefaultSchedule.titleEn}
                  </h2>
                  {defaultSchedules.length > 1 && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {defaultSchedules.map((sched) => (
                        <button
                          key={sched.id}
                          type="button"
                          className={`btn btn-sm ${sched.id === displayedDefaultSchedule.id ? "btn-emerald" : "btn-outline"}`}
                          onClick={() => setSelectedScheduleId(sched.id)}
                        >
                          {ur ? sched.titleUr?.trim() || sched.titleEn : sched.titleEn}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(105px, 1fr))", gap: 10 }}>
                  {[
                    { label: ur ? "فجر" : "Fajr", time: displayedDefaultSchedule.fajr },
                    { label: ur ? "ظہر" : "Zuhr", time: displayedDefaultSchedule.zuhr },
                    { label: ur ? "عصر" : "Asr", time: displayedDefaultSchedule.asr },
                    { label: ur ? "مغرب" : "Maghrib", time: displayedDefaultSchedule.maghrib },
                    { label: ur ? "عشاء" : "Isha", time: displayedDefaultSchedule.isha },
                    ...(displayedDefaultSchedule.jummah
                      ? [{ label: ur ? "جمعہ" : "Jummah", time: displayedDefaultSchedule.jummah }]
                      : []),
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={{
                        padding: "10px 12px",
                        borderRadius: 12,
                        border: "1px solid var(--border)",
                        background: "var(--surface-soft, rgba(6, 78, 59, 0.04))",
                        textAlign: "center",
                      }}
                    >
                      <div style={{ fontSize: "0.78rem", color: "var(--muted)", fontWeight: 600 }}>{item.label}</div>
                      <div style={{ fontSize: "1.08rem", fontWeight: 700, color: "var(--emerald-900)", marginTop: 2 }}>
                        {item.time}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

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

            {visibleCustomPages.length > 0 && (
              <section style={{ marginTop: 18 }}>
                <h2 className="section-title">
                  <Sparkles size={18} /> {ur ? "خصوصی فیچرز اور گائیڈز" : "More Features & Guides"}
                </h2>
                <div className="grid-2">
                  {visibleCustomPages.map((p) => {
                    const pTitle = ur && p.titleUr?.trim() ? p.titleUr : p.titleEn;
                    const pSubtitle = ur && p.subtitleUr?.trim() ? p.subtitleUr : p.subtitleEn;
                    const pImg = safeImage(p.imageUrl);
                    return (
                      <article key={p.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {pImg && <img src={pImg} alt={pTitle} className="masjid-photo" style={{ marginBottom: 4 }} />}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                          <span className="pill pill-emerald">
                            <Sparkles size={12} /> {p.pageType.replace("_", " ").toUpperCase()}
                          </span>
                          {Array.isArray(p.items) && p.items.length > 0 && (
                            <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                              {p.items.length} {ur ? "اشیاء" : "items"}
                            </span>
                          )}
                        </div>
                        <h3 style={{ margin: 0, color: "var(--emerald-950)" }}>{pTitle}</h3>
                        {pSubtitle && <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>{pSubtitle}</p>}
                        <div style={{ marginTop: "auto", paddingTop: 6 }}>
                          <button
                            type="button"
                            className="btn btn-emerald btn-sm"
                            onClick={() => openCustomPage(p.id)}
                          >
                            {ur ? "صفحہ کھولیں" : "Open Feature"}
                          </button>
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

        {tab === "masjids" && !fc.enableMasjidDirectory && (
          <div className="card empty-state">
            {ur ? "مساجد ڈائریکٹری عارضی طور پر بند ہے۔" : "Masjid Directory is temporarily paused by Super Admin."}
          </div>
        )}

        {tab === "masjids" && fc.enableMasjidDirectory && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
              <h2 className="section-title" style={{ margin: 0 }}>
                <Building2 size={20} /> {ur ? "مساجد اور نماز کے اوقات" : "Approved Masjids & Prayer Timings"}
              </h2>
              {fc.enableMasjidSubmission && !fc.maintenanceMode && (
                <button type="button" className="btn btn-gold btn-sm" onClick={handleOpenAddMasjid}>
                  <Plus size={16} /> {ur ? "نئی مسجد شامل کریں" : "Add Masjid"}
                </button>
              )}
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

            <PublicOsmMap
              masjids={filteredMasjids}
              highlightedAreas={highlightedAreas}
              userCoords={userCoords}
              userCenterVersion={userCenterVersion}
            />

            {filteredMasjids.length === 0 ? (
              <div className="card empty-state">{ur ? "کوئی مسجد نہیں ملی۔" : "No masjids match your search."}</div>
            ) : (
              <div className="masjid-arch-grid">
                {filteredMasjids.map((m) => {
                  const photo = safeImage(m.photoUrl);
                  const hasValidCoords =
                    typeof m.latitude === "number" &&
                    typeof m.longitude === "number" &&
                    Number.isFinite(m.latitude) &&
                    Number.isFinite(m.longitude) &&
                    m.latitude >= -90 &&
                    m.latitude <= 90 &&
                    m.longitude >= -180 &&
                    m.longitude <= 180 &&
                    (m.latitude !== 0 || m.longitude !== 0);
                  const dist = userCoords && hasValidCoords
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
                  const dirUrl = hasValidCoords
                    ? userCoords
                      ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${userCoords[0].toFixed(6)},${userCoords[1].toFixed(6)};${m.latitude.toFixed(6)},${m.longitude.toFixed(6)}`
                      : `https://www.openstreetmap.org/?mlat=${encodeURIComponent(String(m.latitude))}&mlon=${encodeURIComponent(String(m.longitude))}#map=16/${encodeURIComponent(String(m.latitude))}/${encodeURIComponent(String(m.longitude))}`
                    : null;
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
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setPosterState({ masjid: m, mode: "timings" })}
                            >
                              <Sparkles size={13} /> {ur ? "پوسٹر" : "Poster"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setPosterState({ masjid: m, mode: "announcement" })}
                            >
                              <Megaphone size={13} /> {ur ? "اعلان پوسٹر" : "Aelan"}
                            </button>
                            {fc.enableTimingRequests && !fc.maintenanceMode && (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => void handleOpenTimingRequest(m)}
                              >
                                <Clock size={13} /> {ur ? "اوقات تبدیل کریں" : "Suggest Timings"}
                              </button>
                            )}
                            {dirUrl && (
                              <a
                                href={dirUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-emerald btn-sm"
                                onClick={() => void trackAnalyticsIncrements(db, { directionsClicks: 1 })}
                              >
                                <Navigation size={13} /> {ur ? "راستہ دیکھیں" : "Directions"}
                              </a>
                            )}
                          </div>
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
          fc.enableQuran ? (
            <QuranTab
              ur={ur}
              branding={branding}
              quranSource={quranSource}
              customSurahs={customSurahs}
              libraryItems={libraryItems.filter(
                (item) => item.category === "quran_arabic" || item.category === "quran_translation"
              )}
            />
          ) : (
            <div className="card empty-state">
              {ur ? "قرآن سیکشن عارضی طور پر بند ہے۔" : "Quran section is temporarily paused by Super Admin."}
            </div>
          )
        )}

        {tab === "duas" && (
          fc.enableMasnoonDuas ? (
            <DuasTab
              items={libraryItems.filter((item) => item.category === "masnoon_duain")}
              branding={branding}
              ur={ur}
            />
          ) : (
            <div className="card empty-state">
              {ur ? "مسنون دعائیں عارضی طور پر بند ہیں۔" : "Masnoon Duain is temporarily paused by Super Admin."}
            </div>
          )
        )}

        {tab === "library" && (
          <LibraryTab
            items={libraryItems.filter(
              (item) => item.category === "islamic_books" || item.category === "islamic_images"
            )}
            branding={branding}
            ur={ur}
          />
        )}

        {tab === "qibla" && (
          fc.enableQibla ? (
            <QiblaTab ur={ur} />
          ) : (
            <div className="card empty-state">
              {ur ? "قبلہ کمپاس عارضی طور پر بند ہے۔" : "Qibla compass is temporarily paused by Super Admin."}
            </div>
          )
        )}

        {tab === "tasbeeh" && (
          fc.enableTasbeeh ? (
            <TasbeehTab ur={ur} zikrs={tasbeehZikrs} />
          ) : (
            <div className="card empty-state">
              {ur ? "تسبیح کاؤنٹر عارضی طور پر بند ہے۔" : "Tasbeeh counter is temporarily paused by Super Admin."}
            </div>
          )
        )}

        {tab === "hijri" && (
          fc.enableHijriCalendar ? (
            <HijriCalendarTab ur={ur} globalHijriOffset={globalHijriOffset} />
          ) : (
            <div className="card empty-state">
              {ur ? "ہجری کیلنڈر عارضی طور پر بند ہے۔" : "Hijri calendar is temporarily paused by Super Admin."}
            </div>
          )
        )}

        {tab === "ramadan" && !fc.enableRamadanCalendar && (
          <div className="card empty-state">
            {ur ? "رمضان کیلنڈر عارضی طور پر بند ہے۔" : "Ramadan calendar is temporarily paused by Super Admin."}
          </div>
        )}

        {tab === "ramadan" && fc.enableRamadanCalendar && (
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

        {tab === "community" && !fc.enableCommunity && (
          <div className="card empty-state">
            {ur ? "کمیونٹی گروپس عارضی طور پر بند ہیں۔" : "Community groups are temporarily paused by Super Admin."}
          </div>
        )}

        {tab === "community" && fc.enableCommunity && (
          <>
            <h2 className="section-title">
              <MessageSquare size={20} /> {ur ? "کمیونٹی گروپس" : "Community Groups"}
            </h2>
            {visibleGroups.length === 0 ? (
              <div className="card empty-state">
                {ur ? "کوئی فعال کمیونٹی گروپ نہیں ہے۔" : "No active community groups yet."}
              </div>
            ) : (
              <div className="community-shell">
                <div className="card" style={{ padding: 12 }}>
                  <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--muted)", marginBottom: 10 }}>
                    {ur ? "گروپس" : "GROUPS"} ({visibleGroups.length})
                  </div>
                  {visibleGroups.map((g) => {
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
                    fc.maintenanceMode ? (
                      <div style={{ marginTop: 12, fontSize: "0.84rem", color: "#991b1b", fontWeight: 600 }}>
                        {ur
                          ? "مینٹیننس موڈ کے دوران نئے پیغامات بھیجنا عارضی طور پر بند ہے۔"
                          : "Sending new community messages is paused during maintenance."}
                      </div>
                    ) : canSendInSelectedGroup ? (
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
                      {img && (
                        <div
                          onClick={() => setZoomPosterItem(item)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") setZoomPosterItem(item);
                          }}
                          style={{
                            width: "100%",
                            borderRadius: 12,
                            overflow: "hidden",
                            background: "var(--emerald-950)",
                            marginBottom: 12,
                            cursor: "zoom-in",
                            border: "1px solid var(--border)",
                          }}
                        >
                          <img
                            src={img}
                            alt={item.title}
                            style={{
                              width: "100%",
                              maxHeight: 420,
                              objectFit: "contain",
                              display: "block",
                            }}
                          />
                        </div>
                      )}
                      <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
                        <span className="pill pill-emerald">{item.category.toUpperCase()}</span>
                        {item.areaName && <span className="pill pill-emerald">{item.areaName}</span>}
                      </div>
                      <h3 style={{ margin: "0 0 6px" }}>{item.title}</h3>
                      <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.92rem", whiteSpace: "pre-line" }}>{item.body}</p>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                        {item.createdAt?.toDate ? (
                          <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
                            {item.createdAt.toDate().toLocaleString()}
                          </div>
                        ) : <span />}
                        {img && (
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setZoomPosterItem(item)}
                            >
                              <Sparkles size={13} /> {ur ? "پوسٹر دیکھیں" : "View Poster"}
                            </button>
                            <a
                              href={img}
                              download={`aelan_poster_${item.id}.jpg`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-emerald btn-sm"
                            >
                              <Download size={13} /> {ur ? "محفوظ کریں" : "Save"}
                            </a>
                          </div>
                        )}
                      </div>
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

        {tab === "custom_page" && (
          <CustomPageTab
            key={activeCustomPage?.id || "none"}
            page={activeCustomPage}
            ur={ur}
            onBack={() => setTab("home")}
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
            {fc.enableWebApkDownload && primaryDownloadUrl && (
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

      {showSubmitModal && user && fc.enableMasjidSubmission && !fc.maintenanceMode && (
        <SubmitMasjidModal
          userId={user.uid}
          areas={areas}
          defaultSchedule={primaryDefaultSchedule}
          ur={ur}
          onClose={() => setShowSubmitModal(false)}
          onSubmitted={(msg) => showToast(msg)}
        />
      )}

      {timingRequestMasjid && user && fc.enableTimingRequests && !fc.maintenanceMode && (
        <TimingRequestModal
          userId={user.uid}
          masjid={timingRequestMasjid}
          ur={ur}
          onClose={() => setTimingRequestMasjid(null)}
          onSubmitted={(msg) => showToast(msg)}
        />
      )}

      {posterState && (
        <MasjidPosterModal
          masjid={posterState.masjid}
          branding={branding}
          ur={ur}
          initialMode={posterState.mode}
          onClose={() => setPosterState(null)}
          onNotify={(msg, isErr) => showToast(msg, isErr)}
        />
      )}

      {zoomPosterItem && safeImage(zoomPosterItem.imageUrl) && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 95,
            background: "rgba(4,40,29,0.82)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setZoomPosterItem(null)}
        >
          <div
            className="card"
            style={{ width: "100%", maxWidth: 640, maxHeight: "94vh", overflowY: "auto", display: "grid", gap: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <strong style={{ fontSize: "1rem" }}>{zoomPosterItem.title}</strong>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setZoomPosterItem(null)}>
                <X size={14} /> {ur ? "بند کریں" : "Close"}
              </button>
            </div>
            <img
              src={safeImage(zoomPosterItem.imageUrl) || ""}
              alt={zoomPosterItem.title}
              style={{
                width: "100%",
                maxHeight: "68vh",
                objectFit: "contain",
                borderRadius: 12,
                background: "var(--emerald-950)",
              }}
            />
            <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--muted)", whiteSpace: "pre-line" }}>
              {zoomPosterItem.body}
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a
                href={safeImage(zoomPosterItem.imageUrl) || ""}
                download={`aelan_poster_${zoomPosterItem.id}.jpg`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-emerald btn-sm"
              >
                <Download size={14} /> {ur ? "پوسٹر ڈاؤنلوڈ کریں" : "Download Poster"}
              </a>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  const text = `${zoomPosterItem.title}\n\n${zoomPosterItem.body}`;
                  if (navigator.share) {
                    await navigator.share({ title: zoomPosterItem.title, text }).catch(() => {});
                  } else if (navigator.clipboard) {
                    await navigator.clipboard.writeText(text).catch(() => {});
                    showToast(ur ? "اعلان کا متن کاپی ہو گیا!" : "Announcement text copied!");
                  }
                }}
              >
                <Share2 size={14} /> {ur ? "شیئر / کاپی کریں" : "Share / Copy Text"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" aria-live="polite" className={`toast ${toast.isError ? "error" : ""}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
