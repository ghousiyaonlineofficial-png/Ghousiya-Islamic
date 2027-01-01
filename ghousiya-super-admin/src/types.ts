import { Timestamp } from "firebase/firestore";

export type Language = "en" | "ur";

export type AdminStatus =
  | "invitation_pending"
  | "awaiting_activation"
  | "pending_approval"
  | "active"
  | "rejected"
  | "suspended"
  | "revoked";

export const ADMIN_STATUS_LABELS: Record<AdminStatus, string> = {
  invitation_pending: "Invitation Pending",
  awaiting_activation: "Awaiting Activation",
  pending_approval: "Pending Approval",
  active: "Active",
  rejected: "Rejected",
  suspended: "Suspended",
  revoked: "Revoked",
};

export interface AreaAdminPermissions {
  canApproveNewMasjids: boolean;
  canApproveMasjidDetails: boolean;
  canApprovePrayerTimings: boolean;
  canManageRamadan: boolean;
  canManageArea: boolean;
  canViewReports: boolean;
  canViewActivityHistory: boolean;
  canSharePoster?: boolean;
  canPublishAreaNotices?: boolean;
  canManageAreaLibrary?: boolean;
  canModerateCommunity?: boolean;
}

export const PERMISSION_DEFINITIONS: { key: keyof AreaAdminPermissions; label: string; hint: string }[] = [
  { key: "canApproveNewMasjids", label: "Approve New Masjids", hint: "Approve or reject new Masjid submissions" },
  { key: "canApproveMasjidDetails", label: "Approve Masjid Details", hint: "Approve name, address, location & detail updates" },
  { key: "canApprovePrayerTimings", label: "Approve Prayer Timings", hint: "Approve or reject prayer timing changes" },
  { key: "canManageRamadan", label: "Manage Ramadan Calendar", hint: "Add & edit Sehri/Iftar times for assigned area" },
  { key: "canManageArea", label: "Manage Assigned Area", hint: "Update permitted metadata for assigned area" },
  { key: "canViewReports", label: "View Reports", hint: "Access assigned-area summary reports" },
  { key: "canViewActivityHistory", label: "View Activity History", hint: "View permitted area-scoped activity records" },
  { key: "canSharePoster", label: "Share Namaz Timing Poster", hint: "Allow generating & sending masjid location/timing picture posts" },
  { key: "canPublishAreaNotices", label: "Publish Area Notices", hint: "Send announcements & alerts to users in their own assigned area" },
  { key: "canManageAreaLibrary", label: "Manage Duas & Library", hint: "Add or update Quran/Duas library items for the community" },
  { key: "canModerateCommunity", label: "Moderate Area Community", hint: "Assist with local community announcements & group moderation" },
];

export const DEFAULT_PERMISSIONS: AreaAdminPermissions = {
  canApproveNewMasjids: false,
  canApproveMasjidDetails: false,
  canApprovePrayerTimings: false,
  canManageRamadan: false,
  canManageArea: false,
  canViewReports: false,
  canViewActivityHistory: false,
  canSharePoster: false,
  canPublishAreaNotices: false,
  canManageAreaLibrary: false,
  canModerateCommunity: false,
};

