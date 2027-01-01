import { FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User,
} from "firebase/auth";
import { addDoc, collection, doc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where, writeBatch } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  BarChart3,
  Bell,
  BookOpenCheck,
  Building2,
  Calendar,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  MessageSquare,
  ShieldOff,
  Sparkles,
  X,
} from "lucide-react";
import { ActivationScreen } from "./ActivationScreen";
import { ActivityHistoryModule, AreaInfoModule, MasjidDetailsModule, ReportsModule } from "./AreaModules";
import { DashboardOverview, NewMasjidsModule, TimingApprovalsModule } from "./components/ApprovalsModules";
import { AdminPersonalChatPanel } from "./components/AdminPersonalChatPanel";
import { CommunityPanel } from "./components/CommunityPanel";
import { AreaCustomModuleView, AreaLibraryModule, AreaNoticesModule } from "./components/DynamicAreaControls";
import { RamadanModule } from "./components/RamadanModule";
import { auth, db, functions, isFirebaseConfigured, isFunctionUnavailableError } from "./firebase";
import { STRINGS } from "./i18n";
import { safeHttpsUrl, toDriveDownloadUrl } from "./utils/driveUrl";
import type {
  AdminChatContact,
  AdminDirectThread,
  AreaActivityLog,
  AreaAdminProfile,
  AreaItem,
  AreaTab,
  BrandingSettings,
  CommunityGroupRecord,
  CommunityRecord,
  CustomPageRecord,
  DefaultPrayerSchedule,
  IslamicLibraryItem,
  Language,
  LiveBannerRecord,
  Masjid,
  MasjidSubmission,
  RamadanCalendar,
  RamadanCalendarVersion,
  SystemNotificationRecord,
  TimingRequest,
} from "./types";
import { applyCachedBrowserIcons, cacheAndApplyBrowserIcons, resolveWebAppIcon } from "./utils/brandIcons";
import { applyThemeTemplate } from "./utils/themeTemplates";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_SESSION_MS = 8 * 60 * 60 * 1000;
const AA_SESSION_KEY = "ghousiya_aa_session_start";
const LANG_KEY = "ghousiya_aa_lang";
const AA_THEME_KEY = "ghousiya_aa_theme_id";
const ICON_CACHE_PREFIX = "ghousiya_aa";
const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

applyThemeTemplate(typeof window !== "undefined" ? localStorage.getItem(AA_THEME_KEY) : null);
applyCachedBrowserIcons(ICON_CACHE_PREFIX);

const cleanTime = (val: string | null | undefined, fallback: string) =>
  val && TIME_REGEX.test(val.trim()) ? val.trim() : fallback;

