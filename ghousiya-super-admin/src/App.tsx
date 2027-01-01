import { FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User,
} from "firebase/auth";
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  ArrowUpCircle,
  BarChart3,
  Bell,
  BookOpenCheck,
  Building2,
  Calendar,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Globe,
  Heart,
  Home,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  Library,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  MessageSquare,
  Palette,
  Shield,
  ShieldPlus,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { auth, db, functions, isFirebaseConfigured, isFunctionUnavailableError, SUPER_ADMIN_EMAIL } from "./firebase";
import { SA_STRINGS } from "./i18n";
import { AboutUsManager } from "./components/AboutUsManager";
import { AnalyticsView } from "./components/AnalyticsView";
import { AppUpdateView } from "./components/AppUpdateView";
import { AreaAdminsView } from "./components/AreaAdminsView";
import { AreasView } from "./components/AreasView";
import { BannersView } from "./components/BannersView";
import { BrandingView } from "./components/BrandingView";
import { AdminPersonalChatView } from "./components/AdminPersonalChatView";
import { CommunityView } from "./components/CommunityView";
import { DefaultsManagerView } from "./components/DefaultsManagerView";
import { FeatureBuilderView } from "./components/FeatureBuilderView";
import { IslamicLibraryManager } from "./components/IslamicLibraryManager";
import { ApprovalsView, MasjidsView } from "./components/MasjidsAndApprovalsView";
import { HijriCalendarView, NotificationsView, QuranManagementView } from "./components/NotificationsAndQuranView";
import { AuditView, RamadanView } from "./components/RamadanSettingsAuditView";
import { SuperAdminsView } from "./components/SuperAdminsView";
import { ThemeTemplatesView } from "./components/ThemeTemplatesView";
import { UsersView } from "./components/UsersView";
import { applyCachedBrowserIcons, cacheAndApplyBrowserIcons, resolveWebAppIcon } from "./utils/brandIcons";
import { applyThemeTemplate, resolvePanelThemeId } from "./utils/themeTemplates";
import type {
  AdminChatContact,
  AdminDirectThread,
  AppUpdateSettings,
  AreaAdminRecord,
  AreaItem,
  AuditLogEntry,
  BrandingSettings,
  CommunityGroupRecord,
  CommunityRecord,
  CustomPageRecord,
  DefaultPrayerSchedule,
  FeatureControlsSettings,
  GlobalHijriSettings,
  GlobalNotificationSettings,
  IslamicLibraryItem,
  Language,
  LiveBannerRecord,
  Masjid,
  MasjidSubmission,
  PlatformAnalyticsRecord,
  QuranSourceSettings,
  QuranSurahRecord,
  RamadanCalendar,
  RamadanCalendarVersion,
  SuperAdminRecord,
  SuperTab,
  SystemNotificationRecord,
  TasbeehZikrItem,
  TimingRequest,
  UserProfileRecord,
} from "./types";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_SESSION_MS = 8 * 60 * 60 * 1000;
const SESSION_KEY = "ghousiya_sa_session_start";
const LANG_KEY = "ghousiya_sa_lang";
const ICON_CACHE_PREFIX = "ghousiya_sa";

applyCachedBrowserIcons(ICON_CACHE_PREFIX);
const SA_THEME_KEY = "ghousiya_sa_theme_id";

applyThemeTemplate(typeof window !== "undefined" ? localStorage.getItem(SA_THEME_KEY) : null);

