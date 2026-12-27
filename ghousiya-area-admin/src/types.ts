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
  | "community";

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