export interface UserProfileRecord {
  id: string;
  userId: string;
  displayName: string;
  email?: string | null;
  phone?: string | null;
  areaId?: string | null;
  areaName?: string | null;
  photoUrl?: string | null;
  language: "en" | "ur";
  role: "user";
  status?: "active" | "inactive" | "suspended";
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AreaAdminRecord extends AreaAdminPermissions {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  country: string;
  city: string;
  areaId: string;
  areaName: string;
  status: AdminStatus;
  activated: boolean;
  superAdminApproved: boolean;
  approvedBy?: string | null;
  approvedAt?: Timestamp | null;
  activationDate?: string | null;
  invitationId?: string | null;
  invitationStatus?: string | null;
  invitedBy?: string | null;
  activatedBy?: string | null;
  activatedAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
  customControls?: string[] | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SuperAdminRecord {
  id: string;
  userId: string;
  email: string;
  displayName?: string | null;
  role: "super_admin";
  status?: "active" | "suspended" | "revoked";
  isOwner?: boolean;
  createdBy?: string | null;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AreaBounds {
  south: number;
  north: number;
  west: number;
  east: number;
}

export interface AreaItem {
  id: string;
  nameEn: string;
  nameUr: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  bounds?: AreaBounds | null;
  boundaryGeoJson?: string | null;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Masjid {
  id: string;
  name: string;
  areaId: string;
  areaName: string;
  address: string;
  latitude: number;
  longitude: number;
  fajr: string;
  zuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jummah?: string | null;
  photoUrl?: string | null;
  status: "approved";
  submittedBy?: string | null;
  approvedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MasjidSubmission {
  id: string;
  userId: string;
  name: string;
  areaId: string;
  areaName: string;
  address: string;
  latitude: number;
  longitude: number;
  fajr?: string | null;
  zuhr?: string | null;
  asr?: string | null;
  maghrib?: string | null;
  isha?: string | null;
  jummah?: string | null;
  photoUrl?: string | null;
  status: "pending" | "approved" | "rejected";
  reviewNote?: string | null;
  reviewedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TimingRequest {
  id: string;
  userId: string;
  masjidId: string;
  masjidName: string;
  areaId: string;
  fajr: string;
  zuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jummah?: string | null;
  status: "pending" | "approved" | "rejected";
  reviewNote?: string | null;
  reviewedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RamadanDayEntry {
  day: number;
  gregorianDate: string;
  sehri: string;
  iftar: string;
}

export interface RamadanCalendar {
  id: string;
  areaId: string;
  areaName: string;
  yearHijri: number;
  yearGregorian: number;
  entries: RamadanDayEntry[];
  status: "pending" | "approved";
  version?: number;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RamadanCalendarVersion {
  id: string;
  calendarId: string;
  areaId: string;
  areaName: string;
  yearHijri: number;
  yearGregorian: number;
  version: number;
  status: "pending" | "approved";
  entries: RamadanDayEntry[];
  archivedAt?: Timestamp | null;
}

export interface GlobalHijriSettings {
  globalOffset: number;
  maxPersonalOffset?: number;
  updatedAt?: Timestamp | null;
}

export interface GlobalNotificationSettings {
  notificationsEnabled: boolean;
  fajrAllowed: boolean;
  zuhrAllowed: boolean;
  asrAllowed: boolean;
  maghribAllowed: boolean;
  ishaAllowed: boolean;
  ramadanNotificationsAllowed?: boolean;
  updatedAt?: Timestamp | null;
}

export interface QuranSourceSettings {
  sourceId: string;
  sourceUrl: string;
  surahCount: number;
  paraCount: number;
  ayahCount: number;
  arabicOnlyVerified: boolean;
  checksumSha256: string;
  surahsJsonUrl?: string | null;
  surahsFileName?: string | null;
  surahsUploadedAt?: string | null;
  published: boolean;
  updatedAt?: Timestamp | null;
}

export interface QuranSurahAyah {
  numberInSurah: number;
  text: string;
  juz: number;
  translation?: string | null;
}

export interface QuranSurahRecord {
  id: string;
  number: number;
  nameArabic: string;
  nameEnglish: string;
  englishNameTranslation?: string | null;
  revelationType: "Meccan" | "Medinan";
  ayahs: QuranSurahAyah[];
  ayahCount: number;
  active: boolean;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SystemNotificationRecord {
  id: string;
  title: string;
  body: string;
  audience: "all" | "area";
  category: "general" | "prayer" | "ramadan";
  areaId?: string | null;
  areaName?: string | null;
  imageUrl?: string | null;
  deliveryStatus: "queued" | "published" | "sent" | "failed";
  sentBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type BannerTarget = "all" | "users" | "area_admins";

export interface LiveBannerRecord {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  ctaText?: string | null;
  linkUrl?: string | null;
  target: BannerTarget;
  active: boolean;
  priority: number;
  createdBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorRole: "super_admin" | "area_admin" | "system";
  actorEmail?: string | null;
  action: string;
  targetCollection: string;
  targetId: string;
  areaId?: string | null;
  summary?: string | null;
  previousValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  createdAt?: Timestamp | null;
}

export type CommunitySenderRole = "super_admin" | "community_admin" | "member";

export interface CommunityRecord {
  id: string;
  name: string;
  description?: string | null;
  iconUrl?: string | null;
  adminUids: string[];
  adminEmails?: string[];
  active: boolean;
  createdBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CommunityGroupRecord {
  id: string;
  communityId: string;
  name: string;
  description?: string | null;
  iconUrl?: string | null;
  groupType: "announcement" | "chat";
  adminUids: string[];
  adminsOnly: boolean;
  lastMessageText?: string | null;
  lastMessageSender?: string | null;
  lastMessageAt?: Timestamp | null;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CommunityMessageRecord {
  id: string;
  communityId: string;
  groupId: string;
  senderUid: string;
  senderName: string;
  senderPhotoUrl?: string | null;
  senderRole: CommunitySenderRole;
  text: string;
  imageUrl?: string | null;
  pinned: boolean;
  deleted: boolean;
  createdAt?: Timestamp | null;
}

export interface AdminChatContact {
  id: string;
  userId: string;
  displayName: string;
  email?: string | null;
  role: "super_admin" | "area_admin";
  areaId?: string | null;
  areaName?: string | null;
  active: boolean;
  updatedAt?: Timestamp | null;
}

export interface AdminDirectThread {
  id: string;
  participantUids: string[];
  participantNames: Record<string, string>;
  participantRoles: Record<string, "super_admin" | "area_admin">;
  participantAreas?: Record<string, string | null> | null;
  lastMessageText?: string | null;
  lastMessageSenderUid?: string | null;
  lastMessageSenderName?: string | null;
  lastMessageAt?: Timestamp | null;
  lastReadAt?: Record<string, Timestamp | null> | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AdminDirectMessage {
  id: string;
  threadId: string;
  senderUid: string;
  senderName: string;
  senderRole: "super_admin" | "area_admin";
  text: string;
  imageUrl?: string | null;
  deleted: boolean;
  createdAt?: Timestamp | null;
}

export interface BrandingSettings {
  appName?: string | null;
  tagline?: string | null;
  logoUrl?: string | null;
  mobileIconUrl?: string | null;
  webAppIconUrl?: string | null;
  faviconUrl?: string | null;
  homeHeroBannerUrl?: string | null;
  authBackgroundUrl?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  websiteUrl?: string | null;
  androidApkUrl?: string | null;
  playStoreUrl?: string | null;
  webAppUrl?: string | null;
  superAdminUrl?: string | null;
  areaAdminUrl?: string | null;
  termsUrl?: string | null;
  privacyUrl?: string | null;
  announcementBarText?: string | null;
  themeTemplateId?: string | null;
  superAdminThemeId?: string | null;
  areaAdminThemeId?: string | null;
  webAppThemeId?: string | null;
  androidThemeId?: string | null;
  updatedBy?: string | null;
  updatedAt?: Timestamp | null;
}

export interface AboutSectionRecord {
  id: string;
  titleEn: string;
  titleUr?: string | null;
  contentEn: string;
  contentUr?: string | null;
  imageUrl?: string | null;
  order: number;
  active: boolean;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AppUpdateSettings {
  updateEnabled?: boolean;
  latestVersionCode?: number;
  latestVersionName?: string | null;
  minSupportedVersionCode?: number;
  forceUpdate?: boolean;
  updateTitle?: string | null;
  updateMessage?: string | null;
  updateNotesEn?: string | null;
  updateNotesUr?: string | null;
  updateUrl?: string | null;
  updatedBy?: string | null;
  updatedAt?: Timestamp | null;
}

export interface PlatformAnalyticsRecord {
  id: string;
  date?: string | null;
  webVisits?: number;
  uniqueWebVisitors?: number;
  apkDownloads?: number;
  playStoreClicks?: number;
  androidInstalls?: number;
  androidAppOpens?: number;
  masjidViews?: number;
  quranViews?: number;
  communityViews?: number;
  directionsClicks?: number;
  updatedAt?: Timestamp | null;
}

export type IslamicLibraryCategory =
  | "quran_arabic"
  | "quran_translation"
  | "masnoon_duain"
  | "islamic_books"
  | "islamic_images";
export type IslamicLibraryFileType = "pdf" | "image" | "audio" | "doc" | "link";
export type IslamicLibraryLanguage = "ar" | "ur" | "en" | "ar_ur" | "ar_en";

export interface IslamicLibraryItem {
  id: string;
  category: IslamicLibraryCategory;
  titleEn: string;
  titleUr?: string | null;
  description?: string | null;
  arabicText?: string | null;
  translationText?: string | null;
  driveUrl: string;
  fileType: IslamicLibraryFileType;
  language?: IslamicLibraryLanguage | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  logoStamped?: boolean | null;
  storageProvider?: "cloudinary" | "drive" | "external" | null;
  isDefault?: boolean | null;
  order: number;
  active: boolean;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DefaultPrayerSchedule {
  id: string;
  titleEn: string;
  titleUr?: string | null;
  fajr: string;
  zuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jummah?: string | null;
  isDefault: boolean;
  order: number;
  active: boolean;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TasbeehZikrItem {
  id: string;
  titleEn: string;
  titleUr?: string | null;
  arabicText: string;
  defaultTarget: number;
  order: number;
  active: boolean;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FeatureControlsSettings {
  enableMasjidDirectory?: boolean;
  enableMasjidSubmission?: boolean;
  enableTimingRequests?: boolean;
  enableQuran?: boolean;
  enableMasnoonDuas?: boolean;
  enableQibla?: boolean;
  enableTasbeeh?: boolean;
  enableHijriCalendar?: boolean;
  enableRamadanCalendar?: boolean;
  enableCommunity?: boolean;
  enableWebApkDownload?: boolean;
  maintenanceMode?: boolean;
  maintenanceMessageEn?: string | null;
  maintenanceMessageUr?: string | null;
  updatedBy?: string | null;
  updatedAt?: Timestamp | null;
}

export const DEFAULT_FEATURE_CONTROLS: Required<
  Pick<
    FeatureControlsSettings,
    | "enableMasjidDirectory"
    | "enableMasjidSubmission"
    | "enableTimingRequests"
    | "enableQuran"
    | "enableMasnoonDuas"
    | "enableQibla"
    | "enableTasbeeh"
    | "enableHijriCalendar"
    | "enableRamadanCalendar"
    | "enableCommunity"
    | "enableWebApkDownload"
    | "maintenanceMode"
  >
> & { maintenanceMessageEn: string; maintenanceMessageUr: string } = {
  enableMasjidDirectory: true,
  enableMasjidSubmission: true,
  enableTimingRequests: true,
  enableQuran: true,
  enableMasnoonDuas: true,
  enableQibla: true,
  enableTasbeeh: true,
  enableHijriCalendar: true,
  enableRamadanCalendar: true,
  enableCommunity: true,
  enableWebApkDownload: true,
  maintenanceMode: false,
  maintenanceMessageEn: "",
  maintenanceMessageUr: "",
};

export type CustomPageType = "info_page" | "feature_cards" | "checklist" | "external_link";
export type CustomPageTarget = "all" | "users" | "area_admins" | "web" | "android";

export interface CustomPageItem {
  titleEn: string;
  titleUr?: string | null;
  bodyEn?: string | null;
  bodyUr?: string | null;
  linkUrl?: string | null;
}

export interface CustomPageRecord {
  id: string;
  titleEn: string;
  titleUr?: string | null;
  subtitleEn?: string | null;
  subtitleUr?: string | null;
  contentEn: string;
  contentUr?: string | null;
  pageType: CustomPageType;
  icon: string;
  target: CustomPageTarget;
  showInQuickServices?: boolean;
  requiresAdminControl?: boolean;
  imageUrl?: string | null;
  actionUrl?: string | null;
  actionLabelEn?: string | null;
  actionLabelUr?: string | null;
  items?: CustomPageItem[] | null;
  order: number;
  active: boolean;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type SuperTab =
  | "overview"
  | "analytics"
  | "home_page"
  | "feature_builder"
  | "super_admins"
  | "users"
  | "area_admins"
  | "areas"
  | "masjids"
  | "approvals"
  | "ramadan"
  | "hijri"
  | "defaults"
  | "notifications"
  | "banners"
  | "community"
  | "personal_chat"
  | "themes"
  | "branding"
  | "app_update"
  | "quran"
  | "duas"
  | "library"
  | "audit";
