import type { Language } from "./types";

export interface Strings {
  brandTitle: string;
  panelTitle: string;
  languageSwitch: string;
  loading: string;
  signIn: string;
  verifying: string;
  signOut: string;
  emailLabel: string;
  passwordLabel: string;
  forgotPassword: string;
  sendResetLink: string;
  sending: string;
  backToSignIn: string;
  resetEmailLabel: string;
  resetSuccess: string;
  loginError: string;
  inviteOnlyNote: string;
  accessRestricted: string;
  notRegistered: string;
  notApproved: string;
  notActivated: string;
  statusDisabled: (status: string) => string;
  noModulesTitle: string;
  noModulesDesc: string;
  // Navigation
  navDashboard: string;
  navNewMasjids: string;
  navMasjidDetails: string;
  navTimings: string;
  navRamadan: string;
  navAreaInfo: string;
  navReports: string;
  navActivity: string;
  navPersonalChat: string;
  menuLabel: string;
  // Dashboard stats
  assignedArea: string;
  totalMasjids: string;
  approvedMasjids: string;
  pendingMasjidSubs: string;
  pendingTimingUpdates: string;
  publishedRamadan: string;
  pendingRamadan: string;
  recentActivities: string;
  noRecentActivities: string;
  securityNote: string;
  // Common filters & actions
  searchPlaceholder: string;
  all: string;
  pending: string;
  approved: string;
  rejected: string;
  approve: string;
  reject: string;
  cancel: string;
  save: string;
  edit: string;
  preview: string;
  viewOnMap: string;
  reviewed: string;
  submittedBy: string;
  rejectionReasonPlaceholder: string;
  rejectionReasonRequired: string;
  duplicateWarning: string;
  // Masjid approvals
  masjidApprovalsTitle: string;
  noSubmissions: string;
  colMasjid: string;
  colAddress: string;
  colMap: string;
  colSubmitter: string;
  colStatus: string;
  colReview: string;
  // Prayer timing approvals
  timingApprovalsTitle: string;
  noTimings: string;
  colComparison: string;
  oldTime: string;
  newTime: string;
  fajr: string;
  zuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jummah: string;
  previousRecords: string;
  // Ramadan
  ramadanTitle: string;
  hijriYear: string;
  gregorianYear: string;
  day: string;
  date: string;
  sehri: string;
  iftar: string;
  addDay: string;
  generate30Days: string;
  csvImport: string;
  applyCsv: string;
  saveDraft: string;
  publishCalendar: string;
  currentCalendars: string;
  noCalendars: string;
  previousVersions: string;
  noVersions: string;
  version: string;
  days: string;
  loadIntoEditor: string;
  // Area info
  manageAreaTitle: string;
  areaNameEn: string;
  areaNameUr: string;
  latitude: string;
  longitude: string;
  saveAreaInfo: string;
  assignedMasjidsList: string;
  areaNotCreated: string;
  // Masjid details
  editMasjidTitle: string;
  masjidName: string;
  address: string;
  saveDetails: string;
  noApprovedMasjids: string;
  // Reports
  reportsTitle: string;
  reportApproved: string;
  reportRejected: string;
  reportPending: string;
  reportTimings: string;
  reportRamadan: string;
  reportActivity: string;
  // Activity
  activityTitle: string;
  noActivity: string;
  colAction: string;
  colRole: string;
  colSummary: string;
  colChanges: string;
  colTime: string;
}

