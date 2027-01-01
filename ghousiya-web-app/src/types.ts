import type { Timestamp } from "firebase/firestore";

export type Language = "en" | "ur";
export type WebTab =
  | "home"
  | "masjids"
  | "quran"
  | "duas"
  | "library"
  | "qibla"
  | "tasbeeh"
  | "hijri"
  | "ramadan"
  | "community"
  | "announcements"
  | "about"
  | "terms"
  | "custom_page";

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
}

export interface GlobalHijriSettings {
  globalOffset?: number;
  maxPersonalOffset?: number;
}

export interface LiveBannerRecord {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  ctaText?: string | null;
  linkUrl?: string | null;
  target: "all" | "users" | "area_admins";
  active: boolean;
  priority: number;
  createdAt?: Timestamp | null;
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
  latitude?: number;
  longitude?: number;
  bounds?: AreaBounds | null;
  boundaryGeoJson?: string | null;
  active: boolean;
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
  status: "approved" | "pending";
}

export interface SystemNotificationRecord {
  id: string;
  title: string;
  body: string;
  category: "general" | "prayer" | "ramadan";
  areaName?: string | null;
  imageUrl?: string | null;
  createdAt?: Timestamp | null;
}

export interface CommunityRecord {
  id: string;
  name: string;
  description?: string | null;
  iconUrl?: string | null;
  adminUids?: string[];
  active: boolean;
}

export interface CommunityGroupRecord {
  id: string;
  communityId: string;
  name: string;
  description?: string | null;
  groupType: "announcement" | "chat";
  adminUids?: string[];
  adminsOnly: boolean;
  lastMessageText?: string | null;
  active: boolean;
}

export interface CommunityMessageRecord {
  id: string;
  communityId?: string;
  groupId: string;
  senderUid?: string;
  senderName: string;
  senderRole: "super_admin" | "community_admin" | "member";
  text: string;
  imageUrl?: string | null;
  pinned: boolean;
  deleted: boolean;
  createdAt?: Timestamp | null;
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
  createdAt?: Timestamp | null;
}

export interface QuranSourceSettings {
  sourceId?: string | null;
  sourceUrl?: string | null;
  surahCount?: number | null;
  paraCount?: number | null;
  ayahCount?: number | null;
  arabicOnlyVerified?: boolean | null;
  checksumSha256?: string | null;
  surahsJsonUrl?: string | null;
  surahsFileName?: string | null;
  surahsUploadedAt?: string | null;
  published?: boolean | null;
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
  createdAt?: Timestamp | null;
}

export interface TasbeehZikrItem {
  id: string;
  titleEn: string;
  titleUr?: string | null;
  arabicText: string;
  defaultTarget: number;
  order: number;
  active: boolean;
  createdAt?: Timestamp | null;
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
  createdAt?: Timestamp | null;
}