function tsToIso(val: unknown): string | null {
  if (val && typeof val === "object" && "toDate" in val && typeof (val as { toDate: () => Date }).toDate === "function") {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return typeof val === "string" ? val : null;
}

export default function App() {
  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const [activateToken, setActivateToken] = useState<string | null>(() => initialParams.get("activate"));
  const [inviteId, setInviteId] = useState<string | null>(() => initialParams.get("invite"));

  const [lang, setLang] = useState<Language>(() => (localStorage.getItem(LANG_KEY) === "ur" ? "ur" : "en"));
  const t = STRINGS[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<AreaAdminProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "forgot">("login");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());

  const [activeTab, setActiveTab] = useState<AreaTab>("dashboard");
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  // Strictly scoped & permission-gated live data
  const [submissions, setSubmissions] = useState<MasjidSubmission[]>([]);
  const [areaMasjids, setAreaMasjids] = useState<Masjid[]>([]);
  const [timingRequests, setTimingRequests] = useState<TimingRequest[]>([]);
  const [ramadanCalendars, setRamadanCalendars] = useState<RamadanCalendar[]>([]);
  const [ramadanVersions, setRamadanVersions] = useState<RamadanCalendarVersion[]>([]);
  const [assignedArea, setAssignedArea] = useState<AreaItem | null>(null);
  const [recentLogs, setRecentLogs] = useState<AreaActivityLog[]>([]);
  const [liveBanners, setLiveBanners] = useState<LiveBannerRecord[]>([]);
  const [communities, setCommunities] = useState<CommunityRecord[]>([]);
  const [communityGroups, setCommunityGroups] = useState<CommunityGroupRecord[]>([]);
  const [adminChatContacts, setAdminChatContacts] = useState<AdminChatContact[]>([]);
  const [adminDirectThreads, setAdminDirectThreads] = useState<AdminDirectThread[]>([]);
  const [defaultSchedules, setDefaultSchedules] = useState<DefaultPrayerSchedule[]>([]);
  const [areaNotices, setAreaNotices] = useState<SystemNotificationRecord[]>([]);
  const [libraryItems, setLibraryItems] = useState<IslamicLibraryItem[]>([]);
  const [customPages, setCustomPages] = useState<CustomPageRecord[]>([]);
  const [selectedCustomPageId, setSelectedCustomPageId] = useState<string | null>(null);
  const [branding, setBranding] = useState<BrandingSettings>({});

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  // Public live branding listener (works pre- and post-login)
  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, "app_settings", "branding"),
      (snap) => setBranding(snap.exists() ? (snap.data() as BrandingSettings) : {}),
      () => setBranding({})
    );
  }, []);

  useEffect(() => {
    const remoteId = branding.areaAdminThemeId || branding.themeTemplateId;
    const effectiveId = remoteId || localStorage.getItem(AA_THEME_KEY);
    const applied = applyThemeTemplate(effectiveId);
    if (remoteId) {
      localStorage.setItem(AA_THEME_KEY, applied.id);
    }
  }, [branding.themeTemplateId, branding.areaAdminThemeId]);

  useEffect(() => {
    cacheAndApplyBrowserIcons(ICON_CACHE_PREFIX, branding);
  }, [branding.faviconUrl, branding.webAppIconUrl, branding.logoUrl]);

  useEffect(() => {
    const titleName = branding.appName?.trim() || "Ghousiya Islamic";
    document.title = `${titleName} – Area Admin Panel`;
  }, [branding.appName]);

  const toggleLanguage = () => setLang((prev) => (prev === "en" ? "ur" : "en"));

  const notify = (msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => setToast(null), 5000);
  };

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    return onAuthStateChanged(auth, (current) => {
      setUser(current);
      if (!current) {
        sessionStorage.removeItem(AA_SESSION_KEY);
        setProfile(null);
        setProfileLoaded(false);
        setSubmissions([]);
        setAreaMasjids([]);
        setTimingRequests([]);
        setRamadanCalendars([]);
        setRamadanVersions([]);
        setAssignedArea(null);
        setRecentLogs([]);
        setAdminChatContacts([]);
        setAdminDirectThreads([]);
        setDefaultSchedules([]);
      } else {
        if (!sessionStorage.getItem(AA_SESSION_KEY)) {
          sessionStorage.setItem(AA_SESSION_KEY, String(Date.now()));
        }
        lastActivityRef.current = Date.now();
      }
      setAuthReady(true);
    });
  }, []);

  // Enforce idle (30 min) and absolute (8 hr) session expiration
  useEffect(() => {
    if (!user || !auth) return;
    const currentAuth = auth;
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener("pointerdown", markActive);
    window.addEventListener("keydown", markActive);
    const interval = window.setInterval(async () => {
      const start = Number(sessionStorage.getItem(AA_SESSION_KEY) || Date.now());
      if (Date.now() - lastActivityRef.current > IDLE_TIMEOUT_MS || Date.now() - start > MAX_SESSION_MS) {
        sessionStorage.removeItem(AA_SESSION_KEY);
        setAuthError("Your session expired for security. Please sign in again.");
        await signOut(currentAuth);
      }
    }, 30_000);
    return () => {
      window.removeEventListener("pointerdown", markActive);
      window.removeEventListener("keydown", markActive);
      window.clearInterval(interval);
    };
  }, [user]);

  // Live subscription to own /area_admins/{uid} doc — immediate lockout on suspend/revoke/permission change
  useEffect(() => {
    if (!user || !db) return;
    setProfileLoaded(false);
    return onSnapshot(
      doc(db, "area_admins", user.uid),
      (snap) => {
        setProfile(snap.exists() ? (snap.data() as AreaAdminProfile) : null);
        setProfileLoaded(true);
      },
      () => {
        setProfile(null);
        setProfileLoaded(true);
      }
    );
  }, [user]);

  const isAuthorizedAdmin =
    Boolean(profile) &&
    profile!.status === "active" &&
    profile!.activated === true &&
    profile!.superAdminApproved === true;

  const unreadPersonalChats = useMemo(() => {
    if (!profile) return 0;
    return adminDirectThreads.filter((th) => {
      const lastSec = th.lastMessageAt?.seconds ?? 0;
      const myReadSec = th.lastReadAt?.[profile.userId]?.seconds ?? 0;
      return Boolean(th.lastMessageSenderUid) && th.lastMessageSenderUid !== profile.userId && lastSec > myReadSec;
    }).length;
  }, [adminDirectThreads, profile]);

  const navItems = useMemo(() => {
    if (!isAuthorizedAdmin || !profile) return [];
    const list: Array<{ id: AreaTab; label: string; icon: ReactNode; badge?: number }> = [
      { id: "dashboard", label: t.navDashboard, icon: <LayoutDashboard size={17} /> },
    ];
    const pendingSubs = submissions.filter((s) => s.status === "pending").length;
    const pendingTimings = timingRequests.filter((r) => r.status === "pending").length;
    if (profile.canApproveNewMasjids) {
      list.push({ id: "new_masjids", label: t.navNewMasjids, icon: <Building2 size={17} />, badge: pendingSubs });
    }
    if (profile.canApproveMasjidDetails || profile.canSharePoster) {
      list.push({ id: "masjid_details", label: t.navMasjidDetails, icon: <Edit3 size={17} /> });
    }
    if (profile.canApprovePrayerTimings) {
      list.push({ id: "timings", label: t.navTimings, icon: <Clock size={17} />, badge: pendingTimings });
    }
    if (profile.canManageRamadan) {
      list.push({ id: "ramadan", label: t.navRamadan, icon: <Calendar size={17} /> });
    }
    if (profile.canManageArea) {
      list.push({ id: "area_info", label: t.navAreaInfo, icon: <MapPin size={17} /> });
    }
    if (profile.canViewReports) {
      list.push({ id: "reports", label: t.navReports, icon: <BarChart3 size={17} /> });
    }
    if (profile.canViewActivityHistory) {
      list.push({ id: "activity", label: t.navActivity, icon: <History size={17} /> });
    }
    if (profile.canPublishAreaNotices) {
      list.push({ id: "area_notices", label: lang === "ur" ? "علاقائی نوٹس" : "Area Notices", icon: <Bell size={17} /> });
    }
    if (profile.canManageAreaLibrary) {
      list.push({ id: "area_library", label: lang === "ur" ? "دعائیں و لائبریری" : "Duas & Library", icon: <BookOpenCheck size={17} /> });
    }
    const visibleCommunityGroups = communityGroups.filter((g) =>
      communities.some((c) => c.id === g.communityId && c.active !== false)
    );
    const isCommunityModerator =
      Boolean(profile.canModerateCommunity) ||
      communities.some((c) => (c.adminUids || []).includes(profile.userId)) ||
      visibleCommunityGroups.some((g) => (g.adminUids || []).includes(profile.userId));
    if (isCommunityModerator) {
      list.push({
        id: "community",
        label: lang === "ur" ? "کمیونٹی" : "Community",
        icon: <MessageSquare size={17} />,
      });
    }
    list.push({
      id: "personal_chat",
      label: t.navPersonalChat,
      icon: <MessageCircle size={17} />,
      badge: unreadPersonalChats,
    });
    return list;
  }, [isAuthorizedAdmin, profile, submissions, timingRequests, communities, communityGroups, unreadPersonalChats, t, lang]);

  const visibleCustomPages = useMemo(() => {
    if (!isAuthorizedAdmin || !profile) return [];
    const granted = Array.isArray(profile.customControls) ? profile.customControls : [];
    return customPages.filter(
      (p) =>
        p.active &&
        (p.target === "all" || p.target === "area_admins") &&
        (!p.requiresAdminControl || granted.includes(p.id))
    );
  }, [isAuthorizedAdmin, profile, customPages]);

  const activeCustomPage = useMemo(
    () => visibleCustomPages.find((p) => p.id === selectedCustomPageId) || null,
    [visibleCustomPages, selectedCustomPageId]
  );

  useEffect(() => {
    const allowedIds = navItems.map((n) => n.id);
    if (activeTab === "custom_page") {
      if (!activeCustomPage && allowedIds.length > 0) {
        setActiveTab(allowedIds[0]);
      }
      return;
    }
    if (allowedIds.length > 0 && !allowedIds.includes(activeTab)) {
      setActiveTab(allowedIds[0]);
    }
  }, [navItems, activeTab, activeCustomPage]);

  // Subscribe ONLY to explicitly granted permissions inside assigned areaId
  useEffect(() => {
    if (!db || !isAuthorizedAdmin || !profile) {
      setSubmissions([]);
      setAreaMasjids([]);
      setTimingRequests([]);
      setRamadanCalendars([]);
      setRamadanVersions([]);
      setAssignedArea(null);
      setRecentLogs([]);
      setLiveBanners([]);
      setCommunities([]);
      setCommunityGroups([]);
      setAdminChatContacts([]);
      setAdminDirectThreads([]);
      setAreaNotices([]);
      setLibraryItems([]);
      setCustomPages([]);
      return;
    }
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, "default_prayer_times"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<DefaultPrayerSchedule, "id">) }))
            .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0));
          setDefaultSchedules(rows);
        },
        () => setDefaultSchedules([])
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, "communities"), where("active", "==", true)),
        (s) => setCommunities(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityRecord, "id">) }))),
        () => setCommunities([])
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, "community_groups"), where("active", "==", true)),
        (s) => setCommunityGroups(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityGroupRecord, "id">) }))),
        () => setCommunityGroups([])
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, "banners"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<LiveBannerRecord, "id">) }))
            .filter((b) => b.target === "all" || b.target === "area_admins")
            .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
          setLiveBanners(rows);
        },
        () => setLiveBanners([])
      )
    );

    if (profile.canApproveNewMasjids) {
      unsubs.push(
        onSnapshot(query(collection(db, "masjid_submissions"), where("areaId", "==", profile.areaId)), (s) =>
          setSubmissions(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MasjidSubmission, "id">) })))
        )
      );
    } else {
      setSubmissions([]);
    }

    if (
      profile.canApproveNewMasjids ||
      profile.canApproveMasjidDetails ||
      profile.canApprovePrayerTimings ||
      profile.canManageArea ||
      profile.canSharePoster ||
      profile.canPublishAreaNotices
    ) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "masjids"), where("areaId", "==", profile.areaId), where("status", "==", "approved")),
          (s) => setAreaMasjids(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Masjid, "id">) })))
        )
      );
    } else {
      setAreaMasjids([]);
    }

    if (profile.canApprovePrayerTimings) {
      unsubs.push(
        onSnapshot(query(collection(db, "timing_requests"), where("areaId", "==", profile.areaId)), (s) =>
          setTimingRequests(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TimingRequest, "id">) })))
        )
      );
    } else {
      setTimingRequests([]);
    }

    if (profile.canManageRamadan) {
      unsubs.push(
        onSnapshot(query(collection(db, "ramadan_calendars"), where("areaId", "==", profile.areaId)), (s) =>
          setRamadanCalendars(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RamadanCalendar, "id">) })))
        )
      );
      unsubs.push(
        onSnapshot(query(collection(db, "ramadan_calendar_versions"), where("areaId", "==", profile.areaId)), (s) => {
          const rows = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RamadanCalendarVersion, "id">) }));
          rows.sort((a, b) => (b.archivedAt?.seconds ?? 0) - (a.archivedAt?.seconds ?? 0));
          setRamadanVersions(rows);
        })
      );
    } else {
      setRamadanCalendars([]);
      setRamadanVersions([]);
    }

    // Always subscribe ONLY to the Area Admin's own assigned area so their boundary stays highlighted on maps
    unsubs.push(
      onSnapshot(
        doc(db, "areas", profile.areaId),
        (snap) => {
          setAssignedArea(snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<AreaItem, "id">) }) : null);
        },
        () => setAssignedArea(null)
      )
    );

    let cancelled = false;
    if (profile.canViewActivityHistory) {
      const currentDb = db;
      const areaIdVal = profile.areaId;
      const loadLogs = async () => {
        if (functions) {
          try {
            const fn = httpsCallable<{ areaId: string }, { logs: AreaActivityLog[] }>(functions, "getAreaActivityHistory");
            const res = await fn({ areaId: areaIdVal });
            if (!cancelled) setRecentLogs(res.data.logs);
            return;
          } catch (err) {
            if (!isFunctionUnavailableError(err)) {
              if (!cancelled) setRecentLogs([]);
              return;
            }
          }
        }
        try {
          const snap = await getDocs(
            query(collection(currentDb, "audit_logs"), where("areaId", "==", areaIdVal))
          );
          if (!cancelled) {
            const rows: AreaActivityLog[] = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  action: String(data.action || ""),
                  actorRole: String(data.actorRole || ""),
                  targetCollection: String(data.targetCollection || ""),
                  targetId: String(data.targetId || ""),
                  summary: String(data.summary || ""),
                  previousValues: (data.previousValues as Record<string, unknown> | null) ?? null,
                  newValues: (data.newValues as Record<string, unknown> | null) ?? null,
                  createdAt: tsToIso(data.createdAt),
                };
              })
              .sort((a, b) => (b.createdAt ? Date.parse(b.createdAt) : 0) - (a.createdAt ? Date.parse(a.createdAt) : 0))
              .slice(0, 50);
            setRecentLogs(rows);
          }
        } catch {
          if (!cancelled) setRecentLogs([]);
        }
      };
      void loadLogs();
    } else {
      setRecentLogs([]);
    }

    unsubs.push(
      onSnapshot(
        query(collection(db, "custom_pages"), where("active", "==", true)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CustomPageRecord, "id">) }))
            .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setCustomPages(rows);
        },
        () => setCustomPages([])
      )
    );

    if (profile.canPublishAreaNotices) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "system_notifications"), where("areaId", "==", profile.areaId)),
          (s) => {
            const rows = s.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<SystemNotificationRecord, "id">) }))
              .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
            setAreaNotices(rows);
          },
          () => setAreaNotices([])
        )
      );
    } else {
      setAreaNotices([]);
    }

    if (profile.canManageAreaLibrary) {
      unsubs.push(
        onSnapshot(
          collection(db, "islamic_library"),
          (s) => {
            const rows = s.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<IslamicLibraryItem, "id">) }))
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
            setLibraryItems(rows);
          },
          () => setLibraryItems([])
        )
      );
    } else {
      setLibraryItems([]);
    }

    // Personal 1-on-1 Admin Chat: auto-register self in contact directory and subscribe to contacts & threads
    setDoc(
      doc(db, "admin_chat_contacts", profile.userId),
      {
        userId: profile.userId,
        displayName: (profile.displayName || profile.email || "Area Admin").slice(0, 80),
        email: profile.email ? profile.email.slice(0, 160) : null,
        role: "area_admin",
        areaId: profile.areaId || null,
        areaName: profile.areaName || null,
        active: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});

    unsubs.push(
      onSnapshot(
        collection(db, "admin_chat_contacts"),
        (s) => {
          setAdminChatContacts(
            s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminChatContact, "id">) }))
          );
        },
        () => setAdminChatContacts([])
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, "admin_direct_threads"), where("participantUids", "array-contains", profile.userId)),
        (s) => {
          const rows = s.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminDirectThread, "id">) }))
            .sort((a, b) => (b.lastMessageAt?.seconds ?? 0) - (a.lastMessageAt?.seconds ?? 0));
          setAdminDirectThreads(rows);
        },
        () => setAdminDirectThreads([])
      )
    );

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [isAuthorizedAdmin, profile]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    const currentAuth = auth;
    setAuthError(null);
    setAuthMessage(null);
    setSigningIn(true);
    const normalized = email.trim().toLowerCase();
    try {
      await signInWithEmailAndPassword(currentAuth, normalized, password);
      setPassword("");
      if (functions) {
        try {
          const fn = httpsCallable(functions, "recordAreaAdminLogin");
          await fn({});
        } catch (err: unknown) {
          if (!isFunctionUnavailableError(err)) {
            setAuthError(err instanceof Error ? err.message : t.loginError);
            await signOut(currentAuth);
          }
        }
      }
    } catch {
      setAuthError(t.loginError);
      if (functions) {
        const logFail = httpsCallable(functions, "reportFailedLogin");
        logFail({ email: normalized, panel: "area_admin" }).catch(() => {});
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    const currentAuth = auth;
    setAuthError(null);
    setAuthMessage(null);
    setSigningIn(true);
    const normalized = email.trim().toLowerCase();
    try {
      if (functions) {
        try {
          const fn = httpsCallable<{ email: string; panel: string }, { ok: boolean; useClientReset?: boolean }>(
            functions,
            "requestSecurePasswordReset"
          );
          const res = await fn({ email: normalized, panel: "area_admin" });
          if (res.data.useClientReset) {
            await sendPasswordResetEmail(currentAuth, normalized).catch(() => {});
          }
        } catch (err) {
          if (isFunctionUnavailableError(err)) {
            await sendPasswordResetEmail(currentAuth, normalized).catch(() => {});
          }
        }
      } else {
        await sendPasswordResetEmail(currentAuth, normalized).catch(() => {});
      }
      setAuthMessage(t.resetSuccess);
    } finally {
      setSigningIn(false);
    }
  };

  const reviewMasjid = async (submissionId: string, decision: "approved" | "rejected") => {
    const note = (noteById[submissionId] || "").trim();
    if (decision === "rejected" && !note) {
      notify(t.rejectionReasonRequired, true);
      return;
    }
    const sub = submissions.find((s) => s.id === submissionId);
    const currentUser = user;
    const currentProfile = profile;
    setBusyId(submissionId);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "reviewMasjidSubmission");
          await fn({ submissionId, decision, reviewNote: note });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled) {
        if (!db || !sub || !currentUser || !currentProfile) {
          throw new Error("Firestore client unavailable or submission missing.");
        }
        const batch = writeBatch(db);
        batch.update(doc(db, "masjid_submissions", submissionId), {
          status: decision,
          reviewNote: note || null,
          reviewedBy: currentUser.uid,
          updatedAt: serverTimestamp(),
        });
        if (decision === "approved") {
          const fallbackSched = defaultSchedules.find((s) => s.active && s.isDefault) || defaultSchedules.find((s) => s.active) || null;
          const newMasjid: Record<string, unknown> = {
            name: sub.name,
            areaId: sub.areaId,
            areaName: sub.areaName,
            address: sub.address,
            latitude: sub.latitude,
            longitude: sub.longitude,
            fajr: cleanTime(sub.fajr, fallbackSched?.fajr || "05:15"),
            zuhr: cleanTime(sub.zuhr, fallbackSched?.zuhr || "13:15"),
            asr: cleanTime(sub.asr, fallbackSched?.asr || "16:45"),
            maghrib: cleanTime(sub.maghrib, fallbackSched?.maghrib || "18:05"),
            isha: cleanTime(sub.isha, fallbackSched?.isha || "19:45"),
            status: "approved",
            submittedBy: sub.userId || currentUser.uid,
            approvedBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          const fallbackJummah = fallbackSched?.jummah && TIME_REGEX.test(fallbackSched.jummah.trim()) ? fallbackSched.jummah.trim() : null;
          if (sub.jummah && TIME_REGEX.test(sub.jummah.trim())) {
            newMasjid.jummah = sub.jummah.trim();
          } else if (fallbackJummah) {
            newMasjid.jummah = fallbackJummah;
          }
          if (sub.photoUrl) {
            newMasjid.photoUrl = sub.photoUrl;
          }
          batch.set(doc(collection(db, "masjids")), newMasjid);
        }
        await batch.commit();
        await addDoc(collection(db, "audit_logs"), {
          actorUid: currentUser.uid,
          actorRole: "area_admin",
          actorEmail: currentUser.email || currentProfile.email,
          action: decision === "approved" ? "AREA_APPROVE_MASJID" : "AREA_REJECT_MASJID",
          targetCollection: "masjid_submissions",
          targetId: submissionId,
          areaId: currentProfile.areaId,
          summary: `${decision === "approved" ? "Approved" : "Rejected"} masjid submission: ${sub.name}`,
          previousValues: { status: sub.status },
          newValues: { status: decision, reviewNote: note || null },
          createdAt: serverTimestamp(),
        });
      }
      notify(`Masjid submission ${decision}.`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Action denied.", true);
    } finally {
      setBusyId(null);
    }
  };

  const reviewTiming = async (requestId: string, decision: "approved" | "rejected") => {
    const note = (noteById[requestId] || "").trim();
    if (decision === "rejected" && !note) {
      notify(t.rejectionReasonRequired, true);
      return;
    }
    const req = timingRequests.find((r) => r.id === requestId);
    const currentUser = user;
    const currentProfile = profile;
    setBusyId(requestId);
    try {
      let handled = false;
      if (functions) {
        try {
          const fn = httpsCallable(functions, "reviewTimingRequest");
          await fn({ requestId, decision, reviewNote: note });
          handled = true;
        } catch (err) {
          if (!isFunctionUnavailableError(err)) throw err;
        }
      }
      if (!handled) {
        if (!db || !req || !currentUser || !currentProfile) {
          throw new Error("Firestore client unavailable or timing request missing.");
        }
        const batch = writeBatch(db);
        batch.update(doc(db, "timing_requests", requestId), {
          status: decision,
          reviewNote: note || null,
          reviewedBy: currentUser.uid,
          updatedAt: serverTimestamp(),
        });
        if (decision === "approved") {
          if (!areaMasjids.some((m) => m.id === req.masjidId)) {
            throw new Error("Target masjid no longer exists in approved masjids.");
          }
          const updateMasjid: Record<string, unknown> = {
            fajr: req.fajr,
            zuhr: req.zuhr,
            asr: req.asr,
            maghrib: req.maghrib,
            isha: req.isha,
            approvedBy: currentUser.uid,
            updatedAt: serverTimestamp(),
          };
          if (req.jummah && TIME_REGEX.test(req.jummah.trim())) {
            updateMasjid.jummah = req.jummah.trim();
          }
          batch.update(doc(db, "masjids", req.masjidId), updateMasjid);
        }
        await batch.commit();
        await addDoc(collection(db, "audit_logs"), {
          actorUid: currentUser.uid,
          actorRole: "area_admin",
          actorEmail: currentUser.email || currentProfile.email,
          action: decision === "approved" ? "AREA_APPROVE_TIMINGS" : "AREA_REJECT_TIMINGS",
          targetCollection: "timing_requests",
          targetId: requestId,
          areaId: currentProfile.areaId,
          summary: `${decision === "approved" ? "Approved" : "Rejected"} prayer timings for ${req.masjidName}`,
          previousValues: { status: req.status },
          newValues: { status: decision, reviewNote: note || null },
          createdAt: serverTimestamp(),
        });
      }
      notify(`Prayer timing request ${decision}.`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Action denied.", true);
    } finally {
      setBusyId(null);
    }
  };

  const updateNote = (id: string, value: string) =>
    setNoteById((prev) => ({ ...prev, [id]: value }));

  const selectTab = (tab: AreaTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <div className="auth-crest"><Lock size={26} /></div>
          <h1>{t.brandTitle}</h1>
          <span className="auth-badge">{t.panelTitle}</span>
          <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
            Copy <code>.env.example</code> to <code>.env.local</code> and add your Firebase Web App credentials.
          </p>
        </div>
      </div>
    );
  }

  if (activateToken && inviteId) {
    return (
      <ActivationScreen
        inviteId={inviteId}
        rawToken={activateToken}
        onActivated={(activatedEmail) => {
          setActivateToken(null);
          setInviteId(null);
          if (activatedEmail) setEmail(activatedEmail);
        }}
      />
    );
  }

  if (!authReady || (user && !profileLoaded)) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card" style={{ textAlign: "center" }}><h1>{t.loading}</h1></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-lang-row">
            <button type="button" className="btn btn-outline btn-sm" onClick={toggleLanguage}>
              <Globe size={14} /> {t.languageSwitch}
            </button>
          </div>
          <div className="auth-head">
            <div className="auth-crest"><MapPin size={26} /></div>
            <h1>{t.brandTitle}</h1>
            <span className="auth-badge">{t.panelTitle}</span>
          </div>
          {authError && <div className="alert alert-error">{authError}</div>}
          {authMessage && <div className="alert alert-ok">{authMessage}</div>}
          {authMode === "login" ? (
            <form onSubmit={handleLogin}>
              <div className="field">
                <label htmlFor="aa-email">{t.emailLabel}</label>
                <input id="aa-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="aa-password">{t.passwordLabel}</label>
                <input id="aa-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={signingIn}>
                <Lock size={16} /> {signingIn ? t.verifying : t.signIn}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-full"
                style={{ marginTop: 10 }}
                onClick={() => {
                  setAuthMode("forgot");
                  setAuthError(null);
                  setAuthMessage(null);
                }}
              >
                <KeyRound size={15} /> {t.forgotPassword}
              </button>
            </form>
          ) : (
            <form onSubmit={handleForgotPassword}>
              <div className="field">
                <label htmlFor="aa-reset-email">{t.resetEmailLabel}</label>
                <input id="aa-reset-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={signingIn}>
                {signingIn ? t.sending : t.sendResetLink}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-full"
                style={{ marginTop: 10 }}
                onClick={() => {
                  setAuthMode("login");
                  setAuthError(null);
                  setAuthMessage(null);
                }}
              >
                {t.backToSignIn}
              </button>
            </form>
          )}
          <div className="auth-note">{t.inviteOnlyNote}</div>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin || !profile) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <div className="auth-crest" style={{ background: "var(--danger-bg)", color: "var(--danger)" }}>
            <ShieldOff size={26} />
          </div>
          <h1>{t.accessRestricted}</h1>
          <p style={{ color: "var(--muted)", fontSize: "0.92rem", margin: "14px 0 22px" }}>
            {!profile
              ? t.notRegistered
              : !profile.superAdminApproved
              ? t.notApproved
              : !profile.activated
              ? t.notActivated
              : t.statusDisabled(profile.status)}
          </p>
          <button className="btn btn-outline btn-full" onClick={() => auth && signOut(auth)}>
            <LogOut size={16} /> {t.signOut}
          </button>
        </div>
      </div>
    );
  }

  const currentNavLabel =
    activeTab === "custom_page" && activeCustomPage
      ? lang === "ur" && activeCustomPage.titleUr
        ? activeCustomPage.titleUr
        : activeCustomPage.titleEn
      : navItems.find((n) => n.id === activeTab)?.label || t.navDashboard;
  const brandName = branding.appName?.trim() || t.brandTitle;
  const brandTagline = branding.tagline?.trim() || t.panelTitle;
  const brandLogo = resolveWebAppIcon(branding);
  const downloadAppUrl =
    (branding.androidApkUrl ? toDriveDownloadUrl(branding.androidApkUrl) : null) ||
    safeHttpsUrl(branding.playStoreUrl);

  return (
    <div className="app-shell">
      <div className={`sidebar-backdrop ${mobileMenuOpen ? "open" : ""}`} onClick={() => setMobileMenuOpen(false)} />

      <aside className={`sidebar ${mobileMenuOpen ? "open" : ""}`}>
        <div className="sidebar-brand" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            {brandLogo ? (
              <img
                src={brandLogo}
                alt={brandName}
                style={{ width: 36, height: 36, borderRadius: 10, objectFit: "cover", flexShrink: 0, border: "1px solid rgba(255,255,255,0.35)" }}
              />
            ) : null}
            <div style={{ minWidth: 0 }}>
              <div className="brand-title">{brandName}</div>
              <div className="brand-sub">{brandTagline}</div>
            </div>
          </div>
          <button
            type="button"
            className="menu-btn"
            style={{ background: "transparent", color: "#fff", borderColor: "rgba(255,255,255,0.25)", padding: 4 }}
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <div className="sidebar-scope">
          <strong>{profile.areaName}</strong>
          <div>{profile.city}, {profile.country}</div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activeTab === item.id ? "active" : ""}`}
              onClick={() => selectTab(item.id)}
            >
              <span className="nav-item-main">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge && item.badge > 0 ? <span className="tab-count">{item.badge}</span> : null}
            </button>
          ))}
          {visibleCustomPages.map((page) => (
            <button
              key={`cp_${page.id}`}
              type="button"
              className={`nav-item ${activeTab === "custom_page" && selectedCustomPageId === page.id ? "active" : ""}`}
              onClick={() => {
                setSelectedCustomPageId(page.id);
                selectTab("custom_page");
              }}
            >
              <span className="nav-item-main">
                <Sparkles size={17} />
                <span>{lang === "ur" && page.titleUr ? page.titleUr : page.titleEn}</span>
              </span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          {downloadAppUrl && (
            <a
              href={downloadAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sidebar-outline btn-sm"
              style={{ textDecoration: "none", justifyContent: "center" }}
            >
              <Download size={14} /> {lang === "ur" ? "اینڈرائیڈ ایپ ڈاؤنلوڈ" : "Download Android App"}
            </a>
          )}
          <button type="button" className="btn btn-sidebar-outline btn-sm" onClick={toggleLanguage}>
            <Globe size={14} /> {t.languageSwitch}
          </button>
          <button type="button" className="btn btn-sidebar-outline btn-sm" onClick={() => auth && signOut(auth)}>
            <LogOut size={14} /> {t.signOut} ({profile.displayName})
          </button>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="menu-btn" onClick={() => setMobileMenuOpen(true)}>
              <Menu size={18} /> {t.menuLabel}
            </button>
            <h2 style={{ fontSize: "1.2rem", color: "var(--emerald-900)" }}>{currentNavLabel}</h2>
          </div>
          <div className="actions-row">
            <button type="button" className="btn btn-outline btn-sm" onClick={toggleLanguage}>
              <Globe size={14} /> {t.languageSwitch}
            </button>
          </div>
        </header>

        <main className="container">
          {toast && <div className={`alert ${toast.isError ? "alert-error" : "alert-ok"}`}>{toast.msg}</div>}

          {liveBanners.length > 0 && (
            <section
              aria-label={lang === "ur" ? "لائیو اشتہارات" : "Live Announcements & Banners"}
              style={{
                display: "flex",
                gap: 14,
                overflowX: "auto",
                paddingBottom: 6,
                marginBottom: 18,
              }}
            >
              {liveBanners.map((b) => {
                const safeLink = b.linkUrl && b.linkUrl.startsWith("https://") ? b.linkUrl : null;
                return (
                  <div
                    key={b.id}
                    style={{
                      position: "relative",
                      minWidth: liveBanners.length > 1 ? 320 : "100%",
                      flex: liveBanners.length > 1 ? "0 0 min(440px, 90%)" : "1 1 100%",
                      minHeight: 124,
                      borderRadius: 16,
                      overflow: "hidden",
                      border: "1px solid rgba(202, 160, 61, 0.4)",
                      background: "linear-gradient(125deg, #064E3B 0%, #0B3D2E 60%, #14532D 100%)",
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      boxShadow: "0 8px 24px rgba(6, 78, 59, 0.14)",
                    }}
                  >
                    {b.imageUrl && (
                      <img
                        src={b.imageUrl}
                        alt={b.title}
                        style={{
                          position: "absolute",
                          inset: 0,
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          opacity: 0.42,
                        }}
                      />
                    )}
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background:
                          "linear-gradient(90deg, rgba(6, 46, 35, 0.92) 0%, rgba(6, 78, 59, 0.72) 60%, rgba(6, 78, 59, 0.35) 100%)",
                      }}
                    />
                    <div
                      style={{
                        position: "relative",
                        zIndex: 1,
                        padding: "16px 20px",
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        width: "100%",
                      }}
                    >
                      <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            fontSize: 11,
                            fontWeight: 700,
                            letterSpacing: 0.6,
                            textTransform: "uppercase",
                            color: "#FCD34D",
                            background: "rgba(252, 211, 77, 0.16)",
                            border: "1px solid rgba(252, 211, 77, 0.35)",
                            borderRadius: 999,
                            padding: "2px 9px",
                            marginBottom: 6,
                          }}
                        >
                          <Megaphone size={12} /> {lang === "ur" ? "لائیو بینر" : "Sponsored"}
                        </div>
                        <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.25 }}>{b.title}</div>
                        {b.subtitle && (
                          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.88)", marginTop: 4, lineHeight: 1.4 }}>
                            {b.subtitle}
                          </div>
                        )}
                      </div>
                      {safeLink && (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm"
                          style={{
                            background: "#F59E0B",
                            color: "#0B3D2E",
                            fontWeight: 700,
                            border: "none",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {b.ctaText?.trim() || (lang === "ur" ? "مزید دیکھیں" : "Learn More")}
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          <div
            key={activeTab === "custom_page" ? `custom_${selectedCustomPageId || ""}` : activeTab}
            className="page-enter"
          >
          {activeTab === "dashboard" && (
            <DashboardOverview
              profile={profile}
              assignedArea={assignedArea}
              masjids={areaMasjids}
              submissions={submissions}
              timingRequests={timingRequests}
              ramadanCalendars={ramadanCalendars}
              recentLogs={recentLogs}
              onNotify={notify}
              t={t}
            />
          )}

          {activeTab === "new_masjids" && profile.canApproveNewMasjids && (
            <NewMasjidsModule
              submissions={submissions}
              approvedMasjids={areaMasjids}
              areaName={profile.areaName}
              assignedArea={assignedArea}
              busyId={busyId}
              noteById={noteById}
              onNoteChange={updateNote}
              onReview={reviewMasjid}
              onNotify={notify}
              t={t}
            />
          )}

          {activeTab === "masjid_details" && (profile.canApproveMasjidDetails || profile.canSharePoster) && (
            <MasjidDetailsModule
              masjids={areaMasjids}
              areaName={profile.areaName}
              assignedArea={assignedArea}
              branding={branding}
              profile={profile}
              canEditDetails={Boolean(profile.canApproveMasjidDetails)}
              canSharePoster={Boolean(profile.canSharePoster)}
              onNotify={notify}
              t={t}
            />
          )}

          {activeTab === "timings" && profile.canApprovePrayerTimings && (
            <TimingApprovalsModule
              requests={timingRequests}
              masjids={areaMasjids}
              areaName={profile.areaName}
              busyId={busyId}
              noteById={noteById}
              onNoteChange={updateNote}
              onReview={reviewTiming}
              t={t}
            />
          )}

          {activeTab === "ramadan" && profile.canManageRamadan && (
            <RamadanModule
              profile={profile}
              calendars={ramadanCalendars}
              versions={ramadanVersions}
              onNotify={notify}
              t={t}
            />
          )}

          {activeTab === "area_info" && profile.canManageArea && (
            <AreaInfoModule area={assignedArea} masjids={areaMasjids} onNotify={notify} t={t} />
          )}

          {activeTab === "reports" && profile.canViewReports && (
            <ReportsModule areaId={profile.areaId} canViewActivity={profile.canViewActivityHistory} t={t} />
          )}

          {activeTab === "activity" && profile.canViewActivityHistory && (
            <ActivityHistoryModule areaId={profile.areaId} t={t} />
          )}

          {activeTab === "area_notices" && profile.canPublishAreaNotices && (
            <AreaNoticesModule
              profile={profile}
              notices={areaNotices}
              masjids={areaMasjids}
              branding={branding}
              lang={lang}
              onNotify={notify}
            />
          )}

          {activeTab === "area_library" && profile.canManageAreaLibrary && (
            <AreaLibraryModule profile={profile} items={libraryItems} lang={lang} onNotify={notify} />
          )}

          {activeTab === "custom_page" && activeCustomPage && (
            <AreaCustomModuleView key={activeCustomPage.id} page={activeCustomPage} lang={lang} />
          )}

          {activeTab === "community" && navItems.some((n) => n.id === "community") && (
            <CommunityPanel
              profile={profile}
              communities={communities}
              groups={communityGroups.filter((g) => communities.some((c) => c.id === g.communityId && c.active !== false))}
              lang={lang}
              onNotify={notify}
            />
          )}

          {activeTab === "personal_chat" && (
            <AdminPersonalChatPanel
              profile={profile}
              contacts={adminChatContacts}
              threads={adminDirectThreads}
              lang={lang}
              onNotify={notify}
            />
          )}
          </div>
        </main>
      </div>
    </div>
  );
}
