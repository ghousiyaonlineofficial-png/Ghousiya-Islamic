package com.example.data

import android.util.Log
import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp
import kotlinx.coroutines.CancellationException
import org.json.JSONArray
import org.json.JSONObject

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

enum class OperationType(val value: String) {
    CREATE("create"),
    UPDATE("update"),
    DELETE("delete"),
    LIST("list"),
    GET("get"),
    WRITE("write"),
}

fun handleFirestoreError(
    exception: Throwable,
    operationType: OperationType,
    path: String?
): String {
    val causes = generateSequence(exception) { it.cause }
    val rootError = causes.firstOrNull { it is FirebaseFirestoreException }
        ?: causes.firstOrNull { it !is CancellationException }
        ?: exception

    val currentUser = try {
        FirebaseAuth.getInstance().currentUser
    } catch (_: Exception) {
        null
    }

    val providerInfoList = currentUser?.providerData?.map { provider ->
        JSONObject().apply {
            put("providerId", provider.providerId)
            put("email", provider.email)
        }
    } ?: emptyList()

    val authInfoJson = JSONObject().apply {
        put("userId", currentUser?.uid)
        put("email", currentUser?.email)
        put("emailVerified", currentUser?.isEmailVerified)
        put("tenantId", currentUser?.tenantId)
        put("providerInfo", JSONArray(providerInfoList))
    }

    val errorInfoJson = JSONObject().apply {
        put("error", rootError.message ?: rootError.toString())
        put("operationType", operationType.value)
        put("path", path)
        put("authInfo", authInfoJson)
    }

    val jsonString = errorInfoJson.toString()
    Log.e("FirestoreError", "Firestore Error: $jsonString")
    return jsonString
}

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "",
    val email: String? = null,
    val phone: String? = null,
    val photoUrl: String? = null,
    val areaId: String? = null,
    val areaName: String? = null,
    val language: String = "en",
    val role: String = "user",
    val status: String = "active",
    val fcmToken: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class AreaItem(
    @DocumentId val id: String = "",
    val nameEn: String = "",
    val nameUr: String = "",
    val city: String = "",
    val country: String = "",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val bounds: Map<String, Double>? = null,
    val boundaryGeoJson: String? = null,
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun localizedName(isUrdu: Boolean): String =
        if (isUrdu && nameUr.isNotBlank()) nameUr else nameEn.ifBlank { city }
}

