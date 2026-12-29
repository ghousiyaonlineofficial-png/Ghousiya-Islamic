import type { Language } from "./types";

export interface SuperStrings {
  brandTitle: string;
  tagline: string;
  panelTitle: string;
  langSwitch: string;
  signInTitle: string;
  signInBtn: string;
  verifying: string;
  forgotPassword: string;
  sendReset: string;
  sending: string;
  backToSignIn: string;
  signOut: string;
  loading: string;
  // Navigation
  navOverview: string;
  navUsers: string;
  navAreaAdmins: string;
  navAreas: string;
  navMasjids: string;
  navApprovals: string;
  navRamadan: string;
  navHijri: string;
  navNotifications: string;
  navBanners: string;
  navCommunity: string;
  navPersonalChat: string;
  navBranding: string;
  navQuran: string;
  navAudit: string;
  // Dashboard KPIs
  overviewTitle: string;
  overviewSub: string;
  kpiUsers: string;
  kpiApprovedMasjids: string;
  kpiPendingMasjids: string;
  kpiPendingTimings: string;
  kpiTotalAreaAdmins: string;
  kpiActiveAreaAdmins: string;
  kpiPendingAdminApps: string;
  kpiAreas: string;
  kpiRamadan: string;
  kpiNotifications: string;
  enabled: string;
  disabled: string;
  recentAudit: string;
  // Common
  searchPlaceholder: string;
  all: string;
  active: string;
  inactive: string;
  suspended: string;
  pending: string;
  approved: string;
  rejected: string;
  save: string;
  cancel: string;
  delete: string;
  edit: string;
  close: string;
  // Users
  usersTitle: string;
  usersSub: string;
  userSubmissions: string;
  noUsers: string;
  activate: string;
  deactivate: string;
  suspend: string;
  restore: string;
  // Hijri
  hijriTitle: string;
  hijriSub: string;
  currentHijriDate: string;
  globalOffset: string;
  maxPersonalOffset: string;
  hijriHistory: string;
  // Notifications
  notifTitle: string;
  notifSub: string;
  broadcastTitle: string;
  sendNotification: string;
  audienceAll: string;
  audienceArea: string;
  deliveryHistory: string;
  // Quran
  quranTitle: string;
  quranSub: string;
  surahsLabel: string;
  parasLabel: string;
  ayahsLabel: string;
  arabicOnlyRule: string;
  verifyPublish: string;
}