export default function App() {
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem(LANG_KEY) === "ur" ? "ur" : "en"));
  const t = SA_STRINGS[lang];

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "forgot">("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const [tab, setTab] = useState<SuperTab>("overview");
  const [preselectedAreaId, setPreselectedAreaId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const [superAdmins, setSuperAdmins] = useState<SuperAdminRecord[]>([]);
  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [areaAdmins, setAreaAdmins] = useState<AreaAdminRecord[]>([]);
  const [areas, setAreas] = useState<AreaItem[]>([]);
  const [masjids, setMasjids] = useState<Masjid[]>([]);
  const [submissions, setSubmissions] = useState<MasjidSubmission[]>([]);
  const [timingRequests, setTimingRequests] = useState<TimingRequest[]>([]);
  const [ramadanCalendars, setRamadanCalendars] = useState<RamadanCalendar[]>([]);
  const [ramadanVersions, setRamadanVersions] = useState<RamadanCalendarVersion[]>([]);
  const [sentNotifications, setSentNotifications] = useState<SystemNotificationRecord[]>([]);
  const [banners, setBanners] = useState<LiveBannerRecord[]>([]);
  const [communities, setCommunities] = useState<CommunityRecord[]>([]);
  const [communityGroups, setCommunityGroups] = useState<CommunityGroupRecord[]>([]);
  const [adminChatContacts, setAdminChatContacts] = useState<AdminChatContact[]>([]);
  const [adminDirectThreads, setAdminDirectThreads] = useState<AdminDirectThread[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [analyticsDocs, setAnalyticsDocs] = useState<PlatformAnalyticsRecord[]>([]);
  const [libraryItems, setLibraryItems] = useState<IslamicLibraryItem[]>([]);
  const [defaultSchedules, setDefaultSchedules] = useState<DefaultPrayerSchedule[]>([]);
  const [tasbeehZikrs, setTasbeehZikrs] = useState<TasbeehZikrItem[]>([]);
  const [customPages, setCustomPages] = useState<CustomPageRecord[]>([]);
  const [featureControls, setFeatureControls] = useState<FeatureControlsSettings>({});
  const [branding, setBranding] = useState<BrandingSettings>({});
  const [appUpdateSettings, setAppUpdateSettings] = useState<AppUpdateSettings>({});
  const [hijriSettings, setHijriSettings] = useState<GlobalHijriSettings>({ globalOffset: 0, maxPersonalOffset: 2 });
  const [notifSettings, setNotifSettings] = useState<GlobalNotificationSettings>({
    notificationsEnabled: true,
    fajrAllowed: true,
    zuhrAllowed: true,
    asrAllowed: true,
    maghribAllowed: true,
    ishaAllowed: true,
    ramadanNotificationsAllowed: true,
  });
  const [quranSettings, setQuranSettings] = useState<QuranSourceSettings>({
    sourceId: "quran-uthmani",
    sourceUrl: "https://api.alquran.cloud/v1/quran/quran-uthmani",
    surahCount: 114,
    paraCount: 30,
    ayahCount: 6236,
    arabicOnlyVerified: true,
    checksumSha256: "",
    published: true,
  });
  const [customSurahs, setCustomSurahs] = useState<QuranSurahRecord[]>([]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    if (!db) return;
    return onSnapshot(
      doc(db, "app_settings", "branding"),
      (snap) => setBranding(snap.exists() ? (snap.data() as BrandingSettings) : {}),
      () => {}
    );
  }, []);

  useEffect(() => {
    const resolved = resolvePanelThemeId(branding, "super_admin");
    applyThemeTemplate(resolved);
    if (branding.superAdminThemeId || branding.themeTemplateId) {
      localStorage.setItem(SA_THEME_KEY, resolved);
    }
  }, [branding.themeTemplateId, branding.superAdminThemeId]);

  useEffect(() => {
    cacheAndApplyBrowserIcons(ICON_CACHE_PREFIX, branding);
  }, [branding.faviconUrl, branding.webAppIconUrl, branding.logoUrl]);

  useEffect(() => {
    const titleName = branding.appName?.trim() || "Ghousiya Islamic";
    document.title = `${titleName} – Super Admin Panel`;
  }, [branding.appName]);

  const toggleLanguage = () => setLang((prev) => (prev === "en" ? "ur" : "en"));

  const notify = (msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => setToast(null), 5000);
  };

  // Strict server-enforced claim / backend verification (no email-only frontend bypass!)
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const currentAuth = auth;
    return onAuthStateChanged(currentAuth, async (current) => {
      if (current) {
        const idToken = await current.getIdTokenResult();
        const hasClaim = idToken.claims.role === "super_admin";
        if (!hasClaim || !current.emailVerified) {
          let verified = false;
          if (functions) {
            try {
              const verifyFn = httpsCallable(functions, "verifySuperAdminSession");
              await verifyFn({});
              verified = true;
            } catch (err) {
              if (!isFunctionUnavailableError(err)) {
                verified = false;
              } else if (db && current.emailVerified) {
                // Spark-plan fallback: verified server-side by Firestore Security Rules (isSuperAdmin())
                try {
                  await getDocs(query(collection(db, "area_admins"), limit(1)));
                  verified = true;
                } catch {
                  verified = false;
                }
              }
            }
          } else if (db && current.emailVerified) {
            try {
              await getDocs(query(collection(db, "area_admins"), limit(1)));
              verified = true;
            } catch {
              verified = false;
            }
          }
          if (!verified) {
            if (!current.emailVerified && current.email) {
              await sendEmailVerification(current).catch(() => {});
              setAuthMessage(
                `Email verification link sent to ${current.email}. Verify your email first, then sign in again.`
              );
            } else {
              setAuthError(`Access denied. Server-verified Super Admin role required (${SUPER_ADMIN_EMAIL}).`);
            }
            await signOut(currentAuth);
            setUser(null);
            setAuthReady(true);
            return;
          }
        }
        if (!sessionStorage.getItem(SESSION_KEY)) {
          sessionStorage.setItem(SESSION_KEY, String(Date.now()));
        }
        lastActivityRef.current = Date.now();
        setAuthError(null);
        setUser(current);
      } else {
        sessionStorage.removeItem(SESSION_KEY);
        setUser(null);
      }
      setAuthReady(true);
    });
  }, []);

  // Enforce idle & absolute session expiration
  useEffect(() => {
    if (!user || !auth) return;
    const currentAuth = auth;
    const markActive = () => { lastActivityRef.current = Date.now(); };
    window.addEventListener("pointerdown", markActive);
    window.addEventListener("keydown", markActive);
    const interval = window.setInterval(async () => {
      const start = Number(sessionStorage.getItem(SESSION_KEY) || Date.now());
      if (Date.now() - lastActivityRef.current > IDLE_TIMEOUT_MS || Date.now() - start > MAX_SESSION_MS) {
        sessionStorage.removeItem(SESSION_KEY);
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

  useEffect(() => {
    if (!user || !db) return;
    const unsubs = [
      onSnapshot(collection(db, "users"), (s) =>
        setUsers(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfileRecord, "id">) })))
      ),
      onSnapshot(collection(db, "area_admins"), (s) =>
        setAreaAdmins(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AreaAdminRecord, "id">) })))
      ),
      onSnapshot(collection(db, "areas"), (s) =>
        setAreas(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AreaItem, "id">) })))
      ),
      onSnapshot(collection(db, "masjids"), (s) =>
        setMasjids(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Masjid, "id">) })))
      ),
      onSnapshot(collection(db, "masjid_submissions"), (s) =>
        setSubmissions(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MasjidSubmission, "id">) })))
      ),
      onSnapshot(collection(db, "timing_requests"), (s) =>
        setTimingRequests(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TimingRequest, "id">) })))
      ),
      onSnapshot(collection(db, "ramadan_calendars"), (s) =>
        setRamadanCalendars(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RamadanCalendar, "id">) })))
      ),
      onSnapshot(collection(db, "ramadan_calendar_versions"), (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RamadanCalendarVersion, "id">) }));
        list.sort((a, b) => (b.archivedAt?.seconds ?? 0) - (a.archivedAt?.seconds ?? 0));
        setRamadanVersions(list);
      }),
      onSnapshot(query(collection(db, "system_notifications"), orderBy("createdAt", "desc"), limit(50)), (s) =>
        setSentNotifications(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SystemNotificationRecord, "id">) })))
      ),
      onSnapshot(collection(db, "banners"), (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LiveBannerRecord, "id">) }));
        list.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setBanners(list);
      }),
      onSnapshot(collection(db, "communities"), (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityRecord, "id">) }));
        list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setCommunities(list);
      }),
      onSnapshot(collection(db, "community_groups"), (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityGroupRecord, "id">) }));
        setCommunityGroups(list);
      }),
      onSnapshot(query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(200)), (s) =>
        setAuditLogs(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, "id">) })))
      ),
      onSnapshot(doc(db, "app_settings", "hijri_global"), (snap) => {
        if (snap.exists()) setHijriSettings(snap.data() as GlobalHijriSettings);
      }),
      onSnapshot(doc(db, "app_settings", "notifications_global"), (snap) => {
        if (snap.exists()) setNotifSettings(snap.data() as GlobalNotificationSettings);
      }),
      onSnapshot(doc(db, "app_settings", "quran_source"), (snap) => {
        if (snap.exists()) setQuranSettings(snap.data() as QuranSourceSettings);
      }),
      onSnapshot(doc(db, "app_settings", "app_update"), (snap) => {
        setAppUpdateSettings(snap.exists() ? (snap.data() as AppUpdateSettings) : {});
      }),
      onSnapshot(collection(db, "platform_analytics"), (s) => {
        setAnalyticsDocs(
          s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PlatformAnalyticsRecord, "id">) }))
        );
      }),
      onSnapshot(collection(db, "islamic_library"), (s) => {
        setLibraryItems(
          s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<IslamicLibraryItem, "id">) }))
        );
      }),
      onSnapshot(collection(db, "quran_surahs"), (s) => {
        setCustomSurahs(
          s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuranSurahRecord, "id">) }))
        );
      }),
      onSnapshot(collection(db, "default_prayer_times"), (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DefaultPrayerSchedule, "id">) }));
        list.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0));
        setDefaultSchedules(list);
      }),
      onSnapshot(collection(db, "tasbeeh_zikrs"), (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TasbeehZikrItem, "id">) }));
        list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setTasbeehZikrs(list);
      }),
      onSnapshot(collection(db, "admins"), (s) => {
        setSuperAdmins(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SuperAdminRecord, "id">) })));
      }),
      onSnapshot(collection(db, "custom_pages"), (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomPageRecord, "id">) }));
        list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setCustomPages(list);
      }),
      onSnapshot(doc(db, "app_settings", "feature_controls"), (snap) => {
        setFeatureControls(snap.exists() ? (snap.data() as FeatureControlsSettings) : {});
      }),
      onSnapshot(collection(db, "admin_chat_contacts"), (s) => {
        setAdminChatContacts(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminChatContact, "id">) })));
      }, () => setAdminChatContacts([])),
      onSnapshot(
        query(collection(db, "admin_direct_threads"), where("participantUids", "array-contains", user.uid)),
        (s) => {
          setAdminDirectThreads(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminDirectThread, "id">) })));
        },
        () => setAdminDirectThreads([])
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user]);

  // Keep Super Admin's own contact record and active admin directory synced in admin_chat_contacts
  useEffect(() => {
    if (!db || !user) return;
    const myDisplay = (user.displayName?.trim() || "Super Admin").slice(0, 80);
    setDoc(
      doc(db, "admin_chat_contacts", user.uid),
      {
        userId: user.uid,
        displayName: myDisplay,
        email: (user.email || SUPER_ADMIN_EMAIL).slice(0, 160),
        role: "super_admin",
        areaId: null,
        areaName: "Super Admin",
        active: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!db || !user) return;
    const existingByUid = new Map(adminChatContacts.map((c) => [c.userId, c]));
    areaAdmins.forEach((a) => {
      const uid = a.userId || a.id;
      if (!uid) return;
      const shouldBeActive = a.status === "active" && a.activated === true && a.superAdminApproved === true;
      const prev = existingByUid.get(uid);
      if (!prev || prev.active !== shouldBeActive || prev.displayName !== (a.displayName || a.email || "Area Admin") || prev.areaName !== (a.areaName || null)) {
        if (shouldBeActive || prev) {
          setDoc(
            doc(db!, "admin_chat_contacts", uid),
            {
              userId: uid,
              displayName: (a.displayName || a.email || "Area Admin").slice(0, 80),
              email: a.email ? a.email.slice(0, 160) : null,
              role: "area_admin",
              areaId: a.areaId || null,
              areaName: a.areaName || null,
              active: shouldBeActive,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {});
        }
      }
    });
  }, [user, areaAdmins, adminChatContacts.length]);

  const unreadPersonalChats = useMemo(() => {
    if (!user) return 0;
    return adminDirectThreads.filter((th) => {
      const lastSec = th.lastMessageAt?.seconds ?? 0;
      const myReadSec = th.lastReadAt?.[user.uid]?.seconds ?? 0;
      return Boolean(th.lastMessageSenderUid) && th.lastMessageSenderUid !== user.uid && lastSec > myReadSec;
    }).length;
  }, [adminDirectThreads, user]);

  const primaryDefaultSchedule = useMemo(
    () =>
      defaultSchedules.find((s) => s.active && s.isDefault) ||
      defaultSchedules.find((s) => s.active) ||
      null,
    [defaultSchedules]
  );

  const analyticsSummary = useMemo(
    () => analyticsDocs.find((d) => d.id === "summary") || null,
    [analyticsDocs]
  );
  const analyticsDaily = useMemo(
    () =>
      analyticsDocs
        .filter((d) => d.id.startsWith("daily_"))
        .sort((a, b) => (b.date || b.id).localeCompare(a.date || a.id)),
    [analyticsDocs]
  );

  const pendingMasjids = submissions.filter((s) => s.status === "pending").length;
  const pendingTimings = timingRequests.filter((r) => r.status === "pending").length;
  const pendingAdminApps = areaAdmins.filter((a) => !a.superAdminApproved && a.status !== "rejected" && a.status !== "revoked").length;
  const pendingTotal = useMemo(() => pendingMasjids + pendingTimings + pendingAdminApps, [pendingMasjids, pendingTimings, pendingAdminApps]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setAuthError(null);
    setAuthMessage(null);
    setAuthBusy(true);
    const normalized = email.trim().toLowerCase();
    try {
      await signInWithEmailAndPassword(auth, normalized, password);
      setPassword("");
      if (functions) {
        try {
          const verifyFn = httpsCallable(functions, "verifySuperAdminSession");
          await verifyFn({});
        } catch (err: unknown) {
          if (!isFunctionUnavailableError(err)) {
            setAuthError(err instanceof Error ? err.message : "Super Admin verification failed.");
            await signOut(auth);
          }
        }
      }
    } catch {
      setAuthError("Invalid email or password, or account not yet provisioned as Super Admin.");
      if (functions) {
        const logFail = httpsCallable(functions, "reportFailedLogin");
        logFail({ email: normalized, panel: "super_admin" }).catch(() => {});
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!auth) return;
    setAuthError(null);
    setAuthMessage(null);
    setAuthBusy(true);
    const normalized = email.trim().toLowerCase();
    try {
      if (functions) {
        try {
          const fn = httpsCallable<{ email: string; panel: string }, { ok: boolean; useClientReset?: boolean }>(
            functions,
            "requestSecurePasswordReset"
          );
          const res = await fn({ email: normalized, panel: "super_admin" });
          if (res.data.useClientReset) await sendPasswordResetEmail(auth, normalized).catch(() => {});
        } catch (err) {
          if (isFunctionUnavailableError(err)) {
            await sendPasswordResetEmail(auth, normalized).catch(() => {});
          }
        }
      } else {
        await sendPasswordResetEmail(auth, normalized).catch(() => {});
      }
      setAuthMessage("If this email is registered with the Super Admin Panel, a secure password reset link has been sent.");
    } finally {
      setAuthBusy(false);
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div className="auth-crest"><Shield size={28} /></div>
          <h1>{t.brandTitle}</h1>
          <span className="auth-badge">{t.panelTitle}</span>
          <p className="auth-desc">Copy <code>.env.example</code> to <code>.env.local</code> and add your Firebase Web App credentials.</p>
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="auth-wrapper"><div className="auth-card"><h1>{t.loading}</h1></div></div>
    );
  }

  if (!user) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card" style={{ textAlign: "start" }}>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={toggleLanguage}>
              <Globe size={14} /> {t.langSwitch}
            </button>
          </div>
          <div style={{ textAlign: "center" }}>
            <div className="auth-crest"><Shield size={28} /></div>
            <h1>{t.brandTitle}</h1>
            <span className="auth-badge">{t.panelTitle}</span>
            <p className="auth-desc" style={{ marginBottom: 18 }}>{t.signInTitle}</p>
          </div>

          {authError && <div className="alert alert-error">{authError}</div>}
          {authMessage && <div className="alert alert-ok">{authMessage}</div>}

          {authMode === "login" ? (
            <form onSubmit={handleLogin}>
              <div className="field" style={{ marginBottom: 12 }}>
                <label htmlFor="sa-email">Super Admin Email</label>
                <input id="sa-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="field" style={{ marginBottom: 16 }}>
                <label htmlFor="sa-password">Password</label>
                <input id="sa-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={authBusy}>
                <Lock size={16} /> {authBusy ? t.verifying : t.signInBtn}
              </button>
              <button type="button" className="btn btn-outline btn-full" style={{ marginTop: 10 }} onClick={() => { setAuthMode("forgot"); setAuthError(null); setAuthMessage(null); }}>
                <KeyRound size={15} /> {t.forgotPassword}
              </button>
            </form>
          ) : (
            <form onSubmit={handleForgotPassword}>
              <div className="field" style={{ marginBottom: 16 }}>
                <label htmlFor="sa-reset-email">Super Admin Email</label>
                <input id="sa-reset-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={authBusy}>
                {authBusy ? t.sending : t.sendReset}
              </button>
              <button type="button" className="btn btn-outline btn-full" style={{ marginTop: 10 }} onClick={() => { setAuthMode("login"); setAuthError(null); setAuthMessage(null); }}>
                {t.backToSignIn}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const navItems: { id: SuperTab; label: string; icon: ReactNode; badge?: number }[] = [
    { id: "overview", label: t.navOverview, icon: <LayoutDashboard size={18} /> },
    { id: "analytics", label: lang === "ur" ? "ڈاؤنلوڈز اور وزٹس" : "Downloads & Visits", icon: <BarChart3 size={18} /> },
    { id: "home_page", label: lang === "ur" ? "ہوم پیج" : "Home Page", icon: <Home size={18} /> },
    { id: "feature_builder", label: lang === "ur" ? "فیچرز اور کسٹم پیجز" : "Features & Pages", icon: <Sparkles size={18} /> },
    { id: "super_admins", label: lang === "ur" ? "سپر ایڈمنز" : "Super Admins", icon: <ShieldPlus size={18} /> },
    { id: "users", label: t.navUsers, icon: <UserCheck size={18} /> },
    { id: "area_admins", label: t.navAreaAdmins, icon: <Users size={18} />, badge: pendingAdminApps },
    { id: "areas", label: t.navAreas, icon: <MapPin size={18} /> },
    { id: "masjids", label: t.navMasjids, icon: <Building2 size={18} /> },
    { id: "approvals", label: t.navApprovals, icon: <CheckSquare size={18} />, badge: pendingMasjids + pendingTimings },
    { id: "ramadan", label: t.navRamadan, icon: <Calendar size={18} /> },
    { id: "hijri", label: t.navHijri, icon: <CalendarDays size={18} /> },
    { id: "notifications", label: t.navNotifications, icon: <Bell size={18} /> },
    { id: "banners", label: t.navBanners, icon: <Megaphone size={18} /> },
    { id: "community", label: t.navCommunity, icon: <MessageSquare size={18} /> },
    { id: "personal_chat", label: t.navPersonalChat, icon: <MessageCircle size={18} />, badge: unreadPersonalChats },
    { id: "quran", label: t.navQuran, icon: <BookOpenCheck size={18} /> },
    { id: "duas", label: lang === "ur" ? "مسنون دعائیں" : "Masnoon Duain", icon: <Heart size={18} /> },
    { id: "library", label: lang === "ur" ? "کتب و تصاویر" : "Books & Pictures", icon: <Library size={18} /> },
    { id: "defaults", label: lang === "ur" ? "ڈیفالٹ (نماز و تسبیح)" : "Defaults (Namaz & Zikr)", icon: <SlidersHorizontal size={18} /> },
    { id: "themes", label: lang === "ur" ? "تھیم ٹیمپلیٹس (12)" : "Themes (12)", icon: <LayoutTemplate size={18} /> },
    { id: "branding", label: t.navBranding, icon: <Palette size={18} /> },
    { id: "app_update", label: lang === "ur" ? "ایپ اپ ڈیٹ" : "App Update", icon: <ArrowUpCircle size={18} /> },
    { id: "audit", label: t.navAudit, icon: <ClipboardList size={18} /> },
  ];

  const brandName = branding.appName?.trim() || t.brandTitle;
  const brandTagline = branding.tagline?.trim() || t.panelTitle;
  const brandLogo = resolveWebAppIcon(branding);

  return (
    <>
      <div className="mobile-topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {brandLogo ? (
            <img src={brandLogo} alt={brandName} style={{ width: 28, height: 28, borderRadius: 8, objectFit: "cover", border: "1px solid rgba(255,255,255,0.35)" }} />
          ) : null}
          <strong className="brand-title">{brandName}</strong>
        </div>
        <div className="actions-row">
          <button className="btn btn-outline btn-sm" style={{ color: "#fff", borderColor: "rgba(255,255,255,0.3)" }} onClick={toggleLanguage}>
            <Globe size={14} /> {t.langSwitch}
          </button>
          <button className="btn btn-outline btn-sm" style={{ color: "#fff", borderColor: "rgba(255,255,255,0.3)" }} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      <div className="shell">
        <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
          <div className="brand" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {brandLogo ? (
              <img src={brandLogo} alt={brandName} style={{ width: 38, height: 38, borderRadius: 10, objectFit: "cover", flexShrink: 0, border: "1px solid rgba(255,255,255,0.35)" }} />
            ) : null}
            <div style={{ minWidth: 0 }}>
              <div className="brand-title">{brandName}</div>
              <div className="brand-sub">{brandTagline}</div>
            </div>
          </div>

          <nav className="nav-list">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={`nav-item ${tab === item.id ? "active" : ""}`}
                onClick={() => { setTab(item.id); setMenuOpen(false); }}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? <span className="nav-badge">{item.badge}</span> : null}
              </button>
            ))}
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-user">{user.email}</div>
            <button className="btn btn-outline btn-full" style={{ color: "#fff", borderColor: "rgba(255,255,255,0.28)", marginBottom: 8 }} onClick={toggleLanguage}>
              <Globe size={15} /> {t.langSwitch}
            </button>
            <button className="btn btn-outline btn-full" style={{ color: "#fff", borderColor: "rgba(255,255,255,0.28)" }} onClick={() => auth && signOut(auth)}>
              <LogOut size={16} /> {t.signOut}
            </button>
          </div>
        </aside>

        <main className="main">
          {toast && <div className={`alert ${toast.isError ? "alert-error" : "alert-ok"}`}>{toast.msg}</div>}
          <div key={tab} className="page-enter">
          {tab === "overview" && (
            <>
              <div className="page-header">
                <div>
                  <h2>{t.overviewTitle}</h2>
                  <p>{t.overviewSub}</p>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-card"><div className="stat-label">{t.kpiUsers}</div><div className="stat-value">{users.length}</div></div>
                <div className="stat-card"><div className="stat-label">{t.kpiApprovedMasjids}</div><div className="stat-value">{masjids.length}</div></div>
                <div className="stat-card gold"><div className="stat-label">{t.kpiPendingMasjids}</div><div className="stat-value">{pendingMasjids}</div></div>
                <div className="stat-card gold"><div className="stat-label">{t.kpiPendingTimings}</div><div className="stat-value">{pendingTimings}</div></div>
                <div className="stat-card"><div className="stat-label">{t.kpiTotalAreaAdmins}</div><div className="stat-value">{areaAdmins.length}</div></div>
                <div className="stat-card"><div className="stat-label">{t.kpiActiveAreaAdmins}</div><div className="stat-value">{areaAdmins.filter((a) => a.status === "active").length}</div></div>
                <div className="stat-card gold"><div className="stat-label">{t.kpiPendingAdminApps}</div><div className="stat-value">{pendingAdminApps}</div></div>
                <div className="stat-card"><div className="stat-label">{t.kpiAreas}</div><div className="stat-value">{areas.length}</div></div>
                <div className="stat-card"><div className="stat-label">{t.kpiRamadan}</div><div className="stat-value">{ramadanCalendars.filter((c) => c.status === "approved").length} / {ramadanCalendars.length}</div></div>
                <div className="stat-card gold">
                  <div className="stat-label">{t.kpiNotifications}</div>
                  <div className="stat-value" style={{ fontSize: "1.45rem" }}>
                    {notifSettings.notificationsEnabled ? t.enabled : t.disabled}
                  </div>
                </div>
                <div
                  className="stat-card gold"
                  style={{ cursor: "pointer" }}
                  onClick={() => setTab("analytics")}
                  title="Open full analytics"
                >
                  <div className="stat-label">{lang === "ur" ? "ویب وزٹس" : "Web Visits"}</div>
                  <div className="stat-value">{(analyticsSummary?.webVisits ?? 0).toLocaleString()}</div>
                </div>
                <div
                  className="stat-card gold"
                  style={{ cursor: "pointer" }}
                  onClick={() => setTab("analytics")}
                  title="Open full analytics"
                >
                  <div className="stat-label">{lang === "ur" ? "ایپ ڈاؤنلوڈز" : "APK / App Downloads"}</div>
                  <div className="stat-value">
                    {((analyticsSummary?.apkDownloads ?? 0) + (analyticsSummary?.playStoreClicks ?? 0)).toLocaleString()}
                  </div>
                </div>
                <div
                  className="stat-card"
                  style={{ cursor: "pointer" }}
                  onClick={() => setTab("analytics")}
                  title="Open full analytics"
                >
                  <div className="stat-label">{lang === "ur" ? "اینڈرائیڈ انسٹالز" : "Android Installs"}</div>
                  <div className="stat-value">{(analyticsSummary?.androidInstalls ?? 0).toLocaleString()}</div>
                </div>
                <div
                  className="stat-card"
                  style={{ cursor: "pointer" }}
                  onClick={() => setTab("analytics")}
                  title="Open full analytics"
                >
                  <div className="stat-label">{lang === "ur" ? "ایپ اوپنز" : "Android App Opens"}</div>
                  <div className="stat-value">{(analyticsSummary?.androidAppOpens ?? 0).toLocaleString()}</div>
                </div>
              </div>

              <div className="card">
                <h3>{t.recentAudit} ({pendingTotal} pending total)</h3>
                {auditLogs.length === 0 ? (
                  <div className="empty-state">No activity logged yet.</div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Action</th><th>Role</th><th>Summary</th><th>Time</th></tr></thead>
                      <tbody>
                        {auditLogs.slice(0, 8).map((log) => (
                          <tr key={log.id}>
                            <td><span className="pill pill-neutral">{log.action}</span></td>
                            <td>{log.actorRole}</td>
                            <td>{log.summary || "—"}</td>
                            <td style={{ color: "var(--muted)", fontSize: "0.82rem" }}>
                              {log.createdAt?.toDate ? log.createdAt.toDate().toLocaleString() : "Just now"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "analytics" && (
            <AnalyticsView
              summary={analyticsSummary}
              dailyRows={analyticsDaily}
              totalUsers={users.length}
              totalMasjids={masjids.length}
              lang={lang}
              onNotify={notify}
            />
          )}

          {tab === "home_page" && (
            <AboutUsManager
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
              collectionName="home_sections"
              heading={lang === "ur" ? "ہوم پیج سیکشنز (شامل / ایڈٹ / اپ ڈیٹ / ڈیلیٹ)" : "Home Page Sections (Add / Edit / Update / Delete)"}
              subtitle={
                lang === "ur"
                  ? "پبلک ویب پینل اور اینڈرائیڈ ایپ کے ہوم پیج پر لائیو کارڈز، اعلانات اور خصوصی معلومات شامل، تبدیل یا حذف کریں۔"
                  : "Manage custom Home Page cards, welcome messages, notices, and images live on both Public Web Panel & Android App."
              }
              itemLabel="Home page section"
              auditActionPrefix="HOME_SECTION"
              titlePlaceholderEn="e.g. Friday Jummah Reminder"
              titlePlaceholderUr="مثلاً: جمعہ مبارک کی خصوصی یاد دہانی"
              contentPlaceholderEn="Write full details to display on the Home Page..."
              contentPlaceholderUr="ہوم پیج پر دکھانے کے لیے مکمل تفصیل لکھیں..."
              emptyText="Abhi koi Home Page section add nahi hua. Oopar form se pehla section add karein."
            />
          )}

          {tab === "feature_builder" && (
            <FeatureBuilderView
              featureControls={featureControls}
              customPages={customPages}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              lang={lang}
              onNotify={notify}
            />
          )}

          {tab === "super_admins" && (
            <SuperAdminsView
              superAdmins={superAdmins}
              users={users}
              areaAdmins={areaAdmins}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              lang={lang}
              onNotify={notify}
            />
          )}

          {tab === "users" && (
            <UsersView users={users} areas={areas} submissions={submissions} timingRequests={timingRequests} actorUid={user.uid} actorEmail={user.email || SUPER_ADMIN_EMAIL} onNotify={notify} t={t} />
          )}

          {tab === "area_admins" && (
            <AreaAdminsView
              areaAdmins={areaAdmins}
              auditLogs={auditLogs}
              areas={areas}
              customPages={customPages}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
              preselectedAreaId={preselectedAreaId}
              onClearPreselect={() => setPreselectedAreaId(null)}
            />
          )}

          {tab === "areas" && (
            <AreasView
              areas={areas}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
              onAssignAdmin={(areaId) => {
                setPreselectedAreaId(areaId);
                setTab("area_admins");
              }}
            />
          )}

          {tab === "masjids" && (
            <MasjidsView
              masjids={masjids}
              areas={areas}
              branding={branding}
              defaultSchedule={primaryDefaultSchedule}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
            />
          )}

          {tab === "approvals" && (
            <ApprovalsView
              submissions={submissions}
              timingRequests={timingRequests}
              masjids={masjids}
              areas={areas}
              defaultSchedule={primaryDefaultSchedule}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
            />
          )}

          {tab === "ramadan" && (
            <RamadanView calendars={ramadanCalendars} versions={ramadanVersions} areas={areas} actorUid={user.uid} actorEmail={user.email || SUPER_ADMIN_EMAIL} onNotify={notify} />
          )}

          {tab === "hijri" && (
            <HijriCalendarView hijri={hijriSettings} auditLogs={auditLogs} actorUid={user.uid} actorEmail={user.email || SUPER_ADMIN_EMAIL} onNotify={notify} t={t} />
          )}

          {tab === "notifications" && (
            <NotificationsView
              notifications={notifSettings}
              sentList={sentNotifications}
              areas={areas}
              masjids={masjids}
              branding={branding}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
              t={t}
            />
          )}

          {tab === "banners" && (
            <BannersView banners={banners} actorUid={user.uid} actorEmail={user.email || SUPER_ADMIN_EMAIL} onNotify={notify} />
          )}

          {tab === "community" && (
            <CommunityView
              communities={communities}
              groups={communityGroups}
              users={users}
              areaAdmins={areaAdmins}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
            />
          )}

          {tab === "personal_chat" && (
            <AdminPersonalChatView
              actorUid={user.uid}
              actorName={user.displayName?.trim() || "Super Admin"}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              superAdmins={superAdmins}
              areaAdmins={areaAdmins}
              contacts={adminChatContacts}
              threads={adminDirectThreads}
              lang={lang}
              onNotify={notify}
            />
          )}

          {tab === "quran" && (
            <QuranManagementView
              quran={quranSettings}
              libraryItems={libraryItems.filter(
                (item) => item.category === "quran_arabic" || item.category === "quran_translation"
              )}
              customSurahs={customSurahs}
              branding={branding}
              lang={lang}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
              t={t}
            />
          )}

          {tab === "duas" && (
            <IslamicLibraryManager
              mode="duas"
              items={libraryItems.filter((item) => item.category === "masnoon_duain")}
              branding={branding}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              lang={lang}
              onNotify={notify}
            />
          )}

          {tab === "library" && (
            <IslamicLibraryManager
              mode="library"
              items={libraryItems.filter(
                (item) => item.category === "islamic_books" || item.category === "islamic_images"
              )}
              branding={branding}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              lang={lang}
              onNotify={notify}
            />
          )}

          {tab === "defaults" && (
            <DefaultsManagerView
              schedules={defaultSchedules}
              zikrs={tasbeehZikrs}
              lang={lang}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              onNotify={notify}
            />
          )}

          {tab === "themes" && (
            <ThemeTemplatesView
              branding={branding}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              lang={lang}
              onNotify={notify}
            />
          )}

          {tab === "branding" && (
            <BrandingView branding={branding} actorUid={user.uid} actorEmail={user.email || SUPER_ADMIN_EMAIL} onNotify={notify} />
          )}

          {tab === "app_update" && (
            <AppUpdateView
              settings={appUpdateSettings}
              branding={branding}
              actorUid={user.uid}
              actorEmail={user.email || SUPER_ADMIN_EMAIL}
              lang={lang}
              onNotify={notify}
            />
          )}

          {tab === "audit" && <AuditView logs={auditLogs} />}
          </div>
        </main>
      </div>
    </>
  );
}