@Keep
@IgnoreExtraProperties
data class Masjid(
    @DocumentId val id: String = "",
    val name: String = "",
    val areaId: String = "",
    val areaName: String = "",
    val address: String = "",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val fajr: String = "05:00",
    val zuhr: String = "13:00",
    val asr: String = "16:30",
    val maghrib: String = "18:00",
    val isha: String = "19:30",
    val jummah: String? = null,
    val photoUrl: String? = null,
    val status: String = "approved",
    val submittedBy: String? = null,
    val approvedBy: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class MasjidSubmission(
    @DocumentId val id: String = "",
    val userId: String = "",
    val name: String = "",
    val areaId: String = "",
    val areaName: String = "",
    val address: String = "",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val fajr: String? = null,
    val zuhr: String? = null,
    val asr: String? = null,
    val maghrib: String? = null,
    val isha: String? = null,
    val jummah: String? = null,
    val photoUrl: String? = null,
    val status: String = "pending",
    val reviewNote: String? = null,
    val reviewedBy: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class SystemNotification(
    @DocumentId val id: String = "",
    val title: String = "",
    val body: String = "",
    val audience: String = "all",
    val category: String = "general",
    val areaId: String? = null,
    val areaName: String? = null,
    val imageUrl: String? = null,
    val deliveryStatus: String = "published",
    val sentBy: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class TimingRequest(
    @DocumentId val id: String = "",
    val userId: String = "",
    val masjidId: String = "",
    val masjidName: String = "",
    val areaId: String = "",
    val fajr: String = "05:00",
    val zuhr: String = "13:00",
    val asr: String = "16:30",
    val maghrib: String = "18:00",
    val isha: String = "19:30",
    val jummah: String? = null,
    val status: String = "pending",
    val reviewNote: String? = null,
    val reviewedBy: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class RamadanDayEntry(
    val day: Long = 1L,
    val gregorianDate: String = "",
    val sehri: String = "",
    val iftar: String = ""
)

@Keep
@IgnoreExtraProperties
data class RamadanCalendar(
    @DocumentId val id: String = "",
    val areaId: String = "",
    val areaName: String = "",
    val yearHijri: Long = 1448L,
    val yearGregorian: Long = 2027L,
    val entries: List<Map<String, Any>> = emptyList(),
    val status: String = "approved",
    val updatedBy: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun parsedEntries(): List<RamadanDayEntry> = entries.mapIndexed { idx, map ->
        RamadanDayEntry(
            day = (map["day"] as? Number)?.toLong() ?: (idx + 1L),
            gregorianDate = map["gregorianDate"] as? String ?: "",
            sehri = map["sehri"] as? String ?: "",
            iftar = map["iftar"] as? String ?: ""
        )
    }.sortedBy { it.day }
}

@Keep
@IgnoreExtraProperties
data class GlobalHijriSettings(
    val globalOffset: Long = 0L,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class GlobalNotificationSettings(
    val notificationsEnabled: Boolean = true,
    val fajrAllowed: Boolean = true,
    val zuhrAllowed: Boolean = true,
    val asrAllowed: Boolean = true,
    val maghribAllowed: Boolean = true,
    val ishaAllowed: Boolean = true,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class LiveBanner(
    @DocumentId val id: String = "",
    val title: String = "",
    val subtitle: String? = null,
    val imageUrl: String? = null,
    val ctaText: String? = null,
    val linkUrl: String? = null,
    val target: String = "all",
    val active: Boolean = true,
    val priority: Long = 50L,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class Community(
    @DocumentId val id: String = "",
    val name: String = "",
    val description: String? = null,
    val iconUrl: String? = null,
    val adminUids: List<String> = emptyList(),
    val adminEmails: List<String> = emptyList(),
    val active: Boolean = true,
    val createdBy: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class CommunityGroup(
    @DocumentId val id: String = "",
    val communityId: String = "",
    val name: String = "",
    val description: String? = null,
    val iconUrl: String? = null,
    val groupType: String = "chat",
    val adminUids: List<String> = emptyList(),
    val adminsOnly: Boolean = false,
    val lastMessageText: String? = null,
    val lastMessageSender: String? = null,
    val lastMessageAt: Timestamp? = null,
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class CommunityMessage(
    @DocumentId val id: String = "",
    val communityId: String = "",
    val groupId: String = "",
    val senderUid: String = "",
    val senderName: String = "",
    val senderPhotoUrl: String? = null,
    val senderRole: String = "member",
    val text: String = "",
    val imageUrl: String? = null,
    val pinned: Boolean = false,
    val deleted: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class BrandingSettings(
    val appName: String? = null,
    val tagline: String? = null,
    val logoUrl: String? = null,
    val mobileIconUrl: String? = null,
    val webAppIconUrl: String? = null,
    val faviconUrl: String? = null,
    val homeHeroBannerUrl: String? = null,
    val authBackgroundUrl: String? = null,
    val supportEmail: String? = null,
    val supportPhone: String? = null,
    val websiteUrl: String? = null,
    val androidApkUrl: String? = null,
    val playStoreUrl: String? = null,
    val webAppUrl: String? = null,
    val termsUrl: String? = null,
    val privacyUrl: String? = null,
    val announcementBarText: String? = null,
    val themeTemplateId: String? = null,
    val androidThemeId: String? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun resolvedMobileIconUrl(): String? =
        mobileIconUrl?.trim()?.takeIf { it.isNotEmpty() }
            ?: logoUrl?.trim()?.takeIf { it.isNotEmpty() }

    fun resolvedHeroBannerUrl(): String? =
        homeHeroBannerUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("data:image/") }

    fun resolvedAuthBackgroundUrl(): String? =
        authBackgroundUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("data:image/") }

    fun resolvedPosterLogoUrl(): String? =
        logoUrl?.trim()?.takeIf { it.isNotEmpty() }
            ?: webAppIconUrl?.trim()?.takeIf { it.isNotEmpty() }
            ?: mobileIconUrl?.trim()?.takeIf { it.isNotEmpty() }
            ?: faviconUrl?.trim()?.takeIf { it.isNotEmpty() }

    fun resolvedPosterWebUrls(): List<String> {
        val raw = listOfNotNull(
            webAppUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("http://") },
            websiteUrl?.trim()?.takeIf { it.startsWith("https://") || it.startsWith("http://") }
        )
        val seen = mutableSetOf<String>()
        return raw.filter { u -> seen.add(u.trimEnd('/').lowercase()) }
    }

    fun resolvedPosterWebDisplayUrl(): String? {
        val urls = resolvedPosterWebUrls()
        if (urls.isEmpty()) return null
        val displays = urls.map { it.removePrefix("https://").removePrefix("http://").trimEnd('/') }
        val combined = displays.joinToString("  •  ")
        return if (combined.length <= 62) combined else displays.first()
    }
}

@Keep
@IgnoreExtraProperties
data class HomeSection(
    @DocumentId val id: String = "",
    val titleEn: String = "",
    val titleUr: String? = null,
    val contentEn: String = "",
    val contentUr: String? = null,
    val imageUrl: String? = null,
    val order: Int = 0,
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class DefaultPrayerSchedule(
    @DocumentId val id: String = "",
    val titleEn: String = "",
    val titleUr: String? = null,
    val fajr: String = "05:15",
    val zuhr: String = "13:15",
    val asr: String = "16:45",
    val maghrib: String = "18:05",
    val isha: String = "19:45",
    val jummah: String? = null,
    val isDefault: Boolean = false,
    val order: Int = 0,
    val active: Boolean = true,
    val updatedBy: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun localizedTitle(isUrdu: Boolean): String =
        if (isUrdu && !titleUr.isNullOrBlank()) titleUr else titleEn
}

@Keep
@IgnoreExtraProperties
data class TasbeehZikrItem(
    @DocumentId val id: String = "",
    val titleEn: String = "",
    val titleUr: String? = null,
    val arabicText: String = "",
    val defaultTarget: Int = 33,
    val order: Int = 0,
    val active: Boolean = true,
    val updatedBy: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun localizedTitle(isUrdu: Boolean): String =
        if (isUrdu && !titleUr.isNullOrBlank()) titleUr else titleEn
}
@Keep
@IgnoreExtraProperties
data class AppUpdateSettings(
    val updateEnabled: Boolean = false,
    val latestVersionCode: Int = 1,
    val latestVersionName: String? = null,
    val minSupportedVersionCode: Int = 1,
    val forceUpdate: Boolean = false,
    val updateTitle: String? = null,
    val updateMessage: String? = null,
    val updateNotesEn: String? = null,
    val updateNotesUr: String? = null,
    val updateUrl: String? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class IslamicLibraryItem(
    @DocumentId val id: String = "",
    val category: String = "quran_arabic",
    val titleEn: String = "",
    val titleUr: String? = null,
    val description: String? = null,
    val arabicText: String? = null,
    val translationText: String? = null,
    val driveUrl: String = "",
    val fileType: String = "pdf",
    val language: String? = "ar",
    val fileName: String? = null,
    val mimeType: String? = null,
    val fileSize: Long? = null,
    val logoStamped: Boolean? = null,
    val storageProvider: String? = null,
    val isDefault: Boolean = false,
    val order: Int = 0,
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class QuranSourceSettings(
    val sourceId: String? = null,
    val sourceUrl: String? = null,
    val surahCount: Int = 114,
    val paraCount: Int = 30,
    val ayahCount: Int = 6236,
    val arabicOnlyVerified: Boolean = true,
    val checksumSha256: String? = null,
    val surahsJsonUrl: String? = null,
    val surahsFileName: String? = null,
    val surahsUploadedAt: String? = null,
    val published: Boolean = true,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class QuranSurahRecord(
    @DocumentId val id: String = "",
    val number: Int = 1,
    val nameArabic: String = "",
    val nameEnglish: String = "",
    val englishNameTranslation: String? = null,
    val revelationType: String = "Meccan",
    val ayahs: List<Map<String, Any>> = emptyList(),
    val ayahCount: Int = 0,
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun toQuranSurah(): QuranSurah {
        val parsedAyahs = ayahs.mapIndexed { idx, map ->
            QuranAyah(
                numberInSurah = (map["numberInSurah"] as? Number)?.toInt() ?: (idx + 1),
                globalNumber = (map["numberInSurah"] as? Number)?.toInt() ?: (idx + 1),
                juz = ((map["juz"] as? Number)?.toInt() ?: 1).coerceIn(1, 30),
                page = 1,
                text = (map["text"] as? String).orEmpty(),
                surahNumber = number,
                surahNameAr = nameArabic,
                translation = (map["translation"] as? String)?.takeIf { it.isNotBlank() }
            )
        }.filter { it.text.isNotBlank() }.sortedBy { it.numberInSurah }
        return QuranSurah(
            number = number,
            nameArabic = nameArabic,
            nameEnglish = nameEnglish,
            revelationType = revelationType,
            ayahs = parsedAyahs,
            isCustomOfficial = true
        )
    }
}

@Keep
@IgnoreExtraProperties
data class FeatureControlsSettings(
    val enableMasjidDirectory: Boolean = true,
    val enableMasjidSubmission: Boolean = true,
    val enableTimingRequests: Boolean = true,
    val enableQuran: Boolean = true,
    val enableMasnoonDuas: Boolean = true,
    val enableQibla: Boolean = true,
    val enableTasbeeh: Boolean = true,
    val enableHijriCalendar: Boolean = true,
    val enableRamadanCalendar: Boolean = true,
    val enableCommunity: Boolean = true,
    val enableWebApkDownload: Boolean = true,
    val maintenanceMode: Boolean = false,
    val maintenanceMessageEn: String? = null,
    val maintenanceMessageUr: String? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class CustomPageItem(
    val titleEn: String = "",
    val titleUr: String? = null,
    val bodyEn: String? = null,
    val bodyUr: String? = null,
    val linkUrl: String? = null
) {
    fun localizedTitle(isUrdu: Boolean): String =
        if (isUrdu && !titleUr.isNullOrBlank()) titleUr else titleEn

    fun localizedBody(isUrdu: Boolean): String? =
        if (isUrdu && !bodyUr.isNullOrBlank()) bodyUr else bodyEn?.takeIf { it.isNotBlank() }
}

@Keep
@IgnoreExtraProperties
data class CustomPage(
    @DocumentId val id: String = "",
    val titleEn: String = "",
    val titleUr: String? = null,
    val subtitleEn: String? = null,
    val subtitleUr: String? = null,
    val contentEn: String = "",
    val contentUr: String? = null,
    val pageType: String = "info_page",
    val icon: String = "sparkles",
    val target: String = "all",
    val showInQuickServices: Boolean = true,
    val requiresAdminControl: Boolean = false,
    val imageUrl: String? = null,
    val actionUrl: String? = null,
    val actionLabelEn: String? = null,
    val actionLabelUr: String? = null,
    val items: List<CustomPageItem> = emptyList(),
    val order: Int = 0,
    val active: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun localizedTitle(isUrdu: Boolean): String =
        if (isUrdu && !titleUr.isNullOrBlank()) titleUr else titleEn

    fun localizedSubtitle(isUrdu: Boolean): String? =
        if (isUrdu && !subtitleUr.isNullOrBlank()) subtitleUr else subtitleEn?.takeIf { it.isNotBlank() }

    fun localizedContent(isUrdu: Boolean): String =
        if (isUrdu && !contentUr.isNullOrBlank()) contentUr else contentEn

    fun localizedActionLabel(isUrdu: Boolean): String? =
        if (isUrdu && !actionLabelUr.isNullOrBlank()) actionLabelUr else actionLabelEn?.takeIf { it.isNotBlank() }
}