export const SA_STRINGS: Record<Language, SuperStrings> = {
  en: {
    brandTitle: "GHOUSIYA ISLAMIC",
    tagline: "Islamic Community & Masjid Management",
    panelTitle: "Super Admin Panel",
    langSwitch: "اردو",
    signInTitle: "Sign in with your provisioned Super Admin email & password. No public registration.",
    signInBtn: "Sign In Securely",
    verifying: "Verifying...",
    forgotPassword: "Forgot Password?",
    sendReset: "Send Password Reset Link",
    sending: "Sending...",
    backToSignIn: "Back to Sign In",
    signOut: "Sign Out",
    loading: "Loading...",
    navOverview: "Dashboard",
    navUsers: "User Management",
    navAreaAdmins: "Area Admins",
    navAreas: "Areas & Locations",
    navMasjids: "Masjids & Timings",
    navApprovals: "Approvals & Override",
    navRamadan: "Ramadan Calendars",
    navHijri: "Hijri Calendar",
    navNotifications: "Notifications",
    navBanners: "Ad Banners",
    navCommunity: "Community",
    navPersonalChat: "Personal Chat",
    navBranding: "Branding & Links",
    navQuran: "Arabic Quran",
    navAudit: "Audit Logs",
    overviewTitle: "Platform Overview",
    overviewSub: "Super Admin has final authority across all users, masjids, timings, calendars, and Area Admins.",
    kpiUsers: "Registered Users",
    kpiApprovedMasjids: "Approved Masjids",
    kpiPendingMasjids: "Pending Masjid Requests",
    kpiPendingTimings: "Pending Timing Updates",
    kpiTotalAreaAdmins: "Total Area Admins",
    kpiActiveAreaAdmins: "Active Area Admins",
    kpiPendingAdminApps: "Pending Admin Applications",
    kpiAreas: "Total Areas",
    kpiRamadan: "Published Ramadan",
    kpiNotifications: "Notifications",
    enabled: "Enabled",
    disabled: "Disabled",
    recentAudit: "Recent Security & Audit Activity",
    searchPlaceholder: "Search...",
    all: "All",
    active: "Active",
    inactive: "Inactive",
    suspended: "Suspended",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    edit: "Edit",
    close: "Close",
    usersTitle: "User Management",
    usersSub: "Search registered users, inspect submission history, and activate, deactivate, suspend, or restore accounts.",
    userSubmissions: "User Submission History",
    noUsers: "No matching registered users found.",
    activate: "Activate",
    deactivate: "Deactivate",
    suspend: "Suspend",
    restore: "Restore",
    hijriTitle: "Hijri Calendar Management",
    hijriSub: "Control the global Hijri date correction and permitted personal device adjustment limits.",
    currentHijriDate: "Live Calculated Hijri Date",
    globalOffset: "Global Hijri Offset",
    maxPersonalOffset: "Max Personal User Offset",
    hijriHistory: "Date Adjustment History",
    notifTitle: "Notification Management",
    notifSub: "Control prayer & Ramadan notification channels and send system or area-targeted announcements.",
    broadcastTitle: "Publish System Notification",
    sendNotification: "Publish Notification",
    audienceAll: "All Users",
    audienceArea: "Selected Area",
    deliveryHistory: "Published Notifications & Delivery Status",
    quranTitle: "Arabic Quran Management",
    quranSub: "Verify and govern the authentic Uthmani Arabic-only Quran source (no translations or unauthorized edits).",
    surahsLabel: "Surahs",
    parasLabel: "Paras (Juz)",
    ayahsLabel: "Ayahs",
    arabicOnlyRule: "Arabic-Only Verified (Zero Translations)",
    verifyPublish: "Save Verification Status",
  },
  ur: {
    brandTitle: "غوثیہ اسلامک",
    tagline: "اسلامی کمیونٹی اور مسجد مینجمنٹ",
    panelTitle: "سپر ایڈمن پینل",
    langSwitch: "English",
    signInTitle: "اپنی منظور شدہ سپر ایڈمن ای میل اور پاس ورڈ سے لاگ ان کریں۔",
    signInBtn: "محفوظ لاگ ان",
    verifying: "تصدیق جاری ہے...",
    forgotPassword: "پاس ورڈ بھول گئے؟",
    sendReset: "ری سیٹ لنک بھیجیں",
    sending: "بھیجا جا رہا ہے...",
    backToSignIn: "واپس لاگ ان",
    signOut: "لاگ آؤٹ",
    loading: "لوڈ ہو رہا ہے...",
    navOverview: "ڈیش بورڈ",
    navUsers: "صارفین کا انتظام",
    navAreaAdmins: "ایریا ایڈمنز",
    navAreas: "علاقے اور مقامات",
    navMasjids: "مساجد اور اوقات",
    navApprovals: "منظوری اور اوور رائڈ",
    navRamadan: "رمضان کیلنڈرز",
    navHijri: "ہجری کیلنڈر",
    navNotifications: "نوٹیفکیشنز",
    navBanners: "لائیو بینرز",
    navCommunity: "کمیونٹی گروپس",
    navPersonalChat: "پرسنل چیٹ",
    navBranding: "برینڈنگ اور لنکس",
    navQuran: "عربی قرآن مجید",
    navAudit: "آڈٹ لاگز",
    overviewTitle: "پلیٹ فارم کا مجموعی جائزہ",
    overviewSub: "سپر ایڈمن کو پورے غوثیہ اسلامک پلیٹ فارم پر حتمی اختیار حاصل ہے۔",
    kpiUsers: "رجسٹرڈ صارفین",
    kpiApprovedMasjids: "منظور شدہ مساجد",
    kpiPendingMasjids: "زیرِ التواء مساجد",
    kpiPendingTimings: "زیرِ التواء اوقات",
    kpiTotalAreaAdmins: "کل ایریا ایڈمنز",
    kpiActiveAreaAdmins: "فعال ایریا ایڈمنز",
    kpiPendingAdminApps: "زیرِ التواء درخواستیں",
    kpiAreas: "کل علاقے",
    kpiRamadan: "شائع شدہ رمضان",
    kpiNotifications: "نوٹیفکیشن سسٹم",
    enabled: "فعال",
    disabled: "بند",
    recentAudit: "حالیہ سیکیورٹی اور آڈٹ سرگرمی",
    searchPlaceholder: "تلاش کریں...",
    all: "سب",
    active: "فعال",
    inactive: "غیر فعال",
    suspended: "معطل",
    pending: "زیرِ التواء",
    approved: "منظور شدہ",
    rejected: "مسترد شدہ",
    save: "محفوظ کریں",
    cancel: "منسوخ",
    delete: "حذف کریں",
    edit: "ترمیم",
    close: "بند کریں",
    usersTitle: "صارفین کا انتظام",
    usersSub: "رجسٹرڈ صارفین تلاش کریں، ان کی درخواستیں دیکھیں اور اکاؤنٹ فعال یا معطل کریں۔",
    userSubmissions: "صارف کی جمع کرائی گئی درخواستیں",
    noUsers: "کوئی صارف نہیں ملا۔",
    activate: "فعال کریں",
    deactivate: "غیر فعال",
    suspend: "معطل کریں",
    restore: "بحال کریں",
    hijriTitle: "ہجری کیلنڈر کا انتظام",
    hijriSub: "عالمی ہجری تاریخ کی درستگی اور ذاتی تاریخ ایڈجسٹمنٹ کی حد مقرر کریں۔",
    currentHijriDate: "موجودہ ہجری تاریخ",
    globalOffset: "عالمی ہجری فرق",
    maxPersonalOffset: "زیادہ سے زیادہ ذاتی فرق",
    hijriHistory: "تاریخ تبدیلی کا ریکارڈ",
    notifTitle: "نوٹیفکیشن مینجمنٹ",
    notifSub: "نماز اور رمضان الرٹس کنٹرول کریں اور تمام یا مخصوص علاقے کو پیغام بھیجیں۔",
    broadcastTitle: "سسٹم نوٹیفکیشن جاری کریں",
    sendNotification: "نوٹیفکیشن بھیجیں",
    audienceAll: "تمام صارفین",
    audienceArea: "منتخب علاقہ",
    deliveryHistory: "جاری شدہ نوٹیفکیشنز اور حیثیت",
    quranTitle: "عربی قرآن مینجمنٹ",
    quranSub: "صرف عربی عثمانی قرآن مجید کے مستند ماخذ کی تصدیق اور حفاظت۔",
    surahsLabel: "سورتیں",
    parasLabel: "پارے",
    ayahsLabel: "آیات",
    arabicOnlyRule: "صرف عربی متن (بغیر ترجمہ) تصدیق شدہ",
    verifyPublish: "تصدیق کی حیثیت محفوظ کریں",
  },
};