export const STRINGS: Record<Language, Strings> = {
  en: {
    brandTitle: "GHOUSIYA ISLAMIC",
    panelTitle: "Area Admin Panel",
    languageSwitch: "اردو",
    loading: "Loading...",
    signIn: "Sign In",
    verifying: "Verifying...",
    signOut: "Sign Out",
    emailLabel: "Area Admin Email",
    passwordLabel: "Password",
    forgotPassword: "Forgot Password?",
    sendResetLink: "Send Password Reset Link",
    sending: "Sending...",
    backToSignIn: "Back to Sign In",
    resetEmailLabel: "Registered Area Admin Email",
    resetSuccess: "If this email belongs to an active Area Admin account, a secure password reset link has been sent.",
    loginError: "Invalid credentials, or account is pending approval, rejected, suspended, or revoked.",
    inviteOnlyNote: "Invite-only portal. Pending, rejected, suspended, or revoked accounts cannot access the dashboard.",
    accessRestricted: "Access Restricted",
    notRegistered: "This account is not registered as an Area Admin.",
    notApproved: "Your account has not yet been approved by the Super Admin.",
    notActivated: "Please complete password setup from your secure invitation email before accessing the dashboard.",
    statusDisabled: (status) => `Your account status is currently "${status}". Access is disabled.`,
    noModulesTitle: "No Modules Currently Enabled",
    noModulesDesc: "Your account is active, but no individual permissions are currently enabled by the Super Admin.",
    navDashboard: "Dashboard",
    navNewMasjids: "Masjid Approvals",
    navMasjidDetails: "Masjid Details",
    navTimings: "Prayer Timings",
    navRamadan: "Ramadan Calendar",
    navAreaInfo: "Area Information",
    navReports: "Reports",
    navActivity: "Activity History",
    navPersonalChat: "Personal Chat",
    menuLabel: "Menu",
    assignedArea: "Assigned Area",
    totalMasjids: "Total Area Masjids",
    approvedMasjids: "Approved Masjids",
    pendingMasjidSubs: "Pending Masjid Submissions",
    pendingTimingUpdates: "Pending Timing Updates",
    publishedRamadan: "Published Ramadan Calendar",
    pendingRamadan: "Pending Ramadan Changes",
    recentActivities: "Recent Area Activities",
    noRecentActivities: "No recent activity recorded yet.",
    securityNote: "All actions are scoped exclusively to your assigned area and enforced server-side. Global Hijri, notifications, and Super Admin settings are strictly locked.",
    searchPlaceholder: "Search by name or address...",
    all: "All",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
    approve: "Approve",
    reject: "Reject",
    cancel: "Cancel",
    save: "Save",
    edit: "Edit",
    preview: "Preview",
    viewOnMap: "Open Map",
    reviewed: "Reviewed",
    submittedBy: "Submitter",
    rejectionReasonPlaceholder: "Review note (required to reject)",
    rejectionReasonRequired: "Please provide a rejection reason before rejecting.",
    duplicateWarning: "Possible duplicate masjid in this area",
    masjidApprovalsTitle: "New Masjid Submissions",
    noSubmissions: "No matching masjid submissions for your assigned area.",
    colMasjid: "Masjid",
    colAddress: "Address",
    colMap: "Location",
    colSubmitter: "Submitter",
    colStatus: "Status",
    colReview: "Review",
    timingApprovalsTitle: "Prayer Timing Requests",
    noTimings: "No matching prayer timing requests for your assigned area.",
    colComparison: "Old → New Prayer Timings",
    oldTime: "Current",
    newTime: "Requested",
    fajr: "Fajr",
    zuhr: "Zuhr",
    asr: "Asr",
    maghrib: "Maghrib",
    isha: "Isha",
    jummah: "Jummah",
    previousRecords: "Previous Timing Records",
    ramadanTitle: "Area Ramadan Calendar",
    hijriYear: "Hijri Year",
    gregorianYear: "Gregorian Year",
    day: "Day",
    date: "Date",
    sehri: "Sehri",
    iftar: "Iftar",
    addDay: "Add Day",
    generate30Days: "Generate 30 Days",
    csvImport: "Import CSV",
    applyCsv: "Apply CSV Rows",
    saveDraft: "Save as Pending",
    publishCalendar: "Publish Calendar",
    currentCalendars: "Published & Pending Area Calendars",
    noCalendars: "No Ramadan calendar created yet for your area.",
    previousVersions: "Previous Calendar Versions",
    noVersions: "No archived calendar versions yet.",
    version: "Version",
    days: "days",
    loadIntoEditor: "Load into Editor",
    manageAreaTitle: "Manage Assigned Area",
    areaNameEn: "Area Name (English)",
    areaNameUr: "Area Name (Urdu)",
    latitude: "Latitude",
    longitude: "Longitude",
    saveAreaInfo: "Save Area Info",
    assignedMasjidsList: "Approved Masjids in Assigned Area",
    areaNotCreated: "Assigned area record not yet created by Super Admin.",
    editMasjidTitle: "Edit Masjid Details",
    masjidName: "Masjid Name",
    address: "Full Address",
    saveDetails: "Save Details",
    noApprovedMasjids: "No approved masjids in your assigned area yet.",
    reportsTitle: "Assigned-Area Reports",
    reportApproved: "Approved Masjids",
    reportRejected: "Rejected Masjids",
    reportPending: "Pending Requests",
    reportTimings: "Timing Changes",
    reportRamadan: "Ramadan History",
    reportActivity: "Activity History",
    activityTitle: "Area Activity History",
    noActivity: "No activity recorded for your area yet.",
    colAction: "Action",
    colRole: "Role",
    colSummary: "Summary",
    colChanges: "Changes",
    colTime: "Timestamp",
  },
  ur: {
    brandTitle: "غوثیہ اسلامک",
    panelTitle: "ایریا ایڈمن پینل",
    languageSwitch: "English",
    loading: "لوڈ ہو رہا ہے...",
    signIn: "لاگ ان کریں",
    verifying: "تصدیق جاری ہے...",
    signOut: "لاگ آؤٹ",
    emailLabel: "ایریا ایڈمن ای میل",
    passwordLabel: "پاس ورڈ",
    forgotPassword: "پاس ورڈ بھول گئے؟",
    sendResetLink: "ری سیٹ لنک بھیجیں",
    sending: "بھیجا جا رہا ہے...",
    backToSignIn: "واپس لاگ ان پر جائیں",
    resetEmailLabel: "رجسٹرڈ ایریا ایڈمن ای میل",
    resetSuccess: "اگر یہ ای میل فعال ایریا ایڈمن اکاؤنٹ سے منسلک ہے تو ری سیٹ لنک بھیج دیا گیا ہے۔",
    loginError: "غلط معلومات، یا اکاؤنٹ منظوری کے منتظر، مسترد، معطل یا منسوخ ہے۔",
    inviteOnlyNote: "یہ صرف دعوت نامے کے ذریعے لاگ ان پینل ہے۔ غیر منظور شدہ یا معطل اکاؤنٹس داخل نہیں ہو سکتے۔",
    accessRestricted: "رسائی محدود ہے",
    notRegistered: "یہ اکاؤنٹ ایریا ایڈمن کے طور پر رجسٹرڈ نہیں ہے۔",
    notApproved: "آپ کا اکاؤنٹ ابھی سپر ایڈمن سے منظور نہیں ہوا۔",
    notActivated: "براہِ کرم اپنی ای میل سے پاس ورڈ سیٹ کر کے اکاؤنٹ فعال کریں۔",
    statusDisabled: (status) => `آپ کے اکاؤنٹ کی موجودہ حیثیت "${status}" ہے۔ رسائی بند ہے۔`,
    noModulesTitle: "کوئی ماڈیول فعال نہیں",
    noModulesDesc: "آپ کا اکاؤنٹ فعال ہے لیکن سپر ایڈمن نے ابھی کوئی اجازت فعال نہیں کی۔",
    navDashboard: "ڈیش بورڈ",
    navNewMasjids: "مسجد منظوری",
    navMasjidDetails: "مساجد کی تفصیل",
    navTimings: "نماز کے اوقات",
    navRamadan: "رمضان کیلنڈر",
    navAreaInfo: "علاقے کی معلومات",
    navReports: "رپورٹس",
    navActivity: "سرگرمی کی تاریخ",
    navPersonalChat: "پرسنل چیٹ",
    menuLabel: "مینو",
    assignedArea: "مختص علاقہ",
    totalMasjids: "کل مساجد",
    approvedMasjids: "منظور شدہ مساجد",
    pendingMasjidSubs: "زیرِ التواء مساجد",
    pendingTimingUpdates: "اوقات کی درخواستیں",
    publishedRamadan: "شائع شدہ رمضان کیلنڈر",
    pendingRamadan: "زیرِ التواء رمضان تبدیلیاں",
    recentActivities: "حالیہ سرگرمیاں",
    noRecentActivities: "ابھی کوئی حالیہ سرگرمی موجود نہیں۔",
    securityNote: "تمام اختیارات صرف آپ کے مختص علاقے تک محدود اور سرور سائیڈ پر محفوظ ہیں۔ عالمی ہجری، نوٹیفکیشنز اور سپر ایڈمن ترتیبات مقفل ہیں۔",
    searchPlaceholder: "نام یا پتہ تلاش کریں...",
    all: "سب",
    pending: "زیرِ التواء",
    approved: "منظور شدہ",
    rejected: "مسترد شدہ",
    approve: "منظور کریں",
    reject: "مسترد کریں",
    cancel: "منسوخ",
    save: "محفوظ کریں",
    edit: "ترمیم",
    preview: "پیش منظر",
    viewOnMap: "نقشہ دیکھیں",
    reviewed: "جائزہ لیا گیا",
    submittedBy: "بھیجنے والا",
    rejectionReasonPlaceholder: "تبصرہ (مسترد کرنے کے لیے وجہ ضروری ہے)",
    rejectionReasonRequired: "مسترد کرنے سے پہلے براہِ کرم وجہ درج کریں۔",
    duplicateWarning: "اس علاقے میں ممکنہ طور پر یہ مسجد پہلے سے موجود ہے",
    masjidApprovalsTitle: "نئی مسجد کی درخواستیں",
    noSubmissions: "آپ کے علاقے میں کوئی مسجد درخواست موجود نہیں۔",
    colMasjid: "مسجد",
    colAddress: "پتہ",
    colMap: "مقام",
    colSubmitter: "درخواست گزار",
    colStatus: "حیثیت",
    colReview: "جائزہ",
    timingApprovalsTitle: "نماز کے اوقات کی درخواستیں",
    noTimings: "آپ کے علاقے میں نماز کے اوقات کی کوئی درخواست نہیں۔",
    colComparison: "پرانے ← نئے اوقات",
    oldTime: "موجودہ",
    newTime: "درخواست کردہ",
    fajr: "فجر",
    zuhr: "ظہر",
    asr: "عصر",
    maghrib: "مغرب",
    isha: "عشاء",
    jummah: "جمعہ",
    previousRecords: "گزشتہ اوقات کا ریکارڈ",
    ramadanTitle: "علاقائی رمضان کیلنڈر",
    hijriYear: "ہجری سال",
    gregorianYear: "عیسوی سال",
    day: "دن",
    date: "تاریخ",
    sehri: "سحری",
    iftar: "افطار",
    addDay: "دن شامل کریں",
    generate30Days: "۳۰ دن تیار کریں",
    csvImport: "CSV امپورٹ",
    applyCsv: "CSV لاگو کریں",
    saveDraft: "زیرِ التواء محفوظ کریں",
    publishCalendar: "کیلنڈر شائع کریں",
    currentCalendars: "شائع شدہ اور زیرِ التواء کیلنڈرز",
    noCalendars: "ابھی کوئی رمضان کیلنڈر موجود نہیں۔",
    previousVersions: "گزشتہ کیلنڈر ورژنز",
    noVersions: "کوئی پرانا ورژن موجود نہیں۔",
    version: "ورژن",
    days: "دن",
    loadIntoEditor: "ایڈیٹر میں کھولیں",
    manageAreaTitle: "مختص علاقے کا انتظام",
    areaNameEn: "علاقے کا نام (انگریزی)",
    areaNameUr: "علاقے کا نام (اردو)",
    latitude: "عرض بلد",
    longitude: "طول بلد",
    saveAreaInfo: "معلومات محفوظ کریں",
    assignedMasjidsList: "مختص علاقے کی منظور شدہ مساجد",
    areaNotCreated: "سپر ایڈمن نے ابھی اس علاقے کا ریکارڈ نہیں بنایا۔",
    editMasjidTitle: "مسجد کی تفصیلات میں ترمیم",
    masjidName: "مسجد کا نام",
    address: "مکمل پتہ",
    saveDetails: "تفصیلات محفوظ کریں",
    noApprovedMasjids: "آپ کے علاقے میں ابھی کوئی منظور شدہ مسجد نہیں۔",
    reportsTitle: "مختص علاقے کی رپورٹس",
    reportApproved: "منظور شدہ مساجد",
    reportRejected: "مسترد مساجد",
    reportPending: "زیرِ التواء درخواستیں",
    reportTimings: "اوقات کی تبدیلیاں",
    reportRamadan: "رمضان تاریخ",
    reportActivity: "سرگرمی کی تاریخ",
    activityTitle: "علاقائی سرگرمی کی تاریخ",
    noActivity: "ابھی کوئی سرگرمی ریکارڈ نہیں ہوئی۔",
    colAction: "عمل",
    colRole: "کردار",
    colSummary: "خلاصہ",
    colChanges: "تبدیلیاں",
    colTime: "وقت",
  },
};
