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

export interface AreaAdminProfile {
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
  customControls?: string[] | null;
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
  updatedAt?: Timestamp | null;
}

export interface MasjidSubmission {
  id: string;
  userId?: string;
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
  userId?: string;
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
  archivedBy?: string | null;
  archivedAt?: Timestamp | null;
}

export interface ReportMasjidRow {
  id: string;
  name: string;
  address: string;
  fajr: string;
  zuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jummah?: string | null;
  updatedAt?: string | null;
}

export interface ReportSubmissionRow {
  id: string;
  name: string;
  address: string;
  status: string;
  reviewNote?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface ReportTimingRow {
  id: string;
  masjidName: string;
  fajr: string;
  zuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  jummah?: string | null;
  status: string;
  reviewNote?: string;
  updatedAt?: string | null;
}

export interface ReportRamadanRow {
  id: string;
  yearHijri: number;
  yearGregorian: number;
  version: number;
  status: string;
  days: number;
  updatedAt?: string | null;
  isCurrent: boolean;
}

export interface AreaReportData {
  areaId: string;
  approvedMasjids: number;
  pendingMasjidSubmissions: number;
  approvedMasjidSubmissions: number;
  rejectedMasjidSubmissions: number;
  pendingTimingRequests: number;
  approvedTimingRequests: number;
  ramadanCalendars: number;
  pendingRamadanCalendars?: number;
  approvedMasjidsList?: ReportMasjidRow[];
  rejectedSubmissionsList?: ReportSubmissionRow[];
  pendingSubmissionsList?: ReportSubmissionRow[];
  timingHistoryList?: ReportTimingRow[];
  ramadanHistoryList?: ReportRamadanRow[];
}

export interface AreaActivityLog {
  id: string;
  action: string;
  actorRole: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  previousValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  createdAt?: string | null;
}

export type AreaTab =
  | "dashboard"
  | "new_masjids"
  | "masjid_details"
  | "timings"
  | "ramadan"
  | "area_info"
  | "reports"
  | "activity"
  | "area_notices"
  | "area_library"
  | "custom_page"
  | "community"
  | "personal_chat";

export type AdminChatRole = "super_admin" | "area_admin";

export interface AdminChatContact {
  id: string;
  userId: string;
  displayName: string;
  email?: string | null;
  role: AdminChatRole;
  areaId?: string | null;
  areaName?: string | null;
  active: boolean;
  updatedAt?: Timestamp | null;
}

export interface AdminDirectThread {
  id: string;
  participantUids: string[];
  participantNames?: Record<string, string>;
  participantRoles?: Record<string, AdminChatRole>;
  participantAreas?: Record<string, string | null>;
  lastMessageText?: string | null;
  lastMessageSenderUid?: string | null;
  lastMessageSenderName?: string | null;
  lastMessageAt?: Timestamp | null;
  lastReadAt?: Record<string, Timestamp | null | undefined>;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AdminDirectMessage {
  id: string;
  threadId: string;
  senderUid: string;
  senderName: string;
  senderRole: AdminChatRole;
  text: string;
  imageUrl?: string | null;
  deleted: boolean;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BrandingSettings {
  appName?: string;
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
  announcementBarText?: string | null;
  themeTemplateId?: string | null;
  superAdminThemeId?: string | null;
  areaAdminThemeId?: string | null;
  webAppThemeId?: string | null;
  androidThemeId?: string | null;
  updatedBy?: string | null;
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

export interface IslamicLibraryItem {
  id: string;
  category: "quran_arabic" | "quran_translation" | "masnoon_duain" | "islamic_books" | "islamic_images";
  titleEn: string;
  titleUr?: string | null;
  description?: string | null;
  arabicText?: string | null;
  translationText?: string | null;
  driveUrl: string;
  fileType: "pdf" | "image" | "audio" | "doc" | "link";
  language?: "ar" | "ur" | "en" | "ar_ur" | "ar_en" | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  logoStamped?: boolean | null;
  storageProvider?: "cloudinary" | "drive" | "external" | null;
  order: number;
  active: boolean;
  updatedBy?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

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
  pageType: "info_page" | "feature_cards" | "checklist" | "external_link";
  icon: string;
  target: "all" | "users" | "area_admins" | "web" | "android";
  showInQuickServices?: boolean;
  requiresAdminControl?: boolean;
  imageUrl?: string | null;
  actionUrl?: string | null;
  actionLabelEn?: string | null;
  actionLabelUr?: string | null;
  items?: CustomPageItem[] | null;
  order: number;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}


